"""
chemistry.py — Centralized Stoichiometry, Unit Conversion, and Reaction Limits for Bromine Production
Strict physical and chemical constants:
  Br2 Molecular Weight = 159.808 g/mol
  Cl2 Molecular Weight = 70.906 g/mol
  Stoichiometric Conversion Cl2 -> Br2 = 159.808 / 70.906 = 2.2538008
  Reaction: Cl2 + 2 Br- -> Br2 + 2 Cl-
"""

import numpy as np

# Physical Chemistry Constants
MW_BR2 = 159.808  # g/mol
MW_CL2 = 70.906   # g/mol
STOICH_CL2_TO_BR2 = MW_BR2 / MW_CL2  # ~2.2538 kg Br2 per kg Cl2

def safe_float(val, default=0.0, decimals=4):
    """Ensures JSON-compliant float output without NaN or Inf."""
    try:
        if val is None:
            return default
        f = float(val)
        if np.isnan(f) or np.isinf(f):
            return default
        return round(f, decimals)
    except Exception:
        return default

def calculate_available_bromine(bittern_m3, bittern_gpl):
    """
    Calculates theoretical bromine available from bittern feed:
    Bittern (m3) * 1000 (L/m3) * GPL (g/L) / 1000 (g/kg) = Bittern (m3) * GPL (g/L) = kg Br2 equivalent.
    """
    if bittern_m3 is None or bittern_gpl is None:
        return 0.0
    return safe_float(float(bittern_m3) * float(bittern_gpl), 0.0)

def calculate_chlorine_stoichiometric_limit(chlorine_kg):
    """
    Calculates maximum theoretical Br2 yield possible from consumed chlorine mass:
    kg Cl2 * (MW Br2 / MW Cl2) = kg Cl2 * 2.2538
    """
    if chlorine_kg is None:
        return 0.0
    return safe_float(float(chlorine_kg) * STOICH_CL2_TO_BR2, 0.0)

def calculate_theoretical_chemical_max(available_br2, br2_from_cl2):
    """
    Theoretical production upper limit is the minimum of feed available Br and stoichiometric Cl2 limit:
    Theoretical Max = MIN(Available Br2, Br2 from Cl2)
    """
    av = safe_float(available_br2, 0.0)
    cl = safe_float(br2_from_cl2, 0.0)
    if av <= 0:
        return cl
    if cl <= 0:
        return av
    return min(av, cl)

def calculate_mass_balance_components(available_br2, produced_br2, effluent_br2):
    """
    Computes mass balance components:
      Bromine Input = Available Bromine
      Produced Bromine = HPL Recorded Production
      Effluent Bromine = Effluent Loss
      Unaccounted = Available - Produced - Effluent
      Closure % = ((Produced + Effluent) / Available) * 100
      Recovery % = (Produced / Available) * 100
      Effluent % = (Effluent / Available) * 100
      Unaccounted % = (Unaccounted / Available) * 100
    """
    av = safe_float(available_br2, 0.0)
    pr = safe_float(produced_br2, 0.0)
    ef = safe_float(effluent_br2, 0.0)
    
    unaccounted = av - pr - ef
    
    if av > 0:
        closure_pct = ((pr + ef) / av) * 100.0
        recovery_pct = (pr / av) * 100.0
        effluent_pct = (ef / av) * 100.0
        unaccounted_pct = (unaccounted / av) * 100.0
    else:
        closure_pct = 0.0
        recovery_pct = 0.0
        effluent_pct = 0.0
        unaccounted_pct = 0.0
        
    # Closure status classification
    # Good: 90% <= Closure <= 110%
    # Under-closed: < 90% (Process holdup / unmeasured loss)
    # Over-closed: > 110% (Inventory carryover from previous shift)
    if av <= 0 or pr < 0:
        closure_status = 'INVALID_DATA'
    elif 90.0 <= closure_pct <= 110.0:
        closure_status = 'GOOD_CLOSURE'
    elif closure_pct < 90.0:
        closure_status = 'UNDER_CLOSED'
    else:
        closure_status = 'OVER_CLOSED'
        
    return {
        "available_br2": av,
        "produced_br2": pr,
        "effluent_br2": ef,
        "unaccounted_br2": safe_float(unaccounted, 0.0),
        "closure_pct": safe_float(closure_pct, 0.0, 2),
        "recovery_pct": safe_float(recovery_pct, 0.0, 2),
        "effluent_loss_pct": safe_float(effluent_pct, 0.0, 2),
        "unaccounted_loss_pct": safe_float(unaccounted_pct, 0.0, 2),
        "closure_status": closure_status
    }
