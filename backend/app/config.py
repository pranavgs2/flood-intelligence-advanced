import os
from pathlib import Path

# Base Paths
BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
GRID_DATA_FILE = DATA_DIR / "sample_grid.json"

# ----------------------------------------------------------------------
# Risk Threshold Constants
# ----------------------------------------------------------------------
# Single source of truth for severity cut-offs on the *final blended* risk
# score (0.0-1.0). The original two prototypes disagreed with each other
# (0.70/0.35 in the risk scorer vs. 0.60/0.30 re-applied in the API layer) --
# this merged system uses exactly one threshold pair, defined here.
RISK_THRESHOLD_LOW = 0.35
RISK_THRESHOLD_CRITICAL = 0.70

# ----------------------------------------------------------------------
# Demand Estimation Coefficients per 1,000 population at risk
# Demand = Base_Demand + Population_Factor * Severity_Score
# ----------------------------------------------------------------------
RESOURCE_DEMAND_RATES = {
    "rescue_boats": {"base": 2, "pop_factor": 0.5, "min_critical": 3},
    "medical_teams": {"base": 1, "pop_factor": 0.4, "min_critical": 2},
    "relief_kits": {"base": 50, "pop_factor": 15.0, "min_critical": 100},
    "water_pumps": {"base": 1, "pop_factor": 0.2, "min_critical": 2},
}

# Optimization Solver Weights
WEIGHT_DEMAND_COVERAGE = 100.0  # Priority penalty weight for unserved demand
WEIGHT_TRANSIT_LATENCY = 0.5    # Penalty per minute of response travel time
WEIGHT_CRITICAL_BONUS = 500.0   # Extra multiplier for Critical severity zones

# Dynamic Road Impassability Depth (meters)
CRITICAL_FLOOD_DEPTH_ROAD_BLOCK_M = 0.5  # Roads impassable for normal vehicles above 0.5m

# ----------------------------------------------------------------------
# ML / Risk blending
# ----------------------------------------------------------------------
# Final risk score = ML_BLEND_WEIGHT * (CatBoost flood probability)
#                   + (1 - ML_BLEND_WEIGHT) * (rule-based composite risk score)
# Set to 0.0 to fall back to the pure rule-based score (e.g. if the model
# fails to load), or 1.0 to use the ML model exclusively.
ML_BLEND_WEIGHT = 0.6

# ----------------------------------------------------------------------
# Weather Integration (optional)
# ----------------------------------------------------------------------
# Never hard-code API keys in source (the original Bengaluru prototype did
# this). Set OPENWEATHER_API_KEY in the environment or a local .env file
# (see .env.example) to enable the live weather overlay; the feature
# degrades gracefully to "unavailable" if unset.
OPENWEATHER_API_KEY = os.environ.get("OPENWEATHER_API_KEY", "")
WEATHER_COUNTRY = "IN"
