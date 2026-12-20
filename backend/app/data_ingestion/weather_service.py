"""
Optional live weather overlay (OpenWeatherMap).

The original Bengaluru ML prototype hard-coded its API key directly in
source (backend/config.py). That key should be treated as leaked/compromised
and revoked. This version reads it only from the OPENWEATHER_API_KEY
environment variable (see .env.example) and fails gracefully -- the rest of
the system (simulation, risk scoring, ML prediction, routing, optimization)
does not depend on this working.
"""
import requests
from app.config import OPENWEATHER_API_KEY, WEATHER_COUNTRY


def get_weather(city: str = "Kochi") -> dict:
    if not OPENWEATHER_API_KEY:
        return {
            "available": False,
            "error": "OPENWEATHER_API_KEY is not configured (set it in your environment or .env file).",
        }

    url = (
        "https://api.openweathermap.org/data/2.5/weather"
        f"?q={city},{WEATHER_COUNTRY}&appid={OPENWEATHER_API_KEY}&units=metric"
    )

    try:
        response = requests.get(url, timeout=10)
        response.raise_for_status()
        data = response.json()

        return {
            "available": True,
            "city": city,
            "country": WEATHER_COUNTRY,
            "temperature": data["main"]["temp"],
            "humidity": data["main"]["humidity"],
            "pressure": data["main"]["pressure"],
            "wind_speed": data["wind"]["speed"],
            "weather": data["weather"][0]["main"],
            "description": data["weather"][0]["description"],
            "icon": data["weather"][0]["icon"],
            "rainfall_mm_1h": data.get("rain", {}).get("1h", 0),
            "timestamp": data["dt"],
        }
    except requests.exceptions.RequestException as e:
        return {"available": False, "error": f"Weather API error: {str(e)}"}
