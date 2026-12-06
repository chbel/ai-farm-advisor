"""Weekly action plan: rules (pure function) and the HTTP endpoint."""

from datetime import date

import httpx
import pytest
from httpx import ASGITransport, AsyncClient

from app.main import app
from app.planning.plan import build_plan
from tests.conftest import AUTH, IRRIGATION, Upstreams

TODAY = date(2026, 11, 21)


def fields(stage="pit_hardening", crop="olive", status="active"):
    return [{"id": 3, "name": "Bloc Nord", "irrigation_method": "drip",
             "crops": [{"id": 10, "crop_type": crop, "status": status, "growth_stage": stage}]}]


def alert(type_, day, level="moderate", crops=("olive",)):
    return {"type": type_, "level": level, "date": day, "crops": list(crops),
            "rule": f"{type_} rule", "basis": f"{type_} basis"}


WINDOWS = {"windows": [{"start": "2026-11-22T07:00", "end": "2026-11-22T11:00", "hours": 4,
                        "max_wind_kmh": 9.0, "max_temperature_c": 18.0},
                       {"start": "2026-11-23T06:00", "end": "2026-11-23T09:00", "hours": 3,
                        "max_wind_kmh": 12.0, "max_temperature_c": 15.0}],
           "rule": "spray rule", "basis": "FAO basis"}


def plan(weather=None, irrigation=(), stage_dates=None, **field_args):
    return build_plan(farm={"id": 5, "name": "Domaine"}, fields=fields(**field_args), weather=weather,
                      irrigation=list(irrigation), stage_dates=stage_dates or {10: TODAY}, today=TODAY)


def kinds(p):
    return [(a.kind.value, a.priority.value, a.topic) for a in p.actions]


def test_high_risk_tomorrow_is_urgent_and_makes_spraying_relevant():
    weather = {"alerts": [alert("peacock_spot_conditions", "2026-11-22", "high"),
                          alert("peacock_spot_conditions", "2026-11-25")],
               "spray_windows": WINDOWS}
    p = plan(weather)

    assert kinds(p)[:2] == [("disease_risk", "urgent", "peacock_spot"), ("spray_window", "urgent", None)]
    risk, spray = p.actions[0], p.actions[1]
    assert risk.dates == [date(2026, 11, 22), date(2026, 11, 25)] and risk.params["days"] == 2
    assert risk.rule == "peacock_spot_conditions rule" and risk.source == "peacock_spot_conditions basis"
    assert {k: spray.params[k] for k in ("start", "end", "other_windows", "needed")} == {
        "start": "07:00", "end": "11:00", "other_windows": 1, "needed": True}
    assert p.summary == {"urgent": 2, "this_week": 0, "info": 0}


def test_spray_window_is_only_information_without_risk():
    p = plan({"alerts": [], "spray_windows": WINDOWS})
    assert kinds(p) == [("spray_window", "info", None)]
    assert p.actions[0].params["needed"] is False


def test_risk_without_any_window_warns():
    p = plan({"alerts": [alert("late_blight_conditions", "2026-11-24", "high", ("tomato",))],
              "spray_windows": {"windows": [], "rule": "r", "basis": "b"}}, crop="tomato", stage="mid_season")
    assert kinds(p) == [("disease_risk", "this_week", "late_blight"), ("no_spray_window", "this_week", None)]


def test_alerts_for_other_crops_are_ignored():
    p = plan({"alerts": [alert("late_blight_conditions", "2026-11-22", "high", ("tomato",))]})
    assert p.actions == []


@pytest.mark.parametrize(("stage", "expected"), [("fruit_maturation", 1), ("flowering", 0), ("dormancy", 0)])
def test_olive_fly_only_matters_when_olives_have_fruit(stage, expected):
    p = plan({"alerts": [alert("olive_fly_conditions", "2026-11-22")]}, stage=stage)
    assert sum(a.kind.value == "pest_risk" for a in p.actions) == expected


def test_frost_is_a_weather_alert_that_does_not_call_for_spraying():
    p = plan({"alerts": [alert("frost", "2026-11-21", "high")], "spray_windows": WINDOWS})
    assert kinds(p) == [("weather_alert", "urgent", "frost"), ("spray_window", "info", None)]


def test_irrigation_need_and_rain_covered_need():
    p = plan(irrigation=[IRRIGATION])
    action = p.actions[0]
    assert (action.kind.value, action.field, action.crop) == ("irrigate", "Bloc Nord", "olive")
    assert action.params["gross_m3"] == 383.0 and action.params["kc"] == 0.7
    assert "FAO-56" in action.source

    wet = {**IRRIGATION, "recommendations": [{**IRRIGATION["recommendations"][0], "result": {
        **IRRIGATION["recommendations"][0]["result"],
        "totals": {**IRRIGATION["recommendations"][0]["result"]["totals"], "net_irrigation_mm": 0.0,
                   "effective_rain_mm": 14.0}}}]}
    assert kinds(plan(irrigation=[wet])) == [("no_irrigation_needed", "info", None)]


@pytest.mark.parametrize(("last", "reminder"), [(None, True), (date(2026, 10, 1), True), (date(2026, 11, 1), False)])
def test_stage_reminder_when_missing_or_older_than_30_days(last, reminder):
    p = plan(stage_dates={10: last})
    assert any(a.kind.value == "update_stage" for a in p.actions) is reminder


def test_inactive_crops_are_ignored():
    assert plan(stage_dates={10: None}, status="harvested").actions == []


# ----------------------------------------------------------------------- endpoint

@pytest.fixture
async def client():
    upstreams = Upstreams()
    app.state.http_client = httpx.AsyncClient(transport=httpx.MockTransport(upstreams))
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        c.upstreams = upstreams
        yield c
    await app.state.http_client.aclose()


async def test_plan_endpoint_combines_services(client):
    response = await client.get("/advisor/farms/5/plan", headers=AUTH)

    assert response.status_code == 200
    body = response.json()
    assert body["farm_name"] == "Domaine Zitouna"
    found = {a["kind"] for a in body["actions"]}
    assert {"weather_alert", "irrigate"} <= found
    # The fake farm service has no stage history route: the plan still works and says so.
    assert body["unavailable"] == ["growth stages"]
    assert all(r.headers["authorization"] == AUTH["Authorization"] for r in client.upstreams.requests)


async def test_plan_endpoint_survives_weather_outage(client):
    client.upstreams.down.add("weather.test")
    body = (await client.get("/advisor/farms/5/plan", headers=AUTH)).json()
    assert "weather" in body["unavailable"]
    assert any(a["kind"] == "irrigate" for a in body["actions"])


async def test_plan_endpoint_404_and_auth(client):
    assert (await client.get("/advisor/farms/999/plan", headers=AUTH)).status_code == 404
    assert (await client.get("/advisor/farms/5/plan")).status_code == 401
