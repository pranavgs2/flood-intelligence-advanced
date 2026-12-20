import sys
from pathlib import Path

# Ensure project root is in sys.path
PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from fastapi import FastAPI, Query, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Dict, Any, Optional

from app.data_ingestion.sensor_feed import SensorDataIngestion
from app.data_ingestion.risk_scorer import RiskScoringEngine
from app.data_ingestion.weather_service import get_weather
from app.inventory.resource_manager import ResourceManager
from app.optimization.routing import GeospatialRoutingEngine
from app.optimization.solver import OptimizationSolver
from app.ml.predictor import predictor as ml_predictor, MODEL_FEATURES

app = FastAPI(
    title="Kerala Flood Intelligence System API",
    description=(
        "Real-time flood prediction (CatBoost ML model), composite risk "
        "scoring, MILP resource optimization, and flood-aware routing API."
    ),
    version="2.0.0",
)

# Enable CORS for the Vite frontend (http://localhost:5173, etc.)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize Core Services (singletons, shared across requests)
sensor_feed = SensorDataIngestion()
risk_scorer = RiskScoringEngine()
resource_mgr = ResourceManager()
routing_engine = GeospatialRoutingEngine()
solver = OptimizationSolver()


def calculate_dynamic_population_risk(
    baseline_population,
    baseline_water_level,
    current_water_level,
    alpha,
    evacuated_population,
):
    """
    Calculates dynamic population at risk based on
    5% baseline exposure, water-level increase and evacuation.
    """
    base_population_at_risk = baseline_population * 0.05
    delta_h = max(0.0, current_water_level - baseline_water_level)
    exposed_population = round(base_population_at_risk * (1 + alpha * delta_h))
    evacuated_population = min(exposed_population, max(0, round(evacuated_population)))
    population_at_risk = exposed_population - evacuated_population
    return {
        "exposed_population": exposed_population,
        "evacuated_population": evacuated_population,
        "population_at_risk": population_at_risk,
        "delta_water_level": round(delta_h, 2),
    }


@app.get("/")
def read_root():
    return {
        "system": "Kerala Flood Intelligence System (FIS) -- Advanced Edition",
        "status": "ONLINE",
        "modules": [
            "sensor_ingestion",
            "ml_flood_predictor (CatBoost)",
            "risk_scorer",
            "inventory_tracker",
            "milp_solver",
            "networkx_routing",
        ],
    }


@app.get("/api/model-info")
@app.get("/api/v1/model-info")
def model_info():
    """Real metrics from the held-out test set (docs/evaluation/model_evaluation_metrics.csv)."""
    metrics = ml_predictor.model_metrics.get("CatBoost", {})
    return {
        "model": "CatBoost",
        "model_loaded": ml_predictor.is_ready,
        "accuracy_pct": round(metrics.get("accuracy", 0) * 100, 2),
        "f1_score": metrics.get("f1_score"),
        "roc_auc": metrics.get("roc_auc"),
        "all_models_compared": ml_predictor.model_metrics,
        "features": MODEL_FEATURES,
    }


class ManualPredictionRequest(BaseModel):
    Rainfall_mm: float
    River_Level_m: float
    River_Discharge_m3s: float
    Soil_Moisture_pct: float
    Humidity_pct: float
    Temperature_C: float
    Elevation_m: float
    Slope_deg: float
    Drainage_Capacity_pct: float
    Urbanization_pct: float
    Deforestation_pct: float
    Population_Density: float
    Historical_Floods: float
    Soil_Type: str
    Land_Cover: str


@app.post("/api/predict")
@app.post("/api/v1/predict")
def manual_predict(payload: ManualPredictionRequest):
    """
    Direct what-if prediction: score any arbitrary set of environmental
    readings against the CatBoost model, independent of the live
    simulation. This is the same capability the original standalone
    ML prototype exposed, generalized beyond a fixed set of Bengaluru areas.
    """
    if not ml_predictor.is_ready:
        raise HTTPException(status_code=503, detail="ML model is not loaded")

    static = payload.dict()
    dynamic = {
        "rainfall_mm_hr": static.pop("Rainfall_mm"),
        "water_level_m": static.pop("River_Level_m"),
        "river_discharge_m3s": static.pop("River_Discharge_m3s"),
        "soil_saturation_pct": static.pop("Soil_Moisture_pct"),
        "humidity_pct": static.pop("Humidity_pct"),
        "temperature_c": static.pop("Temperature_C"),
    }
    # build_feature_row expects a lower-case "elevation_m" key (to match the
    # shape risk_scorer.py builds from sample_grid.json); the request body
    # uses "Elevation_m" like the rest of the model's feature names.
    static["elevation_m"] = static.pop("Elevation_m")
    zone_static = static  # remaining keys match build_feature_row's expectations
    result = ml_predictor.predict(zone_static, dynamic)
    return result


@app.get("/api/weather")
@app.get("/api/v1/weather")
def weather(city: str = Query("Kochi")):
    """Optional live weather overlay (OpenWeatherMap). Degrades gracefully
    to {"available": False} if OPENWEATHER_API_KEY is not configured."""
    return get_weather(city)


@app.get("/api/simulation")
@app.get("/api/v1/simulation")
def get_simulation_state(step: int = Query(2), scenario: str = Query("cloudburst")):
    """
    Returns full simulation payload for the requested timeline step
    (0: T+0, 1: T+15, 2: T+30, 3: T+45, 4: T+60, ...).
    """
    # 1. Telemetry & Zone Risk Calculation (risk_scorer blends the
    #    rule-based score with the live CatBoost ML prediction).
    telemetry = sensor_feed.generate_telemetry(step=step, scenario=scenario)
    zone_risks = risk_scorer.calculate_zone_risks(telemetry)

    # Baseline (T+0) telemetry, to compute dynamic population-at-risk deltas.
    baseline_telemetry = sensor_feed.generate_telemetry(step=0, scenario=scenario)
    baseline_zone_risks = risk_scorer.calculate_zone_risks(baseline_telemetry)

    # 2. Network Routing & Optimization
    transit_matrix = routing_engine.compute_all_depot_zone_matrix(zone_risks)
    depots = resource_mgr.get_all_depots()
    optimization_result = solver.solve_allocation(depots, zone_risks, transit_matrix)

    # Group actual MILP allocations by resource type
    allocated_resources: Dict[str, int] = {}
    for allocation in optimization_result["allocations"]:
        resource = allocation["resource_type"]
        allocated_resources[resource] = allocated_resources.get(resource, 0) + allocation["quantity"]

    # Build rich zone details for the dashboard.
    # NOTE: severity/composite_risk_score come straight from risk_scorer --
    # they are NOT re-thresholded here, so there is exactly one definition
    # of "Critical"/"Medium"/"Low" in the whole system (app/config.py).
    zones_detail = {}
    total_people_at_risk = 0
    critical_count = 0

    for z_id, z in zone_risks.items():
        if z["severity"] == "Critical":
            critical_count += 1

        baseline_zone = baseline_zone_risks[z_id]
        baseline_population = z.get("population", 15000)
        baseline_water_level = baseline_zone["water_level_m"]
        current_water_level = z["water_level_m"]

        # Terrain exposure sensitivity: hilly/valley zones (Wayanad) drain
        # faster per metre of rise than low-lying coastal zones.
        alpha = 0.25 if z_id == "Z3" else 0.35
        dynamic_population = calculate_dynamic_population_risk(
            baseline_population=baseline_population,
            baseline_water_level=baseline_water_level,
            current_water_level=current_water_level,
            alpha=alpha,
            evacuated_population=0,
        )
        pop_risk = dynamic_population["population_at_risk"]
        total_people_at_risk += pop_risk

        zones_detail[z_id] = {
            "id": z_id,
            "name": z["zone_name"],
            "severity": z["severity"],
            "composite_risk_score": z["composite_risk_score"],
            "rule_based_risk_score": z["rule_based_risk_score"],
            "ml_flood_probability_pct": z["ml_flood_probability_pct"],
            "ml_available": z["ml_available"],
            "water_level_m": z["water_level_m"],
            "flood_stage_m": z["flood_stage_m"],
            "population_at_risk": pop_risk,
            "exposed_population": dynamic_population["exposed_population"],
            "evacuated_population": dynamic_population["evacuated_population"],
            "water_level_change_m": dynamic_population["delta_water_level"],
            "affected_villages": z["affected_villages"],
            "rainfall_24h_mm": z["rainfall_24h_mm"],
            "status_text": (
                "Heavy rainfall; possible landslides" if z_id == "Z3" and z["severity"] != "Low"
                else "Rising water levels" if z["severity"] in ["Medium", "Critical"]
                else "Monitoring river flow"
            ),
            "polygon": z["polygon"],
            "lat": z["lat"],
            "lon": z["lon"],
            "demands": z["demands"],
        }

    # Alerts list (bug fix: original compared against a non-existent "High"
    # severity value, so this list was silently always empty for non-Critical zones).
    alerts = []
    for z_id, z in zone_risks.items():
        if z["severity"] in ["Medium", "Critical"]:
            alerts.append({
                "id": z_id,
                "time": telemetry["timestamp"],
                "text": f'{z["zone_name"]} is at {z["severity"]} flood risk',
                "severity": z["severity"].upper(),
                "status": "ACTIVE",
            })

    # Transit & dispatch vectors for the map.
    transit_routes = []
    for allocation in optimization_result["allocations"]:
        depot_id = allocation["depot_id"]
        zone_id = allocation["zone_id"]
        resource_type = allocation["resource_type"]
        route = transit_matrix.get((depot_id, zone_id, resource_type))
        if route and route.get("success", False):
            transit_routes.append({
                "id": f"{depot_id}_{zone_id}_{resource_type}",
                "from_depot": depot_id,
                "from_name": allocation["depot_name"],
                "to_zone": zone_id,
                "to_name": allocation["zone_name"],
                "polyline": route.get("polyline", []),
                "asset": resource_type,
                "resource_type": resource_type,
                "eta_minutes": allocation["eta_minutes"],
                "status": "En Route",
            })

    # Dispatch log for the single highest-risk zone (generalized -- the
    # original hard-coded this table to always show "Z3 Wayanad" even when
    # another zone was more critical).
    top_zone_id = max(zone_risks.items(), key=lambda kv: kv[1]["composite_risk_score"])[0]
    top_zone_dispatches = [
        {
            "time": telemetry["timestamp"],
            "resource": alloc["resource_type"].replace("_", " ").title(),
            "quantity": alloc["quantity"],
            "from_depot": alloc["depot_name"],
            "eta_minutes": alloc["eta_minutes"],
            "status": "En Route",
        }
        for alloc in optimization_result["allocations"]
        if alloc["zone_id"] == top_zone_id
    ]

    max_rainfall = max((s["rainfall_mm_hr"] for s in telemetry["sensors"].values()), default=0.0)
    weather_label = (
        "Heavy Rainfall" if max_rainfall >= 50
        else "Moderate Rainfall" if max_rainfall >= 10
        else "Light Rainfall"
    )

    total_capacity_sum = sum(
        depot["initial_inventory"].get(resource, 0)
        for depot in depots.values()
        for resource in allocated_resources
    )
    total_allocated_sum = sum(allocated_resources.values())

    return {
        "step": step,
        "scenario": scenario,
        "timestamp": telemetry["timestamp"],
        "overall_stats": {
            "total_zones": len(zone_risks),
            "people_at_risk": total_people_at_risk,
            "critical_zones": critical_count,
            "active_dispatches": len(optimization_result["allocations"]),
            "active_alerts": sum(1 for alert in alerts if alert["status"] == "ACTIVE"),
            "weather": f"{max_rainfall:.1f} mm/hr {weather_label}",
        },
        "zones": zones_detail,
        "depots": depots,
        "alerts": alerts,
        "transit_routes": transit_routes,
        "allocated_resources": {
            resource: {
                "allocated": quantity,
                "total": sum(depot["initial_inventory"].get(resource, 0) for depot in depots.values()),
                "percentage": (
                    round(quantity / sum(depot["initial_inventory"].get(resource, 0) for depot in depots.values()) * 100, 1)
                    if sum(depot["initial_inventory"].get(resource, 0) for depot in depots.values()) > 0
                    else 0
                ),
                "status": "Fully Allocated" if quantity > 0 else "Not Allocated",
            }
            for resource, quantity in allocated_resources.items()
        },
        "top_risk_zone": top_zone_id,
        "top_zone_dispatches": top_zone_dispatches,
        "total_allocated_sum": total_allocated_sum,
        "total_capacity_sum": total_capacity_sum,
        "total_allocated_pct": (
            round(total_allocated_sum / total_capacity_sum * 100, 1) if total_capacity_sum > 0 else 0
        ),
    }
