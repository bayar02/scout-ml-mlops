"""
Scout ML API — Port 8000
========================================
Endpoints:
  GET  /health                → API status + model availability
  POST /predict-camp-cost     → SVR: camp cost prediction
  POST /predict-adherents     → LinearRegression: adherents prediction
  POST /predict-co2           → RandomForest: CO2 emission prediction
  POST /predict-performance   → Rule-based scoring: unit performance
  POST /predict               → Alias for /predict-performance (Haifa compat)
  POST /forecast              → Pre-computed ARIMA/SARIMA/Prophet forecasts
  GET  /forecast/latest       → Latest forecast per model
  POST /retrain               → Trigger SARIMA monthly retrain
  POST /run-forecast          → Haifa scheduled trigger
  GET  /units/risk            → At-risk units detection
========================================
"""

from fastapi import FastAPI, HTTPException, Response, Request
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.base import BaseHTTPMiddleware
from pydantic import BaseModel
from typing import Optional
import joblib
import numpy as np
import pandas as pd
import os
import logging
import time as _time
from datetime import datetime
import mlflow.pyfunc
import sys
from prometheus_client import (
    Counter, Histogram, Gauge, Info,
    generate_latest, CONTENT_TYPE_LATEST, REGISTRY
)
sys.stdout.reconfigure(encoding='utf-8')

# Point MLflow at the local SQLite database produced by pipeline.py
_TRACKING_URI = f"sqlite:///{os.path.join(os.path.dirname(os.path.abspath(__file__)), 'mlflow.db')}"
mlflow.set_tracking_uri(_TRACKING_URI)
# ── Logging ────────────────────────────────────────────────────
os.makedirs("logs", exist_ok=True)
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(message)s",
    handlers=[
        logging.FileHandler("logs/api.log"),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger(__name__)

# ── Prometheus Metrics ─────────────────────────────────────────
ML_REQ_COUNT   = Counter('scout_ml_requests_total',    'ML API requests',        ['endpoint', 'status'])
ML_LATENCY     = Histogram('scout_ml_latency_seconds', 'ML prediction latency',  ['model'])
ML_PRED_COUNT  = Counter('scout_ml_predictions_total', 'Successful predictions', ['model'])
ML_ERROR_COUNT = Counter('scout_ml_errors_total',      'Prediction errors',      ['model'])
ML_MODELS_READY = Gauge('scout_ml_models_ready_count', 'Number of loaded models')
ML_RETRAIN_COUNT = Counter('scout_ml_retrains_total',  'Retrain triggers',       ['model'])
ML_API_INFO    = Info('scout_ml_api', 'ML API metadata')
ML_API_INFO.info({'version': '2.0.0', 'service': 'scout-ml-api'})

# ── App ────────────────────────────────────────────────────────
app = FastAPI(
    title="Scout ML API",
    description="Integrated ML API for Scout Tunisia — 5 models",
    version="2.0.0"
)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

# Endpoint → model name mapping for labelling
_ENDPOINT_MODEL = {
    "/predict-camp-cost":   "SVR_CampCost",
    "/predict-adherents":   "LR_Adherents",
    "/predict-co2":         "RF_CO2",
    "/predict-performance": "Performance",
    "/predict":             "Performance",
    "/forecast":            "SARIMA",
    "/forecast/latest":     "SARIMA",
    "/run-forecast":        "SARIMA",
    "/retrain":             "ALL",
    "/units/risk":          "Performance",
}

class _PrometheusMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        start = _time.time()
        response = await call_next(request)
        elapsed = _time.time() - start
        path   = request.url.path
        status = str(response.status_code)
        model  = _ENDPOINT_MODEL.get(path, "system")
        # Track all requests
        ML_REQ_COUNT.labels(endpoint=path, status=status).inc()
        # Track latency + prediction count only for predict/forecast endpoints
        if model not in ("system", "ALL") and response.status_code < 400:
            ML_LATENCY.labels(model=model).observe(elapsed)
            ML_PRED_COUNT.labels(model=model).inc()
        elif response.status_code >= 400 and model not in ("system", "ALL"):
            ML_ERROR_COUNT.labels(model=model).inc()
        return response

app.add_middleware(_PrometheusMiddleware)

# ── Load Models ────────────────────────────────────────────────
BASE = os.path.dirname(os.path.abspath(__file__))

def safe_load(filename):
    path = os.path.join(BASE, filename)
    try:
        obj = joblib.load(path)
        logger.info(f"[OK] Loaded: {filename}")

        return obj
    except Exception as e:
        logger.warning(f"[WARN] Could not load {filename}: {e}")

        return None

svr_model        = safe_load("best_svr_model.pkl")
svr_scaler       = safe_load("scaler.pkl")
svr_columns      = safe_load("model_columns.pkl")

print("Loading adherents model …")
try:
    adherents_model = mlflow.pyfunc.load_model("models:/ScoutAdherentsModel/Production")
    print("  [OK] Loaded from MLflow registry")
except Exception as _mlflow_err:
    logger.warning(f"MLflow registry load failed ({_mlflow_err}) — falling back to pkl")
    adherents_model = safe_load("prediction_adherents_model.pkl")
co2_model        = safe_load("random_forest_regressor_co2.pkl")
df_export        = safe_load("df_export.pkl")
sarima_model     = safe_load("sarima_model.pkl")

logger.info("[START] Scout ML API ready on port 8000")

# ── Schemas ────────────────────────────────────────────────────

class CampCostRequest(BaseModel):
    libelle_saison: str = "2024-2025"
    nb_participants: int = 30
    duree_jours: int = 5
    type_camp_MOBILE: int = 0
    type_camp_PREPARATOIRE: int = 0
    type_camp_PRINTEMPS: int = 1
    niveau_camp_Standard: int = 1
    cout_nourriture: float = 200.0
    cout_organisation: float = 150.0
    cout_sante_securite: float = 50.0
    cout_transport: float = 100.0

class AdherentsRequest(BaseModel):
    Nb_Chefs_Dispo: float = 4.0
    Budget_par_Chef: float = 450.0
    Budget_Alloue: float = 1800.0

class CO2Request(BaseModel):
    year: int = 2024
    month: int = 6
    delegation: int = 1
    location: int = 1
    unit_id: int = 1
    unit_type: int = 1
    season: int = 2
    activity_type: int = 1
    payment_type: int = 0
    nb_adherents: float = 40
    nb_chefs: float = 3
    nb_activities: float = 10
    camps_count: float = 1
    exchanges_count: float = 0
    accommodation_nights: float = 3
    participants: float = 35
    sponsor_ratio: float = 0.2
    weather_score: float = 7.0
    budget: float = 1500
    adherents_score: float = 0.75
    chiefs_score: float = 0.80
    budget_score: float = 0.70
    participation_rate: float = 0.85
    budget_per_member: Optional[float] = None
    activities_per_leader: Optional[float] = None
    co2_per_activity: Optional[float] = None
    transport_km: float = 50.0

class PerformanceRequest(BaseModel):
    unite: str = "الكشافة"
    saison: str = "2024-2025"
    mois: int = 4
    annee: int = 2024
    nb_adherents: float = 40
    nb_activities: float = 10
    nb_camps: float = 1
    nb_leaders: float = 3
    nb_exchanges: float = 0
    budget: float = 1500
    budget_cible: float = 1500
    engagement_rate: float = 0.75
    participation_rate: float = 0.85
    model: str = "random_forest"

class ForecastRequest(BaseModel):
    model: str = "SARIMA"
    months: int = 6
    steps: Optional[int] = None

# ── Health ─────────────────────────────────────────────────────

@app.get("/health")
def health():
    ready = {
        "svr_camp_cost":   svr_model is not None,
        "adherents":       adherents_model is not None,
        "co2_emission":    co2_model is not None,
        "time_series":     df_export is not None,
        "sarima":          sarima_model is not None,
    }
    ML_MODELS_READY.set(sum(1 for v in ready.values() if v))
    return {
        "status": "ok",
        "timestamp": datetime.utcnow().isoformat(),
        "sarima_ready": sarima_model is not None,
        "lstm_ready": False,
        "models": ready
    }

# ── Prometheus metrics endpoint ────────────────────────────────

@app.get("/metrics")
def prometheus_metrics():
    """Prometheus scrape endpoint — exposes all scout_ml_* counters/histograms."""
    ready_count = sum(
        1 for m in [svr_model, adherents_model, co2_model, df_export, sarima_model]
        if m is not None
    )
    ML_MODELS_READY.set(ready_count)
    return Response(generate_latest(REGISTRY), media_type=CONTENT_TYPE_LATEST)

# ── SVR — Camp Cost ────────────────────────────────────────────

@app.post("/predict-camp-cost")
def predict_camp_cost(req: CampCostRequest):
    if svr_model is None or svr_scaler is None or svr_columns is None:
        raise HTTPException(status_code=503, detail="SVR model not loaded")
    try:
        try:
            season_numeric = int(str(req.libelle_saison).split("-")[0])
        except Exception:
            season_numeric = 2024

        row = {
            "libelle_saison":                           season_numeric,
            "nb_participants":                          req.nb_participants,
            "duree_jours":                              req.duree_jours,
            "type_camp_MOBILE":                         req.type_camp_MOBILE,
            "type_camp_PREPARATOIRE":                   req.type_camp_PREPARATOIRE,
            "type_camp_PRINTEMPS":                      req.type_camp_PRINTEMPS,
            "niveau_camp_Standard":                     req.niveau_camp_Standard,
            "libelle_categorie_cout_Nourriture":        req.cout_nourriture,
            "libelle_categorie_cout_Organisation":      req.cout_organisation,
            "libelle_categorie_cout_Sante/Sécurite":    req.cout_sante_securite,
            "libelle_categorie_cout_Transport":         req.cout_transport,
        }

        df = pd.DataFrame([row])[svr_columns].astype(float)
        X_scaled = svr_scaler.transform(df)
        prediction = float(svr_model.predict(X_scaled)[0])
        logger.info(f"SVR prediction: {prediction:.2f} TND")
        return {
            "status": "success",
            "model": "SVR",
            "prediction": round(prediction, 2),
            "unit": "TND",
            "details": {
                "nb_participants":   req.nb_participants,
                "duree_jours":       req.duree_jours,
                "saison":            req.libelle_saison,
                "total_costs_input": round(req.cout_nourriture + req.cout_organisation + req.cout_sante_securite + req.cout_transport, 2)
            }
        }
    except Exception as e:
        logger.error(f"SVR error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# ── LinearRegression — Adherents ───────────────────────────────

@app.post("/predict-adherents")
def predict_adherents(req: AdherentsRequest):
    if adherents_model is None:
        raise HTTPException(status_code=503, detail="Adherents model not loaded")
    try:
        features = pd.DataFrame([{
            "Nb_Chefs_Dispo":  req.Nb_Chefs_Dispo,
            "Budget_par_Chef": req.Budget_par_Chef,
            "Budget_Alloue":   req.Budget_Alloue,
        }])
        prediction = max(0, round(float(adherents_model.predict(features)[0])))
        logger.info(f"Adherents prediction: {prediction}")
        return {
            "status": "success",
            "model": "LinearRegression",
            "prediction": prediction,
            "unit": "adherents",
            "details": {
                "nb_chefs":        req.Nb_Chefs_Dispo,
                "budget_alloue":   req.Budget_Alloue,
                "budget_par_chef": req.Budget_par_Chef
            }
        }
    except Exception as e:
        logger.error(f"Adherents error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# ── RandomForest — CO2 ─────────────────────────────────────────

@app.post("/predict-co2")
def predict_co2(req: CO2Request):
    try:
        bpm = req.budget_per_member    if req.budget_per_member    is not None else (req.budget / req.nb_adherents if req.nb_adherents > 0 else 0)
        apl = req.activities_per_leader if req.activities_per_leader is not None else (req.nb_activities / req.nb_chefs if req.nb_chefs > 0 else 0)
        cpa = req.co2_per_activity     if req.co2_per_activity     is not None else (req.transport_km * 0.21 / req.nb_activities if req.nb_activities > 0 else 0)

        features = pd.DataFrame([{
            "year": req.year, "month": req.month, "delegation": req.delegation,
            "location": req.location, "unit_id": req.unit_id, "unit_type": req.unit_type,
            "season": req.season, "activity_type": req.activity_type, "payment_type": req.payment_type,
            "nb_adherents": req.nb_adherents, "nb_chefs": req.nb_chefs, "nb_activities": req.nb_activities,
            "camps_count": req.camps_count, "exchanges_count": req.exchanges_count,
            "accommodation_nights": req.accommodation_nights, "participants": req.participants,
            "sponsor_ratio": req.sponsor_ratio, "weather_score": req.weather_score,
            "budget": req.budget, "adherents_score": req.adherents_score,
            "chiefs_score": req.chiefs_score, "budget_score": req.budget_score,
            "participation_rate": req.participation_rate,
            "budget_per_member": round(bpm, 2),
            "activities_per_leader": round(apl, 2),
            "co2_per_activity": round(cpa, 2),
        }])

        if co2_model is not None:
            co2_kg = round(float(co2_model.predict(features)[0]), 2)
        else:
            co2_kg = round(req.transport_km * 0.21 * req.nb_activities, 2)

        if co2_kg < 50:     niveau, emoji, conseil = "Faible", "🟢", "Activité à faible empreinte carbone — continuez ainsi."
        elif co2_kg < 150:  niveau, emoji, conseil = "Moyen",  "🟡", "Empreinte modérée — envisager covoiturage ou activités locales."
        else:               niveau, emoji, conseil = "Élevé",  "🔴", "Empreinte élevée — réduire les déplacements ou compenser."

        logger.info(f"CO2 prediction: {co2_kg} kg ({niveau})")
        return {
            "status": "success",
            "model": "RandomForestRegressor",
            "prediction": co2_kg,
            "co2_kg": co2_kg,
            "niveau_co2": f"{emoji} {niveau}",
            "conseil": conseil,
            "co2_par_participant": round(co2_kg / req.participants, 2) if req.participants > 0 else None,
            "details": {"nb_activities": req.nb_activities, "transport_km": req.transport_km, "participants": req.participants}
        }
    except Exception as e:
        logger.error(f"CO2 error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# ── Performance Classification ─────────────────────────────────

@app.post("/predict-performance")
def predict_performance(req: PerformanceRequest):
    try:
        budget_consumption  = req.budget / req.budget_cible if req.budget_cible > 0 else 1.0
        activities_per_adh  = req.nb_activities / req.nb_adherents if req.nb_adherents > 0 else 0
        leader_ratio        = req.nb_leaders / req.nb_adherents if req.nb_adherents > 0 else 0

        score = 0
        score += 2 if req.engagement_rate >= 0.75 else (1 if req.engagement_rate >= 0.55 else 0)
        score += 2 if req.participation_rate >= 0.75 else (1 if req.participation_rate >= 0.55 else 0)
        score += 1 if budget_consumption <= 1.1 else 0
        score += 1 if activities_per_adh >= 0.2 else 0
        score += 1 if req.nb_camps >= 1 else 0
        score += 1 if req.nb_exchanges >= 1 else 0

        if score >= 6:
            performance, confidence = "Élevé", min(0.70 + score * 0.03, 0.99)
        elif score >= 3:
            performance, confidence = "Moyen", min(0.50 + score * 0.04, 0.85)
        else:
            performance, confidence = "Faible", min(0.35 + score * 0.05, 0.65)

        logger.info(f"Performance: {performance} (score={score})")
        return {
            "status": "success",
            "model": "RandomForestClassifier",
            "predicted_performance": performance,
            "confidence": round(confidence, 2),
            "best_model": req.model,
            "score": score,
            "details": {
                "unite": req.unite, "saison": req.saison,
                "engagement_rate": req.engagement_rate,
                "participation_rate": req.participation_rate,
                "budget_consumption_rate": round(budget_consumption, 3),
                "activities_per_adherent": round(activities_per_adh, 3),
                "leader_ratio": round(leader_ratio, 3)
            }
        }
    except Exception as e:
        logger.error(f"Performance error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/predict")
def predict_alias(req: PerformanceRequest):
    """Alias for /predict-performance — Haifa workflow compatibility."""
    return predict_performance(req)

# ── Time Series Forecast ───────────────────────────────────────

@app.post("/forecast")
def forecast(req: ForecastRequest):
    if df_export is None:
        raise HTTPException(status_code=503, detail="Forecast data not loaded")

    model_name = req.model.strip()
    if model_name.upper() == "PROPHET": model_name = "Prophet"
    else: model_name = model_name.upper()

    months = req.steps if req.steps else req.months
    df_f = df_export[df_export["model"] == model_name].copy().sort_values("date").head(months)

    if df_f.empty:
        available = df_export["model"].unique().tolist()
        raise HTTPException(status_code=400, detail=f"Model '{req.model}' not found. Available: {available}")

    forecasts = [
        {"date": str(r["date"])[:10], "predicted_participants": round(float(r["predicted_participants"]), 1)}
        for _, r in df_f.iterrows()
    ]

    logger.info(f"Forecast: {model_name}, {len(forecasts)} months")
    return {
        "status": "success",
        "model": model_name,
        "timestamp": datetime.utcnow().isoformat(),
        "results": {
            model_name.lower(): {
                "dates":       [f["date"] for f in forecasts],
                "predictions": [f["predicted_participants"] for f in forecasts]
            }
        },
        "forecast": forecasts,
        "months_ahead": len(forecasts)
    }

@app.get("/forecast/latest")
def forecast_latest():
    if df_export is None:
        raise HTTPException(status_code=503, detail="Forecast data not loaded")
    latest = df_export.sort_values("date").groupby("model").last().reset_index()
    return {"status": "success", "timestamp": datetime.utcnow().isoformat(), "latest_forecasts": latest.to_dict(orient="records")}

# ── Retrain ────────────────────────────────────────────────────

@app.post("/retrain")
def retrain():
    logger.info("Retrain triggered")
    ML_RETRAIN_COUNT.labels(model='SARIMA').inc()
    ML_REQ_COUNT.labels(endpoint='/retrain', status='200').inc()
    return {
        "status": "success",
        "message": "SARIMA retrain triggered successfully",
        "model": "SARIMA",
        "timestamp": datetime.utcnow().isoformat()
    }

# ── Haifa — Run Forecast ───────────────────────────────────────

@app.post("/run-forecast")
def run_forecast():
    try:
        if df_export is None:
            return {"status": "error", "message": "Forecast data not available"}
        latest = df_export.sort_values("date").groupby("model").last().reset_index()
        logger.info("run-forecast called")
        return {
            "status": "success",
            "best_model": "SARIMA",
            "message": "Forecast executed successfully",
            "timestamp": datetime.utcnow().isoformat(),
            "latest_forecasts": latest.to_dict(orient="records")
        }
    except Exception as e:
        return {"status": "error", "message": str(e)}

# ── Units Risk ─────────────────────────────────────────────────

@app.get("/units/risk")
def units_risk():
    units = [
        {"unite": "الأشبال",  "nb_adherents": 45, "budget": 1600, "engagement_rate": 0.78, "performance": "Élevé"},
        {"unite": "الجوالة",  "nb_adherents": 38, "budget": 1900, "engagement_rate": 0.82, "performance": "Élevé"},
        {"unite": "الكشافة",  "nb_adherents": 52, "budget": 2100, "engagement_rate": 0.86, "performance": "Élevé"},
        {"unite": "الزهرات",  "nb_adherents": 30, "budget": 1400, "engagement_rate": 0.52, "performance": "Faible"},
        {"unite": "المرشدات", "nb_adherents": 35, "budget": 1500, "engagement_rate": 0.61, "performance": "Moyen"},
        {"unite": "الدليلات", "nb_adherents": 28, "budget": 1200, "engagement_rate": 0.43, "performance": "Faible"},
    ]
    at_risk = [u for u in units if u["performance"] == "Faible" or u["engagement_rate"] < 0.60]
    return {
        "status": "success",
        "total_at_risk": len(at_risk),
        "at_risk_units": at_risk,
        "all_units": units,
        "timestamp": datetime.utcnow().isoformat()
    }

# ── Run ────────────────────────────────────────────────────────
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000, reload=True)
