import { useEffect, useState } from "react";
import { ArrowRight, CalendarCheck, CloudRain, Droplets, MapPin, Plus, Tractor } from "lucide-react";
import { Link } from "react-router-dom";
import { get, getCached } from "../api/client";
import type { Farm, FarmPlan, FarmWeather, Page } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { ActionPlan } from "../components/ActionPlan";
import { Card, ErrorBox, Spinner, num } from "../components/ui";
import { SkyIcon, WeatherPanel } from "../components/WeatherPanel";
import { useAsync } from "../hooks/useAsync";
import { useI18n } from "../i18n";
import { skyKey } from "../i18n/labels";

function greetingKey(hour: number) {
  return hour < 12 ? "greetingMorning" : hour < 18 ? "greetingAfternoon" : "greetingEvening";
}

export function DashboardPage() {
  const { t, label, locale } = useI18n();
  const { user } = useAuth();
  const farms = useAsync(() => get<Page<Farm>>("/farms?limit=50"), []);
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => {
    if (farms.data?.items.length && selected === null) setSelected(farms.data.items[0].id);
  }, [farms.data, selected]);

  const firstName = user?.full_name.split(/\s+/)[0] ?? "";
  const today = new Date().toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="page">
      <header className="hero">
        <div>
          <p className="hero-date">{today}</p>
          <h1>{t(greetingKey(new Date().getHours()))}, {firstName}</h1>
          <p className="hero-sub">{t("overviewSubtitle")}</p>
        </div>
        <Link className="btn btn-light" to="/farms/new"><Plus size={18} aria-hidden /> {t("newFarm")}</Link>
      </header>

      {farms.loading && <Spinner />}
      {farms.error && <ErrorBox error={farms.error} onRetry={farms.reload} />}
      {farms.data && farms.data.items.length === 0 && (
        <Card className="empty-state">
          <Tractor size={40} aria-hidden />
          <p>{t("noFarms")}</p>
          <Link className="btn btn-primary" to="/farms/new"><Plus size={18} aria-hidden /> {t("newFarm")}</Link>
        </Card>
      )}

      {selected !== null && <Kpis farmId={selected} />}

      {farms.data && farms.data.items.length > 0 && (
        <div className="dashboard-grid">
          <div className="stack">
            {selected !== null && <ActionPlan farmId={selected} />}
          </div>
          <div className="stack">
            <section className="farm-list" aria-label={t("myFarms")}>
              <h2 className="section-title">{t("myFarms")}</h2>
              {farms.data.items.map((farm) => (
                <article
                  key={farm.id}
                  className={`farm-card ${farm.id === selected ? "selected" : ""}`}
                  onClick={() => setSelected(farm.id)}
                >
                  <span className="farm-card-icon" aria-hidden><Tractor size={22} /></span>
                  <div className="farm-card-body">
                    <h3>{farm.name}</h3>
                    <p className="muted small">
                      <MapPin size={14} aria-hidden /> {label("governorate", farm.governorate)}
                      {farm.total_area_ha ? ` · ${num(farm.total_area_ha, 1, locale)} ${t("hectares")}` : ""}
                    </p>
                  </div>
                  <Link className="btn btn-small" to={`/farms/${farm.id}`} onClick={(e) => e.stopPropagation()}>
                    {t("openFarm")} <ArrowRight size={16} aria-hidden className="flip-rtl" />
                  </Link>
                </article>
              ))}
            </section>
            {selected !== null && <WeatherPanel farmId={selected} />}
          </div>
        </div>
      )}
    </div>
  );
}

/** Four headline numbers for the selected farm, from the (cached) weather and plan. */
function Kpis({ farmId }: { farmId: number }) {
  const { t, label, locale } = useI18n();
  const weather = useAsync(() => getCached<FarmWeather>(`/weather/farms/${farmId}?days=7`), [farmId]);
  const plan = useAsync(() => getCached<FarmPlan>(`/advisor/farms/${farmId}/plan`), [farmId]);

  const w = weather.data;
  const water = plan.data?.actions
    .filter((a) => a.kind === "irrigate" && typeof a.params.gross_m3 === "number")
    .reduce((sum, a) => sum + (a.params.gross_m3 as number), 0);
  const total = plan.data ? plan.data.summary.urgent + plan.data.summary.this_week : null;
  const sky = w ? skyKey(w.current.weather_code) : null;

  return (
    <div className="kpis">
      <div className="kpi kpi-weather">
        <span className="kpi-icon"><SkyIcon code={w?.current.weather_code ?? null} size={26} /></span>
        <div>
          <span className="kpi-label">{t("kpiNow")}{sky ? ` · ${label("sky", sky)}` : ""}</span>
          <span className="kpi-value">{w ? `${num(w.current.temperature_c, 0, locale)}°C` : "—"}</span>
        </div>
      </div>
      <div className="kpi kpi-water">
        <span className="kpi-icon"><Droplets size={26} aria-hidden /></span>
        <div>
          <span className="kpi-label">{t("kpiWaterWeek")}</span>
          <span className="kpi-value">{water !== undefined ? `${num(water, 0, locale)} m³` : "—"}</span>
        </div>
      </div>
      <div className="kpi kpi-actions">
        <span className="kpi-icon"><CalendarCheck size={26} aria-hidden /></span>
        <div>
          <span className="kpi-label">{t("kpiActions")}</span>
          <span className="kpi-value">
            {total ?? "—"}
            {plan.data && plan.data.summary.urgent > 0 && (
              <small className="kpi-urgent"> · {plan.data.summary.urgent} {t("kpiUrgent")}</small>
            )}
          </span>
        </div>
      </div>
      <div className="kpi kpi-rain">
        <span className="kpi-icon"><CloudRain size={26} aria-hidden /></span>
        <div>
          <span className="kpi-label">{t("kpiRain")}</span>
          <span className="kpi-value">{w ? `${num(w.summary.total_precipitation_mm, 1, locale)} mm` : "—"}</span>
        </div>
      </div>
    </div>
  );
}
