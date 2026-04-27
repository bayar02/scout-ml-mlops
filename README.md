# Scout Tunisia — MLOps Project (Week S12)

A complete MLOps system for Scout Tunisia activity management.  
Includes model training, experiment tracking, a prediction API, containerization, and a web dashboard.

---

## Project Structure

```
integrated_flow/
│
├── app.py                          # FastAPI prediction API (port 8000)
├── pipeline.py                     # Automated ML training pipeline
├── train_models.py                 # Simple MLflow training script (baseline)
├── requirements.txt                # Python dependencies
├── Dockerfile                      # Docker image for the API
├── docker-compose.yml              # Runs API + MLflow UI together
│
├── webapp/
│   └── index.html                  # Web dashboard (calls the API)
│
├── scout_ml_workflow.json          # n8n automation workflow (localhost)
├── scout_ml_workflow_docker.json   # n8n automation workflow (Docker)
│
├── accommodation_ml_dataset.csv    # Dataset 1 — camp accommodation costs (2500 rows)
├── scout_ml_synthetic_dataset.csv  # Dataset 2 — scout activity data (1800 rows)
├── scout_data.xlsx                 # Raw scout activity data
│
├── best_svr_model.pkl              # SVR model — camp cost prediction
├── scaler.pkl                      # StandardScaler for SVR
├── model_columns.pkl               # Feature column names for SVR
├── prediction_adherents_model.pkl  # Linear Regression — adherents prediction
├── random_forest_regressor_co2.pkl # Random Forest — CO2 emission prediction
├── regression_model.pkl            # XGBoost — accommodation cost (best model)
├── regression_feature_columns.pkl  # Feature names for regression model
├── regression_label_encoders.pkl   # Label encoders for categorical features
├── sarima_model.pkl                # SARIMA — time series forecasting
├── lstm_model.keras                # LSTM neural network — time series
├── df_export.pkl                   # Pre-computed ARIMA/SARIMA/Prophet forecasts
│
├── enhanced_regression_notebook.ipynb       # Accommodation cost regression analysis
├── scout_ml_notebook.ipynb                  # Performance scoring analysis
├── prediction_adherents_scouts (1).ipynb    # Adherents prediction analysis
├── time_series3 (1).ipynb                   # SARIMA/LSTM forecasting analysis
│
└── mlflow.db                       # MLflow SQLite tracking database
```

---

## What Each File Does

### `app.py` — FastAPI Prediction API
The main API server. Loads all trained models on startup and exposes prediction endpoints.

| Endpoint | Method | Model | Description |
|----------|--------|-------|-------------|
| `/health` | GET | — | Returns API status and model availability |
| `/predict-camp-cost` | POST | SVR | Predicts total camp cost in TND |
| `/predict-adherents` | POST | Linear Regression (MLflow) | Predicts number of adherents |
| `/predict-co2` | POST | Random Forest | Predicts CO2 emissions in kg |
| `/predict-performance` | POST | Rule-based scoring | Returns High / Medium / Low unit performance |
| `/predict` | POST | Same as above | Alias for `/predict-performance` |
| `/forecast` | POST | SARIMA / Prophet | Returns monthly participant forecasts |
| `/forecast/latest` | GET | — | Returns latest forecast per model |
| `/retrain` | POST | SARIMA | Triggers monthly model retrain |
| `/units/risk` | GET | — | Returns at-risk Scout units |

### `pipeline.py` — Automated Training Pipeline
End-to-end ML pipeline that runs without manual intervention:
1. **Load** — reads `accommodation_ml_dataset.csv` (2500 rows)
2. **Preprocess** — encodes categorical columns, splits 80/20 train/test
3. **Train** — trains 3 models in separate MLflow runs:
   - Run 1: LinearRegression (baseline) — R²=0.60
   - Run 2: RandomForestRegressor (tuned) — R²=0.70
   - Run 3: XGBRegressor (tuned) — R²=0.71 ← best
4. **Evaluate** — logs R², RMSE, MAE, CV R² for each run
5. **Save** — saves best model as `regression_model.pkl`
6. **Register** — registers best model in MLflow registry as `ScoutAccommodationModel/Production`
7. **Adherents** — trains and registers `ScoutAdherentsModel/Production`

Run with:
```bash
python pipeline.py
```

### `train_models.py` — Simple MLflow Training Script
Minimal script showing basic MLflow usage — logs a LinearRegression model with MSE metric. Used as a reference/baseline before the full pipeline.

### `requirements.txt` — Python Dependencies
All required packages with pinned versions:
```
fastapi, uvicorn, scikit-learn, xgboost, mlflow,
pandas, numpy, joblib, statsmodels, pydantic, openpyxl
```

### `Dockerfile` — Container Image
Builds a Docker image for the FastAPI app:
- Base: `python:3.10-slim`
- Installs dependencies from `requirements.txt`
- Copies all project files
- Exposes port 8000
- Starts with `uvicorn app:app`

### `docker-compose.yml` — Multi-Container Setup
Runs two services together:
- **`api`** — the FastAPI prediction API on port 8000
- **`mlflow`** — the MLflow tracking UI on port 5000

### `webapp/index.html` — Web Dashboard
A single-page HTML/JS dashboard that calls the prediction API directly from the browser. Contains 6 sections:
- API Health status (with green/red indicators per model)
- Camp Cost prediction form (SVR)
- Adherents prediction form (Linear Regression)
- CO2 emission prediction form (Random Forest)
- Unit Performance prediction form
- SARIMA/Prophet forecast form

No backend needed — runs by opening the file in a browser.

### `scout_ml_workflow_docker.json` — n8n Automation Workflow
Complete n8n automation pipeline that runs all 5 models sequentially:
1. Triggered monthly (1st of month, 08:00) or manually
2. Checks API health
3. Calls all 5 prediction endpoints
4. Aggregates all results
5. Saves summary + CSV
6. Triggers SARIMA retrain
7. Sends Email + Slack notifications

---

## How to Run

### Option 1 — Local (without Docker)

**Step 1 — Install dependencies:**
```bash
pip install -r requirements.txt
```

**Step 2 — Run the training pipeline:**
```bash
python pipeline.py
```
This trains models, logs runs to MLflow, and saves trained models as `.pkl` files.

**Step 3 — View MLflow UI:**
```bash
mlflow ui --backend-store-uri sqlite:///mlflow.db --port 5000
```
Open `http://localhost:5000` — you will see 4 runs with metrics and model comparisons.

**Step 4 — Start the API:**
```bash
uvicorn app:app --host 0.0.0.0 --port 8000
```
API is live at `http://localhost:8000`

**Step 5 — Test the API:**
```bash
# Health check
curl http://localhost:8000/health

# Predict camp cost
curl -X POST http://localhost:8000/predict-camp-cost \
  -H "Content-Type: application/json" \
  -d '{"libelle_saison":"2024-2025","nb_participants":30,"duree_jours":5,"type_camp_MOBILE":0,"type_camp_PREPARATOIRE":0,"type_camp_PRINTEMPS":1,"niveau_camp_Standard":1,"cout_nourriture":200,"cout_organisation":150,"cout_sante_securite":50,"cout_transport":100}'

# Predict adherents
curl -X POST http://localhost:8000/predict-adherents \
  -H "Content-Type: application/json" \
  -d '{"Nb_Chefs_Dispo":4,"Budget_par_Chef":450,"Budget_Alloue":1800}'
```

**Step 6 — Open the web app:**
Open `webapp/index.html` in your browser (double-click the file).

---

### Option 2 — Docker Compose

**Step 1 — Build and start:**
```bash
docker-compose up --build
```

**Step 2 — Access:**
- API: `http://localhost:8000`
- MLflow UI: `http://localhost:5000`
- Web App: open `webapp/index.html` in browser

---

### Option 3 — n8n Automation Workflow

**Step 1 — Start n8n:**
```bash
docker run -it --rm --name n8n -p 5678:5678 \
  --dns 8.8.8.8 \
  -v ~/.n8n:/home/node/.n8n \
  n8nio/n8n
```

**Step 2 — Import the workflow:**
- Open `http://localhost:5678`
- Workflows → Import → select `scout_ml_workflow_docker.json`

**Step 3 — Run:**
- Click **Execute workflow**
- All 5 model nodes will run sequentially and turn green

---

## MLflow Experiment Tracking

After running `pipeline.py`, the MLflow UI shows:

| Run Name | Model | R² | RMSE | MAE |
|----------|-------|----|------|-----|
| LinearRegression_baseline | LinearRegression | 0.5987 | 4805.6 | 2719.8 |
| RandomForest_tuned | RandomForestRegressor | 0.7018 | 4142.3 | 1538.5 |
| XGBoost_tuned | XGBRegressor | **0.7141** | **4055.9** | **1473.4** |

Best model: **XGBoost** — registered as `ScoutAccommodationModel/Production` in MLflow registry.

---

## Models Summary

| Model | File | Task | Algorithm | Performance |
|-------|------|------|-----------|-------------|
| Camp Cost | `best_svr_model.pkl` | Regression | SVR | Predicts TND |
| Adherents | `prediction_adherents_model.pkl` | Regression | Linear Regression | MLflow Production |
| CO2 Emission | `random_forest_regressor_co2.pkl` | Regression | Random Forest | kg CO2 |
| Accommodation | `regression_model.pkl` | Regression | XGBoost | R²=0.71 |
| Forecasting | `sarima_model.pkl` | Time Series | SARIMA | 6-month forecast |
| Forecasting | `lstm_model.keras` | Time Series | LSTM | Deep learning |

---

## API Documentation

Once the API is running, visit:
- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`

---

## Technologies Used

| Category | Technology |
|----------|-----------|
| API | FastAPI, Uvicorn |
| ML | scikit-learn, XGBoost, statsmodels, TensorFlow |
| Experiment Tracking | MLflow 3.11.1 |
| Containerization | Docker, Docker Compose |
| Automation | n8n |
| Frontend | HTML, CSS, JavaScript |
| Data | pandas, numpy |
| Serialization | joblib |
