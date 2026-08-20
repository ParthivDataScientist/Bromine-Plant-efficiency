"""
weather_service.py — Real historical weather integration for Bromine plants.
Fetches and caches real hourly ambient temperature and relative humidity
from the Open-Meteo Historical Weather Archive (ERA5 reanalysis)
for Khavda/Dhordo, Kutch, Gujarat (23.85° N, 69.73° E).
"""

import os
import json
import time
import requests
from datetime import datetime, timedelta
from typing import Dict, Tuple, Any

# Plant coordinates: Khavda / Dhordo, Kutch, Gujarat, India
LATITUDE = 23.8500
LONGITUDE = 69.7300
TIMEZONE = "Asia/Kolkata"

CACHE_FILE = os.path.join(os.path.dirname(__file__), "weather_cache.json")

def load_weather_cache() -> Dict[str, Any]:
    if os.path.exists(CACHE_FILE):
        try:
            with open(CACHE_FILE, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            return {}
    return {}

def save_weather_cache(cache: Dict[str, Any]):
    try:
        with open(CACHE_FILE, "w", encoding="utf-8") as f:
            json.dump(cache, f, indent=2)
    except Exception as e:
        print(f"Warning: Failed to save weather cache: {e}")

def fetch_historical_weather_range(start_date: str, end_date: str) -> Dict[str, Any]:
    """
    Fetches real historical hourly temperature and humidity from Open-Meteo Archive API.
    Splits requests into chunks of max 90 days to respect rate limits.
    """
    cache = load_weather_cache()
    
    # Check what dates we already have
    s_dt = datetime.strptime(start_date, "%Y-%m-%d")
    e_dt = datetime.strptime(end_date, "%Y-%m-%d")
    
    missing_start = None
    missing_end = None
    curr = s_dt
    
    # We chunk by 60 days
    chunk_start = s_dt
    while chunk_start <= e_dt:
        chunk_end = min(chunk_start + timedelta(days=60), e_dt)
        c_s_str = chunk_start.strftime("%Y-%m-%d")
        c_e_str = chunk_end.strftime("%Y-%m-%d")
        
        # Check if all dates in this chunk are in cache
        need_fetch = False
        check_dt = chunk_start
        while check_dt <= chunk_end:
            if check_dt.strftime("%Y-%m-%d") not in cache:
                need_fetch = True
                break
            check_dt += timedelta(days=1)
            
        if need_fetch:
            url = (
                f"https://archive-api.open-meteo.com/v1/archive?"
                f"latitude={LATITUDE}&longitude={LONGITUDE}&"
                f"start_date={c_s_str}&end_date={c_e_str}&"
                f"hourly=temperature_2m,relative_humidity_2m&"
                f"timezone=Asia%2FKolkata"
            )
            print(f"  [WEATHER API] Fetching real historical weather for {c_s_str} to {c_e_str}...")
            try:
                resp = requests.get(url, timeout=20)
                if resp.status_code == 200:
                    data = resp.json()
                    hourly = data.get("hourly", {})
                    times = hourly.get("time", [])
                    temps = hourly.get("temperature_2m", [])
                    humids = hourly.get("relative_humidity_2m", [])
                    
                    # Group by date
                    for t_str, temp, hum in zip(times, temps, humids):
                        d_str, h_str = t_str.split("T")
                        hour_int = int(h_str.split(":")[0])
                        if d_str not in cache:
                            cache[d_str] = {}
                        cache[d_str][str(hour_int)] = {
                            "temp": temp,
                            "humidity": hum
                        }
                    save_weather_cache(cache)
                    time.sleep(0.5) # gentle pacing
                else:
                    print(f"  [WEATHER API WARNING] Status {resp.status_code}: {resp.text[:200]}")
            except Exception as e:
                print(f"  [WEATHER API ERROR] Failed to fetch weather for {c_s_str}..{c_e_str}: {e}")
                
        chunk_start = chunk_end + timedelta(days=1)
        
    return cache

def get_shift_weather(date_str: str, shift_name: str, cache: Dict[str, Any]) -> Dict[str, Any]:
    """
    Maps hourly temperature and humidity to shift operational hours:
    Shift 1 (Day):   07:00 to 15:00 (Hours 7..14)
    Shift 2 (Eve):   15:00 to 23:00 (Hours 15..22)
    Shift 3 (Night): 23:00 to 07:00 (Hour 23 of date, Hours 0..6 of date+1)
    """
    shift_clean = str(shift_name).lower().replace(" ", "")
    
    date_dt = datetime.strptime(date_str, "%Y-%m-%d")
    next_date_str = (date_dt + timedelta(days=1)).strftime("%Y-%m-%d")
    
    hours_to_avg = []
    if "shift1" in shift_clean:
        for h in range(7, 15):
            hours_to_avg.append((date_str, str(h)))
    elif "shift2" in shift_clean:
        for h in range(15, 23):
            hours_to_avg.append((date_str, str(h)))
    elif "shift3" in shift_clean:
        hours_to_avg.append((date_str, "23"))
        for h in range(0, 7):
            hours_to_avg.append((next_date_str, str(h)))
    else:
        # default full day average
        for h in range(0, 24):
            hours_to_avg.append((date_str, str(h)))
            
    temps = []
    humids = []
    for d, h in hours_to_avg:
        if d in cache and h in cache[d]:
            t_val = cache[d][h].get("temp")
            h_val = cache[d][h].get("humidity")
            if t_val is not None:
                temps.append(float(t_val))
            if h_val is not None:
                humids.append(float(h_val))
                
    if temps and humids:
        return {
            "ambient_temperature": round(sum(temps) / len(temps), 2),
            "ambient_humidity": round(sum(humids) / len(humids), 2),
            "weather_source": "Open-Meteo ERA5 Historical Archive",
            "weather_status": "AVAILABLE"
        }
    else:
        return {
            "ambient_temperature": None,
            "ambient_humidity": None,
            "weather_source": "Open-Meteo ERA5 Historical Archive",
            "weather_status": "MISSING"
        }
