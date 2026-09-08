"""
mass_balance_routes.py — FastAPI Router for Phase 3.2 Mass Balance & Production Validation
Exposes endpoints for schema discovery, shift-wise mass balance, flow tracing, carryover audits,
production trends, time alignment, and target evaluations.
"""

from typing import Optional, List, Dict, Any
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel
import pandas as pd
from sqlalchemy import text

try:
    from app.database import engine
    from app.mass_balance.schema_discovery import discover_database_schemas
    from app.mass_balance.engine import (
        build_mass_balance_dataset,
        get_mass_balance_summary,
        query_shift_mass_balance,
        get_shift_detail_flow
    )
    from app.mass_balance.time_alignment import get_time_alignment_analysis
    from app.mass_balance.target_experiments import evaluate_target_quality
    from app.mass_balance.chemistry import safe_float
except ImportError:
    from backend.app.database import engine
    from backend.app.mass_balance.schema_discovery import discover_database_schemas
    from backend.app.mass_balance.engine import (
        build_mass_balance_dataset,
        get_mass_balance_summary,
        query_shift_mass_balance,
        get_shift_detail_flow
    )
    from backend.app.mass_balance.time_alignment import get_time_alignment_analysis
    from backend.app.mass_balance.target_experiments import evaluate_target_quality
    from backend.app.mass_balance.chemistry import safe_float

router = APIRouter(prefix="/api/mass-balance", tags=["mass-balance"])

@router.get("/discovery")
def get_discovery_report():
    """Returns database schema inspection and chemistry feasibility report."""
    try:
        return discover_database_schemas()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/summary")
def get_summary():
    """Returns high level summary KPIs and closure counts."""
    try:
        return get_mass_balance_summary()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/shifts")
def get_shifts(
    plant_id: Optional[str] = Query(None),
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None),
    shift: Optional[str] = Query(None),
    closure_status: Optional[str] = Query(None),
    high_recovery_only: bool = Query(False),
    regime: Optional[str] = Query(None),
    limit: int = Query(50, le=500),
    offset: int = Query(0, ge=0)
):
    """Returns paginated shift mass balance records with filtering."""
    try:
        return query_shift_mass_balance(
            plant_id=plant_id,
            date_from=date_from,
            date_to=date_to,
            shift=shift,
            closure_status=closure_status,
            high_recovery_only=high_recovery_only,
            regime=regime,
            limit=limit,
            offset=offset
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/shift/{plant_id}/{date}/{shift}")
def get_shift_detail(plant_id: str, date: str, shift: str):
    """Returns full traceable flow and 3-shift carryover context for a specific shift."""
    try:
        res = get_shift_detail_flow(plant_id, date, shift)
        if res.get("status") == "error":
            raise HTTPException(status_code=404, detail=res.get("message"))
        return res
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/time-alignment")
def get_time_alignment():
    """Returns time alignment scenarios and carryover triplet analysis."""
    try:
        return get_time_alignment_analysis()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/target-evaluation")
def get_target_evaluation():
    """Returns multi-target evaluation comparing Targets A, B, C, D against baselines and ML."""
    try:
        return evaluate_target_quality()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/daily-production")
def get_daily_production(
    plant_id: Optional[str] = Query(None),
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None)
):
    """Returns aggregated daily bromine production trends."""
    try:
        where_clauses = ["`is_mass_balance_valid` = 1"]
        params = {}
        if plant_id and plant_id != "ALL":
            where_clauses.append("`plant_id` = :plant_id")
            params["plant_id"] = plant_id
        if date_from:
            where_clauses.append("`shift_date` >= :date_from")
            params["date_from"] = date_from
        if date_to:
            where_clauses.append("`shift_date` <= :date_to")
            params["date_to"] = date_to
            
        where_str = " AND ".join(where_clauses)
        
        sql = f"""
            SELECT 
                `shift_date`,
                SUM(`produced_bromine_recorded`) as total_produced_kg,
                SUM(`available_bromine_recorded`) as total_available_kg,
                AVG(`production_recovery_pct`) as avg_recovery_pct,
                COUNT(*) as shift_count
            FROM `bromine_mass_balance`
            WHERE {where_str}
            GROUP BY `shift_date`
            ORDER BY `shift_date` ASC
        """
        with engine.connect() as conn:
            df = pd.read_sql(text(sql), conn, params=params)
            
        daily_list = []
        for _, r in df.iterrows():
            daily_list.append({
                "date": str(r['shift_date']),
                "total_produced_kg": safe_float(r['total_produced_kg']),
                "total_available_kg": safe_float(r['total_available_kg']),
                "avg_recovery_pct": safe_float(r['avg_recovery_pct']),
                "shift_count": int(r['shift_count'])
            })
            
        return {
            "status": "success",
            "plant_id": plant_id or "ALL",
            "daily_trends": daily_list
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/produced-vs-available")
def get_produced_vs_available(
    plant_id: Optional[str] = Query(None),
    limit: int = Query(200, le=1000)
):
    """Returns shift points comparing Produced vs Available and Stoichiometric limits."""
    try:
        where_clauses = ["`is_mass_balance_valid` = 1"]
        params = {"limit": limit}
        if plant_id and plant_id != "ALL":
            where_clauses.append("`plant_id` = :plant_id")
            params["plant_id"] = plant_id
            
        where_str = " AND ".join(where_clauses)
        
        sql = f"""
            SELECT 
                `canonical_shift_id`, `plant_id`, `shift_date`, `shift`,
                `available_bromine_recorded` as available_br2,
                `produced_bromine_recorded` as produced_br2,
                `bromine_from_chlorine_limit` as cl2_limit_br2,
                `theoretical_chemical_max` as theo_max_br2,
                `production_recovery_pct` as recovery_pct,
                `is_high_recovery_anomaly`
            FROM `bromine_mass_balance`
            WHERE {where_str}
            ORDER BY `shift_date` DESC
            LIMIT :limit
        """
        with engine.connect() as conn:
            df = pd.read_sql(text(sql), conn, params=params)
            
        points = []
        for _, r in df.iterrows():
            points.append({
                "canonical_shift_id": r['canonical_shift_id'],
                "plant_id": r['plant_id'],
                "date": str(r['shift_date']),
                "shift": r['shift'],
                "available_br2": safe_float(r['available_br2']),
                "produced_br2": safe_float(r['produced_br2']),
                "cl2_limit_br2": safe_float(r['cl2_limit_br2']),
                "theo_max_br2": safe_float(r['theo_max_br2']),
                "recovery_pct": safe_float(r['recovery_pct']),
                "is_excess": bool(r['produced_br2'] > r['theo_max_br2'])
            })
            
        return {
            "status": "success",
            "points_count": len(points),
            "points": points
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/closure-trends")
def get_closure_trends(
    plant_id: Optional[str] = Query(None)
):
    """Returns monthly averages of Produced %, Effluent Loss %, and Unaccounted %."""
    try:
        where_clauses = ["`is_mass_balance_valid` = 1"]
        params = {}
        if plant_id and plant_id != "ALL":
            where_clauses.append("`plant_id` = :plant_id")
            params["plant_id"] = plant_id
            
        where_str = " AND ".join(where_clauses)
        
        sql = f"""
            SELECT 
                DATE_FORMAT(`shift_date`, '%Y-%m') as `year_month`,
                AVG(`production_recovery_pct`) as avg_produced_pct,
                AVG(`effluent_loss_pct`) as avg_effluent_pct,
                AVG(`unaccounted_loss_pct`) as avg_unaccounted_pct,
                AVG(`mass_balance_closure_pct`) as avg_closure_pct,
                COUNT(*) as shift_count
            FROM `bromine_mass_balance`
            WHERE {where_str}
            GROUP BY DATE_FORMAT(`shift_date`, '%Y-%m')
            ORDER BY `year_month` ASC
        """
        with engine.connect() as conn:
            df = pd.read_sql(text(sql), conn, params=params)
            
        monthly_trends = []
        for _, r in df.iterrows():
            monthly_trends.append({
                "year_month": str(r['year_month']),
                "produced_pct": safe_float(r['avg_produced_pct']),
                "effluent_pct": safe_float(r['avg_effluent_pct']),
                "unaccounted_pct": safe_float(r['avg_unaccounted_pct']),
                "closure_pct": safe_float(r['avg_closure_pct']),
                "shift_count": int(r['shift_count'])
            })
            
        return {
            "status": "success",
            "monthly_trends": monthly_trends
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/recalculate")
def recalculate_mass_balance():
    """Recomputes all mass balance calculations and syncs MySQL table."""
    try:
        res = build_mass_balance_dataset()
        return res
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
