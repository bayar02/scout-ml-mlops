import mlflow
import mlflow.sklearn
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_squared_error
import pandas as pd
import numpy as np

# Set experiment
mlflow.set_experiment("Scout ML Models")

# Dummy dataset (replace with your real data)
X = pd.DataFrame({
    "Nb_Chefs_Dispo": [2, 3, 4, 5],
    "Budget_par_Chef": [200, 300, 400, 500],
    "Budget_Alloue": [800, 1200, 1600, 2000]
})
y = [20, 30, 45, 60]

with mlflow.start_run():

    model = LinearRegression()
    model.fit(X, y)

    predictions = model.predict(X)
    mse = mean_squared_error(y, predictions)

    # 🔥 Log parameters
    mlflow.log_param("model_type", "LinearRegression")

    # 🔥 Log metrics
    mlflow.log_metric("mse", mse)

    # 🔥 Log model
    mlflow.sklearn.log_model(model, "model")

    print("Run logged successfully!")