"""Weekly action plan for a farm: what to do, when, and why.

The plan is deterministic (no LLM), so it is free, fast and reproducible. It turns
the outputs of the other services into a short, prioritised list of actions:

- weather alerts that concern the farm's crops (frost, heat, heavy rain, wind),
- disease and pest risk periods (tomato late blight, olive leaf spot, olive fly),
- the best spraying windows when a treatment may be needed,
- the FAO-56 irrigation need of each irrigated field,
- reminders to keep crop growth stages up to date (they drive the calculations).

Each action carries structured parameters (numbers, dates) rather than sentences, so
the app can render it in French, English or Derja, plus the rule and source behind it.
"""

from collections import defaultdict
from datetime import date, datetime
from enum import StrEnum

from pydantic import BaseModel, Field

# Alias: the models below have a field called "date", which would shadow the type.
Day = date


class Priority(StrEnum):
    URGENT = "urgent"  # act within 48 hours
    THIS_WEEK = "this_week"
    INFO = "info"


class ActionKind(StrEnum):
    WEATHER_ALERT = "weather_alert"
    DISEASE_RISK = "disease_risk"
    PEST_RISK = "pest_risk"
    SPRAY_WINDOW = "spray_window"
    NO_SPRAY_WINDOW = "no_spray_window"
    IRRIGATE = "irrigate"
    NO_IRRIGATION_NEEDED = "no_irrigation_needed"
    UPDATE_STAGE = "update_stage"


class Action(BaseModel):
    id: str = Field(description="Stable key, e.g. for dismissing an action in the app.")
    kind: ActionKind
    priority: Priority
    topic: str | None = Field(default=None, description="Alert type, disease or pest key.")
    date: Day | None = None
    dates: list[Day] = Field(default_factory=list, description="All days concerned, if several.")
    field: str | None = None
    crop: str | None = None
    params: dict = Field(default_factory=dict, description="Numbers and values to display.")
    rule: str | None = Field(default=None, description="The rule that produced this action.")
    source: str | None = Field(default=None, description="Basis of the rule, with its source.")


class Plan(BaseModel):
    farm_id: int
    farm_name: str
    generated_on: Day
    summary: dict[str, int] = Field(description="Number of actions per priority.")
    actions: list[Action]
    unavailable: list[str] = Field(default_factory=list, description="Data that could not be loaded.")
    disclaimer: str = (
        "Rule-based plan from forecasts and FAO-56 calculations. Check the field before acting, "
        "follow product labels and ask your local extension service (CRDA) when unsure."
    )


# Weather alert types handled as disease or pest risks rather than plain weather.
DISEASE_ALERTS = {"late_blight_conditions": "late_blight", "peacock_spot_conditions": "peacock_spot"}
PEST_ALERTS = {"olive_fly_conditions": "olive_fly"}
# Olive fly lays eggs in fruit: the risk matters only while olives are on the tree.
OLIVE_FRUIT_STAGES = {"fruit_set", "pit_hardening", "fruit_maturation"}
URGENT_WITHIN_DAYS = 2
STAGE_REVIEW_DAYS = 30
MIN_NET_IRRIGATION_MM = 0.5

_ORDER = {Priority.URGENT: 0, Priority.THIS_WEEK: 1, Priority.INFO: 2}


def _priority(level: str, first: date, today: date) -> Priority:
    if level == "high" and (first - today).days < URGENT_WITHIN_DAYS:
        return Priority.URGENT
    return Priority.THIS_WEEK


def _as_date(value) -> date:
    return value if isinstance(value, date) else date.fromisoformat(str(value)[:10])


def build_plan(*, farm: dict, fields: list[dict], weather: dict | None,
               irrigation: list[dict], stage_dates: dict[int, date | None],
               today: date, unavailable: list[str] | None = None) -> Plan:
    """Assemble the plan.

    fields: [{"id", "name", "irrigation_method", "crops": [{"id", "crop_type", "status", "growth_stage", ...}]}]
    weather: the weather service's farm response (alerts, spray_windows), or None.
    irrigation: the irrigation service's field responses.
    stage_dates: crop id -> date of the latest recorded growth stage (None if never).
    """

    actions: list[Action] = []
    active = [(f, c) for f in fields for c in f.get("crops", []) if c.get("status") == "active"]
    crop_types = {c["crop_type"] for _, c in active}
    olives_with_fruit = any(c["crop_type"] == "olive" and c.get("growth_stage") in OLIVE_FRUIT_STAGES
                            for _, c in active)

    # --- weather, disease and pest alerts, grouped by type
    treatment_needed = False
    if weather:
        grouped: dict[str, list[dict]] = defaultdict(list)
        for alert in weather.get("alerts", []):
            if crop_types & set(alert.get("crops", [])):
                grouped[alert["type"]].append(alert)
        for kind, alerts in grouped.items():
            if kind in PEST_ALERTS and not olives_with_fruit:
                continue
            days = sorted(_as_date(a["date"]) for a in alerts)
            level = "high" if any(a["level"] == "high" for a in alerts) else "moderate"
            high_days = [_as_date(a["date"]) for a in alerts if a["level"] == "high"]
            first_high = min(high_days) if high_days else days[0]
            crops = sorted(crop_types & {c for a in alerts for c in a.get("crops", [])})
            action_kind = (ActionKind.DISEASE_RISK if kind in DISEASE_ALERTS
                           else ActionKind.PEST_RISK if kind in PEST_ALERTS else ActionKind.WEATHER_ALERT)
            if action_kind is not ActionKind.WEATHER_ALERT:
                treatment_needed = True
            actions.append(Action(
                id=f"{kind}:{days[0].isoformat()}",
                kind=action_kind,
                priority=_priority(level, first_high, today),
                topic=DISEASE_ALERTS.get(kind) or PEST_ALERTS.get(kind) or kind,
                date=days[0],
                dates=days,
                crop=crops[0] if len(crops) == 1 else None,
                params={"level": level, "days": len(days)},
                rule=alerts[0].get("rule"),
                source=alerts[0].get("basis"),
            ))

    # --- spray windows: useful whenever a treatment may be needed
    windows = ((weather or {}).get("spray_windows") or {})
    if weather and crop_types:
        upcoming = windows.get("windows", [])
        risk_priority = min((a.priority for a in actions if a.kind in (ActionKind.DISEASE_RISK,
                                                                         ActionKind.PEST_RISK)),
                            key=_ORDER.get, default=Priority.INFO)
        if upcoming:
            best = upcoming[0]
            start = datetime.fromisoformat(str(best["start"]))
            end = datetime.fromisoformat(str(best["end"]))
            actions.append(Action(
                id=f"spray:{start.date().isoformat()}",
                kind=ActionKind.SPRAY_WINDOW,
                priority=risk_priority if treatment_needed else Priority.INFO,
                date=start.date(),
                params={"start": start.strftime("%H:%M"), "end": end.strftime("%H:%M"),
                        "hours": best["hours"], "max_wind_kmh": best.get("max_wind_kmh"),
                        "other_windows": len(upcoming) - 1,
                        "needed": treatment_needed},
                rule=windows.get("rule"),
                source=windows.get("basis"),
            ))
        elif treatment_needed:
            actions.append(Action(
                id=f"no-spray:{today.isoformat()}",
                kind=ActionKind.NO_SPRAY_WINDOW,
                priority=Priority.THIS_WEEK,
                # Listed right after the risk it relates to.
                date=min(a.date for a in actions if a.kind in (ActionKind.DISEASE_RISK, ActionKind.PEST_RISK)),
                rule=windows.get("rule"),
                source=windows.get("basis"),
            ))

    # --- irrigation (FAO-56), one action per irrigated crop
    for field_result in irrigation:
        for item in field_result.get("recommendations", []):
            r = item["result"]
            totals, schedule = r["totals"], r.get("schedule") or {}
            common = dict(field=field_result.get("field_name"), crop=r["crop_type"],
                          source="FAO-56 (Allen et al., 1998): ETc = Kc x ET0, minus effective rain.")
            if (totals.get("net_irrigation_mm") or 0) < MIN_NET_IRRIGATION_MM:
                actions.append(Action(
                    id=f"irrigation:{item['crop_id']}", kind=ActionKind.NO_IRRIGATION_NEEDED,
                    priority=Priority.INFO, date=today,
                    params={"effective_rain_mm": totals.get("effective_rain_mm"),
                            "days": totals.get("days")},
                    **common,
                ))
                continue
            actions.append(Action(
                id=f"irrigation:{item['crop_id']}",
                kind=ActionKind.IRRIGATE,
                priority=Priority.THIS_WEEK,
                date=today,
                params={
                    "days": totals.get("days"),
                    "net_mm": totals.get("net_irrigation_mm"),
                    "gross_m3": totals.get("gross_volume_m3"),
                    "litres_per_plant": totals.get("litres_per_plant"),
                    "interval_days": schedule.get("interval_days"),
                    "per_irrigation_m3": schedule.get("gross_per_irrigation_m3"),
                    "beyond_forecast": schedule.get("beyond_forecast", False),
                    "kc": (r.get("crop_coefficient") or {}).get("value"),
                    "method": r.get("irrigation_method"),
                },
                rule=f"Kc {((r.get('crop_coefficient') or {}).get('value'))} for stage {r.get('growth_stage')}",
                **common,
            ))

    # --- growth stages drive Kc and risks: remind when they are missing or old
    for field, crop in active:
        last = stage_dates.get(crop["id"])
        if last is None or (today - last).days > STAGE_REVIEW_DAYS:
            actions.append(Action(
                id=f"stage:{crop['id']}",
                kind=ActionKind.UPDATE_STAGE,
                priority=Priority.INFO,
                field=field.get("name"),
                crop=crop["crop_type"],
                params={"stage": crop.get("growth_stage"),
                        "days_since": None if last is None else (today - last).days},
                rule=f"No growth stage recorded in the last {STAGE_REVIEW_DAYS} days",
                source="The crop coefficient (Kc) and the olive fly risk depend on the growth stage.",
            ))

    actions.sort(key=lambda a: (_ORDER[a.priority], a.date or today, a.kind.value))
    summary = {p.value: sum(1 for a in actions if a.priority == p) for p in Priority}
    return Plan(farm_id=farm["id"], farm_name=farm["name"], generated_on=today,
                summary=summary, actions=actions, unavailable=unavailable or [])
