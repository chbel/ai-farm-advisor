"""Agricultural weather indicators and rule-based risk alerts.

Every alert carries the exact rule that fired and the basis of that rule.
Thresholds are deliberately conservative screening values, not diagnoses:
the AI Advisor and the farmer decide what to do with them.

Sources:
- Reference evapotranspiration (ET0) is computed by Open-Meteo with the
  FAO-56 Penman-Monteith equation (Allen et al., 1998, FAO Irrigation and
  Drainage Paper 56). We do not recompute it here.
- Growing degree days: standard averaging method,
  GDD = max(0, (Tmax + Tmin) / 2 - Tbase). Tbase is crop-specific and is an
  input (default 10 °C, a base commonly used for tomato).
- Late blight: the Smith Period (Smith, 1956), the classic UK forecasting
  criterion for Phytophthora infestans: two consecutive days, each with a
  minimum temperature >= 10 °C and at least 11 hours with relative humidity
  >= 90 %.
- Olive leaf spot (peacock spot, Venturia oleaginea): conidia germinate from
  3 to 25 °C when free water is present, optimally at 16-21 °C, and start to
  germinate after about 6 hours in optimal conditions ("Olive leaf spot
  caused by Venturia oleaginea: an updated review", Frontiers in Plant
  Science, 2022, section 3).
- Olive fly (Bactrocera oleae): optimal temperatures for infestation are
  about 22-29 °C ("Utilizing Olive Fly Ecology Towards Sustainable Pest
  Management", Biology, 2025, sections 2 and 4).
- Spraying: FAO (2013, Plant Production and Protection Paper 217, p. 495)
  advises not to spray in strong wind, to avoid drift. The numeric limits
  used for spray windows are configurable defaults.
"""

from collections import defaultdict
from dataclasses import dataclass
from datetime import date, datetime, timedelta

from app.clients.open_meteo import HourlySeries
from app.schemas.weather import (
    DailyIndicators,
    DailyWeather,
    DailyWeatherWithIndicators,
    PeriodSummary,
    RiskAlert,
    RiskLevel,
    RiskType,
    SprayWindow,
    SprayWindows,
)

DEFAULT_BASE_TEMPERATURE_C = 10.0
ALL_CROPS = ["olive", "tomato"]


@dataclass(frozen=True)
class Thresholds:
    frost_c: float = 0.0  # Tmin at or below: frost
    near_frost_c: float = 2.0  # Tmin at or below: possible frost at plant level
    heat_c: float = 35.0
    extreme_heat_c: float = 40.0
    heavy_rain_mm: float = 20.0
    very_heavy_rain_mm: float = 50.0
    strong_wind_kmh: float = 40.0
    very_strong_wind_kmh: float = 60.0
    smith_min_temp_c: float = 10.0
    smith_humid_hours: int = 11
    smith_rh_pct: float = 90.0
    # Olive leaf spot: hours with rain or RH >= wet_rh_pct count as wet (leaf wetness proxy).
    wet_rh_pct: float = 90.0
    leaf_spot_min_wet_hours: int = 6
    leaf_spot_min_c: float = 3.0
    leaf_spot_max_c: float = 25.0
    leaf_spot_optimal_min_c: float = 16.0
    leaf_spot_optimal_max_c: float = 21.0
    # Olive fly: daily mean temperature range favourable to infestation.
    olive_fly_min_c: float = 22.0
    olive_fly_max_c: float = 29.0
    olive_fly_min_days: int = 2
    # Spray windows (configurable defaults).
    spray_max_wind_kmh: float = 15.0
    spray_max_temp_c: float = 28.0
    spray_min_temp_c: float = 5.0
    spray_rain_free_hours_after: int = 6
    spray_max_rain_probability_pct: float = 40.0
    spray_first_hour: int = 6
    spray_last_hour: int = 19
    spray_min_window_hours: int = 2


THRESHOLDS = Thresholds()

_CONFIGURABLE = "Default screening threshold (configurable), not a crop-specific standard."


def growing_degree_days(tmax: float | None, tmin: float | None, base: float) -> float | None:
    if tmax is None or tmin is None:
        return None
    return round(max(0.0, (tmax + tmin) / 2 - base), 2)


def water_balance(precipitation: float | None, et0: float | None) -> float | None:
    if precipitation is None or et0 is None:
        return None
    return round(precipitation - et0, 2)


def with_indicators(days: list[DailyWeather], base: float) -> list[DailyWeatherWithIndicators]:
    return [
        DailyWeatherWithIndicators(
            **day.model_dump(),
            indicators=DailyIndicators(
                growing_degree_days=growing_degree_days(
                    day.temperature_max_c, day.temperature_min_c, base
                ),
                water_balance_mm=water_balance(day.precipitation_mm, day.et0_mm),
            ),
        )
        for day in days
    ]


def summarize(days: list[DailyWeatherWithIndicators], base: float) -> PeriodSummary:
    """Totals over the period. Days with missing values are excluded and counted."""

    complete = [
        d for d in days
        if None not in (d.precipitation_mm, d.et0_mm, d.temperature_max_c, d.temperature_min_c)
    ]

    def total(values: list[float]) -> float | None:
        return round(sum(values), 2) if complete else None

    return PeriodSummary(
        days=len(days),
        total_precipitation_mm=total([d.precipitation_mm for d in complete]),
        total_et0_mm=total([d.et0_mm for d in complete]),
        water_balance_mm=total([d.indicators.water_balance_mm for d in complete]),
        growing_degree_days=total([d.indicators.growing_degree_days for d in complete]),
        base_temperature_c=base,
        min_temperature_c=min((d.temperature_min_c for d in complete), default=None),
        max_temperature_c=max((d.temperature_max_c for d in complete), default=None),
        missing_days=len(days) - len(complete),
    )


# ------------------------------------------------------------------ alerts


def _daily_alerts(day: DailyWeather, t: Thresholds) -> list[RiskAlert]:
    alerts: list[RiskAlert] = []
    tmin, tmax = day.temperature_min_c, day.temperature_max_c
    rain, wind = day.precipitation_mm, day.wind_speed_max_kmh

    if tmin is not None and tmin <= t.near_frost_c:
        frost = tmin <= t.frost_c
        alerts.append(RiskAlert(
            type=RiskType.FROST,
            level=RiskLevel.HIGH if frost else RiskLevel.MODERATE,
            date=day.date,
            crops=ALL_CROPS,
            message=(f"Minimum temperature {tmin:g} °C: frost expected." if frost else
                     f"Minimum temperature {tmin:g} °C: frost possible on plants on clear, calm nights."),
            rule=f"Tmin <= {t.frost_c:g} °C (high) or <= {t.near_frost_c:g} °C (moderate)",
            basis=("Forecast air temperature is at 2 m; leaves and fruit can be colder on clear, "
                   "calm nights (radiation frost). Tomato is frost-sensitive; olive damage depends "
                   "on variety and frost severity."),
        ))

    if tmax is not None and tmax >= t.heat_c:
        alerts.append(RiskAlert(
            type=RiskType.HEAT_STRESS,
            level=RiskLevel.HIGH if tmax >= t.extreme_heat_c else RiskLevel.MODERATE,
            date=day.date,
            crops=ALL_CROPS,
            message=f"Maximum temperature {tmax:g} °C: heat stress and high water demand.",
            rule=f"Tmax >= {t.heat_c:g} °C (moderate) or >= {t.extreme_heat_c:g} °C (high)",
            basis=f"{_CONFIGURABLE} High temperatures are known to impair tomato fruit set.",
        ))

    if rain is not None and rain >= t.heavy_rain_mm:
        alerts.append(RiskAlert(
            type=RiskType.HEAVY_RAIN,
            level=RiskLevel.HIGH if rain >= t.very_heavy_rain_mm else RiskLevel.MODERATE,
            date=day.date,
            crops=ALL_CROPS,
            message=f"{rain:g} mm of rain forecast: possible waterlogging, erosion or runoff; "
                    "postpone fertilizer and treatment applications.",
            rule=f"Daily precipitation >= {t.heavy_rain_mm:g} mm (moderate) "
                 f"or >= {t.very_heavy_rain_mm:g} mm (high)",
            basis=_CONFIGURABLE,
        ))

    if wind is not None and wind >= t.strong_wind_kmh:
        alerts.append(RiskAlert(
            type=RiskType.STRONG_WIND,
            level=RiskLevel.HIGH if wind >= t.very_strong_wind_kmh else RiskLevel.MODERATE,
            date=day.date,
            crops=ALL_CROPS,
            message=f"Wind up to {wind:g} km/h: avoid spraying (drift) and check supports.",
            rule=f"Max wind at 10 m >= {t.strong_wind_kmh:g} km/h (moderate) "
                 f"or >= {t.very_strong_wind_kmh:g} km/h (high)",
            basis=_CONFIGURABLE,
        ))
    return alerts


def smith_periods(hourly: HourlySeries, t: Thresholds = THRESHOLDS) -> list[date]:
    """Dates on which a Smith Period is completed (second qualifying day)."""

    by_day: dict[date, list[tuple[float, float]]] = defaultdict(list)
    for moment, temp, rh in zip(hourly.time, hourly.temperature_c, hourly.relative_humidity_pct):
        if temp is not None and rh is not None:
            by_day[moment.date()].append((temp, rh))

    def qualifies(day: date) -> bool:
        hours = by_day.get(day, [])
        if len(hours) < 24:  # incomplete day: do not guess
            return False
        humid_hours = sum(1 for _, rh in hours if rh >= t.smith_rh_pct)
        return min(temp for temp, _ in hours) >= t.smith_min_temp_c and humid_hours >= t.smith_humid_hours

    days = sorted(by_day)
    return [
        current for previous, current in zip(days, days[1:])
        if (current - previous).days == 1 and qualifies(previous) and qualifies(current)
    ]


def risk_alerts(
    days: list[DailyWeather], hourly: HourlySeries | None, t: Thresholds = THRESHOLDS
) -> list[RiskAlert]:
    alerts = [alert for day in days for alert in _daily_alerts(day, t)]

    if hourly is not None:
        for day in smith_periods(hourly, t):
            alerts.append(RiskAlert(
                type=RiskType.LATE_BLIGHT_CONDITIONS,
                level=RiskLevel.HIGH,
                date=day,
                crops=["tomato"],
                message="Weather favourable to tomato late blight (Phytophthora infestans). "
                        "Inspect plants; consider preventive protection per local advice.",
                rule=(f"Smith Period: two consecutive days with Tmin >= {t.smith_min_temp_c:g} °C "
                      f"and >= {t.smith_humid_hours} h of RH >= {t.smith_rh_pct:g} %"),
                basis="Smith (1956) late blight criterion, derived for UK potato crops; indicates "
                      "favourable conditions only, not presence of the disease.",
            ))

    if hourly is not None:
        alerts += leaf_spot_alerts(hourly, t)
    fly = olive_fly_alert(days, t)
    if fly is not None:
        alerts.append(fly)

    return sorted(alerts, key=lambda a: (a.date, a.type.value))


# --------------------------------------------------------------- olive leaf spot

def _hours_by_day(hourly: HourlySeries) -> dict[date, list[int]]:
    by_day: dict[date, list[int]] = defaultdict(list)
    for i, moment in enumerate(hourly.time):
        by_day[moment.date()].append(i)
    return by_day


def _value(series: list[float | None], i: int) -> float | None:
    return series[i] if i < len(series) else None


def leaf_spot_days(hourly: HourlySeries, t: Thresholds = THRESHOLDS) -> list[tuple[date, float, int]]:
    """Days favourable to olive leaf spot infection: (date, mean wet-hour temperature, wet hours)."""

    found = []
    for day, hours in sorted(_hours_by_day(hourly).items()):
        if len(hours) < 24:  # incomplete day: do not guess
            continue
        wet_temps = []
        for i in hours:
            temp, rh = _value(hourly.temperature_c, i), _value(hourly.relative_humidity_pct, i)
            rain = _value(hourly.precipitation_mm, i) or 0.0
            if temp is not None and (rain > 0 or (rh is not None and rh >= t.wet_rh_pct)):
                wet_temps.append(temp)
        if len(wet_temps) < t.leaf_spot_min_wet_hours:
            continue
        mean = sum(wet_temps) / len(wet_temps)
        if t.leaf_spot_min_c <= mean <= t.leaf_spot_max_c:
            found.append((day, round(mean, 1), len(wet_temps)))
    return found


def leaf_spot_alerts(hourly: HourlySeries, t: Thresholds = THRESHOLDS) -> list[RiskAlert]:
    alerts = []
    for day, mean, wet_hours in leaf_spot_days(hourly, t):
        optimal = t.leaf_spot_optimal_min_c <= mean <= t.leaf_spot_optimal_max_c
        alerts.append(RiskAlert(
            type=RiskType.PEACOCK_SPOT_CONDITIONS,
            level=RiskLevel.HIGH if optimal else RiskLevel.MODERATE,
            date=day,
            crops=["olive"],
            message=(f"{wet_hours} wet hours at about {mean:g} °C: conditions favour olive leaf "
                     "spot (peacock spot) infection. Inspect young leaves; protection works "
                     "only before infection."),
            rule=(f">= {t.leaf_spot_min_wet_hours} h with rain or RH >= {t.wet_rh_pct:g} % and a mean "
                  f"temperature during those hours of {t.leaf_spot_min_c:g}-{t.leaf_spot_max_c:g} °C "
                  f"(high risk at {t.leaf_spot_optimal_min_c:g}-{t.leaf_spot_optimal_max_c:g} °C)"),
            basis=("Venturia oleaginea conidia germinate at 3-25 °C with free water, optimally "
                   "16-21 °C, after about 6 h (olive leaf spot review, Frontiers in Plant Science, "
                   "2022). High humidity is used as a proxy for leaf wetness, which is not measured."),
        ))
    return alerts


# ------------------------------------------------------------------- olive fly

def olive_fly_alert(days: list[DailyWeather], t: Thresholds = THRESHOLDS) -> RiskAlert | None:
    """One alert for the period when enough days have mean temperatures favourable to the olive fly."""

    favourable = [
        d.date for d in days
        if d.temperature_min_c is not None and d.temperature_max_c is not None
        and t.olive_fly_min_c <= (d.temperature_min_c + d.temperature_max_c) / 2 <= t.olive_fly_max_c
    ]
    if len(favourable) < t.olive_fly_min_days:
        return None
    return RiskAlert(
        type=RiskType.OLIVE_FLY_CONDITIONS,
        level=RiskLevel.MODERATE,
        date=favourable[0],
        crops=["olive"],
        message=(f"{len(favourable)} day(s) with temperatures favourable to the olive fly. "
                 "If olives are on the trees, check traps and fruit for stings."),
        rule=(f">= {t.olive_fly_min_days} days with a daily mean temperature of "
              f"{t.olive_fly_min_c:g}-{t.olive_fly_max_c:g} °C"),
        basis=("Optimal temperatures for olive fly infestation are about 22-29 °C (olive fly "
               "ecology review, Biology, 2025). Relevant only when fruit is present; trap "
               "counts decide treatment."),
    )


# ---------------------------------------------------------------- spray windows

def spray_windows(hourly: HourlySeries | None, now: datetime | None = None,
                  t: Thresholds = THRESHOLDS, horizon_days: int = 3) -> SprayWindows | None:
    """Daytime periods with low wind, moderate temperature and no rain soon after."""

    if hourly is None or not hourly.time:
        return None
    start = now or hourly.time[0]
    end = start + timedelta(days=horizon_days)

    def rainy(i: int) -> bool:
        rain = _value(hourly.precipitation_mm, i)
        prob = _value(hourly.precipitation_probability_pct, i)
        return (rain is not None and rain >= 0.2) or (prob is not None and prob > t.spray_max_rain_probability_pct)

    def suitable(i: int) -> bool:
        moment = hourly.time[i]
        if not (start <= moment < end and t.spray_first_hour <= moment.hour <= t.spray_last_hour):
            return False
        wind, temp = _value(hourly.wind_speed_kmh, i), _value(hourly.temperature_c, i)
        if wind is None or temp is None or wind > t.spray_max_wind_kmh:
            return False
        if not (t.spray_min_temp_c <= temp <= t.spray_max_temp_c):
            return False
        after = range(i, min(i + 1 + t.spray_rain_free_hours_after, len(hourly.time)))
        return not any(rainy(j) for j in after)

    windows: list[SprayWindow] = []
    run: list[int] = []

    def close_run() -> None:
        if len(run) >= t.spray_min_window_hours:
            windows.append(SprayWindow(
                start=hourly.time[run[0]],
                end=hourly.time[run[-1]] + timedelta(hours=1),
                hours=len(run),
                max_wind_kmh=max(_value(hourly.wind_speed_kmh, i) or 0 for i in run),
                max_temperature_c=max(_value(hourly.temperature_c, i) or 0 for i in run),
            ))
        run.clear()

    for i in range(len(hourly.time)):
        if suitable(i) and (not run or hourly.time[i] - hourly.time[run[-1]] == timedelta(hours=1)):
            run.append(i)
        else:
            close_run()
            if suitable(i):
                run.append(i)
    close_run()

    return SprayWindows(
        windows=windows,
        rule=(f"{t.spray_first_hour:02d}:00-{t.spray_last_hour + 1:02d}:00, wind <= "
              f"{t.spray_max_wind_kmh:g} km/h, {t.spray_min_temp_c:g}-{t.spray_max_temp_c:g} °C, "
              f"no rain (>= 0.2 mm or probability > {t.spray_max_rain_probability_pct:g} %) "
              f"during the next {t.spray_rain_free_hours_after} h, at least "
              f"{t.spray_min_window_hours} h in a row"),
        basis=("FAO (2013, PPP 217, p. 495): do not spray in strong wind, to avoid drift. "
               "Numeric limits are configurable defaults; always follow the product label."),
    )
