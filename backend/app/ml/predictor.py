"""
ML Flood Prediction Module.

Wraps the real, trained CatBoost classifier (96.43% accuracy, ROC-AUC 0.9936
on a held-out 3,000-row test set -- see docs/evaluation/model_evaluation_metrics.csv)
so it can score the *live simulated telemetry* produced by the sensor feed,
instead of only being usable as a standalone form in the old Bengaluru app.

Feature pipeline
-----------------
The model expects 15 "base" features plus 8 engineered interaction features
(the same engineering used at training time). Of the 15 base features:

  - 4 are dynamic, coming straight from the simulated sensor telemetry for a
    zone/time-step (rainfall, river level, soil moisture, and a derived
    river discharge).
  - 2 (humidity, temperature) are derived from the scenario intensity, since
    the sensor feed does not simulate weather directly.
  - 9 are static per-zone characteristics (elevation, slope, drainage
    capacity, urbanization, deforestation, population density, historical
    flood count, soil type, land cover) stored in data/sample_grid.json
    under each zone's "ml_static_features" key.
"""
import os
import joblib
import numpy as np
import pandas as pd

MODELS_DIR = os.path.dirname(os.path.abspath(__file__)) + os.sep + "models"

MODEL_PATH = os.path.join(MODELS_DIR, "catboost_flood_model.pkl")
FEATURE_COLUMNS_PATH = os.path.join(MODELS_DIR, "feature_columns.pkl")
MODEL_COMPARISON_PATH = os.path.join(MODELS_DIR, "model_comparison.json")

CATEGORICAL_FEATURES = ["Soil_Type", "Land_Cover"]

# The exact 24 columns (15 base + 8 engineered) the trained CatBoost model
# expects, in order. Mirrors backend/app.py of the original ML prototype.
MODEL_FEATURES = [
    "Rainfall_mm", "River_Level_m", "River_Discharge_m3s", "Soil_Moisture_pct",
    "Humidity_pct", "Temperature_C", "Elevation_m", "Slope_deg",
    "Drainage_Capacity_pct", "Urbanization_pct", "Deforestation_pct",
    "Population_Density", "Historical_Floods", "Soil_Type", "Land_Cover",
    "Drainage_Risk_pct", "Flood_Risk_Index", "Drainage_Stress", "Water_Load",
    "Terrain_Risk", "Rainfall_River_Interaction", "Urban_Flood_Pressure",
    "Environmental_Risk", "Combined_Flood_Score",
]


class FloodMLPredictor:
    """Loads the trained CatBoost model once and serves predictions for
    zone telemetry produced by the live simulation."""

    def __init__(self):
        self.model = None
        self.model_metrics = {}
        self._load()

    def _load(self):
        try:
            self.model = joblib.load(MODEL_PATH)
        except Exception as exc:  # pragma: no cover - defensive
            print(f"[FloodMLPredictor] Failed to load CatBoost model: {exc}")
            self.model = None

        if os.path.exists(MODEL_COMPARISON_PATH):
            import json
            with open(MODEL_COMPARISON_PATH) as f:
                self.model_metrics = json.load(f)

    @property
    def is_ready(self) -> bool:
        return self.model is not None

    def build_feature_row(self, zone_static: dict, dynamic: dict) -> dict:
        """Combines a zone's static characteristics with the current
        dynamic telemetry into the raw 15 base features, then adds the
        engineered interaction features exactly as done during training.
        """
        v = {
            "Rainfall_mm": max(0.0, float(dynamic["rainfall_mm_hr"])),
            "River_Level_m": max(0.0, float(dynamic["water_level_m"])),
            "River_Discharge_m3s": max(0.0, float(dynamic["river_discharge_m3s"])),
            "Soil_Moisture_pct": float(np.clip(dynamic["soil_saturation_pct"], 0, 115)),
            "Humidity_pct": float(np.clip(dynamic["humidity_pct"], 35, 100)),
            "Temperature_C": float(np.clip(dynamic["temperature_c"], 15, 40)),
            "Elevation_m": float(zone_static["elevation_m"]),
            "Slope_deg": float(zone_static["Slope_deg"]),
            "Drainage_Capacity_pct": float(zone_static["Drainage_Capacity_pct"]),
            "Urbanization_pct": float(zone_static["Urbanization_pct"]),
            "Deforestation_pct": float(zone_static["Deforestation_pct"]),
            "Population_Density": float(zone_static["Population_Density"]),
            "Historical_Floods": float(zone_static["Historical_Floods"]),
            "Soil_Type": str(zone_static["Soil_Type"]),
            "Land_Cover": str(zone_static["Land_Cover"]),
        }

        # Engineered features -- identical formulas used in training
        # (backend/train_all_models.py) and in the original /predict route.
        v["Drainage_Risk_pct"] = 100 - v["Drainage_Capacity_pct"]
        v["Flood_Risk_Index"] = v["Rainfall_mm"] * v["River_Level_m"] * v["Soil_Moisture_pct"]
        v["Drainage_Stress"] = v["Urbanization_pct"] / (v["Drainage_Capacity_pct"] + 1)
        v["Water_Load"] = v["Rainfall_mm"] + v["River_Discharge_m3s"]
        v["Terrain_Risk"] = v["Slope_deg"] / (v["Elevation_m"] + 1)
        v["Rainfall_River_Interaction"] = v["Rainfall_mm"] * v["River_Level_m"]
        v["Urban_Flood_Pressure"] = v["Urbanization_pct"] * v["Population_Density"]
        v["Environmental_Risk"] = v["Deforestation_pct"] * v["Soil_Moisture_pct"]
        v["Combined_Flood_Score"] = v["Flood_Risk_Index"] + v["Water_Load"] + v["Drainage_Stress"]

        return v

    def predict(self, zone_static: dict, dynamic: dict) -> dict:
        """Returns the ML model's flood probability + classification for a
        single zone/time-step, built from live simulated telemetry."""
        if not self.is_ready:
            return {
                "available": False,
                "flood_probability": None,
                "prediction": None,
                "error": "CatBoost model not loaded",
            }

        features = self.build_feature_row(zone_static, dynamic)
        df = pd.DataFrame([features], columns=MODEL_FEATURES)

        prediction = int(self.model.predict(df)[0])
        proba = self.model.predict_proba(df)[0]
        flood_probability = round(float(proba[1]) * 100, 2)

        return {
            "available": True,
            "prediction": prediction,
            "flood_probability": flood_probability,
            "no_flood_probability": round(float(proba[0]) * 100, 2),
            "model": "CatBoost",
            "model_accuracy_pct": round(self.model_metrics.get("CatBoost", {}).get("accuracy", 0) * 100, 2),
            "features_used": features,
        }


# Single shared instance -- the CatBoost model is tiny (~110KB) and loads instantly.
predictor = FloodMLPredictor()
