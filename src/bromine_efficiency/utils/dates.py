"""
Time, shift, and calendar date parsing utilities tailored for 3-shift industrial plant operations.
"""

from datetime import datetime, date, time
from typing import Tuple, Optional

def parse_shift_time(time_val) -> Optional[time]:
    """Safely converts diverse string/datetime time representations into a Python time object."""
    if time_val is None:
        return None
    if isinstance(time_val, time):
        return time_val
    if isinstance(time_val, datetime):
        return time_val.time()
    
    time_str = str(time_val).strip()
    for fmt in ("%H:%M:%S", "%H:%M", "%I:%M %p", "%I:%M:%S %p"):
        try:
            return datetime.strptime(time_str, fmt).time()
        except ValueError:
            continue
    return None

def determine_shift(hour: int) -> Tuple[str, int]:
    """
    Assigns standard 8-hour industrial plant shift based on hour of day:
      - Shift 1 (Day):     08:00 - 15:59
      - Shift 2 (Evening): 16:00 - 23:59
      - Shift 3 (Night):   00:00 - 07:59
    """
    if 8 <= hour < 16:
        return "Shift 1", 1
    elif 16 <= hour < 24:
        return "Shift 2", 2
    else:
        return "Shift 3", 3

def get_operational_season(month: int) -> str:
    """
    Maps calendar month to Western India salt pan and bromine operating season:
      - Summer:  March (3) to June (6) - Peak solar evaporation, high GPL, hot ambient.
      - Monsoon: July (7) to October (10) - Dilution events, lower feed GPL.
      - Winter:  November (11) to February (2) - Optimal cool absorption equilibrium.
    """
    if 3 <= month <= 6:
        return "Summer"
    elif 7 <= month <= 10:
        return "Monsoon"
    else:
        return "Winter"
