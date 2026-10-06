"""
generate_architecture_flow_pdf.py
Generates a publication-grade, visual PDF document dissecting the Level-1 (1L) architecture flow,
file-by-file responsibilities, and field-level transformations of the Bromine Plant Efficiency platform.
"""

import os
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, KeepTogether
)
from reportlab.graphics.shapes import (
    Drawing, Rect, String, Line, Polygon, Group, Circle
)

OUTPUT_PDF_PATH = r"d:\Parthiv\Bromine-Plant-efficiency\Bromine_Plant_Efficiency_Architecture_Flow.pdf"

def create_1l_flow_diagram():
    """Creates a high-level vector drawing representing the 1L Master System Flow."""
    d = Drawing(540, 180)

    # Styling constants
    navy_blue = colors.HexColor("#0f172a")
    sky_blue = colors.HexColor("#0284c7")
    teal = colors.HexColor("#0d9488")
    purple = colors.HexColor("#8b5cf6")
    amber = colors.HexColor("#f59e0b")
    emerald = colors.HexColor("#10b981")
    indigo = colors.HexColor("#4f46e5")
    crimson = colors.HexColor("#b91c1c")
    slate_bg = colors.HexColor("#f8fafc")
    border_slate = colors.HexColor("#cbd5e1")

    # Background canvas
    d.add(Rect(0, 0, 540, 180, fillColor=slate_bg, strokeColor=border_slate, strokeWidth=1, rx=6, ry=6))

    # Top flow rail line
    d.add(Line(50, 130, 490, 130, strokeColor=border_slate, strokeWidth=3))

    # Block definitions: (x, y, width, height, title, subtitle, color)
    blocks_row1 = [
        (10, 105, 78, 52, "1. INGESTION", "loaders.py\nraw/*.xlsx", sky_blue),
        (98, 105, 80, 52, "2. VALIDATION", "plant_rules\nschema_val", teal),
        (188, 105, 80, 52, "3. FEATURES", "build_features\n20 Canonical", purple),
        (278, 105, 80, 52, "4. ML TWIN", "predict.py\nRF v2.0", amber),
        (368, 105, 82, 52, "5. OPTIMIZER", "recommend_eng\nOptuna Safe", emerald),
        (460, 105, 72, 52, "6. API GATE", "FastAPI:8000\n/predict", indigo),
    ]

    for x, y, w, h, title, sub, col in blocks_row1:
        # Card body
        d.add(Rect(x, y, w, h, fillColor=colors.white, strokeColor=col, strokeWidth=1.5, rx=4, ry=4))
        # Top banner
        d.add(Rect(x, y + h - 16, w, 16, fillColor=col, strokeColor=col, rx=4, ry=4))
        # Square off bottom of banner
        d.add(Rect(x, y + h - 16, w, 4, fillColor=col, strokeColor=col))
        # Title text
        d.add(String(x + w/2, y + h - 12, title, fontName="Helvetica-Bold", fontSize=7, fillColor=colors.white, textAnchor="middle"))
        # Subtitle lines
        lines = sub.split("\n")
        d.add(String(x + w/2, y + 20, lines[0], fontName="Helvetica-Bold", fontSize=6.5, fillColor=navy_blue, textAnchor="middle"))
        if len(lines) > 1:
            d.add(String(x + w/2, y + 8, lines[1], fontName="Helvetica", fontSize=6, fillColor=colors.HexColor("#64748b"), textAnchor="middle"))

    # Arrows row 1
    arrow_xs = [90, 180, 270, 360, 452]
    for ax in arrow_xs:
        d.add(Polygon([ax-3, 133, ax+4, 130, ax-3, 127], fillColor=sky_blue, strokeColor=sky_blue))

    # Downward connection from API to UI
    d.add(Line(496, 105, 496, 68, strokeColor=indigo, strokeWidth=2))
    d.add(Line(496, 68, 450, 68, strokeColor=indigo, strokeWidth=2))
    d.add(Polygon([452, 71, 444, 68, 452, 65], fillColor=indigo, strokeColor=indigo))

    # Block 7: Frontend UI
    d.add(Rect(270, 20, 170, 58, fillColor=colors.white, strokeColor=indigo, strokeWidth=1.5, rx=5, ry=5))
    d.add(Rect(270, 62, 170, 16, fillColor=indigo, strokeColor=indigo, rx=4, ry=4))
    d.add(Rect(270, 62, 170, 4, fillColor=indigo, strokeColor=indigo))
    d.add(String(355, 66, "7. FRONTEND DASHBOARD (React 18)", fontName="Helvetica-Bold", fontSize=7, fillColor=colors.white, textAnchor="middle"))
    d.add(String(355, 46, "DashboardPage | RcaPage | OptimizationLab", fontName="Helvetica-Bold", fontSize=6.5, fillColor=navy_blue, textAnchor="middle"))
    d.add(String(355, 34, "Recharts Visualizations & Advisory Cards", fontName="Helvetica", fontSize=6, fillColor=colors.HexColor("#64748b"), textAnchor="middle"))
    d.add(Rect(280, 23, 150, 9, fillColor=colors.HexColor("#fee2e2"), strokeColor=crimson, strokeWidth=0.5, rx=2, ry=2))
    d.add(String(355, 25, "READ_ONLY_DECISION_SUPPORT BADGE", fontName="Helvetica-Bold", fontSize=5.5, fillColor=crimson, textAnchor="middle"))

    # Arrow from UI to Operator
    d.add(Line(270, 48, 205, 48, strokeColor=crimson, strokeWidth=2, strokeDashArray=[3, 2]))
    d.add(Polygon([207, 51, 199, 48, 207, 45], fillColor=crimson, strokeColor=crimson))

    # Block 8: Plant Operator DCS Entry (Human-in-the-Loop)
    d.add(Rect(25, 20, 170, 58, fillColor=colors.white, strokeColor=crimson, strokeWidth=1.5, strokeDashArray=[4, 2], rx=5, ry=5))
    d.add(Rect(25, 62, 170, 16, fillColor=crimson, strokeColor=crimson, rx=4, ry=4))
    d.add(Rect(25, 62, 170, 4, fillColor=crimson, strokeColor=crimson))
    d.add(String(110, 66, "8. HUMAN OPERATOR DCS ACTION", fontName="Helvetica-Bold", fontSize=7, fillColor=colors.white, textAnchor="middle"))
    d.add(String(110, 47, "1. Reviews & Validates Advisory on DCS", fontName="Helvetica-Bold", fontSize=6.5, fillColor=navy_blue, textAnchor="middle"))
    d.add(String(110, 35, "2. Manual Setpoint Entry into Console", fontName="Helvetica", fontSize=6, fillColor=colors.HexColor("#64748b"), textAnchor="middle"))
    d.add(String(110, 24, "ZERO DIRECT CLOSED-LOOP DCS ACTUATION", fontName="Helvetica-Bold", fontSize=5.5, fillColor=crimson, textAnchor="middle"))

    return d

def build_pdf():
    doc = SimpleDocTemplate(
        OUTPUT_PDF_PATH,
        pagesize=A4,
        leftMargin=30,
        rightMargin=30,
        topMargin=26,
        bottomMargin=26
    )

    styles = getSampleStyleSheet()
    
    # Custom Typography Styles
    title_style = ParagraphStyle(
        'DocTitle',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=18,
        leading=22,
        textColor=colors.HexColor("#0f172a")
    )

    subtitle_style = ParagraphStyle(
        'DocSubTitle',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9,
        leading=13,
        textColor=colors.HexColor("#475569")
    )

    h1_style = ParagraphStyle(
        'H1',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=12,
        leading=16,
        textColor=colors.HexColor("#0f172a"),
        spaceBefore=12,
        spaceAfter=6
    )

    h2_style = ParagraphStyle(
        'H2',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=10,
        leading=13,
        textColor=colors.HexColor("#0369a1"),
        spaceBefore=8,
        spaceAfter=4
    )

    body_style = ParagraphStyle(
        'Body',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=8,
        leading=11,
        textColor=colors.HexColor("#334155")
    )

    body_bold = ParagraphStyle(
        'BodyBold',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=8,
        leading=11,
        textColor=colors.HexColor("#0f172a")
    )

    code_style = ParagraphStyle(
        'CodeStyle',
        parent=styles['Normal'],
        fontName='Courier',
        fontSize=7,
        leading=9,
        textColor=colors.HexColor("#0284c7")
    )

    story = []

    # =========================================================================
    # PAGE 1: TITLE, SAFETY BANNER, AND LEVEL-1 (1L) SYSTEM FLOW
    # =========================================================================
    story.append(Paragraph("BROMINE PLANT EFFICIENCY PLATFORM (v2.0)", title_style))
    story.append(Paragraph("System Architecture, Level-1 (1L) Flow & Comprehensive Field-Level Transformation Dissection", subtitle_style))
    story.append(Spacer(1, 8))

    # Meta badges table
    meta_data = [[
        Paragraph("<b>Scope:</b> Fleet Units S-3 to S-10", body_style),
        Paragraph("<b>Mode:</b> READ_ONLY_DECISION_SUPPORT", body_style),
        Paragraph("<b>Target:</b> bromine_production_kghr", body_style),
        Paragraph("<b>Core Model:</b> Random Forest v2.0", body_style)
    ]]
    t_meta = Table(meta_data, colWidths=[130, 145, 135, 125])
    t_meta.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor("#f1f5f9")),
        ('BOX', (0,0), (-1,-1), 0.5, colors.HexColor("#cbd5e1")),
        ('INNERGRID', (0,0), (-1,-1), 0.5, colors.HexColor("#cbd5e1")),
        ('TOPPADDING', (0,0), (-1,-1), 4),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
        ('LEFTPADDING', (0,0), (-1,-1), 6),
        ('RIGHTPADDING', (0,0), (-1,-1), 6),
    ]))
    story.append(t_meta)
    story.append(Spacer(1, 8))

    # Safety Notice Callout
    safety_text = (
        "<b>MANDATORY INDUSTRIAL SAFETY & ZERO ACTUATION DIRECTIVE:</b> "
        "This platform is strictly an advisory decision-support system. It has <b>NO write access</b> to plant DCS/PLC systems. "
        "All optimization recipes and setpoints require human operator verification and manual setpoint adjustment at the DCS console."
    )
    t_safety = Table([[Paragraph(safety_text, body_style)]], colWidths=[535])
    t_safety.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor("#fef2f2")),
        ('BOX', (0,0), (-1,-1), 1.5, colors.HexColor("#ef4444")),
        ('TOPPADDING', (0,0), (-1,-1), 6),
        ('BOTTOMPADDING', (0,0), (-1,-1), 6),
        ('LEFTPADDING', (0,0), (-1,-1), 8),
        ('RIGHTPADDING', (0,0), (-1,-1), 8),
    ]))
    story.append(t_safety)
    story.append(Spacer(1, 10))

    # Section 1: 1L Flow Diagram
    story.append(Paragraph("1. Level-1 (1L) Master End-to-End System Flow", h1_style))
    story.append(Paragraph(
        "The diagram below illustrates the complete data lifecycle: from physical 15-minute sensor logging, through chemical validation gates, "
        "feature generation, digital twin machine learning, and constrained prescriptive optimization, to the React UI and human operator.",
        body_style
    ))
    story.append(Spacer(1, 6))
    story.append(create_1l_flow_diagram())
    story.append(Spacer(1, 10))

    # Quick overview of flow stages table
    stage_overview_data = [
        [Paragraph("<b>Stage</b>", body_bold), Paragraph("<b>Responsible Files & Packages</b>", body_bold), Paragraph("<b>Key Transformation / Action</b>", body_bold)],
        [Paragraph("1. Ingestion", body_bold), Paragraph("<code>src/ingestion/{loaders, connectors, refresh_pipeline}</code>", code_style), Paragraph("Scans <code>data/raw/*.xlsx</code> immutably; connects to MySQL with SQLite StaticPool fallback.", body_style)],
        [Paragraph("2. Validation", body_bold), Paragraph("<code>src/validation/{schema_val, plant_rules, quality}</code>", code_style), Paragraph("Verifies thermodynamic bounds (pH 2.5-3.8, Temp 85-115°C); checks frozen sensors.", body_style)],
        [Paragraph("3. Processing", body_bold), Paragraph("<code>src/processing/{cleaning, transformations, outliers}</code>", code_style), Paragraph("Missing value linear interpolation (&le;30 min); outlier boundary clipping.", body_style)],
        [Paragraph("4. Features", body_bold), Paragraph("<code>src/features/{build_features, time_features}</code>", code_style), Paragraph("Computes Cl₂/Bittern ratio, specific steam, thermal gradient, and 1h/3h rolling stats.", body_style)],
        [Paragraph("5. ML Twin", body_bold), Paragraph("<code>src/models/{predict, registry, explainability}</code>", code_style), Paragraph("Random Forest v2.0 inference (R²=0.835); TreeSHAP explainability; mass conservation ceiling.", body_style)],
        [Paragraph("6. Optimizer", body_bold), Paragraph("<code>src/optimization/{optimizer, recommendation_engine}</code>", code_style), Paragraph("Optuna Bayesian setpoint search with step-change rate limits (max &plusmn;10 kg/h Cl₂).", body_style)],
        [Paragraph("7. API Gateway", body_bold), Paragraph("<code>src/api/main.py</code> & <code>backend/app/routers/*</code>", code_style), Paragraph("Serves clean REST endpoints + mounts legacy routers + serves static React 18 SPA.", body_style)],
        [Paragraph("8. React UI", body_bold), Paragraph("<code>frontend/src/pages/{Dashboard, Rca, Optimization}</code>", code_style), Paragraph("Interactive charts, cohort benchmarking, setpoint advisory cards with safety disclaimers.", body_style)],
        [Paragraph("9. Operator", body_bold), Paragraph("Human Shift In-Charge / DCS Control Room Panelist", body_bold), Paragraph("Reviews recommendations against primary gauges; manually inputs setpoints in DCS.", body_style)]
    ]
    t_stage = Table(stage_overview_data, colWidths=[70, 215, 250])
    t_stage.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor("#0f172a")),
        ('TEXTCOLOR', (0,0), (-1,0), colors.white),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor("#cbd5e1")),
        ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, colors.HexColor("#f8fafc")]),
        ('TOPPADDING', (0,0), (-1,-1), 3),
        ('BOTTOMPADDING', (0,0), (-1,-1), 3),
        ('LEFTPADDING', (0,0), (-1,-1), 5),
        ('RIGHTPADDING', (0,0), (-1,-1), 5),
    ]))
    story.append(t_stage)

    # =========================================================================
    # PAGE 2: DISSECTION OF STAGES 1, 2, 3
    # =========================================================================
    story.append(PageBreak())
    story.append(Paragraph("2. Dissection: File Responsibilities & Field Mappings (Stages 1 - 3)", h1_style))
    story.append(Paragraph(
        "This section dissects each module in detail, specifying the exact files involved, what they do, and which data fields they read, validate, or transform.",
        body_style
    ))
    story.append(Spacer(1, 6))

    # Box: Stage 1 Ingestion
    story.append(Paragraph("STAGE 1: Raw Telemetry Ingestion & Database Connector", h2_style))
    story.append(Paragraph("<b>Primary Source Files:</b> <code>src/bromine_efficiency/ingestion/{loaders.py, connectors.py, refresh_pipeline.py}</code>", body_style))
    story.append(Paragraph(
        "<b>What it does:</b> Reads 15-minute DCS operational logs (Excel / CSV) from <code>data/raw/</code> without moving or modifying files (strict raw data immutability). "
        "The <code>DatabaseConnector</code> lazily establishes pooled MySQL connections and transparently initializes an in-memory SQLite fallback with pre-seeded plant schemas if MySQL is unreachable during offline testing.",
        body_style
    ))
    story.append(Spacer(1, 4))

    stage1_fields = [
        [Paragraph("<b>DCS Raw Column Tag</b>", body_bold), Paragraph("<b>Canonical Field Tag</b>", body_bold), Paragraph("<b>Unit</b>", body_bold), Paragraph("<b>Processing Action</b>", body_bold)],
        [Paragraph("<code>FEED_FLOW</code> / <code>BF_RATE</code>", code_style), Paragraph("<code>raw_brine_flow_m3hr</code>", code_style), Paragraph("m³/hr", body_style), Paragraph("Parsed from DCS logs; verified > 0 when feed pumps are running.", body_style)],
        [Paragraph("<code>CL2_FLOW</code> / <code>CHLORINE_KG</code>", code_style), Paragraph("<code>chlorine_flow_kghr</code>", code_style), Paragraph("kg/hr", body_style), Paragraph("Mass flow of gaseous chlorine injected into column base sparger.", body_style)],
        [Paragraph("<code>REACTION_PH</code> / <code>PH_1</code>", code_style), Paragraph("<code>reaction_ph</code>", code_style), Paragraph("pH", body_style), Paragraph("Primary glass sensor reading of acidified bittern brine.", body_style)],
        [Paragraph("<code>STEAM_T_C</code> / <code>TEMP_STEAM</code>", code_style), Paragraph("<code>steaming_temp_c</code>", code_style), Paragraph("°C", body_style), Paragraph("Stripping column base temperature heated by live steam injection.", body_style)],
        [Paragraph("<code>BR2_ACTUAL</code> / <code>OUTPUT_KG</code>", code_style), Paragraph("<code>bromine_production_kghr</code>", code_style), Paragraph("kg/hr", body_style), Paragraph("Separated crude liquid bromine mass rate collected in separator drum.", body_style)],
    ]
    t_s1 = Table(stage1_fields, colWidths=[120, 130, 45, 240])
    t_s1.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor("#0284c7")),
        ('TEXTCOLOR', (0,0), (-1,0), colors.white),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor("#cbd5e1")),
        ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, colors.HexColor("#f0f9ff")]),
        ('TOPPADDING', (0,0), (-1,-1), 3),
        ('BOTTOMPADDING', (0,0), (-1,-1), 3),
        ('LEFTPADDING', (0,0), (-1,-1), 5),
        ('RIGHTPADDING', (0,0), (-1,-1), 5),
    ]))
    story.append(t_s1)
    story.append(Spacer(1, 8))

    # Box: Stage 2 Validation
    story.append(Paragraph("STAGE 2: Chemical & Mechanical Safety Validation Gates", h2_style))
    story.append(Paragraph("<b>Primary Source Files:</b> <code>src/bromine_efficiency/validation/{schema_validation.py, quality_checks.py, plant_rules.py}</code>", body_style))
    story.append(Paragraph(
        "<b>What it does:</b> Enforces physical process feasibility, chemical reaction limits, and mechanical equipment rules before any modeling occurs. "
        "Calculates stoichiometric chlorine requirements and flags over-chlorination, sensor freeze faults, and out-of-boundary values.",
        body_style
    ))
    story.append(Spacer(1, 4))

    stage2_fields = [
        [Paragraph("<b>Validation Rule</b>", body_bold), Paragraph("<b>Target Fields</b>", body_bold), Paragraph("<b>Threshold Limits</b>", body_bold), Paragraph("<b>Safety Role / Hazard Prevented</b>", body_bold)],
        [Paragraph("Hydraulic Capacity", body_style), Paragraph("<code>raw_brine_flow_m3hr</code>", code_style), Paragraph("300 - 420 (single) / 600 (dual)", body_style), Paragraph("Prevents column liquid entrainment and hydraulic flooding.", body_style)],
        [Paragraph("Stoichiometric Cl₂ Excess", body_style), Paragraph("<code>chlorine_flow</code>, <code>bittern_flow</code>", code_style), Paragraph("&le; 1.075x (single) / 1.120x (dual)", body_style), Paragraph("Prevents toxic chlorine gas slip into atmospheric vent scrubbers.", body_style)],
        [Paragraph("Acidification Band", body_style), Paragraph("<code>reaction_ph</code>", code_style), Paragraph("2.50 &le; pH &le; 3.80", body_style), Paragraph("Prevents bromate reversal and titanium column corrosion.", body_style)],
        [Paragraph("Sensor Freeze Guard", body_style), Paragraph("All telemetry streams", code_style), Paragraph("&sigma; = 0.0 over 16 steps (4h)", body_style), Paragraph("Detects frozen / stuck DCS analog input transmitters.", body_style)],
        [Paragraph("Machinery Vibration", body_style), Paragraph("<code>vibration_indicator</code>", code_style), Paragraph("RMS &le; 5.5 mm/s", body_style), Paragraph("Blower mechanical pre-trip protection.", body_style)],
    ]
    t_s2 = Table(stage2_fields, colWidths=[105, 120, 110, 200])
    t_s2.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor("#0d9488")),
        ('TEXTCOLOR', (0,0), (-1,0), colors.white),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor("#cbd5e1")),
        ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, colors.HexColor("#f0fdfa")]),
        ('TOPPADDING', (0,0), (-1,-1), 3),
        ('BOTTOMPADDING', (0,0), (-1,-1), 3),
        ('LEFTPADDING', (0,0), (-1,-1), 5),
        ('RIGHTPADDING', (0,0), (-1,-1), 5),
    ]))
    story.append(t_s2)
    story.append(Spacer(1, 8))

    # Box: Stage 3 Processing
    story.append(Paragraph("STAGE 3: Telemetry Processing & Outlier Clipping", h2_style))
    story.append(Paragraph("<b>Primary Source Files:</b> <code>src/bromine_efficiency/processing/{cleaning.py, transformations.py, outliers.py}</code>", body_style))
    story.append(Paragraph(
        "<b>What it does:</b> Cleans sensor signals using short-gap linear interpolation (&le;30 min), rolling median smoothing, and winsorization. "
        "Clips physically impossible readings to configured equipment envelopes (e.g. <code>reaction_temp_c</code> clipped between 50°C and 95°C).",
        body_style
    ))

    # =========================================================================
    # PAGE 3: DISSECTION OF STAGES 4, 5, 6
    # =========================================================================
    story.append(PageBreak())
    story.append(Paragraph("3. Dissection: Feature Pipeline, ML Twin & Optimization (Stages 4 - 6)", h1_style))
    story.append(Spacer(1, 4))

    # Box: Stage 4 Features
    story.append(Paragraph("STAGE 4: Physics-Informed Feature Engineering (Canonical 20-Feature Vector)", h2_style))
    story.append(Paragraph("<b>Primary Source Files:</b> <code>src/bromine_efficiency/features/{build_features.py, time_features.py, feature_registry.py}</code>", body_style))
    story.append(Paragraph(
        "<b>What it does:</b> Derives stoichiometric reaction ratios, thermal gradients, and temporal moving windows to create the exact 20-feature input vector expected by the ML model.",
        body_style
    ))
    story.append(Spacer(1, 4))

    stage4_fields = [
        [Paragraph("<b>#</b>", body_bold), Paragraph("<b>Feature Name</b>", body_bold), Paragraph("<b>Formula / Derivation Source</b>", body_bold), Paragraph("<b>Process / Thermodynamic Role</b>", body_bold)],
        [Paragraph("1", body_style), Paragraph("<code>raw_brine_flow_m3hr</code>", code_style), Paragraph("Direct raw bittern infeed flow", body_style), Paragraph("Volumetric infeed volume of bromide ions.", body_style)],
        [Paragraph("2", body_style), Paragraph("<code>reaction_ph</code>", code_style), Paragraph("Direct acidified reaction pH", body_style), Paragraph("Chemical displacement equilibrium controller.", body_style)],
        [Paragraph("3", body_style), Paragraph("<code>reaction_temp_c</code>", code_style), Paragraph("Reaction column temperature (°C)", body_style), Paragraph("Reaction oxidation kinetics indicator.", body_style)],
        [Paragraph("4", body_style), Paragraph("<code>chlorine_flow_kghr</code>", code_style), Paragraph("Chlorine mass flow (kg/hr)", body_style), Paragraph("Oxidizing agent feed rate (Cl₂ + 2Br⁻ &rarr; 2Cl⁻ + Br₂).", body_style)],
        [Paragraph("5", body_style), Paragraph("<code>chlorine_pressure_bar</code>", code_style), Paragraph("Supply header pressure (bar)", body_style), Paragraph("Ensures proper sparging nozzle dispersion.", body_style)],
        [Paragraph("6", body_style), Paragraph("<code>steaming_temp_c</code>", code_style), Paragraph("Stripping column base temp (°C)", body_style), Paragraph("Stripping temperature to boil off dissolved bromine.", body_style)],
        [Paragraph("7", body_style), Paragraph("<code>steam_flow_tonhr</code>", code_style), Paragraph("Live stripping steam mass flow", body_style), Paragraph("Thermal energy supplied to strip Br₂ vapor.", body_style)],
        [Paragraph("8", body_style), Paragraph("<code>blowing_air_flow_nm3hr</code>", code_style), Paragraph("Stripping air flow (Nm³/hr)", body_style), Paragraph("Stripping air velocity through packing beds.", body_style)],
        [Paragraph("9", body_style), Paragraph("<code>condenser_outlet_temp_c</code>", code_style), Paragraph("Condenser vent temperature (°C)", body_style), Paragraph("Indicates cooling water efficiency & condensation.", body_style)],
        [Paragraph("10", body_style), Paragraph("<code>chlorine_to_bittern_ratio</code>", code_style), Paragraph("<code>chlorine_flow / raw_brine_flow</code>", code_style), Paragraph("Key stoichiometric ratio (kg Cl₂ per m³ bittern).", body_style)],
        [Paragraph("11", body_style), Paragraph("<code>specific_steam_consumption</code>", code_style), Paragraph("<code>(steam_flow*1000)/bromine_prod</code>", code_style), Paragraph("Thermal efficiency (kg steam per kg Br₂ produced).", body_style)],
        [Paragraph("12", body_style), Paragraph("<code>column_thermal_gradient</code>", code_style), Paragraph("<code>steaming_temp - reaction_temp</code>", code_style), Paragraph("Thermal driving force across column packing.", body_style)],
        [Paragraph("13-15", body_style), Paragraph("<code>*_roll_mean_1h</code> (3 tags)", code_style), Paragraph("1-hour rolling mean (brine, Cl₂, steam T)", body_style), Paragraph("Smooths short-term sensor noise; captures 1h state.", body_style)],
        [Paragraph("16-18", body_style), Paragraph("<code>*_roll_mean_3h</code> (3 tags)", code_style), Paragraph("3-hour rolling mean (brine, Cl₂, steam T)", body_style), Paragraph("Reflects chemical residence time & column thermal inertia.", body_style)],
        [Paragraph("19-20", body_style), Paragraph("<code>*_roll_std_3h</code> (2 tags)", code_style), Paragraph("3-hour moving std (reaction T & pH)", body_style), Paragraph("Process stability index: flags foaming or dosing swings.", body_style)],
    ]
    t_s4 = Table(stage4_fields, colWidths=[20, 140, 160, 215])
    t_s4.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor("#8b5cf6")),
        ('TEXTCOLOR', (0,0), (-1,0), colors.white),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor("#cbd5e1")),
        ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, colors.HexColor("#faf5ff")]),
        ('TOPPADDING', (0,0), (-1,-1), 2.5),
        ('BOTTOMPADDING', (0,0), (-1,-1), 2.5),
        ('LEFTPADDING', (0,0), (-1,-1), 4),
        ('RIGHTPADDING', (0,0), (-1,-1), 4),
    ]))
    story.append(t_s4)
    story.append(Spacer(1, 8))

    # Box: Stage 5 ML Twin
    story.append(Paragraph("STAGE 5: Machine Learning Twin & SHAP Explainability", h2_style))
    story.append(Paragraph("<b>Primary Source Files:</b> <code>src/bromine_efficiency/models/{registry.py, predict.py, explainability.py}</code>", body_style))
    story.append(Paragraph(
        "<b>What it does:</b> Loads <code>models/approved/random_forest_v2.0.joblib</code> with in-memory caching to eliminate disk I/O. "
        "Predicts crude bromine production (kg/hr) with an <b>R² of 0.835</b> and MAE of 12.4 kg/hr. Passes predictions through an automated mass-conservation ceiling "
        "(<code>predicted_bromine_kg &le; available_bromine</code>) to prevent physically impossible forecasts. Generates SHAP attribution bars for operators.",
        body_style
    ))
    story.append(Spacer(1, 8))

    # Box: Stage 6 Prescriptive Optimizer
    story.append(Paragraph("STAGE 6: Prescriptive Optimization Engine & Slew Rate Limits", h2_style))
    story.append(Paragraph("<b>Primary Source Files:</b> <code>src/bromine_efficiency/optimization/{optimizer.py, recommendation_engine.py, constraints.py}</code>", body_style))
    story.append(Paragraph(
        "<b>What it does:</b> Uses Bayesian Optimization (Optuna TPE sampler) to explore safe setpoint candidates that maximize recovery while minimizing chemical slip. "
        "Enforces physical bounds and <b>maximum step delta limits</b> (&plusmn;10 kg/hr Cl₂, &plusmn;1.5°C steam temp) to prevent column foaming or thermal shock.",
        body_style
    ))

    # =========================================================================
    # PAGE 4: DISSECTION OF STAGES 7 TO 9 & FIELD TRACEABILITY MATRIX
    # =========================================================================
    story.append(PageBreak())
    story.append(Paragraph("4. Dissection: API, UI & End-to-End Field Lifecycle (Stages 7 - 9)", h1_style))
    story.append(Spacer(1, 4))

    # Box: Stage 7, 8 API & Monitoring
    story.append(Paragraph("STAGE 7 & 8: API Gateway, Drift Monitoring & Audit Trail", h2_style))
    story.append(Paragraph("<b>Primary Source Files:</b> <code>src/bromine_efficiency/api/main.py</code>, <code>routes/*</code>, <code>monitoring/*</code>, <code>backend/app/routers/*</code>", body_style))
    story.append(Paragraph(
        "<b>What it does:</b> Exposes asynchronous REST endpoints for predictions, recommendations, and health checks. "
        "Seamlessly mounts legacy routers (<code>/api/dashboard</code>, <code>/api/rca</code>, <code>/api/ml/v2</code>, <code>/api/compare</code>, <code>/api/mass-balance</code>) "
        "so the existing frontend dashboard continues working seamlessly. Evaluates Kolmogorov-Smirnov drift daily and logs every recommendation with a SHA-256 hash.",
        body_style
    ))
    story.append(Spacer(1, 6))

    api_fields = [
        [Paragraph("<b>Endpoint</b>", body_bold), Paragraph("<b>Method</b>", body_bold), Paragraph("<b>Input Request Fields</b>", body_bold), Paragraph("<b>Output Response Fields</b>", body_bold)],
        [Paragraph("<code>/health</code>", code_style), Paragraph("GET", body_style), Paragraph("None", body_style), Paragraph("<code>status, version, actuation_policy, database</code>", code_style)],
        [Paragraph("<code>/predict</code>", code_style), Paragraph("POST", body_style), Paragraph("<code>plant_id, bittern_gpl, available_bromine, chlorine_flow...</code>", code_style), Paragraph("<code>predicted_bromine_kg, predicted_recovery_pct, advisory</code>", code_style)],
        [Paragraph("<code>/recommendations</code>", code_style), Paragraph("POST", body_style), Paragraph("<code>plant_id, bittern_gpl, available_bromine, bittern_consumption</code>", code_style), Paragraph("<code>scenarios[] (recommended_setpoints, predicted_gain), safety</code>", code_style)],
        [Paragraph("<code>/monitoring</code>", code_style), Paragraph("GET", body_style), Paragraph("None", body_style), Paragraph("<code>monitoring_status, feature_drift_alerts[], rolling_mape_pct</code>", code_style)],
        [Paragraph("<code>/api/rca/events</code>", code_style), Paragraph("GET", body_style), Paragraph("<code>date_from, date_to, cohort_filter, plants, shifts</code>", code_style), Paragraph("<code>events[] (plant_id, date, shift, recovery_pct, loss_category)</code>", code_style)],
    ]
    t_api = Table(api_fields, colWidths=[105, 45, 185, 200])
    t_api.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor("#4f46e5")),
        ('TEXTCOLOR', (0,0), (-1,0), colors.white),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor("#cbd5e1")),
        ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, colors.HexColor("#eef2ff")]),
        ('TOPPADDING', (0,0), (-1,-1), 3),
        ('BOTTOMPADDING', (0,0), (-1,-1), 3),
        ('LEFTPADDING', (0,0), (-1,-1), 5),
        ('RIGHTPADDING', (0,0), (-1,-1), 5),
    ]))
    story.append(t_api)
    story.append(Spacer(1, 8))

    # Master Field Lifecycle Table
    story.append(Paragraph("5. Master Field Traceability: Tracing Chlorine Flow Through the Entire Pipeline", h1_style))
    story.append(Paragraph(
        "To illustrate exactly which file handles what, the table below traces the complete journey of a single parameter—<b>Chlorine Mass Flow</b>—"
        "from the physical plant transmitter through every code file, data structure, and UI card until final manual setpoint entry by the DCS operator.",
        body_style
    ))
    story.append(Spacer(1, 4))

    trace_data = [
        [Paragraph("<b>Step / Pipeline Layer</b>", body_bold), Paragraph("<b>File / Code Location</b>", body_bold), Paragraph("<b>Data Representation / Field Name</b>", body_bold), Paragraph("<b>Engineering Transformation Action</b>", body_bold)],
        [Paragraph("1. Physical Sensor", body_bold), Paragraph("Chlorine Header Sparger", body_style), Paragraph("<code>4-20 mA Analog Signal</code>", code_style), Paragraph("Differential pressure transmitter across orifice plate in chlorine header.", body_style)],
        [Paragraph("2. Raw Telemetry File", body_bold), Paragraph("<code>data/raw/s5_telemetry.xlsx</code>", code_style), Paragraph("<code>CL2_FLOW = 184.2</code>", code_style), Paragraph("Logged every 15 mins by DCS historian; preserved immutably.", body_style)],
        [Paragraph("3. Ingestion & Load", body_bold), Paragraph("<code>src/ingestion/loaders.py</code>", code_style), Paragraph("<code>df['chlorine_flow_kghr'] = 184.2</code>", code_style), Paragraph("Mapped from raw tag to canonical schema; loaded into memory DataFrame.", body_style)],
        [Paragraph("4. Safety Validation", body_bold), Paragraph("<code>src/validation/plant_rules.py</code>", code_style), Paragraph("<code>check_plant_operating_boundaries()</code>", code_style), Paragraph("Checked against &le;280 kg/hr limit and &le;1.075x theoretical demand.", body_style)],
        [Paragraph("5. Signal Cleaning", body_bold), Paragraph("<code>src/processing/cleaning.py</code>", code_style), Paragraph("<code>clean_sensor_series()</code>", code_style), Paragraph("Interpolated if missing &le;30 min; clipped if outside [50, 280] kg/hr.", body_style)],
        [Paragraph("6. Feature Engineering", body_bold), Paragraph("<code>src/features/build_features.py</code>", code_style), Paragraph("<code>chlorine_to_bittern_ratio = 0.98</code><br/><code>chlorine_flow_roll_mean_1h = 182.5</code>", code_style), Paragraph("Computes oxidation ratio and 1h/3h moving averages for thermal lag.", body_style)],
        [Paragraph("7. Model Inference", body_bold), Paragraph("<code>src/models/predict.py</code>", code_style), Paragraph("<code>predicted_bromine_kg = 1640.5</code>", code_style), Paragraph("Fed into Random Forest v2.0 as feature #4; clamped &le; available bromine.", body_style)],
        [Paragraph("8. Prescriptive Advisory", body_bold), Paragraph("<code>src/optimization/optimizer.py</code>", code_style), Paragraph("<code>recommended_chlorine_flow = 192.0</code>", code_style), Paragraph("Optuna recommends +7.8 kg/hr setpoint (&le; max &plusmn;10 kg/hr step delta).", body_style)],
        [Paragraph("9. REST API Gateway", body_bold), Paragraph("<code>src/api/main.py :: /recommendations</code>", code_style), Paragraph("<code>JSON: {chlorine_flow: 192.0, gain: +65kg}</code>", code_style), Paragraph("Serialized with <code>READ_ONLY_DECISION_SUPPORT</code> safety disclaimer.", body_style)],
        [Paragraph("10. React Dashboard", body_bold), Paragraph("<code>frontend/src/pages/OptimizationLabPage.jsx</code>", code_style), Paragraph("<code>Advisory Card: Recommended 192.0 kg/hr</code>", code_style), Paragraph("Visualized with recovery gain (+1.4%) and 'Operator Action Required' badge.", body_style)],
        [Paragraph("11. Plant Floor Action", body_bold), Paragraph("Human Shift In-Charge / DCS Panelist", body_bold), Paragraph("<code>Manual Setpoint Override in DCS Console</code>", body_bold), Paragraph("Operator inspects column &Delta;P and manually adjusts valve to 192 kg/hr.", body_style)],
    ]
    t_trace = Table(trace_data, colWidths=[90, 140, 135, 170])
    t_trace.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor("#0f172a")),
        ('TEXTCOLOR', (0,0), (-1,0), colors.white),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor("#cbd5e1")),
        ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, colors.HexColor("#f8fafc")]),
        ('TOPPADDING', (0,0), (-1,-1), 2.5),
        ('BOTTOMPADDING', (0,0), (-1,-1), 2.5),
        ('LEFTPADDING', (0,0), (-1,-1), 4),
        ('RIGHTPADDING', (0,0), (-1,-1), 4),
    ]))
    story.append(t_trace)
    story.append(Spacer(1, 8))

    # Footer note
    story.append(Paragraph(
        "<b>Summary Note:</b> Every file in this platform is specialized, traceable, and bounded. "
        "No single file does everything; rather, each component adheres to clean separation of concerns, "
        "ensuring that data science models remain maintainable, auditable, and safe for industrial production.",
        body_style
    ))

    # Build document
    doc.build(story)
    print(f"Successfully generated visual PDF at: {OUTPUT_PDF_PATH}")

if __name__ == "__main__":
    build_pdf()
