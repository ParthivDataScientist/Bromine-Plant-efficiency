"""
generate_it_deployment_spec_excel.py
Generates an enterprise IT Deployment & Infrastructure Specification Excel Workbook
for the Bromine Plant Efficiency Analytics Platform (v2.0).
"""

import os
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

OUTPUT_XLSX = r"d:\Parthiv\Bromine-Plant-efficiency\IT_Deployment_Requirements_Specification.xlsx"

def create_it_specification_excel():
    wb = openpyxl.Workbook()
    
    # Define Palette & Styles
    navy_header_fill = PatternFill(start_color="0F172A", end_color="0F172A", fill_type="solid")
    navy_header_font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
    
    section_fill = PatternFill(start_color="1E293B", end_color="1E293B", fill_type="solid")
    section_font = Font(name="Calibri", size=12, bold=True, color="FFFFFF")
    
    accent_blue_fill = PatternFill(start_color="E0F2FE", end_color="E0F2FE", fill_type="solid")
    accent_blue_font = Font(name="Calibri", size=10, bold=True, color="0369A1")
    
    alert_red_fill = PatternFill(start_color="FEE2E2", end_color="FEE2E2", fill_type="solid")
    alert_red_font = Font(name="Calibri", size=10, bold=True, color="991B1B")
    
    zebra_fill = PatternFill(start_color="F8FAFC", end_color="F8FAFC", fill_type="solid")
    
    regular_font = Font(name="Calibri", size=10, color="1E293B")
    bold_font = Font(name="Calibri", size=10, bold=True, color="0F172A")
    code_font = Font(name="Consolas", size=9.5, color="0369A1")
    
    thin_border_side = Side(style="thin", color="CBD5E1")
    cell_border = Border(left=thin_border_side, right=thin_border_side, top=thin_border_side, bottom=thin_border_side)
    
    align_left = Alignment(horizontal="left", vertical="center", wrap_text=True)
    align_center = Alignment(horizontal="center", vertical="center", wrap_text=True)
    align_right = Alignment(horizontal="right", vertical="center")

    def style_table(ws, start_row, end_row, start_col, end_col, is_zebra=True):
        for r in range(start_row, end_row + 1):
            for c in range(start_col, end_col + 1):
                cell = ws.cell(row=r, column=c)
                cell.border = cell_border
                if r == start_row:
                    cell.fill = navy_header_fill
                    cell.font = navy_header_font
                    cell.alignment = align_center
                else:
                    if is_zebra and (r % 2 == 0):
                        cell.fill = zebra_fill
                    if not cell.alignment.horizontal:
                        cell.alignment = align_left

    # =========================================================================
    # TAB 1: Hardware & Environment Sizing
    # =========================================================================
    ws1 = wb.active
    ws1.title = "1. Hardware & Sizing"
    ws1.views.sheetView[0].showGridLines = True
    
    # Title Block
    ws1.merge_cells("A1:F1")
    title_cell = ws1["A1"]
    title_cell.value = "BROMINE PLANT EFFICIENCY PLATFORM (v2.0) — IT DEPLOYMENT SPECIFICATION"
    title_cell.fill = section_fill
    title_cell.font = section_font
    title_cell.alignment = align_center
    ws1.row_dimensions[1].height = 28
    
    # Subtitle
    ws1.merge_cells("A2:F2")
    sub_cell = ws1["A2"]
    sub_cell.value = "Document Scope: Enterprise infrastructure, server hardware, OS sizing, and virtualization specifications for plant IT/DevOps."
    sub_cell.font = Font(name="Calibri", size=9.5, italic=True, color="475569")
    sub_cell.alignment = align_left
    ws1.row_dimensions[2].height = 18

    # Table 1: Server Sizing Matrix
    headers1 = ["Deployment Tier", "Target Role", "vCPU Cores", "RAM (GB)", "Storage (SSD/NVMe)", "Recommended Operating System"]
    for col_idx, h in enumerate(headers1, 1):
        ws1.cell(row=4, column=col_idx, value=h)
        
    sizing_rows = [
        ["Minimum / Lab POC", "Local test VM or developer workstation", "2 vCPUs (x86_64)", "4 GB", "20 GB SSD", "Ubuntu 22.04 LTS or Windows 10/11"],
        ["Staging / Validation", "Pre-production validation & pilot testing", "4 vCPUs (x86_64)", "8 GB", "50 GB SSD (1500 IOPS)", "Ubuntu 22.04 LTS or Windows Server 2022"],
        ["Production (Recommended)", "Fleet S-3 to S-10 Real-time analytics & API", "8 vCPUs (x86_64)", "16 GB", "100 GB NVMe (3000 IOPS)", "Ubuntu 22.04 / 24.04 LTS (Docker / Baremetal)"],
        ["High-Availability Clustered", "Dedicated DB Server + 2x App Gateway nodes", "4 vCPUs per node", "16 GB DB / 8 GB App", "200 GB RAID 10 NVMe", "Enterprise Linux (RHEL 8/9, Rocky Linux, Ubuntu)"]
    ]
    
    for r_idx, row in enumerate(sizing_rows, 5):
        for c_idx, val in enumerate(row, 1):
            ws1.cell(row=r_idx, column=c_idx, value=val)
    style_table(ws1, 4, 4 + len(sizing_rows), 1, len(headers1))

    # Notes & Sizing Rationale
    ws1.cell(row=10, column=1, value="Hardware Sizing Notes:").font = bold_font
    notes1 = [
        "1. CPU: Machine learning inference (Random Forest v2.0) requires multi-threading during Optuna Bayesian setpoint optimization (uses 4 concurrent worker threads).",
        "2. Memory (RAM): In-memory model caching holds the 3 MB model weights; feature engineering buffers 3-hour moving windows for all plants (~250 MB working memory).",
        "3. Disk Storage: Historical raw 15-minute telemetry logs accumulate ~5 MB/month across Fleet S-3 to S-10. 50-100 GB SSD provides 10+ years of retention.",
        "4. Virtualization Compatibility: Fully supported on VMware ESXi 7.0+, Proxmox VE, Microsoft Hyper-V 2019+, or AWS/Azure/GCP VMs."
    ]
    for n_idx, n in enumerate(notes1, 11):
        ws1.merge_cells(f"A{n_idx}:F{n_idx}")
        ws1[f"A{n_idx}"].value = n
        ws1[f"A{n_idx}"].font = regular_font

    # =========================================================================
    # TAB 2: Software Stack & Runtimes
    # =========================================================================
    ws2 = wb.create_sheet(title="2. Software Stack")
    ws2.views.sheetView[0].showGridLines = True
    
    ws2.merge_cells("A1:F1")
    ws2["A1"].value = "SOFTWARE COMPONENT & RUNTIME DEPENDENCY SPECIFICATIONS"
    ws2["A1"].fill = section_fill
    ws2["A1"].font = section_font
    ws2["A1"].alignment = align_center
    ws2.row_dimensions[1].height = 28
    
    headers2 = ["Architecture Layer", "Component / Framework", "Version Required", "License Type", "Package / Artifact Name", "Role & Function in Application"]
    for col_idx, h in enumerate(headers2, 1):
        ws2.cell(row=3, column=col_idx, value=h)
        
    stack_rows = [
        ["Frontend UI", "React.js", "18.2.0+", "MIT", "react, react-dom", "Single Page Application user interface for operators"],
        ["Frontend Build Tool", "Vite", "4.5.0+ / 5.x", "MIT", "vite", "Modern frontend bundler & asset compiler (builds to frontend/dist)"],
        ["Frontend Styling", "TailwindCSS", "3.3.0+", "MIT", "tailwindcss, postcss, autoprefixer", "Responsive CSS styling, color tokens, and industrial design"],
        ["Frontend Visualization", "Recharts & Chart.js", "Recharts 2.x, Chart.js 4.x", "MIT", "recharts, chart.js, react-chartjs-2", "Time-series graphs, scatter plots, correlation matrices, KPI gauges"],
        ["Backend Web Gateway", "FastAPI", "0.100.0+", "MIT", "fastapi", "High-throughput asynchronous REST API server for predictions & telemetry"],
        ["ASGI HTTP Server", "Uvicorn", "0.22.0+", "BSD-3", "uvicorn[standard]", "Lightning-fast production ASGI web server (supports multiple workers)"],
        ["Data Schema & Validation", "Pydantic", "2.0.0+ (V2)", "MIT", "pydantic, pydantic-settings", "Strict runtime request/response schema parsing and type validation"],
        ["Database ORM / Driver", "SQLAlchemy & PyMySQL", "SQLAlchemy 2.0+, PyMySQL 1.1+", "MIT", "sqlalchemy, pymysql", "Connection pooling, health pre-pinging, and MySQL 8.0 query abstraction"],
        ["Machine Learning Engine", "Scikit-Learn", "1.3.0+", "BSD-3", "scikit-learn", "Primary Random Forest Regressor v2.0 digital twin model pipeline"],
        ["Model Serialization", "Joblib", "1.3.0+", "BSD-3", "joblib", "High-performance numpy-optimized model persistence & memory loading"],
        ["Prescriptive Optimization", "Optuna", "3.3.0+", "MIT", "optuna", "Bayesian Optimization (TPE Sampler) for safe DCS setpoint exploration"],
        ["Explainable AI", "SHAP", "0.42.0+", "MIT", "shap", "TreeSHAP game-theoretic feature contribution calculation for operators"],
        ["Data Manipulation", "Pandas & NumPy", "Pandas 2.0+, NumPy 1.24+", "BSD-3", "pandas, numpy", "15-minute telemetry time-series rolling aggregations & interpolation"],
        ["Excel Ingestion Engine", "OpenPyXL & Xlrd", "OpenPyXL 3.1+, Xlrd 2.0+", "MIT / BSD", "openpyxl, xlrd", "Automated parsing of historical 15-minute DCS shift logs"],
        ["Database Server", "MySQL or MariaDB", "MySQL 8.0+ / MariaDB 10.6+", "GPL v2 / LGPL", "mysqld", "Primary relational store for raw telemetry, shifts, and audit logs"]
    ]
    
    for r_idx, row in enumerate(stack_rows, 4):
        for c_idx, val in enumerate(row, 1):
            ws2.cell(row=r_idx, column=c_idx, value=val)
    style_table(ws2, 3, 3 + len(stack_rows), 1, len(headers2))

    # =========================================================================
    # TAB 3: Networking & Firewall Rules
    # =========================================================================
    ws3 = wb.create_sheet(title="3. Network & Firewall")
    ws3.views.sheetView[0].showGridLines = True
    
    ws3.merge_cells("A1:G1")
    ws3["A1"].value = "NETWORK ARCHITECTURE, PORT MAPPING & FIREWALL SPECIFICATIONS"
    ws3["A1"].fill = section_fill
    ws3["A1"].font = section_font
    ws3["A1"].alignment = align_center
    ws3.row_dimensions[1].height = 28
    
    headers3 = ["Port / Protocol", "Traffic Direction", "Source (Client)", "Destination (Service)", "Network Zone (Purdue Model)", "Purpose / Service", "Security Status"]
    for col_idx, h in enumerate(headers3, 1):
        ws3.cell(row=3, column=col_idx, value=h)
        
    net_rows = [
        ["443 / TCP (HTTPS)", "Inbound", "Operator Browser / Corporate LAN", "Reverse Proxy (Nginx)", "Level 3 / PIN (Process Info Net)", "Encrypted Web Dashboard & REST API access", "ALLOW (Standard Web)"],
        ["80 / TCP (HTTP)", "Inbound", "Operator Browser / Corporate LAN", "Reverse Proxy (Nginx)", "Level 3 / PIN", "HTTP redirect to HTTPS (301 Moved Permanently)", "ALLOW (Redirect)"],
        ["8000 / TCP (HTTP)", "Internal Localhost", "Reverse Proxy (Nginx 127.0.0.1)", "FastAPI / Uvicorn Server", "Localhost Only (Loopback)", "Internal unencrypted proxy forwarding", "BIND 127.0.0.1 ONLY"],
        ["3306 / TCP (MySQL)", "Inbound / Local", "FastAPI App Backend", "MySQL 8.0 Database Server", "Level 3 / PIN Internal", "Relational telemetry data queries and inserts", "RESTRICT to App IP"],
        ["445 / TCP (SMB) or SFTP", "Inbound (File Drop)", "DCS Historian Export Task", "data/raw/ Drop Folder", "Level 2 &rarr; Level 3 DMZ", "Unidirectional 15-min Excel report drop", "READ-ONLY DROP"],
        ["ANY / Write Actuation", "OUTBOUND TO PLC", "Bromine Efficiency Platform", "DCS / PLC / SCADA (Level 1/2)", "Level 1 / 2 Control Bus", "Direct setpoint overrides / valve control", "STRICTLY BLOCKED (Zero Actuation)"]
    ]
    
    for r_idx, row in enumerate(net_rows, 4):
        for c_idx, val in enumerate(row, 1):
            cell = ws3.cell(row=r_idx, column=c_idx, value=val)
            if c_idx == 7:
                if "BLOCKED" in str(val):
                    cell.fill = alert_red_fill
                    cell.font = alert_red_font
                elif "ALLOW" in str(val):
                    cell.fill = accent_blue_fill
                    cell.font = accent_blue_font
    style_table(ws3, 3, 3 + len(net_rows), 1, len(headers3), is_zebra=False)

    # =========================================================================
    # TAB 4: Security, Access & Safety Governance
    # =========================================================================
    ws4 = wb.create_sheet(title="4. Security & Safety")
    ws4.views.sheetView[0].showGridLines = True
    
    ws4.merge_cells("A1:E1")
    ws4["A1"].value = "SECURITY, ACCESS PRIVILEGES & INDUSTRIAL SAFETY CONTROLS"
    ws4["A1"].fill = section_fill
    ws4["A1"].font = section_font
    ws4["A1"].alignment = align_center
    ws4.row_dimensions[1].height = 28
    
    headers4 = ["Governance Domain", "Requirement / Policy", "Configuration Implementation", "Risk Mitigated", "IT Verification Method"]
    for col_idx, h in enumerate(headers4, 1):
        ws4.cell(row=3, column=col_idx, value=h)
        
    sec_rows = [
        ["Industrial Safety Policy", "Zero Direct DCS Actuation (Advisory Only)", "ACTUATION_POLICY=READ_ONLY_DECISION_SUPPORT in .env; zero Modbus/OPC write drivers in code", "Prevents unauthorized or unstable setpoint changes to plant valves/blowers", "Inspect codebase: No PLC/OPC write libraries present; UI cards enforce human verification"],
        ["Database Permissions", "Least-Privilege Database User Account", "GRANT SELECT, INSERT, UPDATE, CREATE on bromine_plant_db.* TO 'bromine_user'@'...';", "Prevents accidental DROP TABLE, TRUNCATE, or schema destruction by application", "Run: SHOW GRANTS FOR 'bromine_user'; confirm DROP/ALTER/SUPER privileges are absent"],
        ["File System Permissions", "Raw Telemetry Immutability", "Set data/raw/ directory permissions to read-only (chmod 555 or ro Docker volume mount)", "Guarantees raw DCS sensor logs cannot be deleted, tampered with, or overwritten", "Test write: touch data/raw/test.txt should return 'Permission Denied'"],
        ["Secret Management", "Zero Hardcoded Passwords or API Keys", "All credentials loaded from .env and environment variables; .env ignored by Git", "Prevents credential leakage into source control or unauthorized repositories", "Verify .gitignore includes .env and backend/.env; run git status"],
        ["Network Isolation", "Purdue Model Level 3 PIN Isolation", "Deploy application on Level 3 PIN; no routing or bridge to Level 1 Safety Instrumented Systems (SIS)", "Adheres to IEC 62443 industrial control system cybersecurity separation", "Verify firewall routing table: no gateway routes from App host to Safety PLCs"],
        ["Auditability", "Cryptographic Decision Trail", "Every recommendation logged with UTC timestamp, model SHA256, and input vector", "Enables full post-incident Root Cause Analysis (RCA) for plant engineering reviews", "Query audit log: SELECT * FROM audit_log ORDER BY timestamp DESC LIMIT 5;"]
    ]
    
    for r_idx, row in enumerate(sec_rows, 4):
        for c_idx, val in enumerate(row, 1):
            ws4.cell(row=r_idx, column=c_idx, value=val)
    style_table(ws4, 3, 3 + len(sec_rows), 1, len(headers4))

    # =========================================================================
    # TAB 5: Deployment Checklist & Runbook
    # =========================================================================
    ws5 = wb.create_sheet(title="5. Deployment Runbook")
    ws5.views.sheetView[0].showGridLines = True
    
    ws5.merge_cells("A1:E1")
    ws5["A1"].value = "IT DEPLOYMENT RUNBOOK & VERIFICATION STEP-BY-STEP CHECKLIST"
    ws5["A1"].fill = section_fill
    ws5["A1"].font = section_font
    ws5["A1"].alignment = align_center
    ws5.row_dimensions[1].height = 28
    
    headers5 = ["Step #", "Deployment Phase", "Action Command / Task", "Success Verification Criteria", "Responsible Party"]
    for col_idx, h in enumerate(headers5, 1):
        ws5.cell(row=3, column=col_idx, value=h)
        
    runbook_rows = [
        ["1", "Infrastructure Setup", "Provision VM (Ubuntu 22.04 LTS, 8 vCPU, 16 GB RAM, 100 GB NVMe)", "SSH access verified; static IP assigned on Level 3 PIN", "Plant IT / SysAdmin"],
        ["2", "Database Provisioning", "Install MySQL 8.0; run scripts/migrate_legacy_files.py to create schemas", "mysql -u bromine_user -p -e 'SHOW TABLES;' lists plant and plant_summary", "Database Administrator (DBA)"],
        ["3", "Runtime Dependencies", "Install Python 3.12, pip, and Node.js 20 LTS (or Docker Engine 24+)", "python3 --version returns 3.12.x; node -v returns 20.x", "System Administrator"],
        ["4", "Package Installation", "git clone repo; python -m venv .venv; source .venv/bin/activate; pip install -e .", "pip list displays bromine-efficiency (2.0.0)", "DevOps / Application Engineer"],
        ["5", "Frontend Compilation", "cd frontend && npm ci && npm run build && cd ..", "frontend/dist/ contains index.html, assets/*.js, assets/*.css", "DevOps / Application Engineer"],
        ["6", "Configuration Setup", "cp .env.example .env && nano .env (populate DB_HOST, DB_USER, DB_PASSWORD)", ".env exists and permissions set to chmod 600", "System Administrator"],
        ["7", "Health & Test Suite", "python -m unittest discover -s tests/unit && python -m unittest discover -s tests/api", "All unit and API tests return OK (100% pass rate)", "Application Engineer"],
        ["8", "Service Daemonization", "Deploy systemd service unit (or run: docker compose up -d --build)", "systemctl status bromine-app returns 'active (running)'", "System Administrator"],
        ["9", "Reverse Proxy Setup", "Configure Nginx reverse proxy with SSL certificate pointing to localhost:8000", "curl -k https://bromine-analytics.internal/health returns HTTP 200 OK", "Network / Security Engineer"],
        ["10", "Backup Automation", "Schedule daily cron for mysqldump and rsync of data/raw/ to enterprise backup", "Verify backup archive generated in /backup/ directory", "SysAdmin / Backup Operator"]
    ]
    
    for r_idx, row in enumerate(runbook_rows, 4):
        for c_idx, val in enumerate(row, 1):
            ws5.cell(row=r_idx, column=c_idx, value=val)
    style_table(ws5, 3, 3 + len(runbook_rows), 1, len(headers5))

    # =========================================================================
    # TAB 6: Costing & Budget Analysis (2 to 3 Users)
    # =========================================================================
    ws6 = wb.create_sheet(title="6. Cost & Budget")
    ws6.views.sheetView[0].showGridLines = True
    
    ws6.merge_cells("A1:G1")
    ws6["A1"].value = "ESTIMATED COSTING, CLOUD VS ON-PREMISES & LICENSING BUDGET (2 TO 3 USERS)"
    ws6["A1"].fill = section_fill
    ws6["A1"].font = section_font
    ws6["A1"].alignment = align_center
    ws6.row_dimensions[1].height = 28
    
    ws6.merge_cells("A2:G2")
    ws6["A2"].value = "Analysis for Plant Management & IT: 2-3 Concurrent Plant Operators / Process Engineers. Low compute footprint."
    ws6["A2"].font = Font(name="Calibri", size=9.5, italic=True, color="475569")
    ws6["A2"].alignment = align_left
    ws6.row_dimensions[2].height = 18

    # Table 1: Deployment Options Cost Matrix
    ws6.cell(row=4, column=1, value="TABLE 1: MONTHLY INFRASTRUCTURE COST COMPARISON BY DEPLOYMENT OPTION").font = bold_font
    headers6_1 = ["Deployment Option", "Infrastructure Model", "Hardware Sizing", "Monthly Cloud Cost (USD)", "Monthly Cost (INR Approx)", "Software Licenses", "Suitability for Plant"]
    for col_idx, h in enumerate(headers6_1, 1):
        ws6.cell(row=5, column=col_idx, value=h)
        
    cost_rows = [
        ["Option A: On-Premises (Recommended)", "Existing Plant Server or Spare Workstation VM", "2-4 vCPU, 8 GB RAM, 50 GB SSD", "$0.00 / month", "₹0 / month", "$0.00 (100% Free Open-Source)", "Best security, air-gapped plant network, zero cloud bills."],
        ["Option B: Budget Cloud VPS", "DigitalOcean / Linode / Hetzner Dedicated VPS", "2 vCPU, 4 GB RAM, 80 GB SSD", "$20 - $24 / month", "~₹1,800 - ₹2,000 / month", "$0.00 (100% Free Open-Source)", "Allows remote mobile/laptop access outside plant without VPN."],
        ["Option C: Enterprise Cloud VM", "AWS (t3.medium) or Azure (Standard_B2s)", "2 vCPU, 4 GB RAM, 50 GB EBS SSD", "$35 - $50 / month", "~₹3,000 - ₹4,200 / month", "$0.00 (100% Free Open-Source)", "Used if corporate IT mandates hosting in existing AWS/Azure tenant."]
    ]
    for r_idx, row in enumerate(cost_rows, 6):
        for c_idx, val in enumerate(row, 1):
            cell = ws6.cell(row=r_idx, column=c_idx, value=val)
            if c_idx == 4 and "$0.00" in str(val):
                cell.fill = accent_blue_fill
                cell.font = accent_blue_font
    style_table(ws6, 5, 5 + len(cost_rows), 1, len(headers6_1), is_zebra=False)

    # Table 2: Software Stack Licensing Breakdown
    ws6.cell(row=11, column=1, value="TABLE 2: SOFTWARE & DEPENDENCY LICENSING BREAKDOWN ($0 RECURRING FEES)").font = bold_font
    headers6_2 = ["Component / Layer", "Technology Utilized", "License Type", "Commercial License Cost", "Per-User Seat Fee", "Annual Maintenance Fee"]
    for col_idx, h in enumerate(headers6_2, 1):
        ws6.cell(row=12, column=col_idx, value=h)
        
    lic_rows = [
        ["Operating System", "Linux Ubuntu 22.04 LTS", "Open Source", "$0.00", "$0.00", "$0.00"],
        ["Database Engine", "MySQL 8.0 Community Edition", "GPL v2", "$0.00", "$0.00", "$0.00"],
        ["Backend API Gateway", "Python 3.12 + FastAPI + Uvicorn", "MIT / BSD", "$0.00", "$0.00", "$0.00"],
        ["Frontend UI Portal", "React 18 + Vite + TailwindCSS", "MIT", "$0.00", "$0.00", "$0.00"],
        ["Machine Learning Twin", "Scikit-Learn (Random Forest v2.0)", "BSD-3", "$0.00", "$0.00", "$0.00"],
        ["Prescriptive Optimizer", "Optuna Bayesian Optimization", "MIT", "$0.00", "$0.00", "$0.00"],
        ["SSL / TLS Certificate", "Let's Encrypt / Plant Internal CA", "Free", "$0.00", "$0.00", "$0.00"],
        ["Generative AI Diagnostics", "Google Gemini 2.0 Flash (Optional)", "Pay-as-you-go API", "< $0.50 / month", "$0.00", "< $6.00 / year"],
        ["TOTAL SOFTWARE LICENSING", "Complete Application Platform", "100% Open Source", "$0.00", "$0.00", "$0.00"]
    ]
    for r_idx, row in enumerate(lic_rows, 13):
        for c_idx, val in enumerate(row, 1):
            cell = ws6.cell(row=r_idx, column=c_idx, value=val)
            if r_idx == 13 + len(lic_rows) - 1:
                cell.fill = accent_blue_fill
                cell.font = accent_blue_font
    style_table(ws6, 12, 12 + len(lic_rows), 1, len(headers6_2), is_zebra=False)

    # Table 3: 5-Year Total Cost of Ownership (TCO) Comparison
    ws6.cell(row=24, column=1, value="TABLE 3: 5-YEAR TOTAL COST OF OWNERSHIP (TCO) COMPARISON").font = bold_font
    headers6_3 = ["Solution Architecture", "Initial CapEx", "Annual OpEx", "5-Year Cumulative TCO", "Cost Savings vs Commercial"]
    for col_idx, h in enumerate(headers6_3, 1):
        ws6.cell(row=25, column=col_idx, value=h)
        
    tco_rows = [
        ["This Platform: On-Premises Plant VM (Option A)", "$0 (Existing VM)", "$0 / year", "$0.00 (₹0)", "100% Savings (Zero Cost)"],
        ["This Platform: Budget Cloud VPS (Option B)", "$0", "~$260 / year", "~$1,300 (~₹1.1 Lakh)", "97% Savings"],
        ["This Platform: Enterprise AWS/Azure (Option C)", "$0", "~$480 / year", "~$2,400 (~₹2.0 Lakh)", "95% Savings"],
        ["Commercial Industrial Analytics Suite (Aspen/Seeq)", "$15,000 - $35,000", "$6,000 - $15,000 / yr", "$45,000 - $110,000+", "Baseline Commercial Cost"]
    ]
    for r_idx, row in enumerate(tco_rows, 26):
        for c_idx, val in enumerate(row, 1):
            cell = ws6.cell(row=r_idx, column=c_idx, value=val)
            if r_idx == 26:
                cell.fill = accent_blue_fill
                cell.font = accent_blue_font
    style_table(ws6, 25, 25 + len(tco_rows), 1, len(headers6_3), is_zebra=False)

    # IT Recommendation Callout
    ws6.cell(row=32, column=1, value="RECOMMENDED PROPOSAL TO IT:").font = bold_font
    proposal_text = (
        "PROPOSAL: Deploy via Option A (On-Premises Plant VM). "
        "Because only 2 to 3 users access the system and telemetry updates only every 15 minutes, "
        "a virtual machine with 2-4 vCPUs and 8 GB RAM on an existing plant host incurs $0 / month in cloud fees. "
        "Furthermore, keeping the application inside the plant LAN maintains Purdue Level 3 air-gap security with zero internet exposure."
    )
    ws6.merge_cells("A33:G34")
    ws6["A33"].value = proposal_text
    ws6["A33"].fill = zebra_fill
    ws6["A33"].font = regular_font
    ws6["A33"].alignment = align_left

    # Auto-adjust column widths for all sheets
    for sheet in wb.worksheets:
        for col in sheet.columns:
            max_len = 0
            col_letter = get_column_letter(col[0].column)
            for cell in col:
                # Skip title banner row
                if cell.row in [1, 2]:
                    continue
                val = str(cell.value or "")
                lines = val.split("\n")
                line_max = max(len(l) for l in lines) if lines else len(val)
                if line_max > max_len:
                    max_len = line_max
            # Clamp width
            sheet.column_dimensions[col_letter].width = max(min(max_len + 3, 50), 12)

    try:
        wb.save(OUTPUT_XLSX)
        print(f"Successfully generated IT Deployment Specification Excel at: {OUTPUT_XLSX}")
    except PermissionError:
        alt_path = r"d:\Parthiv\Bromine-Plant-efficiency\IT_Deployment_Requirements_and_Costing_Specification.xlsx"
        wb.save(alt_path)
        print(f"Notice: Primary file was open in Excel. Successfully saved full updated workbook to: {alt_path}")

if __name__ == "__main__":
    create_it_specification_excel()
