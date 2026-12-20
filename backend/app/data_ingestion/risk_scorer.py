import json
import math
from typing import Dict, List, Any

from app.config import (
    GRID_DATA_FILE,
    RISK_THRESHOLD_LOW,
    RISK_THRESHOLD_CRITICAL,
    RESOURCE_DEMAND_RATES,
    ML_BLEND_WEIGHT,
)
from app.ml.predictor import predictor as ml_predictor


class RiskScoringEngine:
    """
    Computes a per-zone flood risk score by blending two independent signals:

      1. A rule-based composite score (water level vs. flood stage, rate of
         rise, rainfall intensity, and population/elevation vulnerability) --
         this is the heuristic used by the original resource-allocation
         prototype.

      2. The real, trained CatBoost classifier's flood probability, scored
         on the same live telemetry plus each zone's static geographic
         profile (see app/ml/predictor.py).

    The two are blended with ML_BLEND_WEIGHT (app/config.py) into a single
    final_risk_score in [0, 1], which is the ONLY score used anywhere else
    in the system (API, solver, routing) to classify severity. This removes
    the duplicated/contradictory 0.60/0.30 vs 0.70/0.35 thresholds that
    existed across the two original prototypes.
    """

    def __init__(self, config_path=GRID_DATA_FILE):
        with open(config_path, "r") as f:
            self.raw_data = json.load(f)
        self.zones = {z["id"]: z for z in self.raw_data["zones"]}

    def _severity_for(self, score: float) -> str:
        if score >= RISK_THRESHOLD_CRITICAL:
            return "Critical"
        elif score >= RISK_THRESHOLD_LOW:
            return "Medium"
        return "Low"

    def _color_for(self, severity: str) -> str:
        return {
            "Critical": "#FF2E93",  # Vibrant Pinkish Red
            "Medium": "#FFA500",    # Orange
            "Low": "#00E676",       # Bright Green
        }[severity]

    def calculate_zone_risks(self, sensor_telemetry: Dict[str, Any]) -> Dict[str, Any]:
        """
        Calculates a blended Risk Severity Score (0.0 to 1.0) per zone and
        translates risk into emergency resource demand.
        """
        sensors_dict = sensor_telemetry.get("sensors", {})

        # Map sensor readings to zone
        zone_sensor_map: Dict[str, List[dict]] = {}
        for s_id, s_data in sensors_dict.items():
            z_id = s_data["zone_id"]
            zone_sensor_map.setdefault(z_id, []).append(s_data)

        risk_results = {}

        for zone_id, zone_info in self.zones.items():
            zone_sensors = zone_sensor_map.get(zone_id, [])

            if zone_sensors:
                max_water_level = max(s["water_level_m"] for s in zone_sensors)
                flood_stage = zone_info["flood_stage_m"]
                water_ratio = min(2.0, max_water_level / max(0.1, flood_stage))

                max_rate_of_rise = max(s["rate_of_rise_m_hr"] for s in zone_sensors)
                rate_factor = min(1.0, max(0.0, max_rate_of_rise / 2.0))

                rainfall = max(s["rainfall_mm_hr"] for s in zone_sensors)
                rain_factor = min(1.0, rainfall / 80.0)

                # Representative telemetry row used to score the ML model
                # (take the sensor reporting the highest water level).
                worst_sensor = max(zone_sensors, key=lambda s: s["water_level_m"])
            else:
                water_ratio = 0.0
                rate_factor = 0.0
                rain_factor = 0.0
                max_water_level = 0.0
                rainfall = 0.0
                worst_sensor = None

            # Population & Elevation Vulnerability Score
            pop = zone_info.get("population", 10000)
            elev = zone_info.get("elevation_m", 205.0)

            # Assume 5% of district population is at risk
            pop_at_risk = pop * 0.05

            # Normalize population vulnerability
            population_factor = min(1.0, pop_at_risk / 250000.0)

            # Lower elevation increases vulnerability
            elevation_factor = min(1.0, max(0.0, (215.0 - elev) / 15.0))

            vuln_score = 0.5 * population_factor + 0.5 * elevation_factor

            # --- 1. Rule-based composite risk (0.0 to 1.0) ---
            rule_based_risk = (
                0.50 * min(1.0, water_ratio)
                + 0.20 * rate_factor
                + 0.15 * rain_factor
                + 0.15 * vuln_score
            )
            rule_based_risk = round(min(1.0, max(0.0, rule_based_risk)), 3)

            # --- 2. ML model prediction (CatBoost flood probability) ---
            ml_result = {"available": False, "flood_probability": None}
            if worst_sensor is not None and "ml_static_features" in zone_info:
                ml_result = ml_predictor.predict(
                    zone_static={
                        "elevation_m": elev,
                        **zone_info["ml_static_features"],
                    },
                    dynamic=worst_sensor,
                )

            if ml_result.get("available"):
                ml_risk = ml_result["flood_probability"] / 100.0
                final_risk = round(
                    ML_BLEND_WEIGHT * ml_risk + (1 - ML_BLEND_WEIGHT) * rule_based_risk, 3
                )
            else:
                # Graceful degradation: ML unavailable -> pure rule-based score.
                final_risk = rule_based_risk

            severity = self._severity_for(final_risk)
            color = self._color_for(severity)

            # Calculate Resource Demand for this zone, scaled by final blended risk
            pop_k = pop_at_risk / 1000.0  # Population in thousands

            demands = {}
            for r_type, rates in RESOURCE_DEMAND_RATES.items():
                if severity == "Low" and final_risk < 0.2:
                    demands[r_type] = 0
                else:
                    raw_demand = rates["base"] + (rates["pop_factor"] * pop_k * final_risk)
                    if severity == "Critical":
                        raw_demand += rates["min_critical"]
                    demands[r_type] = math.ceil(raw_demand)

            # Inundation Depth on roads in this zone
            flood_stage = zone_info["flood_stage_m"]
            road_flood_depth_m = max(0.0, round(max_water_level - (flood_stage * 0.8), 2))

            # Derived (not hard-coded) situational estimates, used by the API layer.
            # Approximate villages affected: population at risk / ~4,000 people per village,
            # scaled down for Low severity since impact is localized.
            severity_scale = {"Low": 0.3, "Medium": 0.7, "Critical": 1.0}[severity]
            affected_villages = max(0, round((pop_at_risk / 4000.0) * severity_scale))
            # 24h rainfall accumulation approximated from the current hourly rate.
            rainfall_24h_mm = round(rainfall * 24.0 * 0.6, 1)  # 0.6 = non-uniform storm duty-cycle

            risk_results[zone_id] = {
                "zone_id": zone_id,
                "zone_name": zone_info["name"],
                "lat": zone_info["lat"],
                "lon": zone_info["lon"],
                "polygon": zone_info["polygon"],
                "population": pop,
                "elevation_m": elev,
                "water_level_m": max_water_level,
                "flood_stage_m": flood_stage,
                "road_flood_depth_m": road_flood_depth_m,
                "rule_based_risk_score": rule_based_risk,
                "ml_flood_probability_pct": ml_result.get("flood_probability"),
                "ml_available": ml_result.get("available", False),
                "composite_risk_score": final_risk,
                "severity": severity,
                "color_code": color,
                "demands": demands,
                "affected_villages": affected_villages,
                "rainfall_24h_mm": rainfall_24h_mm,
            }

        return risk_results
