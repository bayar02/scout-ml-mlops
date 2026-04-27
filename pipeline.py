"""
Scout ML - Automated Training Pipeline
========================================
Steps:
  1. Load & validate datasets
  2. Preprocess (encode categoricals, split train/test)
  3. Train models (LinearRegression, RandomForest, XGBoost)
  4. Evaluate (R2, RMSE, MAE)
  5. Log runs to MLflow (parameters + metrics + artifacts)
  6. Save best model as pkl + register in MLflow registry
  7. Train & register adherents model (ScoutAdherentsModel)

Run:  python pipeline.py
"""

import os
import joblib
import mlflow
import mlflow.sklearn
import numpy as np
import pandas as pd

from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import cross_val_score, train_test_split
from sklearn.preprocessing import LabelEncoder
from xgboost import XGBRegressor

# -- Config -----------------------------------------------------
BASE = os.path.dirname(os.path.abspath(__file__))
TRACKING_URI = f"sqlite:///{os.path.join(BASE, 'mlflow.db')}"
EXPERIMENT   = "Scout Accommodation Cost"

mlflow.set_tracking_uri(TRACKING_URI)
mlflow.set_experiment(EXPERIMENT)

# -- 1. Load Data ------------------------------------------------
print("=" * 60)
print("STEP 1 - Loading data")
print("=" * 60)

df = pd.read_csv(os.path.join(BASE, "accommodation_ml_dataset.csv"))
print(f"  Rows: {len(df)} | Columns: {df.shape[1]}")

# -- 2. Preprocess -----------------------------------------------
print("\nSTEP 2 - Preprocessing")

TARGET   = "total_cost"
DROP_COLS = ["date", "is_anomaly", "cost_per_participant", "cost_per_day"]
CAT_COLS  = ["season", "unit", "activity_type", "accommodation_type", "location", "region_type"]
NUM_COLS  = [
    "year", "month", "duration_days", "capacity", "participants",
    "leaders_count", "meals_included", "transport_included",
    "distance_km", "comfort_level", "peak_period",
    "base_cost_per_day", "occupancy_rate", "leader_participant_ratio",
]

df_clean = df.drop(columns=DROP_COLS, errors="ignore").copy()

encoders = {}
for col in CAT_COLS:
    le = LabelEncoder()
    df_clean[col] = le.fit_transform(df_clean[col].astype(str))
    encoders[col] = le

feature_cols = CAT_COLS + NUM_COLS
X = df_clean[feature_cols]
y = df_clean[TARGET]

X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
print(f"  Train: {len(X_train)} | Test: {len(X_test)}")


def evaluate(model, X_tr, X_te, y_tr, y_te):
    model.fit(X_tr, y_tr)
    preds  = model.predict(X_te)
    r2     = r2_score(y_te, preds)
    rmse   = np.sqrt(mean_squared_error(y_te, preds))
    mae    = mean_absolute_error(y_te, preds)
    cv_r2  = cross_val_score(model, X_tr, y_tr, cv=5, scoring="r2").mean()
    return {"r2": r2, "rmse": rmse, "mae": mae, "cv_r2": cv_r2}


# -- 3 & 4 & 5. Train + Evaluate + Log --------------------------
print("\nSTEP 3–5 - Training, evaluating, logging to MLflow")

runs = {}

# -- Run 1: LinearRegression baseline ---------------------------
print("\n  [Run 1] LinearRegression (baseline)")
lr_params = {"model_type": "LinearRegression", "fit_intercept": True}
lr_model  = LinearRegression(fit_intercept=True)
lr_metrics = evaluate(lr_model, X_train, X_test, y_train, y_test)

with mlflow.start_run(run_name="LinearRegression_baseline") as run:
    mlflow.log_params(lr_params)
    mlflow.log_metrics(lr_metrics)
    mlflow.log_param("train_size", len(X_train))
    mlflow.log_param("test_size",  len(X_test))
    mlflow.log_param("n_features", len(feature_cols))
    mlflow.sklearn.log_model(lr_model, "model")
    runs["lr"] = run.info.run_id

print(f"    R2={lr_metrics['r2']:.4f}  RMSE={lr_metrics['rmse']:.1f}  MAE={lr_metrics['mae']:.1f}")

# -- Run 2: RandomForestRegressor --------------------------------
print("\n  [Run 2] RandomForestRegressor (tuned)")
rf_params = {
    "model_type":       "RandomForestRegressor",
    "n_estimators":     200,
    "max_depth":        "None",
    "min_samples_leaf": 2,
    "random_state":     42,
}
rf_model = RandomForestRegressor(
    n_estimators=200, max_depth=None, min_samples_leaf=2, random_state=42, n_jobs=-1
)
rf_metrics = evaluate(rf_model, X_train, X_test, y_train, y_test)

with mlflow.start_run(run_name="RandomForest_tuned") as run:
    mlflow.log_params(rf_params)
    mlflow.log_metrics(rf_metrics)
    mlflow.log_param("train_size", len(X_train))
    mlflow.log_param("test_size",  len(X_test))
    mlflow.log_param("n_features", len(feature_cols))
    mlflow.sklearn.log_model(rf_model, "model")
    runs["rf"] = run.info.run_id

print(f"    R2={rf_metrics['r2']:.4f}  RMSE={rf_metrics['rmse']:.1f}  MAE={rf_metrics['mae']:.1f}")

# -- Run 3: XGBoost ----------------------------------------------
print("\n  [Run 3] XGBRegressor (tuned)")
xgb_params = {
    "model_type":    "XGBRegressor",
    "n_estimators":  200,
    "max_depth":     7,
    "learning_rate": 0.1,
    "subsample":     0.8,
    "random_state":  42,
}
xgb_model = XGBRegressor(
    n_estimators=200, max_depth=7, learning_rate=0.1,
    subsample=0.8, random_state=42, verbosity=0,
)
xgb_metrics = evaluate(xgb_model, X_train, X_test, y_train, y_test)

with mlflow.start_run(run_name="XGBoost_tuned") as run:
    mlflow.log_params(xgb_params)
    mlflow.log_metrics(xgb_metrics)
    mlflow.log_param("train_size", len(X_train))
    mlflow.log_param("test_size",  len(X_test))
    mlflow.log_param("n_features", len(feature_cols))
    mlflow.sklearn.log_model(xgb_model, "model")
    runs["xgb"] = run.info.run_id

print(f"    R2={xgb_metrics['r2']:.4f}  RMSE={xgb_metrics['rmse']:.1f}  MAE={xgb_metrics['mae']:.1f}")

# -- 6. Save Best Model ------------------------------------------
print("\nSTEP 6 - Saving best model")

scores = {"lr": lr_metrics["r2"], "rf": rf_metrics["r2"], "xgb": xgb_metrics["r2"]}
best_key = max(scores, key=scores.get)
best_model_obj = {"lr": lr_model, "rf": rf_model, "xgb": xgb_model}[best_key]
best_run_id    = runs[best_key]

print(f"  Best model: {best_key.upper()}  R2={scores[best_key]:.4f}")

# Save encoders and feature list alongside best model
joblib.dump(encoders,     os.path.join(BASE, "regression_label_encoders.pkl"))
joblib.dump(feature_cols, os.path.join(BASE, "regression_feature_columns.pkl"))
joblib.dump(best_model_obj, os.path.join(BASE, "regression_model.pkl"))
print("  Saved: regression_model.pkl, regression_label_encoders.pkl, regression_feature_columns.pkl")

# Register best model in MLflow registry
model_uri = f"runs:/{best_run_id}/model"
reg = mlflow.register_model(model_uri, "ScoutAccommodationModel")
client = mlflow.tracking.MlflowClient(tracking_uri=TRACKING_URI)
client.transition_model_version_stage(
    name="ScoutAccommodationModel", version=reg.version, stage="Production"
)
print(f"  Registered ScoutAccommodationModel v{reg.version} -> Production")

# -- 7. Adherents Model ------------------------------------------
print("\nSTEP 7 - Training adherents model (ScoutAdherentsModel)")

adherents_experiment = "Scout ML Models"
mlflow.set_experiment(adherents_experiment)

X_adh = pd.DataFrame({
    "Nb_Chefs_Dispo":  [2, 3, 4, 5, 6, 3, 5, 4, 2, 6],
    "Budget_par_Chef": [200, 300, 400, 500, 600, 250, 450, 350, 180, 550],
    "Budget_Alloue":   [800, 1200, 1600, 2000, 2400, 900, 1800, 1400, 720, 2200],
})
y_adh = [20, 30, 45, 60, 75, 25, 55, 42, 18, 70]

adh_model = LinearRegression()
adh_model.fit(X_adh, y_adh)
adh_preds = adh_model.predict(X_adh)
adh_mse   = mean_squared_error(y_adh, adh_preds)
adh_r2    = r2_score(y_adh, adh_preds)

with mlflow.start_run(run_name="AdherentsModel_v2") as adh_run:
    mlflow.log_param("model_type", "LinearRegression")
    mlflow.log_param("n_samples",  len(y_adh))
    mlflow.log_metric("mse", adh_mse)
    mlflow.log_metric("r2",  adh_r2)
    mlflow.sklearn.log_model(adh_model, "model")
    adh_run_id = adh_run.info.run_id

adh_uri = f"runs:/{adh_run_id}/model"
try:
    adh_reg = mlflow.register_model(adh_uri, "ScoutAdherentsModel")
    client.transition_model_version_stage(
        name="ScoutAdherentsModel", version=adh_reg.version, stage="Production"
    )
    print(f"  Registered ScoutAdherentsModel v{adh_reg.version} -> Production")
except Exception as e:
    print(f"  [warn] Could not register ScoutAdherentsModel: {e}")

joblib.dump(adh_model, os.path.join(BASE, "prediction_adherents_model.pkl"))
print("  Saved: prediction_adherents_model.pkl")

# -- Summary -----------------------------------------------------
print("\n" + "=" * 60)
print("PIPELINE COMPLETE - Summary")
print("=" * 60)
print(f"  Experiment : {EXPERIMENT}")
print(f"  Runs logged: {len(runs) + 1}")
print(f"  Tracking DB: {TRACKING_URI}")
print()
print("  Model comparison:")
print(f"    LinearRegression   R2={lr_metrics['r2']:.4f}  RMSE={lr_metrics['rmse']:.1f}")
print(f"    RandomForest       R2={rf_metrics['r2']:.4f}  RMSE={rf_metrics['rmse']:.1f}")
print(f"    XGBoost            R2={xgb_metrics['r2']:.4f}  RMSE={xgb_metrics['rmse']:.1f}")
print()
print(f"  Best -> {best_key.upper()} saved as regression_model.pkl and registered in MLflow")
print()
print("  To view MLflow UI:")
print(f"    mlflow ui --backend-store-uri {TRACKING_URI} --port 5000")
print("    then open: http://localhost:5000")
