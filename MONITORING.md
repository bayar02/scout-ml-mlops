# ScoutVision — MLOps Monitoring System (Week S13)

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        ScoutVision Stack                        │
│                                                                 │
│  Angular Frontend (:5001) ──► Flask Backend (:5001)            │
│                                     │                           │
│                              ┌──────┴──────┐                   │
│                              │  ML API     │ FastAPI (:8000)    │
│                              │  5 Models   │                    │
│                              └──────┬──────┘                   │
│                                     │                           │
│             ┌───────────────────────┼─────────────────┐        │
│             │ /metrics (:5001)      │ /metrics (:8000) │        │
│             └───────────┬───────────┴─────────────────-┘        │
│                         ▼                                       │
│              Prometheus (:9090) ─scrapes every 10s─►           │
│                         │                                       │
│              Grafana (:3001) ◄──── Dashboard JSON              │
└─────────────────────────────────────────────────────────────────┘
```

---

## How to Start Everything

### Option A — One Command (recommended)
```powershell
cd C:\Users\LENOVO\Desktop\integrated_flow
.\start_all.ps1
```

### Option B — Manual (4 terminals)

**Terminal 1 — Flask backend + Angular frontend**
```bash
cd flask_backend
python app.py
# Serves on http://localhost:5001
```

**Terminal 2 — ML API (5 models)**
```bash
cd C:\Users\LENOVO\Desktop\integrated_flow
python -m uvicorn app:app --host 0.0.0.0 --port 8000 --reload
# Swagger docs at http://localhost:8000/docs
```

**Terminal 3 — Prometheus**
```bash
cd monitoring
prometheus.exe --config.file=prometheus_standalone.yml --storage.tsdb.path=data
# UI at http://localhost:9090
```

**Terminal 4 — Grafana**
```bash
cd "C:\Program Files\GrafanaLabs\grafana\bin"
grafana-server.exe
# UI at http://localhost:3001  (admin / admin)
```

---

## Service URLs

| Service           | URL                              | Credentials     |
|-------------------|----------------------------------|-----------------|
| Web App           | http://localhost:5001            | see users below |
| Flask /metrics    | http://localhost:5001/metrics    | —               |
| ML API /docs      | http://localhost:8000/docs       | —               |
| ML API /metrics   | http://localhost:8000/metrics    | —               |
| Prometheus        | http://localhost:9090            | —               |
| Prometheus Alerts | http://localhost:9090/alerts     | —               |
| Grafana           | http://localhost:3001            | admin / admin   |

**App logins:**
| Email                  | Password   | Role         |
|------------------------|------------|--------------|
| admin@scout.tn         | Admin@123  | Admin        |
| chief@scout.tn         | Chief@123  | Chef de Groupe |
| treasurer@scout.tn     | Treasurer@123 | Trésorier |
| leader001@scout.tn     | Leader@123 | Chef d'Unité |

---

## Prometheus Metrics Reference

### Flask Backend (scraped from http://localhost:5001/metrics)

| Metric | Type | Labels | Description |
|--------|------|--------|-------------|
| `scout_flask_requests_total` | Counter | method, endpoint, status | Every HTTP request |
| `scout_flask_latency_seconds` | Histogram | endpoint | Request duration (buckets) |
| `scout_active_users_total` | Gauge | — | Logged-in users right now |
| `scout_active_alerts_total` | Gauge | — | Open unresolved alerts |
| `scout_drift_detections_total` | Counter | type | Drift events (latency/accuracy/confidence/error_rate) |
| `scout_errors_total` | Counter | endpoint | Prediction proxy errors |
| `scout_retrains_total` | Counter | trigger | Auto/manual retrain events |
| `scout_predictions_total` | Counter | model, status | Predictions via Flask proxy |
| `scout_db_activities_count` | Gauge | — | Total activity records in DB |
| `scout_db_budgets_count` | Gauge | — | Total budget records in DB |
| `scout_model_r2_score` | Gauge | model | Latest R² score + `__baseline__` |
| `scout_model_confidence` | Gauge | model | Latest confidence score |

### ML API (scraped from http://localhost:8000/metrics)

| Metric | Type | Labels | Description |
|--------|------|--------|-------------|
| `scout_ml_requests_total` | Counter | endpoint, status | All ML API requests |
| `scout_ml_predictions_total` | Counter | model | Successful predictions |
| `scout_ml_errors_total` | Counter | model | Failed predictions |
| `scout_ml_latency_seconds` | Histogram | model | Prediction duration |
| `scout_ml_models_ready_count` | Gauge | — | Number of loaded models (0–5) |
| `scout_ml_retrains_total` | Counter | model | SARIMA retrain events |

---

## Grafana Dashboard — Panel Guide

Dashboard: **"ScoutVision — ML Monitoring (S13)"**
URL: http://localhost:3001/d/scout-ml-monitoring

### Section 1 — Service Health (top row)
Six stat panels — green = healthy, red = problem:
- **Flask Backend / ML API** — `up{job=...}` — green=UP, red=DOWN
- **Active Alerts** — open alerts; green=0, yellow=3+, red=6+
- **ML Models Ready** — 0-5 models loaded; green=5, red=0
- **Active Users** — currently logged-in users
- **Total Drift Events** — sum of all drift detections ever

### Section 2 — Request Traffic
- **Flask Request Rate** — `sum by (status)(rate(scout_flask_requests_total[1m]))` — req/s grouped by HTTP status. During high traffic: spike visible. During errors: 4xx/5xx series appear.
- **ML Prediction Rate by Model** — which model is being used most

### Section 3 — Latency
- **Flask P50/P95 Latency** — median and 95th percentile. Red dashed line at 200ms baseline. P95 > 2s fires `HighLatency` Prometheus alert.
- **ML API Latency per Model** — shows which model is slowest (SARIMA > RF > SVR)

### Section 4 — Errors & Drift
- **Error Rate** — `sum(rate(scout_flask_requests_total{status=~"[45].."}[5m])) / sum(rate(...))` — TRUE percentage. Red zone starts at 5%. Orange dashed baseline line.
- **Drift Detections** — `increase(scout_drift_detections_total{type=...}[2m])` — spikes appear ONLY when drift scenario runs. 4 coloured series: accuracy drop, confidence drop, latency spike, error rate spike.

### Section 5 — Model Health
- **Model R² vs Baseline** — current R² from latest TrainingLog record vs baseline=0.71. After drift scenario: R² drops below baseline.
- **Total Predictions by Model** — cumulative count per model

### Section 6 — Data Health
- **DB Record Count** — activities and budgets in DB over time. Flat = stale data. Growing = healthy pipeline.
- **Retrain Events** — each step = a model retrain. Shows both ML API direct retrains and Flask-triggered retrains.

---

## Alert Rules

File: `monitoring/alert_rules.yml`

| Alert Name | Condition | Severity | Wait |
|------------|-----------|----------|------|
| `HighLatency` | P95 latency > 2s | warning | 1 min |
| `HighErrorRate` | Error rate > 5% | critical | 1 min |
| `DriftDetected` | Any drift detection event | warning | immediate |
| `ManyActiveAlerts` | > 5 unresolved alerts | warning | 2 min |
| `APIDown` | ML API unreachable | critical | 30 s |
| `FlaskDown` | Flask backend unreachable | critical | 30 s |

View firing alerts: http://localhost:9090/alerts

---

## Baseline Values

Defined in `flask_backend/app.py` line ~905:

```python
BASELINE = {
    'avg_latency_ms': 200,   # acceptable response time
    'error_rate':     0.05,  # 5% max error rate
    'r2':             0.71,  # initial model accuracy from pipeline.py training
    'confidence':     0.85,  # expected Random Forest confidence
}
```

Deviations from baseline trigger `fire_alert()` → DB alert + Prometheus counter + log.

---

## Running the Simulation Scenarios

```powershell
cd C:\Users\LENOVO\Desktop\integrated_flow

# Run ALL scenarios (recommended for demo — takes ~3 minutes)
python monitoring/simulate_traffic.py --scenario all

# Or run individually:
python monitoring/simulate_traffic.py --scenario high_traffic   # traffic spike
python monitoring/simulate_traffic.py --scenario errors        # error rate spike
python monitoring/simulate_traffic.py --scenario drift         # accuracy/confidence drop
python monitoring/simulate_traffic.py --scenario retrain       # trigger model retrain
```

### What to observe (step by step for demo):

1. Open **Grafana** at http://localhost:3001 → set time range to **"Last 30 minutes"**
2. Keep **Prometheus Alerts** open at http://localhost:9090/alerts in another tab
3. Run `python monitoring/simulate_traffic.py --scenario all`
4. Watch Grafana auto-refresh every 10 seconds

**Phase 1 — High Traffic:**
- "Flask — Request Rate" panel: line spikes from ~0 to ~20 req/s
- "ML API — Prediction Latency" panel: P95 latency rises under load
- "Total Predictions by Model" panel: LR_Adherents line shoots up

**Phase 2 — Errors:**
- "Error Rate" panel: crosses the orange 5% dashed baseline → enters red zone
- "Flask — Request Rate" panel: a separate HTTP-502 series appears

**Phase 3 — Drift:**
- "Drift Detections" panel: 4 coloured spikes appear (accuracy, confidence, latency, error_rate)
- "Active Alerts" stat (top row): number increases
- "Model R² vs Baseline" panel: R² drops below 0.71 baseline line
- Prometheus Alerts page: DriftDetected, ManyActiveAlerts alerts fire

**Phase 4 — Retrain:**
- "Retrain Events" panel: cumulative counter steps up
- Flask log file (`flask_backend/flask_api.log`) shows retrain log line

---

## Log Files

```
flask_backend/flask_api.log   ← Flask: logins, errors, alerts, retrains
logs/api.log                  ← ML API: model loading, prediction calls
```

Example log entries:
```
2026-05-05 | INFO    | Login OK: admin@scout.tn | role=admin
2026-05-05 | WARNING | ALERT [CRITICAL] accuracy_drop: R² dropped to 0.50 (baseline=0.71)
2026-05-05 | INFO    | [AUTO-RETRAIN] done  r²: 0.71 → 0.713
```

**Principle:** Metrics = WHAT is happening (numbers in Grafana). Logs = WHY it happened (context in files).

---

## ML Models Summary

| # | Model | Algorithm | Endpoint | Input → Output |
|---|-------|-----------|----------|----------------|
| 1 | SVR Camp Cost | Support Vector Regression | POST /predict/camp-cost | participants, days, region → cost TND |
| 2 | Adherents Predictor | Linear Regression | POST /predict/adherents | activities, budget, exp → member count |
| 3 | CO₂ Estimator | Random Forest Regressor | POST /predict/co2 | transport, km, passengers → kg CO₂ |
| 4 | Performance Classifier | Random Forest Classifier | POST /predict/performance | activities, adherents, budget → Élevé/Moyen/Faible |
| 5 | SARIMA Forecast | Seasonal ARIMA | POST /predict/forecast | steps → [{date, predicted_participants}] |

Auto-retrain: every 50 new activity records → background thread calls ML API `/retrain` → new TrainingLog entry → R² tracked.

---

## Project File Map

```
integrated_flow/
├── flask_backend/
│   ├── app.py              ← Main Flask app (metrics, JWT, dashboards, drift detection)
│   ├── models.py           ← SQLAlchemy models (User, Activity, Budget, Alert, TrainingLog...)
│   └── flask_api.log       ← Runtime log file
├── app.py                  ← FastAPI ML API (5 models + Prometheus middleware)
├── pipeline.py             ← Model training pipeline (creates .pkl files)
├── monitoring/
│   ├── prometheus_standalone.yml   ← Prometheus config (local, no Docker)
│   ├── alert_rules.yml             ← 6 alert rules
│   ├── simulate_traffic.py         ← Simulation script (4 scenarios)
│   └── grafana/
│       └── provisioning/
│           ├── dashboards/scout_dashboard.json  ← Grafana dashboard definition
│           └── datasources/prometheus.yml       ← Grafana datasource (auto-provisioned)
├── angular_frontend/
│   └── src/app/
│       ├── dashboards/unit/unit.component.ts    ← Unit leader dashboard
│       ├── dashboards/chief/chief.component.ts  ← Group chief dashboard
│       ├── admin/users/users.component.ts       ← Admin + ML models page
│       └── core/services/api.service.ts         ← All API calls
├── start_all.ps1           ← One-click startup script
└── MONITORING.md           ← This file
```
