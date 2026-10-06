"""
loaders.py — Ingestion loaders for industrial plant DCS Excel and CSV log files.
Extracts continuous 15-minute sensor time series and per-shift summary metrics.
"""

import os
import re
from datetime import datetime, date, time
from typing import Dict, Any, Optional, Tuple, List
import pandas as pd
import numpy as np

from bromine_efficiency.utils.logging import logger
from bromine_efficiency.utils.exceptions import DataValidationError

class DCSFileLoader:
    """Reads raw Excel (.xlsx/.xls) sheets and extracts normalized data records."""

    def __init__(self, file_path: str):
        self.file_path = file_path
        self.filename = os.path.basename(file_path)

    def load(self) -> Dict[str, Any]:
        """
        Parses the Excel file into plant_id, date, shift, time_series DataFrame, and summary dict.
        """
        if not os.path.exists(self.file_path):
            raise FileNotFoundError(f"Data file not found: {self.file_path}")

        try:
            df = pd.read_excel(self.file_path, header=None)
        except Exception as e:
            raise DataValidationError(f"Failed to open Excel file {self.filename}: {e}")

        if df.shape[0] < 8:
            raise DataValidationError(f"File {self.filename} has insufficient rows ({df.shape[0]}).")

        plant_id = self._extract_plant_id()
        date_val, shift_val = self._extract_date_and_shift(df)
        bittern_gpl, supervisor, operator = self._extract_header_metadata(df)
        mapped_cols = self._map_headers(df)

        df_ts = self._extract_time_series(df, plant_id, date_val, shift_val, mapped_cols)
        summary = self._extract_summary(df, plant_id, date_val, shift_val, bittern_gpl, supervisor, operator)

        return {
            "plant_id": plant_id,
            "date": date_val,
            "shift": shift_val,
            "time_series": df_ts,
            "summary": summary
        }

    def _extract_plant_id(self) -> str:
        parts = self.file_path.split(os.sep)
        for p in reversed(parts):
            m = re.search(r'\b(S-\d+)\b', p, re.IGNORECASE)
            if m:
                return m.group(1).upper()
            m2 = re.search(r'\b(S\d+)\b', p, re.IGNORECASE)
            if m2 and 'STRIPPING' not in p.upper():
                return f"S-{m2.group(1).upper().replace('S', '')}"
        return "S-3" # Standard fallback fleet unit

    def _extract_date_and_shift(self, df: pd.DataFrame) -> Tuple[str, str]:
        date_val = None
        shift_val = None

        for r in range(min(6, df.shape[0])):
            for c in range(df.shape[1]):
                cell_raw = df.iloc[r, c]
                if pd.isnull(cell_raw):
                    continue
                cell_str = str(cell_raw).strip()

                if not date_val and "DATE:" in cell_str.upper():
                    rem = re.sub(r'(?i)DATE:\s*', '', cell_str).strip()
                    if rem:
                        date_val = self._clean_date(rem)
                    if not date_val and c + 1 < df.shape[1]:
                        date_val = self._clean_date(df.iloc[r, c + 1])

                if not shift_val and "SHIFT:" in cell_str.upper():
                    rem = re.sub(r'(?i)SHIFT:\s*', '', cell_str).strip()
                    m = re.search(r'(?:Shift\s*)?(\d+)', rem, re.IGNORECASE)
                    if m:
                        shift_val = f"Shift {m.group(1)}"
                    elif c + 1 < df.shape[1]:
                        cand = str(df.iloc[r, c + 1]).strip()
                        m2 = re.search(r'(?:Shift\s*)?(\d+)', cand, re.IGNORECASE)
                        if m2:
                            shift_val = f"Shift {m2.group(1)}"

        # Fallback to filename
        if not date_val:
            date_val = self._clean_date(self.filename)
        if not shift_val:
            m_fn = re.search(r'Shift\s*(\d+)', self.filename, re.IGNORECASE)
            shift_val = f"Shift {m_fn.group(1)}" if m_fn else "Shift 1"

        return date_val or str(date.today()), shift_val

    def _clean_date(self, val) -> Optional[str]:
        if pd.isnull(val):
            return None
        if isinstance(val, (datetime, pd.Timestamp)):
            return val.strftime("%Y-%m-%d")
        if isinstance(val, date):
            return val.isoformat()

        s = str(val).strip()
        m = re.search(r'(\d{1,4}[-/\.]\d{1,2}[-/\.]\d{1,4})', s)
        if m:
            raw_dt = m.group(1).replace('/', '-').replace('.', '-')
            parts = raw_dt.split('-')
            if len(parts) == 3:
                try:
                    if len(parts[0]) == 4:
                        return f"{int(parts[0]):04d}-{int(parts[1]):02d}-{int(parts[2]):02d}"
                    elif len(parts[2]) == 4:
                        return f"{int(parts[2]):04d}-{int(parts[1]):02d}-{int(parts[0]):02d}"
                except Exception:
                    pass
        return None

    def _extract_header_metadata(self, df: pd.DataFrame) -> Tuple[Optional[float], Optional[str], Optional[str]]:
        bittern_gpl = None
        supervisor = None
        operator = None

        for r in range(min(8, df.shape[0])):
            for c in range(df.shape[1]):
                val_str = str(df.iloc[r, c]).strip().lower()
                if "bittern gpl" in val_str:
                    for off in range(1, 4):
                        if c + off < df.shape[1]:
                            bittern_gpl = self._clean_float(df.iloc[r, c + off])
                            if bittern_gpl:
                                break
                elif "supervisor" in val_str:
                    for off in range(1, 4):
                        if c + off < df.shape[1] and pd.notnull(df.iloc[r, c + off]):
                            supervisor = str(df.iloc[r, c + off]).strip()
                            break
                elif "operator" in val_str:
                    for off in range(1, 4):
                        if c + off < df.shape[1] and pd.notnull(df.iloc[r, c + off]):
                            operator = str(df.iloc[r, c + off]).strip()
                            break

        return bittern_gpl, supervisor, operator

    def _map_headers(self, df: pd.DataFrame) -> Dict[str, int]:
        """Scans row 7/8 to identify column index mapping."""
        mapping = {}
        target_patterns = {
            'bittern_flow': [r'bittern\s*flow', r'raw\s*bittern'],
            'chlorine_flow': [r'chlorine\s*flow', r'cl2\s*flow'],
            'water_flow': [r'water\s*flow', r'cooling\s*water'],
            'acid_flow': [r'acid\s*flow', r'h2so4\s*flow'],
            'so2_flow': [r'so2\s*flow'],
            'ph_1': [r'reaction\s*ph', r'ph\s*1', r'ph-1'],
            'ph_2': [r'stripped\s*ph', r'ph\s*2', r'ph-2'],
            'ph_3': [r'neutralizer\s*ph', r'ph\s*3', r'ph-3', r'ph3'],
            'blower_rpm': [r'blower\s*rpm', r'air\s*blower'],
            'vibration_indicator': [r'vibration', r'vib'],
            'bittern_temp': [r'bittern\s*temp', r'temp']
        }

        for r in range(5, min(9, df.shape[0])):
            for c in range(df.shape[1]):
                cell = str(df.iloc[r, c]).strip().lower()
                for target, regexes in target_patterns.items():
                    if target not in mapping:
                        for reg in regexes:
                            if re.search(reg, cell):
                                mapping[target] = c
                                break
        return mapping

    def _extract_time_series(self, df: pd.DataFrame, plant_id: str, dt: str, sh: str, cols: Dict[str, int]) -> pd.DataFrame:
        rows = []
        for idx in range(8, df.shape[0]):
            val = str(df.iloc[idx, 0]).strip()
            if val == 'nan' or 'REMARKS' in val or '::' in val or val == '':
                break
            time_str = self._format_time(df.iloc[idx, 0])
            if not time_str:
                continue

            rec = {
                'plant_id': plant_id,
                'date': dt,
                'shift': sh,
                'time': time_str
            }
            for col_name, col_idx in cols.items():
                rec[col_name] = self._clean_float(df.iloc[idx, col_idx])
            rows.append(rec)
        return pd.DataFrame(rows)

    def _extract_summary(self, df: pd.DataFrame, plant_id: str, dt: str, sh: str, gpl: Optional[float], sup: Optional[str], op: Optional[str]) -> Dict[str, Any]:
        rec = {
            'plant_id': plant_id,
            'date': dt,
            'shift': sh,
            'bittern_gpl': gpl,
            'supervisor': sup,
            'operator': op,
            'available_bromine': None,
            'hpl_base_br2_kg': None,
            'effluent_loss': None,
            'bittern_consumption': None,
            'chlorine_consumption': None,
            'acid_consumption': None,
            'so2_consumption': None
        }

        # Search bottom summary rows
        for r in range(max(0, df.shape[0] - 25), df.shape[0]):
            for c in range(df.shape[1] - 1):
                cell = str(df.iloc[r, c]).strip().lower()
                if "available bromine" in cell:
                    rec['available_bromine'] = self._clean_float(df.iloc[r, c + 1])
                elif "bromine packed" in cell or "production" in cell:
                    rec['hpl_base_br2_kg'] = self._clean_float(df.iloc[r, c + 1])
                elif "bittern consumption" in cell:
                    rec['bittern_consumption'] = self._clean_float(df.iloc[r, c + 1])
                elif "chlorine consumption" in cell:
                    rec['chlorine_consumption'] = self._clean_float(df.iloc[r, c + 1])
                elif "acid consumption" in cell:
                    rec['acid_consumption'] = self._clean_float(df.iloc[r, c + 1])
        return rec

    def _format_time(self, val) -> Optional[str]:
        if pd.isnull(val):
            return None
        if isinstance(val, time):
            return val.strftime("%H:%M:%S")
        if isinstance(val, (datetime, pd.Timestamp)):
            return val.strftime("%H:%M:%S")
        s = str(val).strip()
        m = re.search(r'(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?', s)
        if m:
            hh = int(m.group(1))
            mm = int(m.group(2))
            ss = int(m.group(3)) if m.group(3) else 0
            if 0 <= hh < 24 and 0 <= mm < 60:
                return f"{hh:02d}:{mm:02d}:{ss:02d}"
        return None

    def _clean_float(self, val) -> Optional[float]:
        if pd.isnull(val):
            return None
        if isinstance(val, (int, float)):
            return float(val) if not np.isnan(val) else None
        s = str(val).strip().replace(',', '')
        try:
            f = float(s)
            return f if not np.isnan(f) else None
        except ValueError:
            return None
