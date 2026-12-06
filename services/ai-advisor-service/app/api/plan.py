"""GET /advisor/farms/{farm_id}/plan: the farm's weekly action plan."""

import asyncio
import logging
from datetime import date, datetime

from fastapi import APIRouter, HTTPException, Request, status

from app.agents.tools import ToolError, _get
from app.core.config import settings
from app.core.security import CurrentPrincipal
from app.planning.plan import Plan, build_plan

logger = logging.getLogger("advisor.plan")
router = APIRouter(prefix="/advisor", tags=["Action plan"])

MAX_FIELDS = 10


async def _optional(coro, label: str, unavailable: list[str]):
    """Run a service call; record its absence instead of failing the whole plan."""
    try:
        return await coro
    except ToolError as exc:
        logger.info("Plan without %s: %s", label, exc)
        unavailable.append(label)
        return None


def _latest_stage(events: list[dict] | None) -> date | None:
    dates = [date.fromisoformat(e["observed_on"]) for e in events or [] if e.get("observed_on")]
    return max(dates) if dates else None


@router.get(
    "/farms/{farm_id}/plan",
    response_model=Plan,
    responses={401: {"description": "Missing or invalid token."},
               404: {"description": "Farm not found or not accessible."}},
)
async def farm_plan(farm_id: int, request: Request, _: CurrentPrincipal) -> Plan:
    """Prioritised actions for the coming week: alerts, disease and pest risks, spray
    windows, irrigation needs and data reminders, each with its rule and source."""

    http, auth = request.app.state.http_client, request.headers["authorization"]
    farm_url = settings.FARM_SERVICE_URL
    try:
        farm = await _get(http, farm_url, f"/farms/{farm_id}", auth, "farm-service")
        fields = (await _get(http, farm_url, f"/farms/{farm_id}/fields", auth, "farm-service"))[:MAX_FIELDS]
        crops = await asyncio.gather(*(
            _get(http, farm_url, f"/farms/{farm_id}/fields/{f['id']}/crops", auth, "farm-service")
            for f in fields
        ))
    except ToolError as exc:
        if "not found" in str(exc):
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Farm not found.") from None
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "Farm data is unavailable.") from None
    for field, field_crops in zip(fields, crops):
        field["crops"] = field_crops

    unavailable: list[str] = []
    active = [(f, c) for f in fields for c in f["crops"] if c.get("status") == "active"]
    irrigated = [f for f in fields
                 if f.get("irrigation_method") != "rainfed" and any(c.get("status") == "active" for c in f["crops"])]

    weather, irrigation, stages = await asyncio.gather(
        _optional(_get(http, settings.WEATHER_SERVICE_URL, f"/weather/farms/{farm_id}?days=7", auth,
                       "weather-service"), "weather", unavailable),
        asyncio.gather(*(
            _optional(_get(http, settings.IRRIGATION_SERVICE_URL,
                           f"/irrigation/farms/{farm_id}/fields/{f['id']}?days=7", auth, "irrigation-service"),
                      f"irrigation ({f['name']})", unavailable)
            for f in irrigated
        )),
        asyncio.gather(*(
            _optional(_get(http, farm_url, f"/farms/{farm_id}/fields/{f['id']}/crops/{c['id']}/stages",
                           auth, "farm-service"), "growth stages", unavailable)
            for f, c in active
        )),
    )

    # "Today" at the farm: the weather service reports local time at the location.
    observed = ((weather or {}).get("current") or {}).get("observed_at")
    today = datetime.fromisoformat(observed).date() if observed else date.today()

    return build_plan(
        farm=farm,
        fields=fields,
        weather=weather,
        irrigation=[r for r in irrigation if r],
        stage_dates={c["id"]: _latest_stage(events) for (_, c), events in zip(active, stages)},
        today=today,
        unavailable=sorted(set(unavailable)),
    )
