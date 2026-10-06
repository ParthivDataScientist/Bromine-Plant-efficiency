import os
import re
import datetime
import logging
import pandas as pd
import numpy as np

logger = logging.getLogger("Bromine-Pipeline")

class PlantDataParser:
    """Parses stripping plant log Excel sheets and extracts time-series and summary data."""

    def __init__(self, file_path: str):
        self.file_path = file_path
        self.filename = os.path.basename(file_path)

    def parse(self):
        """Reads and extracts structured data from the Excel file.
        
        Returns:
        --------
        dict: Containing:
            - 'plant_id': str
            - 'date': str
            - 'shift': str
            - 'time_series': pd.DataFrame
            - 'summary': pd.DataFrame
        """
        df = pd.read_excel(self.file_path, header=None)
        if df.shape[0] < 8:
            raise ValueError(f"File has too few rows ({df.shape[0]}).")

        # 1. Parse Plant ID from folder path hierarchy
        parts = self.file_path.split(os.sep)
        plant_id = None

        # Primary check: Look for S-X or S-XX (e.g. S-3, S-10) in path components, checking closest parent first
        for p in reversed(parts):
            m = re.search(r'\b(S-\d+)\b', p, re.IGNORECASE)
            if m:
                plant_id = m.group(1).upper()
                break
            m2 = re.search(r'\b(S\d+)\b', p, re.IGNORECASE)
            if m2 and 'STRIPPING' not in p.upper():
                s_num = m2.group(1).upper().replace('S', '')
                plant_id = f"S-{s_num}"
                break

        # Fallback check: Look for 'PLANT' in folder names, ignoring project repository and system directories
        if not plant_id:
            for p in reversed(parts):
                p_up = p.upper()
                if 'PLANT' in p_up and not any(skip in p_up for skip in ['EFFICIENCY', 'STRIPPING', 'RAW', 'PROCESSED', 'DATA', 'SIGN-OFF']):
                    cand = re.sub(r'(?i)\s*plant\s*', '', p).strip()
                    if cand:
                        plant_id = cand.upper()
                        break

        if not plant_id:
            plant_id = "UNKNOWN"

        # 2. Parse Date and Shift
        date_val = None
        shift_val = None

        # Check cells in top rows for DATE: and SHIFT:
        for r in range(min(5, df.shape[0])):
            for c in range(df.shape[1]):
                cell_raw = df.iloc[r, c]
                if pd.isnull(cell_raw):
                    continue
                cell_str = str(cell_raw).strip()
                
                # Check for DATE: label or date value
                if not date_val and "DATE:" in cell_str.upper():
                    remainder = re.sub(r'(?i)DATE:\s*', '', cell_str).strip()
                    if remainder:
                        date_val = self._format_date(remainder)
                    if not date_val:
                        for offset in range(1, 4):
                            if c + offset < df.shape[1]:
                                cand = df.iloc[r, c + offset]
                                if pd.notnull(cand) and str(cand).strip():
                                    parsed_cand = self._format_date(cand)
                                    if parsed_cand:
                                        date_val = parsed_cand
                                        break
                
                # Check for SHIFT: label or shift value
                if not shift_val and "SHIFT:" in cell_str.upper():
                    remainder = re.sub(r'(?i)SHIFT:\s*', '', cell_str).strip()
                    m_sh = re.search(r'(?:Shift\s*)?(\d+)', remainder, re.IGNORECASE)
                    if m_sh and remainder != "":
                        shift_val = f"Shift {m_sh.group(1)}"
                    if not shift_val:
                        for offset in range(1, 4):
                            if c + offset < df.shape[1]:
                                cand = df.iloc[r, c + offset]
                                if pd.notnull(cand) and str(cand).strip():
                                    cand_str = str(cand).strip()
                                    m_cand = re.search(r'(?:Shift\s*)?(\d+)', cand_str, re.IGNORECASE)
                                    if m_cand:
                                        shift_val = f"Shift {m_cand.group(1)}"
                                        break

        # Fallback date parsing from filename/path
        if not date_val:
            date_val = self._format_date(None)

        # Fallback shift parsing: prioritize filename then closest parent folders
        if not shift_val or not re.search(r'Shift\s*\d+', shift_val, re.IGNORECASE):
            match = re.search(r'Shift\s*(\d+)', self.filename, re.IGNORECASE)
            if match:
                shift_val = f"Shift {match.group(1)}"
            else:
                for p in reversed(parts):
                    m = re.search(r'\bShift\s*(\d+)\b', p, re.IGNORECASE)
                    if m:
                        shift_val = f"Shift {m.group(1)}"
                        break
            if not shift_val:
                shift_val = "Unknown Shift"

        if not date_val:
            raise ValueError(f"Could not parse date from cells or filename for {self.filename}.")

        # 2b. Parse Bittern GPL, Supervisor, and Operator from top rows
        bittern_gpl_val = None
        supervisor_val = None
        operator_val = None

        for r in range(min(8, df.shape[0])):
            for c in range(df.shape[1]):
                val_str = str(df.iloc[r, c]).strip().lower()
                if "bittern gpl" in val_str:
                    for offset in range(1, 5):
                        if c + offset < df.shape[1]:
                            raw_val = df.iloc[r, c + offset]
                            cleaned = self._clean_float(raw_val)
                            if cleaned is not None:
                                bittern_gpl_val = cleaned
                                break
                elif "supervisor" in val_str:
                    for offset in range(1, 5):
                        if c + offset < df.shape[1]:
                            raw_val = df.iloc[r, c + offset]
                            if pd.notnull(raw_val) and str(raw_val).strip() != "":
                                supervisor_val = str(raw_val).strip()
                                break
                elif "operator" in val_str:
                    for offset in range(1, 5):
                        if c + offset < df.shape[1]:
                            raw_val = df.iloc[r, c + offset]
                            if pd.notnull(raw_val) and str(raw_val).strip() != "":
                                operator_val = str(raw_val).strip()
                                break

        # 3. Dynamic Column Header Mapping
        mapped_cols = self._map_headers(df)

        # 4. Extract High-Frequency Time-Series Logs
        time_series_rows = []
        summary_start_idx = df.shape[0]

        for idx in range(8, df.shape[0]):
            val = str(df.iloc[idx, 0]).strip()
            # End of log indicators
            if val == 'nan' or 'REMARKS' in val or '::' in val or val == '':
                summary_start_idx = idx
                break

            time_str = self._format_time(df.iloc[idx, 0])
            if not time_str:
                continue

            row_record = {
                'plant_id': plant_id,
                'date': date_val,
                'shift': shift_val,
                'time': time_str
            }

            for col_name, col_idx in mapped_cols.items():
                if col_name == 'time':
                    continue
                row_record[col_name] = self._clean_float(df.iloc[idx, col_idx])

            time_series_rows.append(row_record)

        df_ts = pd.DataFrame(time_series_rows)

        # 5. Extract Shift Summary & Material Consumption
        summary_record = {
            'plant_id': plant_id,
            'date': date_val,
            'shift': shift_val,
            'bittern_gpl': bittern_gpl_val,
            'supervisor': supervisor_val,
            'operator': operator_val,
            'available_bromine': None,
            'effluent_loss': None,
            'hpl_base_br2_kg': None,
            'bittern_consumption': None,
            'chlorine_consumption': None,
            'so2_consumption': None,
            'sulphur_consumption': None,
            'process_water_consumption': None,
            'wash_water_consumption': None,
            'so2_water_consumption': None,
            'acid_consumption': None,
            'hpl_outlet_consumption': None
        }

        for idx in range(summary_start_idx, df.shape[0]):
            row = df.iloc[idx]

            # Dynamic column scan for Available Bromine, Effluent Loss, and HPL Base BR2
            for c in range(df.shape[1]):
                cell_val = str(row[c]).strip().lower() if pd.notnull(row[c]) else ""
                if not cell_val:
                    continue

                if 'available' in cell_val and ('br' in cell_val or 'bromine' in cell_val):
                    for offset in range(1, 5):
                        if c + offset < df.shape[1]:
                            cleaned = self._clean_float(row[c + offset])
                            if cleaned is not None:
                                summary_record['available_bromine'] = cleaned
                                break
                elif ('effluent' in cell_val or 'enfluent' in cell_val) and 'loss' in cell_val:
                    for offset in range(1, 5):
                        if c + offset < df.shape[1]:
                            cleaned = self._clean_float(row[c + offset])
                            if cleaned is not None:
                                summary_record['effluent_loss'] = cleaned
                                break
                elif 'hpl base' in cell_val:
                    for offset in range(1, 5):
                        if c + offset < df.shape[1]:
                            cleaned = self._clean_float(row[c + offset])
                            if cleaned is not None:
                                summary_record['hpl_base_br2_kg'] = cleaned
                                break

            # Raw material consumptions (scanning column 0 and row cells)
            c0_val = str(row[0]).strip().lower() if pd.notnull(row[0]) else ""
            if c0_val == 'bittern':
                summary_record['bittern_consumption'] = self._clean_float(row[4]) if df.shape[1] > 4 else None
            elif c0_val == 'chlorine':
                summary_record['chlorine_consumption'] = self._clean_float(row[4]) if df.shape[1] > 4 else None
            elif 'so2 tonner' in c0_val or c0_val == 'so2':
                summary_record['so2_consumption'] = self._clean_float(row[4]) if df.shape[1] > 4 else None
            elif 'sulphur' in c0_val or 'sulpher' in c0_val:
                summary_record['sulphur_consumption'] = self._clean_float(row[4]) if df.shape[1] > 4 else None
            elif 'process water' in c0_val:
                summary_record['process_water_consumption'] = self._clean_float(row[4]) if df.shape[1] > 4 else None
            elif 'wash water' in c0_val:
                summary_record['wash_water_consumption'] = self._clean_float(row[4]) if df.shape[1] > 4 else None
            elif 'so2 water' in c0_val:
                summary_record['so2_water_consumption'] = self._clean_float(row[4]) if df.shape[1] > 4 else None
            elif c0_val == 'acid':
                summary_record['acid_consumption'] = self._clean_float(row[4]) if df.shape[1] > 4 else None
            elif 'hpl outlet' in c0_val:
                summary_record['hpl_outlet_consumption'] = self._clean_float(row[4]) if df.shape[1] > 4 else None

        # Fallback calculation if available_bromine was missing in sheet: Available Bromine = Bittern Consumption * Bittern GPL
        if (summary_record['available_bromine'] is None or summary_record['available_bromine'] == 0) and summary_record['bittern_consumption'] and summary_record['bittern_gpl']:
            summary_record['available_bromine'] = round(summary_record['bittern_consumption'] * summary_record['bittern_gpl'], 2)

        df_sum = pd.DataFrame([summary_record])

        return {
            'plant_id': plant_id,
            'date': date_val,
            'shift': shift_val,
            'time_series': df_ts,
            'summary': df_sum
        }

    def _map_headers(self, df: pd.DataFrame) -> dict:
        """Determines the column mapping dynamically by parsing the 3-row headers."""
        h5 = df.iloc[5]
        h6 = df.iloc[6]
        h7 = df.iloc[7]
        
        # Forward fill Category headers (Row 5)
        h5_ff = h5.ffill()
        
        # Forward fill Subcategory headers (Row 6) grouped by Category
        h6_ff = h6.copy()
        for val in h5_ff.unique():
            if pd.notnull(val):
                mask = (h5_ff == val)
                h6_ff[mask] = h6_ff[mask].ffill()

        mapped_cols = {}
        for col in range(df.shape[1]):
            r5_raw = str(h5.iloc[col]).lower().strip() if pd.notnull(h5.iloc[col]) else ""
            r5 = str(h5_ff.iloc[col]).lower().strip() if pd.notnull(h5_ff.iloc[col]) else ""
            r6 = str(h6_ff.iloc[col]).lower().strip() if pd.notnull(h6_ff.iloc[col]) else ""
            r7 = str(h7.iloc[col]).lower().strip() if pd.notnull(h7.iloc[col]) else ""
            
            if r5 == 'time':
                mapped_cols['time'] = col
            elif 'bittern' in r5:
                if 'flow' in r6:
                    mapped_cols['bittern_flow'] = col
                elif 'pres' in r6:
                    mapped_cols['bittern_pres'] = col
                elif 'temp' in r6:
                    mapped_cols['bittern_temp'] = col
                elif 'pump' in r6:
                    mapped_cols['bittern_pump_rpm'] = col
                elif 'current' in r6:
                    mapped_cols['bittern_pump_current'] = col
            elif 'chlorine' in r5:
                if 'flow' in r6:
                    mapped_cols['chlorine_flow'] = col
                elif 'pres' in r6:
                    mapped_cols['chlorine_pres'] = col
            elif 'water' in r5:
                if 'flow' in r6:
                    mapped_cols['water_flow'] = col
                elif 'pres' in r6:
                    mapped_cols['water_pres'] = col
            elif 'so2' in r5:
                if 'flow' in r6:
                    mapped_cols['so2_flow'] = col
                elif 'pres' in r6:
                    mapped_cols['so2_pres'] = col
            elif 'sulph' in r5:
                if 'flow' in r6:
                    mapped_cols['sulphur_flow'] = col
            elif 'circulation pressure' in r5:
                if 'ab-1' in r6:
                    if 'top' in r7:
                        mapped_cols['circulation_pressure_ab1_top'] = col
                    elif 'mid' in r7:
                        mapped_cols['circulation_pressure_ab1_mid'] = col
                    elif 'bot' in r7:
                        mapped_cols['circulation_pressure_ab1_botm'] = col
                elif 'ab-2' in r6:
                    if 'top' in r7:
                        mapped_cols['circulation_pressure_ab2_top'] = col
                    elif 'mid' in r7:
                        mapped_cols['circulation_pressure_ab2_mid'] = col
                    elif 'bot' in r7:
                        mapped_cols['circulation_pressure_ab2_botm'] = col
            elif ('ph-1' in r5_raw or 'ph 1' in r5_raw or 'ph-1' in r5) and 'ph_1' not in mapped_cols:
                mapped_cols['ph_1'] = col
            elif ('ph-2' in r5_raw or 'ph 2' in r5_raw or 'ph-2' in r5) and 'ph_2' not in mapped_cols:
                mapped_cols['ph_2'] = col
            elif ('air pressure' in r5_raw or 'air pressure' in r5) and 'air_pressure' not in mapped_cols:
                mapped_cols['air_pressure'] = col
            elif ('vibration' in r5_raw or 'vibration' in r5) and 'vibration_indicator' not in mapped_cols:
                mapped_cols['vibration_indicator'] = col
            elif 'manometer' in r5:
                if 'suction' in r6:
                    mapped_cols['manometer_suction_pressure'] = col
                elif 'discharge' in r6:
                    mapped_cols['manometer_discharge_pressure'] = col
                elif 'ducting' in r6:
                    mapped_cols['manometer_ducting_pressure'] = col
            elif 'acid' in r5:
                if 'flow' in r6:
                    mapped_cols['acid_flow'] = col
            elif 'blower' in r5:
                if 'current' in r6:
                    mapped_cols['blower_current'] = col
                else:
                    mapped_cols['blower_rpm'] = col
            elif ('ph-3' in r5_raw or 'ph 3' in r5_raw or 'ph3' in r5_raw or 'ph-3' in r5 or 'ph 3' in r5) and 'ph_3' not in mapped_cols:
                mapped_cols['ph_3'] = col
                
        return mapped_cols

    def _clean_float(self, val):
        if pd.isnull(val):
            return None
        if isinstance(val, str):
            val = val.strip().replace(',', '')
            if val == '' or val.lower() == 'nan' or val == '-':
                return None
        try:
            return float(val)
        except:
            return None

    def _format_date(self, val) -> str:
        if pd.notnull(val):
            try:
                if isinstance(val, (datetime.datetime, datetime.date)):
                    return val.strftime('%Y-%m-%d')
                dt = pd.to_datetime(str(val).replace('DATE:', '').strip())
                return dt.strftime('%Y-%m-%d')
            except:
                pass
        
        # Path fallback parsing
        match = re.search(r'(\d+)_(\d+)_(\d+)_Shift', self.filename, re.IGNORECASE)
        if match:
            try:
                p1, p2, p3 = int(match.group(1)), int(match.group(2)), int(match.group(3))
                # Standardize Month based on directory cues if available
                parts = self.file_path.split(os.sep)
                month_map = {
                    'JAN': '01', 'FEB': '02', 'MAR': '03', 'APR': '04',
                    'MAY': '05', 'JUN': '06', 'JUL': '07', 'AUG': '08',
                    'SEP': '09', 'OCT': '10', 'NOV': '11', 'DEC': '12'
                }
                month_folder = ""
                for p in parts:
                    p_up = p.upper()
                    for m_name, m_num in month_map.items():
                        if m_name in p_up:
                            month_folder = m_num
                            break
                    if month_folder:
                        break
                
                if month_folder:
                    return f"{p3}-{month_folder}-{p2:02d}"
                else:
                    return f"{p3}-{p1:02d}-{p2:02d}"
            except Exception as e:
                logger.warning(f"Fallback date parsing failed for {self.filename}: {e}")
        return None

    def _format_time(self, val) -> str:
        if pd.isnull(val):
            return None
        if isinstance(val, datetime.time):
            return val.strftime('%H:%M:%S')
        if isinstance(val, (datetime.datetime, pd.Timestamp)):
            return val.strftime('%H:%M:%S')
        
        val_str = str(val).strip()
        if re.match(r'^\d{2}:\d{2}:\d{2}$', val_str):
            return val_str
        elif re.match(r'^\d{2}:\d{2}$', val_str):
            return val_str + ":00"
            
        try:
            f_val = float(val)
            if 0 <= f_val <= 1:
                total_seconds = int(f_val * 86400)
                h = total_seconds // 3600
                m = (total_seconds % 3600) // 60
                s = total_seconds % 60
                return f"{h:02d}:{m:02d}:{s:02d}"
        except:
            pass
        return val_str
