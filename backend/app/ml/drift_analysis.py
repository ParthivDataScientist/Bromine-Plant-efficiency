import numpy as np
import pandas as pd
from scipy import stats
from sqlalchemy import text

try:
    from app.database import engine
except ImportError:
    from backend.app.database import engine

def safe_float(val, default=0.0):
    """Ensures a float is JSON compliant without NaN or Inf."""
    try:
        f = float(val)
        if np.isnan(f) or np.isinf(f):
            return default
        return round(f, 4)
    except Exception:
        return default

def calculate_psi(expected, actual, num_buckets=10):
    try:
        expected = np.array(expected.dropna())
        actual = np.array(actual.dropna())
        if len(expected) == 0 or len(actual) == 0:
            return 0.0
            
        percentiles = np.linspace(0, 100, num_buckets + 1)
        buckets = np.percentile(expected, percentiles)
        buckets[0] -= 1e-5
        buckets[-1] += 1e-5
        buckets = np.unique(buckets)
        if len(buckets) < 2:
            return 0.0
            
        exp_counts, _ = np.histogram(expected, bins=buckets)
        act_counts, _ = np.histogram(actual, bins=buckets)
        
        exp_pct = exp_counts / len(expected)
        act_pct = act_counts / len(actual)
        
        exp_pct = np.where(exp_pct == 0, 0.0001, exp_pct)
        act_pct = np.where(act_pct == 0, 0.0001, act_pct)
        
        psi_val = np.sum((act_pct - exp_pct) * np.log(act_pct / exp_pct))
        return safe_float(psi_val, 0.0)
    except Exception:
        return 0.0


def get_drift_analysis(recovery_threshold=70.0):
    with engine.connect() as conn:
        query = """
            SELECT *
            FROM `bromine_ml_dataset`
            WHERE `is_valid` = 1 AND `bromine_recovery_pct` <= :threshold
            ORDER BY `date` ASC, `shift` ASC
        """
        df = pd.read_sql(text(query), conn, params={"threshold": float(recovery_threshold)})
    
    if len(df) == 0:
        return {"error": "No records found for specified threshold"}
        
    n = len(df)
    n_train = int(n * 0.70)
    n_val = int(n * 0.15)
    
    train_df = df.iloc[:n_train]
    val_df = df.iloc[n_train:n_train+n_val]
    test_df = df.iloc[n_train+n_val:]
    
    # 1. Target Distribution Drift
    def get_distribution_stats(s, name, date_range):
        s_clean = s.dropna()
        if len(s_clean) == 0:
            return {
                "split": name, "date_start": str(date_range[0]), "date_end": str(date_range[1]),
                "count": 0, "mean": 0.0, "median": 0.0, "std": 0.0, "min": 0.0, "max": 0.0,
                "p25": 0.0, "p75": 0.0, "histogram": []
            }
        hist, bin_edges = np.histogram(s_clean, bins=10, range=(0, min(100, float(recovery_threshold))))
        bins = [{"bin": f"{int(bin_edges[i])}-{int(bin_edges[i+1])}%", "count": int(hist[i])} for i in range(len(hist))]
        
        return {
            "split": name,
            "date_start": str(date_range[0]),
            "date_end": str(date_range[1]),
            "count": int(len(s_clean)),
            "mean": safe_float(s_clean.mean()),
            "median": safe_float(s_clean.median()),
            "std": safe_float(s_clean.std()),
            "min": safe_float(s_clean.min()),
            "max": safe_float(s_clean.max()),
            "p25": safe_float(np.percentile(s_clean, 25)),
            "p75": safe_float(np.percentile(s_clean, 75)),
            "histogram": bins
        }
        
    target_drift = {
        "train": get_distribution_stats(train_df['bromine_recovery_pct'], "Train (70%)", (train_df['date'].min(), train_df['date'].max())),
        "val": get_distribution_stats(val_df['bromine_recovery_pct'], "Validation (15%)", (val_df['date'].min(), val_df['date'].max())),
        "test": get_distribution_stats(test_df['bromine_recovery_pct'], "Test (15%)", (test_df['date'].min(), test_df['date'].max()))
    }
    
    ks_stat, ks_pval = stats.ks_2samp(train_df['bromine_recovery_pct'], test_df['bromine_recovery_pct'])
    target_psi = calculate_psi(train_df['bromine_recovery_pct'], test_df['bromine_recovery_pct'])
    target_drift["ks_statistic"] = safe_float(ks_stat)
    target_drift["ks_pvalue"] = safe_float(ks_pval)
    target_drift["psi"] = safe_float(target_psi)
    target_drift["drift_alert"] = "HIGH DRIFT" if ks_stat > 0.25 or target_psi > 0.25 else ("MODERATE DRIFT" if ks_stat > 0.15 else "LOW DRIFT")
    
    # 2. Key Feature Drift Analysis
    key_features = [
        ("avg_bittern_flow", "Bittern Flow Avg"),
        ("bittern_gpl", "Bittern GPL"),
        ("bittern_consumption", "Bittern Consumption"),
        ("avg_chlorine_flow", "Chlorine Flow Avg"),
        ("avg_water_flow", "Water Flow Avg"),
        ("avg_acid_flow", "Acid Flow Avg"),
        ("avg_bittern_temp", "Bittern Process Temp"),
        ("avg_ph_1", "pH-1 Reaction Avg"),
        ("avg_ph_2", "pH-2 Stripping Avg"),
        ("avg_blower_rpm", "Blower RPM"),
        ("avg_blower_current", "Blower Current"),
        ("avg_ab2_botm_pres", "AB2 Tower Bottom Pres"),
        ("avg_suction_pres", "Suction Pres"),
        ("ambient_temperature", "Ambient Temp (Weather)"),
        ("ambient_humidity", "Ambient Humidity (Weather)"),
        ("chlorine_to_bittern_ratio", "Cl2 to Bittern Ratio"),
        ("water_to_bittern_ratio", "Water to Bittern Ratio"),
        ("chlorine_flow_cv", "Chlorine Flow CV (Stability)")
    ]
    
    feature_drift_list = []
    for col, name in key_features:
        if col not in df.columns:
            continue
        tr_v = train_df[col].dropna()
        te_v = test_df[col].dropna()
        if len(tr_v) < 10 or len(te_v) < 10:
            continue
            
        ks_s, ks_p = stats.ks_2samp(tr_v, te_v)
        psi_score = calculate_psi(tr_v, te_v)
        tr_m = safe_float(tr_v.mean())
        te_m = safe_float(te_v.mean())
        val_m = safe_float(val_df[col].dropna().mean()) if len(val_df[col].dropna()) > 0 else 0.0
        pct_shift = safe_float(((te_m - tr_m) / (abs(tr_m) + 1e-6)) * 100.0)
        
        feature_drift_list.append({
            "feature_id": col,
            "feature_name": name,
            "train_mean": tr_m,
            "val_mean": val_m,
            "test_mean": te_m,
            "mean_shift_pct": pct_shift,
            "ks_statistic": safe_float(ks_s),
            "ks_pvalue": safe_float(ks_p),
            "psi": safe_float(psi_score),
            "drift_severity": "HIGH" if ks_s > 0.25 or psi_score > 0.25 else ("MODERATE" if ks_s > 0.15 else "LOW")
        })
        
    feature_drift_list.sort(key=lambda x: x["ks_statistic"], reverse=True)
    
    # 3. Monthly Drift & Performance Overview
    df['year_month'] = pd.to_datetime(df['date']).dt.strftime('%Y-%m')
    monthly_raw = df.groupby('year_month').agg(
        record_count=('shift_id', 'count'),
        avg_recovery=('bromine_recovery_pct', 'mean'),
        std_recovery=('bromine_recovery_pct', 'std'),
        avg_temp=('ambient_temperature', 'mean'),
        avg_humidity=('ambient_humidity', 'mean')
    ).reset_index()
    
    monthly_stats = []
    for _, row in monthly_raw.iterrows():
        monthly_stats.append({
            "year_month": str(row['year_month']),
            "record_count": int(row['record_count']),
            "avg_recovery": safe_float(row['avg_recovery']),
            "std_recovery": safe_float(row['std_recovery']),
            "avg_temp": safe_float(row['avg_temp']),
            "avg_humidity": safe_float(row['avg_humidity'])
        })
    
    return {
        "recovery_threshold": safe_float(recovery_threshold),
        "total_records": int(n),
        "target_drift": target_drift,
        "feature_drift": feature_drift_list,
        "monthly_stats": monthly_stats
    }
