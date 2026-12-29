# utils/report_generator.py

from io import BytesIO
from datetime import datetime
import numpy as np
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
)
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import r2_score
from sklearn.model_selection import train_test_split


def calculate_esg_score(carbon_df):
    """Calculate ESG score based on average emissions."""
    avg_emission = carbon_df["CO2_Emission_Tons"].mean()
    score = max(0, round(100 - (avg_emission * 10), 2))
    return score


def _add_page_number(canvas, doc):
    canvas.saveState()
    canvas.setFont("Helvetica", 8)
    canvas.setFillColor(colors.grey)
    canvas.drawRightString(letter[0] - 40, 25, f"Page {doc.page}")
    canvas.drawString(40, 25, f"Generated {datetime.now().strftime('%Y-%m-%d %H:%M')}")
    canvas.restoreState()


def _styled_table(data, col_widths=None):
    table = Table(data, colWidths=col_widths, hAlign="LEFT")
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#047857")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                ("BOTTOMPADDING", (0, 0), (-1, 0), 8),
                ("TOPPADDING", (0, 0), (-1, 0), 8),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8fafc")]),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ]
        )
    )
    return table


def generate_pdf_report(carbon_df, maintenance_df, global_df=None, report_type="esg"):
    """Generate clean, concise, data-accurate PDF reports."""
    buffer = BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=letter, leftMargin=40, rightMargin=40, topMargin=40, bottomMargin=45)
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle("ReportTitle", parent=styles["Title"], textColor=colors.HexColor("#064e3b"), fontSize=18, spaceAfter=6)
    h2_style = ParagraphStyle("SectionH2", parent=styles["Heading2"], textColor=colors.HexColor("#047857"), fontSize=12, spaceBefore=12, spaceAfter=6)
    body = styles["BodyText"]

    elements = []
    rtype = (report_type or "esg").lower()

    if rtype == "carbon":
        elements.append(Paragraph("Carbon Emission Audit Report", title_style))
        elements.append(Spacer(1, 8))

        total_co2 = float(carbon_df["CO2_Emission_Tons"].sum())
        dept_totals = carbon_df.groupby("Department", as_index=False)["CO2_Emission_Tons"].sum().sort_values("CO2_Emission_Tons", ascending=False)
        top_dept = str(dept_totals.iloc[0]["Department"])
        top_dept_val = float(dept_totals.iloc[0]["CO2_Emission_Tons"])

        # Scope 1, 2, 3
        scope1 = float((carbon_df["Fuel_Liters"].sum() * 2.68) / 1000.0)
        scope2 = float((carbon_df["Electricity_kWh"].sum() * 0.42) / 1000.0)
        scope3 = float(((carbon_df["Travel_km"].sum() * 0.19) + (carbon_df["Waste_kg"].sum() * 0.50)) / 1000.0)

        elements.append(Paragraph("1. Carbon Summary & Scope Accounting", h2_style))
        summary_rows = [
            ["Metric", "Value"],
            ["Total Carbon Emissions", f"{total_co2:,.2f} Tons CO2e"],
            ["Highest-Emitting Department", f"{top_dept} ({top_dept_val:,.2f} Tons)"],
            ["Scope 1 (Direct Fuel)", f"{scope1:,.2f} Tons CO2e"],
            ["Scope 2 (Electricity)", f"{scope2:,.2f} Tons CO2e"],
            ["Scope 3 (Travel & Waste)", f"{scope3:,.2f} Tons CO2e"],
        ]
        elements.append(_styled_table(summary_rows, [220, 260]))

        elements.append(Paragraph("2. Department-Wise Emissions", h2_style))
        dept_rows = [["Department", "CO2 Emissions (Tons)"]] + [
            [str(r["Department"]), f"{float(r['CO2_Emission_Tons']):,.2f}"] for _, r in dept_totals.iterrows()
        ]
        elements.append(_styled_table(dept_rows, [220, 260]))

        elements.append(Paragraph("3. Monthly Emission Trends", h2_style))
        monthly = carbon_df.groupby("Month", as_index=False)["CO2_Emission_Tons"].sum()
        month_rows = [["Month", "CO2 Emissions (Tons)"]] + [
            [str(r["Month"]), f"{float(r['CO2_Emission_Tons']):,.2f}"] for _, r in monthly.iterrows()
        ]
        elements.append(_styled_table(month_rows, [220, 260]))

        # Forecasting
        elements.append(Paragraph("4. Carbon Emission Forecasting", h2_style))
        features = ["Electricity_kWh", "Fuel_Liters", "Travel_km", "Waste_kg", "Renewable_Energy_kWh"]
        X_train, X_test, y_train, y_test = train_test_split(carbon_df[features], carbon_df["CO2_Emission_Tons"], test_size=0.2, random_state=42)
        lr = LinearRegression().fit(X_train, y_train)
        r2 = r2_score(y_test, lr.predict(X_test))
        elements.append(Paragraph(f"Linear Regression Model R² Score: {r2:.4f}", body))

        elements.append(Paragraph("5. Data-Based Reduction Recommendations", h2_style))
        elements.append(Paragraph(f"• Prioritize emission reductions in {top_dept}, which accounts for {top_dept_val:,.2f} tons CO2e.", body))
        if scope2 > scope1:
            elements.append(Paragraph("• Scope 2 electricity is the largest accounted source; expand renewable power procurement.", body))
        else:
            elements.append(Paragraph("• Scope 1 fuel combustion is significant; target fleet and equipment electrification.", body))

    elif rtype == "maintenance":
        elements.append(Paragraph("Maintenance & Reliability Report", title_style))
        elements.append(Spacer(1, 8))

        total_failures = int(maintenance_df["Failure_Count"].sum())
        total_downtime = float(maintenance_df["Downtime_Hours"].sum())
        total_cost = float(maintenance_df["Maintenance_Cost"].sum())
        avg_temp = float(maintenance_df["Temperature"].mean())

        # Predict failure risk using RandomForest
        features = ["Operating_Hours", "Temperature", "Vibration", "Pressure", "Humidity", "Downtime_Hours", "Maintenance_Cost"]
        rf = RandomForestRegressor(n_estimators=100, random_state=42).fit(maintenance_df[features], maintenance_df["Failure_Count"])
        mean_pred = float(rf.predict(maintenance_df[features].mean().to_frame().T)[0])
        risk_label = "High" if mean_pred >= 3 else ("Moderate" if mean_pred >= 1.5 else "Low")

        elements.append(Paragraph("1. Reliability KPIs", h2_style))
        kpi_rows = [
            ["Metric", "Value"],
            ["Total Machine Failures", f"{total_failures}"],
            ["Total Downtime Hours", f"{total_downtime:,.2f} hrs"],
            ["Total Maintenance Cost", f"${total_cost:,.2f}"],
            ["Average Operating Temperature", f"{avg_temp:.2f} °C"],
            ["Predicted Failure Risk (RF Model)", f"{risk_label} ({mean_pred:.2f} avg failures)"],
        ]
        elements.append(_styled_table(kpi_rows, [220, 260]))

        elements.append(Paragraph("2. Machine-Wise Failure Analysis (Top 10)", h2_style))
        top_m = maintenance_df.sort_values("Failure_Count", ascending=False).head(10)
        m_rows = [["Machine ID", "Department", "Failures", "Downtime (hrs)", "Cost ($)"]] + [
            [str(r["Machine_ID"]), str(r["Department"]), str(int(r["Failure_Count"])), f"{float(r['Downtime_Hours']):.1f}", f"${float(r['Maintenance_Cost']):,.2f}"]
            for _, r in top_m.iterrows()
        ]
        elements.append(_styled_table(m_rows, [85, 110, 75, 100, 110]))

        elements.append(Paragraph("3. Predictive Maintenance Recommendations", h2_style))
        top_machine = str(top_m.iloc[0]["Machine_ID"])
        elements.append(Paragraph(f"• Schedule immediate inspection for {top_machine} (highest recorded failures: {int(top_m.iloc[0]['Failure_Count'])}).", body))
        elements.append(Paragraph(f"• Overall fleet predicted failure risk is {risk_label}; monitor vibration and temperature thresholds.", body))

    else:
        # ESG Sustainability Report
        elements.append(Paragraph("ESG Sustainability Report", title_style))
        elements.append(Spacer(1, 8))

        total_co2 = float(carbon_df["CO2_Emission_Tons"].sum())
        renewable_kwh = float(carbon_df["Renewable_Energy_kWh"].sum())
        elec_kwh = float(carbon_df["Electricity_kWh"].sum())
        renewable_pct = round((renewable_kwh / max(elec_kwh, 1.0)) * 100, 2)
        esg_score = float(calculate_esg_score(carbon_df))
        status = "Excellent" if esg_score >= 80 else ("Good" if esg_score >= 60 else ("Moderate" if esg_score >= 40 else "High Risk"))

        elements.append(Paragraph("1. ESG Performance Summary", h2_style))
        esg_rows = [
            ["Metric", "Value"],
            ["Total Carbon Footprint (CO2e)", f"{total_co2:,.2f} Tons"],
            ["Renewable Energy Percentage", f"{renewable_pct:.2f}%"],
            ["Environmental Score", f"{esg_score} / 100"],
            ["Social Score", "Data not available"],
            ["Governance Score", "Data not available"],
            ["Overall ESG Score", f"{esg_score} / 100 ({status})"],
        ]
        elements.append(_styled_table(esg_rows, [220, 260]))

        elements.append(Paragraph("2. Data-Based Sustainability Recommendations", h2_style))
        top_dept = str(carbon_df.groupby("Department")["CO2_Emission_Tons"].sum().idxmax())
        elements.append(Paragraph(f"• Target decarbonization in {top_dept}, currently the highest-emitting department.", body))
        if renewable_pct < 50:
            elements.append(Paragraph(f"• Renewable energy share is {renewable_pct:.1f}%; increasing clean energy procurement will directly improve the Environmental score.", body))
        else:
            elements.append(Paragraph(f"• Maintain renewable energy share ({renewable_pct:.1f}%) and expand department-level efficiency tracking.", body))

    doc.build(elements, onFirstPage=_add_page_number, onLaterPages=_add_page_number)
    pdf_data = buffer.getvalue()
    buffer.close()
    return pdf_data


def save_pdf_report(pdf_data, filename="ESG_Predictive_Maintenance_Report.pdf"):
    with open(filename, "wb") as file:
        file.write(pdf_data)
    return filename
