"""
transformations.py — Chemical calculations, mass balance conversions, and stoichiometric features.
"""

import pandas as pd
import numpy as np

STOICH_FACTOR = 0.4437 # kg Cl2 / kg Br2

def calculate_derived_chemical_metrics(df: pd.DataFrame) -> pd.DataFrame:
    """
    Derives recovery efficiency, specific consumptions, and stoichiometric bounds.
    """
    df_out = df.copy()

    # 1. Recovery Efficiency (%)
    if 'hpl_base_br2_kg' in df_out.columns and 'available_bromine' in df_out.columns:
        valid_avail = df_out['available_bromine'] > 0
        df_out['recovery_pct'] = np.where(
            valid_avail,
            (df_out['hpl_base_br2_kg'] / df_out['available_bromine']) * 100.0,
            np.nan
        )

    # 2. Specific Chemical Consumptions (per MT Br2)
    if 'hpl_base_br2_kg' in df_out.columns:
        prod_mt = df_out['hpl_base_br2_kg'] / 1000.0
        has_prod = prod_mt > 0.05

        if 'chlorine_consumption' in df_out.columns:
            df_out['specific_chlorine'] = np.where(has_prod, df_out['chlorine_consumption'] / prod_mt, np.nan)
        if 'acid_consumption' in df_out.columns:
            df_out['specific_acid'] = np.where(has_prod, df_out['acid_consumption'] / prod_mt, np.nan)
        if 'so2_consumption' in df_out.columns:
            df_out['specific_so2'] = np.where(has_prod, df_out['so2_consumption'] / prod_mt, np.nan)

    # 3. Stoichiometric Ceilings & Interaction Terms
    if 'chlorine_consumption' in df_out.columns:
        df_out['bromine_from_chlorine_limit'] = df_out['chlorine_consumption'] / STOICH_FACTOR

        if 'available_bromine' in df_out.columns:
            df_out['theoretical_chemical_max'] = np.minimum(
                df_out['available_bromine'],
                df_out['bromine_from_chlorine_limit']
            )
            df_out['chlorine_to_available_ratio'] = np.where(
                df_out['available_bromine'] > 0,
                df_out['chlorine_consumption'] / (df_out['available_bromine'] * STOICH_FACTOR),
                np.nan
            )

    if 'bittern_gpl' in df_out.columns and 'bittern_consumption' in df_out.columns:
        df_out['bittern_gpl_x_consumption'] = df_out['bittern_gpl'] * df_out['bittern_consumption']

    if 'chlorine_consumption' in df_out.columns and 'bittern_consumption' in df_out.columns:
        df_out['chlorine_to_bittern_ratio'] = np.where(
            df_out['bittern_consumption'] > 0,
            df_out['chlorine_consumption'] / df_out['bittern_consumption'],
            np.nan
        )

    return df_out
