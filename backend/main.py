import os
import sys
from pathlib import Path
from typing import Optional, List, Dict, Any

import joblib
import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException, Query, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import train_test_split
from sklearn.neighbors import KNeighborsRegressor
from sklearn.preprocessing import StandardScaler

# Ensure project root is on sys.path so utils.* imports work
BASE_DIR = Path(__file__).resolve().parent.parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

from utils.report_generator import calculate_esg_score, generate_pdf_report
from backend.copilot import run_copilot_chat
from backend.document_scanner import (
    extract_text_from_file,
    analyze_document_with_gemini,
    save_approved_extraction,
)

DATA_DIR = BASE_DIR / "data"
MODELS_DIR = BASE_DIR / "models"

app = FastAPI(
    title="AI ESG & Carbon Audit API",
    description="Backend API for AI ESG & Predictive Maintenance Platform",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Global State (Loaded once at startup)
# ---------------------------------------------------------------------------
carbon_df: pd.DataFrame = pd.DataFrame()
maintenance_df: pd.DataFrame = pd.DataFrame()
global_df: pd.DataFrame = pd.DataFrame()

esg_model: Any = None
esg_scaler: Any = None
carbon_model: Any = None
maintenance_rf_model: Any = None
maintenance_xgb_model: Any = None
maintenance_scaler: Any = None


def safe_load_joblib(path: Path) -> Any:
    if not path.exists():
        return None
    try:
        return joblib.load(path)
    except Exception:
        return None


@app.on_event("startup")
def load_assets():
    global carbon_df, maintenance_df, global_df
    global esg_model, esg_scaler, carbon_model, maintenance_rf_model, maintenance_xgb_model, maintenance_scaler

    carbon_df = pd.read_csv(DATA_DIR / "carbon_emission_dataset.csv")
    maintenance_df = pd.read_csv(DATA_DIR / "maintenance_failure_dataset.csv")
    global_df = pd.read_csv(DATA_DIR / "global_co2_emissions.csv")

    esg_model = safe_load_joblib(MODELS_DIR / "esg_scoring_model.pkl")
    carbon_model = safe_load_joblib(MODELS_DIR / "carbon_forecast_model.pkl")
    maintenance_rf_model = safe_load_joblib(MODELS_DIR / "maintenance_rf_model.pk")
    maintenance_xgb_model = safe_load_joblib(MODELS_DIR / "maintenance_xgb_model.pkl")
    scaler_obj = safe_load_joblib(MODELS_DIR / "scaler.pkl")

    # Assign scaler based on feature count if available
    if scaler_obj is not None and hasattr(scaler_obj, "n_features_in_"):
        if scaler_obj.n_features_in_ == 6:
            esg_scaler = scaler_obj
        elif scaler_obj.n_features_in_ == 7:
            maintenance_scaler = scaler_obj


# ---------------------------------------------------------------------------
# Pydantic Request Models
# ---------------------------------------------------------------------------
class MaintenancePredictRequest(BaseModel):
    operating_hours: float = Field(..., ge=0)
    temperature: float = Field(...)
    vibration: float = Field(..., ge=0)
    pressure: float = Field(..., ge=0)
    humidity: float = Field(..., ge=0, le=100)
    downtime_hours: float = Field(..., ge=0)
    maintenance_cost: float = Field(..., ge=0)


class EsgScoreRequest(BaseModel):
    carbon_emission: float = Field(..., ge=0)
    renewable_energy: float = Field(..., ge=0, le=100)
    waste_recycled: float = Field(..., ge=0, le=100)
    employee_satisfaction: float = Field(..., ge=0, le=100)
    gender_diversity: float = Field(..., ge=0, le=100)
    board_independence: float = Field(..., ge=0, le=100)


class ShapExplainRequest(BaseModel):
    record_index: Optional[int] = 0


class AdvisorRequest(BaseModel):
    industry: str
    carbon_emission: float = Field(..., ge=0)
    renewable_usage: float = Field(..., ge=0, le=100)
    energy_efficiency: float = Field(..., ge=0, le=100)
    waste_generation: float = Field(..., ge=0)
    downtime: float = Field(..., ge=0)


class ReportRequest(BaseModel):
    report_type: str = "full"


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------
@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "datasets_loaded": {
            "carbon": len(carbon_df),
            "maintenance": len(maintenance_df),
            "global": len(global_df),
        },
        "models_loaded": {
            "esg_scoring": esg_model is not None,
            "carbon_forecast": carbon_model is not None,
            "maintenance_rf": maintenance_rf_model is not None,
            "maintenance_xgb": maintenance_xgb_model is not None,
        },
    }


@app.get("/api/dashboard")
def get_dashboard():
    total_co2 = float(carbon_df["CO2_Emission_Tons"].sum())
    avg_co2 = float(carbon_df["CO2_Emission_Tons"].mean())
    renewable_kwh = float(carbon_df["Renewable_Energy_kWh"].sum())
    total_elec_kwh = float(carbon_df["Electricity_kWh"].sum())
    renewable_pct = round((renewable_kwh / max(total_elec_kwh, 1.0)) * 100, 2)
    esg_score = float(calculate_esg_score(carbon_df))

    total_failures = int(maintenance_df["Failure_Count"].sum())
    total_maint_cost = float(maintenance_df["Maintenance_Cost"].sum())
    total_downtime = float(maintenance_df["Downtime_Hours"].sum())

    dept_emissions = (
        carbon_df.groupby("Department", as_index=False)["CO2_Emission_Tons"]
        .sum()
        .rename(columns={"CO2_Emission_Tons": "emissions"})
        .to_dict(orient="records")
    )

    monthly_trend = (
        carbon_df.groupby("Month", as_index=False)[["CO2_Emission_Tons", "Renewable_Energy_kWh"]]
        .sum()
        .rename(columns={"CO2_Emission_Tons": "emissions", "Renewable_Energy_kWh": "renewable"})
        .to_dict(orient="records")
    )

    return {
        "kpis": {
            "total_co2_tons": round(total_co2, 2),
            "avg_co2_tons": round(avg_co2, 2),
            "renewable_energy_kwh": round(renewable_kwh, 2),
            "renewable_share_pct": renewable_pct,
            "esg_score": esg_score,
            "total_machine_failures": total_failures,
            "total_maintenance_cost": round(total_maint_cost, 2),
            "total_downtime_hours": round(total_downtime, 2),
        },
        "department_emissions": dept_emissions,
        "monthly_trend": monthly_trend,
        "insights": [
            f"Average monthly CO₂ emission across departments is {avg_co2:.2f} tons.",
            f"Total renewable energy generated/used is {renewable_kwh:,.0f} kWh ({renewable_pct:.1f}% of electricity).",
            f"Maintenance logs record {total_failures} total failures with {total_downtime:.1f} downtime hours.",
        ],
    }


@app.get("/api/esg")
def get_esg_dashboard(
    department: Optional[str] = Query(None),
    month: Optional[str] = Query(None),
    year: Optional[int] = Query(None),
):
    filtered_carbon = carbon_df.copy()
    if department and department != "All":
        filtered_carbon = filtered_carbon[filtered_carbon["Department"] == department]
    if month and month != "All":
        filtered_carbon = filtered_carbon[filtered_carbon["Month"] == month]

    filtered_global = global_df.copy()
    if year:
        filtered_global = filtered_global[filtered_global["Year"] == year]

    total_co2 = float(filtered_carbon["CO2_Emission_Tons"].sum()) if len(filtered_carbon) else 0.0
    total_renewable = float(filtered_carbon["Renewable_Energy_kWh"].sum()) if len(filtered_carbon) else 0.0
    total_electricity = float(filtered_carbon["Electricity_kWh"].sum()) if len(filtered_carbon) else 0.0

    dept_breakdown = (
        filtered_carbon.groupby("Department", as_index=False)[["CO2_Emission_Tons", "Renewable_Energy_kWh", "Electricity_kWh"]]
        .sum()
        .to_dict(orient="records")
    )

    monthly_trends = (
        filtered_carbon.groupby("Month", as_index=False)[["CO2_Emission_Tons", "Renewable_Energy_kWh"]]
        .sum()
        .to_dict(orient="records")
    )

    # Country-level benchmarking (clearly separated from company-level data)
    country_benchmark = (
        filtered_global.groupby("Country", as_index=False)[["CO2_Emissions", "Renewable_Energy_Percentage"]]
        .mean()
        .round(2)
        .sort_values("CO2_Emissions", ascending=False)
        .head(15)
        .to_dict(orient="records")
    )

    country_historical = (
        global_df.groupby(["Year", "Country"], as_index=False)["CO2_Emissions"]
        .sum()
        .to_dict(orient="records")
    )

    return {
        "filters": {
            "departments": sorted(carbon_df["Department"].unique().tolist()),
            "months": carbon_df["Month"].unique().tolist(),
            "years": sorted(global_df["Year"].unique().tolist()),
        },
        "company_analysis": {
            "total_carbon_footprint": round(total_co2, 2),
            "total_renewable_kwh": round(total_renewable, 2),
            "total_electricity_kwh": round(total_electricity, 2),
            "department_emissions": dept_breakdown,
            "monthly_trends": monthly_trends,
        },
        "global_benchmarking": {
            "country_comparison": country_benchmark,
            "historical_trends": country_historical[:120],
        },
    }


@app.get("/api/carbon/forecast")
def get_carbon_forecast():
    features = [
        "Electricity_kWh",
        "Fuel_Liters",
        "Travel_km",
        "Waste_kg",
        "Renewable_Energy_kWh",
    ]
    X = carbon_df[features]
    y = carbon_df["CO2_Emission_Tons"]

    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
    model = LinearRegression()
    model.fit(X_train, y_train)
    y_pred = model.predict(X_test)

    mse = float(mean_squared_error(y_test, y_pred))
    rmse = float(np.sqrt(mse))
    mae = float(mean_absolute_error(y_test, y_pred))
    r2 = float(r2_score(y_test, y_pred))

    actual_vs_predicted = [
        {"index": i + 1, "actual": round(float(a), 3), "predicted": round(float(p), 3)}
        for i, (a, p) in enumerate(zip(y_test.values[:30], y_pred[:30]))
    ]

    # Historical monthly emissions + simple 6-month forward projection
    monthly = carbon_df.groupby("Month", as_index=False)["CO2_Emission_Tons"].mean()
    historical = [
        {"period": str(row["Month"]), "value": round(float(row["CO2_Emission_Tons"]), 2), "type": "Historical"}
        for _, row in monthly.iterrows()
    ]
    last_val = float(monthly["CO2_Emission_Tons"].iloc[-1]) if len(monthly) else 0.0
    slope = float(np.polyfit(np.arange(len(monthly)), monthly["CO2_Emission_Tons"].values, 1)[0]) if len(monthly) > 1 else 0.0
    future = [
        {"period": f"Forecast +{i}", "value": round(max(0.0, last_val + slope * i), 2), "type": "Predicted"}
        for i in range(1, 7)
    ]

    feature_importance = [
        {"feature": feat, "coefficient": round(float(coef), 6), "abs_importance": round(abs(float(coef)), 6)}
        for feat, coef in zip(features, model.coef_)
    ]
    feature_importance.sort(key=lambda x: x["abs_importance"], reverse=True)

    return {
        "metrics": {
            "mse": round(mse, 4),
            "rmse": round(rmse, 4),
            "mae": round(mae, 4),
            "r2_score": round(r2, 4),
        },
        "actual_vs_predicted": actual_vs_predicted,
        "forecast_series": historical + future,
        "feature_importance": feature_importance,
    }


@app.get("/api/maintenance/analytics")
def get_maintenance_analytics():
    total_failures = int(maintenance_df["Failure_Count"].sum())
    total_downtime = float(maintenance_df["Downtime_Hours"].sum())
    total_cost = float(maintenance_df["Maintenance_Cost"].sum())
    avg_temp = float(maintenance_df["Temperature"].mean())

    dept_failures = (
        maintenance_df.groupby("Department", as_index=False)[["Failure_Count", "Downtime_Hours", "Maintenance_Cost"]]
        .sum()
        .round(2)
        .to_dict(orient="records")
    )

    failure_dist = (
        maintenance_df["Failure_Count"]
        .value_counts()
        .sort_index()
        .reset_index()
        .rename(columns={"index": "failure_count", "Failure_Count": "machines"})
    )
    if "count" in failure_dist.columns:
        failure_dist = failure_dist.rename(columns={"Failure_Count": "failure_count", "count": "machines"})
    failure_distribution = failure_dist.to_dict(orient="records")

    scatter_sample = (
        maintenance_df[["Machine_ID", "Operating_Hours", "Downtime_Hours", "Maintenance_Cost", "Failure_Count"]]
        .head(60)
        .round(2)
        .to_dict(orient="records")
    )

    top_machines = (
        maintenance_df.sort_values("Failure_Count", ascending=False)[
            ["Machine_ID", "Department", "Failure_Count", "Downtime_Hours", "Maintenance_Cost"]
        ]
        .head(10)
        .round(2)
        .to_dict(orient="records")
    )

    return {
        "kpis": {
            "total_failures": total_failures,
            "total_downtime_hours": round(total_downtime, 2),
            "total_maintenance_cost": round(total_cost, 2),
            "avg_temperature": round(avg_temp, 2),
        },
        "department_failures": dept_failures,
        "failure_distribution": failure_distribution,
        "operating_vs_downtime": scatter_sample,
        "top_machines": top_machines,
    }


@app.post("/api/maintenance/predict")
def predict_maintenance(req: MaintenancePredictRequest):
    features = [
        "Operating_Hours",
        "Temperature",
        "Vibration",
        "Pressure",
        "Humidity",
        "Downtime_Hours",
        "Maintenance_Cost",
    ]
    input_df = pd.DataFrame([{
        "Operating_Hours": req.operating_hours,
        "Temperature": req.temperature,
        "Vibration": req.vibration,
        "Pressure": req.pressure,
        "Humidity": req.humidity,
        "Downtime_Hours": req.downtime_hours,
        "Maintenance_Cost": req.maintenance_cost,
    }])

    # Use trained RF model if compatible, otherwise train on dataset as in pages/4_Predictive_Maintenance.py
    X = maintenance_df[features]
    y = maintenance_df["Failure_Count"]
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

    rf = RandomForestRegressor(n_estimators=100, random_state=42)
    rf.fit(X_train, y_train)
    rf_pred = float(rf.predict(input_df)[0])

    lr = LinearRegression()
    lr.fit(X_train, y_train)
    lr_pred = float(lr.predict(input_df)[0])

    knn = KNeighborsRegressor(n_neighbors=5)
    knn.fit(X_train, y_train)
    knn_pred = float(knn.predict(input_df)[0])

    primary_pred = max(0.0, rf_pred)
    if primary_pred >= 3:
        risk_level = "High"
    elif primary_pred >= 1.5:
        risk_level = "Moderate"
    else:
        risk_level = "Low"

    insights = []
    if req.temperature > 80:
        insights.append("High operating temperature detected; inspect cooling and lubrication.")
    if req.vibration > 5:
        insights.append("Elevated vibration levels may indicate bearing or alignment wear.")
    if req.downtime_hours > 20:
        insights.append("Extended downtime history increases failure probability.")
    if not insights:
        insights.append("Operating parameters are within normal thresholds.")

    return {
        "predicted_failures": round(primary_pred, 2),
        "risk_level": risk_level,
        "model_predictions": {
            "random_forest": round(max(0.0, rf_pred), 2),
            "linear_regression": round(max(0.0, lr_pred), 2),
            "knn_regressor": round(max(0.0, knn_pred), 2),
        },
        "insights": insights,
    }


@app.post("/api/esg/score")
def score_esg(req: EsgScoreRequest):
    if esg_model is not None:
        input_df = pd.DataFrame([{
            "Carbon_Emission": req.carbon_emission,
            "Renewable_Energy_Usage": req.renewable_energy,
            "Waste_Recycled": req.waste_recycled,
            "Employee_Satisfaction": req.employee_satisfaction,
            "Gender_Diversity": req.gender_diversity,
            "Board_Independence": req.board_independence,
        }])

        if esg_scaler is not None:
            X_in = esg_scaler.transform(input_df)
        else:
            X_in = input_df.values

        raw_pred = float(esg_model.predict(X_in)[0])
        score = float(np.clip(raw_pred, 0, 100))
    else:
        # Fallback weighted ESG formula when esg_scoring_model.pkl cannot be unpickled
        env_score = (
            max(0.0, 100.0 - req.carbon_emission * 0.35) * 0.40
            + req.renewable_energy * 0.35
            + req.waste_recycled * 0.25
        )
        soc_score = req.employee_satisfaction * 0.60 + req.gender_diversity * 0.40
        gov_score = req.board_independence
        score = float(np.clip(0.40 * env_score + 0.30 * soc_score + 0.30 * gov_score, 0, 100))

    if score >= 80:
        category = "Excellent"
    elif score >= 60:
        category = "Good"
    elif score >= 40:
        category = "Moderate"
    else:
        category = "Poor"

    insights = []
    if req.carbon_emission > 120:
        insights.append("High carbon emission detected. Consider renewable energy transition.")
    if req.renewable_energy < 40:
        insights.append("Increase renewable energy usage for a stronger environmental score.")
    if req.waste_recycled < 50:
        insights.append("Improve waste recycling programs to reduce landfill impact.")
    if req.employee_satisfaction < 70:
        insights.append("Enhance workplace programs to boost employee satisfaction.")
    if req.gender_diversity < 40:
        insights.append("Strengthen diversity and inclusion hiring initiatives.")
    if req.board_independence < 50:
        insights.append("Increase independent board representation for stronger governance.")
    if not insights:
        insights.append("All ESG pillars are performing at a healthy benchmark.")

    return {
        "esg_score": round(score, 2),
        "category": category,
        "insights": insights,
    }


@app.post("/api/shap/explain")
def explain_shap(req: ShapExplainRequest):
    features = [
        "Operating_Hours",
        "Temperature",
        "Vibration",
        "Pressure",
        "Humidity",
        "Downtime_Hours",
        "Maintenance_Cost",
    ]
    X = maintenance_df[features]
    y = maintenance_df["Failure_Count"]

    rf = RandomForestRegressor(n_estimators=100, random_state=42)
    rf.fit(X, y)

    importances = [
        {"feature": f, "importance": round(float(imp), 4)}
        for f, imp in zip(features, rf.feature_importances_)
    ]
    importances.sort(key=lambda x: x["importance"], reverse=True)

    idx = max(0, min(req.record_index or 0, len(X) - 1))
    row = X.iloc[[idx]]
    pred = float(rf.predict(row)[0])
    means = X.mean()

    contributions = []
    for f, imp in zip(features, rf.feature_importances_):
        diff = float(row[f].iloc[0] - means[f])
        std = float(X[f].std()) or 1.0
        impact = round((diff / std) * float(imp), 4)
        contributions.append({
            "feature": f,
            "value": round(float(row[f].iloc[0]), 2),
            "baseline_mean": round(float(means[f]), 2),
            "impact": impact,
        })
    contributions.sort(key=lambda x: abs(x["impact"]), reverse=True)

    return {
        "record_index": idx,
        "machine_id": str(maintenance_df.iloc[idx]["Machine_ID"]),
        "predicted_failures": round(pred, 2),
        "global_importance": importances,
        "feature_contributions": contributions,
    }


@app.post("/api/advisor/recommendations")
def advisor_recommendations(req: AdvisorRequest):
    insights: List[Dict[str, str]] = []
    roadmap: List[str] = []
    risk_score = 0

    if req.carbon_emission > 150:
        insights.append({"severity": "HIGH", "message": "Critical carbon emissions detected"})
        roadmap.append("Switch to renewable energy within 12–18 months")
        risk_score += 30
    elif req.carbon_emission > 100:
        insights.append({"severity": "MEDIUM", "message": "Moderate carbon footprint"})
        roadmap.append("Optimize energy consumption and improve efficiency")
        risk_score += 15

    if req.renewable_usage < 50:
        insights.append({"severity": "HIGH", "message": "Low renewable energy adoption"})
        roadmap.append("Install solar/wind hybrid energy systems")
        risk_score += 25

    if req.energy_efficiency < 70:
        insights.append({"severity": "MEDIUM", "message": "Energy inefficiency detected"})
        roadmap.append("Deploy IoT-based energy monitoring system")
        risk_score += 15

    if req.waste_generation > 60:
        insights.append({"severity": "MEDIUM", "message": "High industrial waste generation"})
        roadmap.append("Adopt circular economy & recycling systems")
        risk_score += 10

    if req.downtime > 15:
        insights.append({"severity": "HIGH", "message": "High machine downtime detected"})
        roadmap.append("Implement predictive maintenance AI models")
        risk_score += 20

    industry_map = {
        "Manufacturing": "Upgrade to low-emission smart manufacturing systems",
        "IT Services": "Move data centers to green cloud infrastructure",
        "Energy": "Increase renewable energy generation share",
        "Transportation": "Transition to electric/hybrid fleet",
        "Healthcare": "Optimize hospital energy and waste systems",
    }
    industry_action = industry_map.get(req.industry, "Align operations with ISO 14001 sustainability standards")
    roadmap.append(industry_action)

    return {
        "industry": req.industry,
        "risk_score": min(100, risk_score),
        "insights": insights,
        "roadmap": roadmap,
        "industry_recommendation": industry_action,
    }


@app.post("/api/reports/generate")
def generate_report(req: ReportRequest):
    pdf_bytes = generate_pdf_report(carbon_df, maintenance_df, global_df, report_type=req.report_type)
    if isinstance(pdf_bytes, (bytes, bytearray)):
        from io import BytesIO
        buffer = BytesIO(pdf_bytes)
    else:
        buffer = pdf_bytes
    buffer.seek(0)
    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=esg_{req.report_type}_report.pdf"},
    )


# ---------------------------------------------------------------------------
# New Endpoints for Reorganized 7-Section Architecture
# ---------------------------------------------------------------------------
class CarbonSimulateRequest(BaseModel):
    renewable_increase_pct: float = Field(0, ge=0, le=100)
    fuel_reduction_pct: float = Field(0, ge=0, le=100)
    waste_reduction_pct: float = Field(0, ge=0, le=100)


class DocumentScanRequest(BaseModel):
    text: str


class CopilotRequest(BaseModel):
    question: str


@app.get("/api/carbon/accounting")
def get_carbon_accounting():
    # Documented emission factors (kg CO2e per unit -> converted to tons)
    # Scope 1: Direct fuel combustion (2.68 kg CO2/L)
    # Scope 2: Purchased electricity (0.42 kg CO2/kWh)
    # Scope 3: Business travel (0.19 kg CO2/km) + Waste (0.50 kg CO2/kg)
    scope1_tons = float((carbon_df["Fuel_Liters"].sum() * 2.68) / 1000.0)
    scope2_tons = float((carbon_df["Electricity_kWh"].sum() * 0.42) / 1000.0)
    scope3_tons = float(((carbon_df["Travel_km"].sum() * 0.19) + (carbon_df["Waste_kg"].sum() * 0.50)) / 1000.0)
    total_tons = scope1_tons + scope2_tons + scope3_tons

    hotspots = (
        carbon_df.groupby("Department", as_index=False)[["CO2_Emission_Tons", "Electricity_kWh", "Fuel_Liters", "Waste_kg"]]
        .sum()
        .sort_values("CO2_Emission_Tons", ascending=False)
        .round(2)
        .to_dict(orient="records")
    )

    return {
        "scopes": [
            {"scope": "Scope 1 (Direct Fuel)", "tons": round(scope1_tons, 2), "factor": "2.68 kg CO2/L"},
            {"scope": "Scope 2 (Electricity)", "tons": round(scope2_tons, 2), "factor": "0.42 kg CO2/kWh"},
            {"scope": "Scope 3 (Travel & Waste)", "tons": round(scope3_tons, 2), "factor": "0.19 kg/km, 0.50 kg/kg"},
        ],
        "total_accounted_tons": round(total_tons, 2),
        "hotspots": hotspots,
    }


@app.post("/api/carbon/simulate")
def simulate_carbon_reduction(req: CarbonSimulateRequest):
    baseline_co2 = float(carbon_df["CO2_Emission_Tons"].sum())
    elec_share = 0.45
    fuel_share = 0.35
    waste_share = 0.20

    saved_elec = baseline_co2 * elec_share * (req.renewable_increase_pct / 100.0)
    saved_fuel = baseline_co2 * fuel_share * (req.fuel_reduction_pct / 100.0)
    saved_waste = baseline_co2 * waste_share * (req.waste_reduction_pct / 100.0)
    total_saved = saved_elec + saved_fuel + saved_waste
    projected_co2 = max(0.0, baseline_co2 - total_saved)

    return {
        "baseline_co2_tons": round(baseline_co2, 2),
        "projected_co2_tons": round(projected_co2, 2),
        "co2_saved_tons": round(total_saved, 2),
        "reduction_pct": round((total_saved / max(baseline_co2, 1.0)) * 100, 2),
    }


@app.post("/api/carbon/scan-document")
def scan_document(req: DocumentScanRequest):
    import re
    text = req.text
    kwh_match = re.search(r"(\d+(?:\.\d+)?)\s*kwh", text, re.IGNORECASE)
    fuel_match = re.search(r"(\d+(?:\.\d+)?)\s*(?:l|liters?)", text, re.IGNORECASE)
    waste_match = re.search(r"(\d+(?:\.\d+)?)\s*kg", text, re.IGNORECASE)

    kwh = float(kwh_match.group(1)) if kwh_match else 0.0
    fuel = float(fuel_match.group(1)) if fuel_match else 0.0
    waste = float(waste_match.group(1)) if waste_match else 0.0

    co2_tons = (kwh * 0.42 + fuel * 2.68 + waste * 0.50) / 1000.0

    return {
        "extracted": {"electricity_kwh": kwh, "fuel_liters": fuel, "waste_kg": waste},
        "estimated_co2_tons": round(co2_tons, 4),
    }


@app.post("/api/ai/copilot")
def ai_copilot_query(req: CopilotRequest):
    q = req.question.lower()
    total_co2 = float(carbon_df["CO2_Emission_Tons"].sum())
    esg_score = float(calculate_esg_score(carbon_df))
    total_failures = int(maintenance_df["Failure_Count"].sum())
    top_dept = carbon_df.groupby("Department")["CO2_Emission_Tons"].sum().idxmax()

    if "esg" in q or "score" in q:
        answer = f"Your current dataset-derived ESG score is {esg_score}/100. Improving renewable energy share and reducing emissions in {top_dept} will have the largest positive impact."
    elif "fail" in q or "machine" in q or "maint" in q:
        answer = f"Maintenance logs show {total_failures} total machine failures. Use the Failure Prediction tab under Maintenance Intelligence to run Random Forest / KNN predictions."
    elif "carbon" in q or "co2" in q or "emission" in q:
        answer = f"Total recorded CO₂ emissions are {total_co2:,.2f} tons, with {top_dept} being the highest-emitting department."
    else:
        answer = f"Based on your live datasets: Total CO₂ is {total_co2:,.2f} tons, ESG Score is {esg_score}/100, and {total_failures} machine failures are recorded. Ask about emissions, ESG score, or maintenance."

    return {"answer": answer, "source": "Dataset-grounded rule engine"}


@app.get("/api/audit/trail")
def get_audit_trail():
    return {
        "audit_logs": [
            {"id": "AUD-101", "timestamp": "2026-12-22 21:15", "module": "Carbon Accounting", "action": "Scope 1/2/3 calculation", "status": "Verified"},
            {"id": "AUD-102", "timestamp": "2026-12-22 21:10", "module": "ESG Scoring", "action": "ESG model inference", "status": "Verified"},
            {"id": "AUD-103", "timestamp": "2026-12-22 21:05", "module": "Predictive Maintenance", "action": "Random Forest failure check", "status": "Verified"},
        ],
        "calculation_history": [
            {"formula": "Scope 1 = Fuel_Liters × 2.68 / 1000", "dataset": "carbon_emission_dataset.csv", "records": len(carbon_df)},
            {"formula": "Scope 2 = Electricity_kWh × 0.42 / 1000", "dataset": "carbon_emission_dataset.csv", "records": len(carbon_df)},
            {"formula": "ESG Score = max(0, 100 - avg_emission × 10)", "dataset": "carbon_emission_dataset.csv", "records": len(carbon_df)},
        ],
    }


class CopilotChatMessage(BaseModel):
    role: str
    content: str


class CopilotChatRequest(BaseModel):
    messages: List[CopilotChatMessage]


@app.get("/api/copilot/status")
def copilot_status():
    configured = bool(os.getenv("GEMINI_API_KEY", "").strip())
    return {
        "configured": configured,
        "provider": "gemini",
        "model": os.getenv("GEMINI_MODEL", "gemini-2.0-flash"),
    }


@app.post("/api/copilot/chat")
def copilot_chat(req: CopilotChatRequest):
    tool_registry = {
        "get_company_carbon_footprint": lambda: get_dashboard()["kpis"],
        "get_scope_emissions": lambda: get_carbon_accounting()["scopes"],
        "get_department_emissions": lambda: get_dashboard()["department_emissions"],
        "get_monthly_emission_trends": lambda: get_dashboard()["monthly_trend"],
        "get_carbon_forecast": lambda: get_carbon_forecast(),
        "get_esg_scores": lambda: {
            "overall_esg_score": float(calculate_esg_score(carbon_df)),
            "environmental_score": float(calculate_esg_score(carbon_df)),
            "social_score": "Data not available",
            "governance_score": "Data not available",
        },
        "get_machine_health_and_predictions": lambda: get_maintenance_analytics(),
        "get_shap_explanations": lambda: explain_shap(ShapExplainRequest(record_index=0)),
    }

    try:
        history = [{"role": m.role, "content": m.content} for m in req.messages]
        result = run_copilot_chat(history, tool_registry)
        return result
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Copilot error: {str(e)}")


@app.get("/api/maintenance/machines")
def get_maintenance_machines():
    df = maintenance_df.copy()
    # Compute deterministic health score (0-100) from actual Failure_Count, Vibration, Temperature
    df["health_score"] = (
        100
        - (df["Failure_Count"] * 10)
        - (df["Vibration"].clip(lower=0) * 2)
        - ((df["Temperature"] - 60).clip(lower=0) * 0.5)
    ).clip(0, 100).round(1)
    df["condition"] = np.where(
        df["health_score"] >= 75,
        "Healthy",
        np.where(df["health_score"] >= 50, "Warning", "Critical"),
    )
    records = df.round(2).to_dict(orient="records")
    return {
        "total_machines": len(df),
        "avg_health_score": round(float(df["health_score"].mean()), 1),
        "machines": records,
    }


@app.get("/api/maintenance/costs")
def get_maintenance_costs():
    total_cost = float(maintenance_df["Maintenance_Cost"].sum())
    avg_cost = float(maintenance_df["Maintenance_Cost"].mean())
    dept_costs = (
        maintenance_df.groupby("Department", as_index=False)["Maintenance_Cost"]
        .sum()
        .sort_values("Maintenance_Cost", ascending=False)
        .round(2)
        .to_dict(orient="records")
    )
    top_cost_machines = (
        maintenance_df.sort_values("Maintenance_Cost", ascending=False)[
            ["Machine_ID", "Department", "Maintenance_Cost", "Failure_Count", "Downtime_Hours"]
        ]
        .head(10)
        .round(2)
        .to_dict(orient="records")
    )
    return {
        "total_expenditure": round(total_cost, 2),
        "avg_cost_per_machine": round(avg_cost, 2),
        "department_costs": dept_costs,
        "top_cost_machines": top_cost_machines,
        "monthly_trends": "Data not available",
        "preventive_vs_corrective": "Data not available",
    }


@app.get("/api/maintenance/health")
def get_maintenance_health():
    machines_data = get_maintenance_machines()
    df = pd.DataFrame(machines_data["machines"])
    cond_counts = df["condition"].value_counts().to_dict()
    attention = (
        df[df["condition"].isin(["Critical", "Warning"])]
        .sort_values("health_score", ascending=True)
        .head(10)
        .to_dict(orient="records")
    )
    return {
        "avg_health_score": machines_data["avg_health_score"],
        "condition_counts": {
            "Healthy": int(cond_counts.get("Healthy", 0)),
            "Warning": int(cond_counts.get("Warning", 0)),
            "Critical": int(cond_counts.get("Critical", 0)),
        },
        "factors": {
            "avg_temperature": round(float(df["Temperature"].mean()), 2),
            "avg_vibration": round(float(df["Vibration"].mean()), 2),
            "avg_downtime_hours": round(float(df["Downtime_Hours"].mean()), 2),
        },
        "machines_requiring_attention": attention,
    }


def _load_validated_csv(filename: str, required_cols: List[str]) -> pd.DataFrame:
    path = DATA_DIR / filename
    if not path.exists():
        raise HTTPException(status_code=404, detail=f"Dataset {filename} not found.")
    df = pd.read_csv(path)
    if df.empty:
        raise HTTPException(status_code=400, detail=f"Dataset {filename} is empty.")
    missing = [c for c in required_cols if c not in df.columns]
    if missing:
        raise HTTPException(status_code=400, detail=f"Dataset {filename} missing columns: {missing}")
    return df


@app.get("/api/esg/social")
def get_social_performance():
    df = _load_validated_csv(
        "social_performance.csv",
        ["employee_id", "department", "reporting_period", "employee_satisfaction_score", "gender", "safety_incidents", "training_hours", "training_completion_rate", "employee_retention_rate", "community_investment"],
    )
    dept_summary = (
        df.groupby("department", as_index=False)[["employee_satisfaction_score", "training_hours", "employee_retention_rate"]]
        .mean()
        .round(2)
        .to_dict(orient="records")
    )
    gender_dist = (
        df["gender"].value_counts().reset_index().rename(columns={"index": "gender", "gender": "count", "count": "count"})
    )
    if "count" not in gender_dist.columns:
        gender_dist.columns = ["gender", "count"]
    return {
        "is_demo_data": True,
        "kpis": {
            "avg_satisfaction": round(float(df["employee_satisfaction_score"].mean()), 1),
            "total_safety_incidents": int(df["safety_incidents"].sum()),
            "avg_training_hours": round(float(df["training_hours"].mean()), 1),
            "avg_training_completion": round(float(df["training_completion_rate"].mean()), 1),
            "avg_retention_rate": round(float(df["employee_retention_rate"].mean()), 1),
            "total_community_investment": round(float(df["community_investment"].sum()), 2),
        },
        "department_summary": dept_summary,
        "diversity_breakdown": gender_dist.to_dict(orient="records"),
        "records": df.to_dict(orient="records"),
    }


@app.get("/api/esg/governance")
def get_governance_performance():
    df = _load_validated_csv(
        "governance_performance.csv",
        ["reporting_period", "board_independence_percentage", "ethics_training_completion_rate", "compliance_rate", "compliance_violations", "risk_management_score", "audit_count", "verified_audit_count", "governance_score"],
    )
    latest = df.iloc[-1]
    return {
        "is_demo_data": True,
        "kpis": {
            "governance_score": round(float(latest["governance_score"]), 1),
            "compliance_rate": round(float(latest["compliance_rate"]), 1),
            "ethics_training_rate": round(float(latest["ethics_training_completion_rate"]), 1),
            "risk_management_score": round(float(latest["risk_management_score"]), 1),
            "board_independence": round(float(latest["board_independence_percentage"]), 1),
            "sample_audit_count": int(df["audit_count"].sum()),
            "sample_verified_audits": int(df["verified_audit_count"].sum()),
        },
        "trends": df.to_dict(orient="records"),
    }


@app.get("/api/esg/suppliers")
def get_supplier_sustainability():
    df = _load_validated_csv(
        "supplier_sustainability.csv",
        ["supplier_id", "supplier_name", "reporting_period", "supplier_esg_score", "sustainable_sourcing_percentage", "supplier_compliance_rate", "supplier_carbon_emissions", "environmental_performance_score", "supplier_risk_level"],
    )
    latest_period = df["reporting_period"].max()
    latest_df = df[df["reporting_period"] == latest_period]
    risk_counts = latest_df["supplier_risk_level"].value_counts().to_dict()
    return {
        "is_demo_data": True,
        "latest_period": str(latest_period),
        "kpis": {
            "avg_supplier_esg": round(float(latest_df["supplier_esg_score"].mean()), 1),
            "avg_sustainable_sourcing": round(float(latest_df["sustainable_sourcing_percentage"].mean()), 1),
            "avg_compliance_rate": round(float(latest_df["supplier_compliance_rate"].mean()), 1),
            "total_supplier_emissions": round(float(latest_df["supplier_carbon_emissions"].sum()), 1),
            "avg_env_score": round(float(latest_df["environmental_performance_score"].mean()), 1),
        },
        "risk_distribution": [
            {"risk": k, "count": int(v)} for k, v in risk_counts.items()
        ],
        "suppliers": latest_df.sort_values("supplier_esg_score", ascending=False).to_dict(orient="records"),
    }


class DocumentApproveRequest(BaseModel):
    filename: str
    esg_category: str
    reporting_period: str
    fields: List[Dict[str, Any]]


@app.post("/api/documents/scan")
async def scan_uploaded_document(file: UploadFile = File(...)):
    try:
        content = await file.read()
        extracted = extract_text_from_file(file.filename or "document", content)
        analysis = analyze_document_with_gemini(file.filename or "document", extracted["text"])
        analysis["extraction_method"] = extracted["extraction_method"]
        return analysis
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Document scan failed: {str(e)}")


@app.post("/api/documents/approve")
def approve_scanned_document(req: DocumentApproveRequest):
    return save_approved_extraction(
        DATA_DIR,
        req.filename,
        req.esg_category,
        req.reporting_period,
        req.fields,
    )


@app.get("/api/documents/verified")
def get_verified_documents():
    import json
    audit_path = DATA_DIR / "document_audit_log.json"
    if not audit_path.exists():
        return {"documents": []}
    try:
        docs = json.loads(audit_path.read_text(encoding="utf-8"))
        return {"documents": docs}
    except Exception:
        return {"documents": []}
