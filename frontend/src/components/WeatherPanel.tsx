import { get } from "../api/client";
import type { FarmWeather } from "../api/types";
import { useAsync } from "../hooks/useAsync";
import { useI18n } from "../i18n";
import { skyKey } from "../i18n/labels";
import { Badge, Card, ErrorBox, Spinner, Stat, num } from "./ui";

export function WeatherPanel({ farmId }: { farmId: number }) {
  const { t, label, locale } = useI18n();
  const { data, error, loading, reload } = useAsync(
    () => get<FarmWeather>(`/weather/farms/${farmId}?days=7`), [farmId],
  );

  if (loading) return <Card title={t("weatherNow")}><Spinner /></Card>;
  if (error || !data) return <Card title={t("weatherNow")}><ErrorBox error={error} onRetry={reload} /></Card>;

  // Translated sky label from the weather code; the service's English text is a fallback.
  const sky = (code: number | null, text: string | null) => {
    const key = skyKey(code);
    return key ? label("sky", key) : (text ?? "");
  };
  const day = (iso: string) =>
    new Date(iso + "T12:00:00").toLocaleDateString(locale, { weekday: "short", day: "numeric" });

  return (
    <Card title={t("weatherNow")} className="weather">
      <div className="stats">
        <Stat label={sky(data.current.weather_code, data.current.weather_description)} value={num(data.current.temperature_c, 1, locale)} unit="°C" />
        <Stat label={t("humidity")} value={num(data.current.relative_humidity_pct, 0, locale)} unit="%" />
        <Stat label={t("wind")} value={num(data.current.wind_speed_kmh, 0, locale)} unit="km/h" />
        <Stat label={`${t("et0")} · 7 j`} value={num(data.summary.total_et0_mm, 1, locale)} unit="mm" />
        <Stat label={`${t("rain")} · 7 j`} value={num(data.summary.total_precipitation_mm, 1, locale)} unit="mm" />
        <Stat label={t("waterBalance")} value={num(data.summary.water_balance_mm, 1, locale)} unit="mm" />
      </div>

      <h3>{t("next7Days")}</h3>
      <div className="forecast" role="table">
        {data.daily.map((d) => (
          <div className="forecast-day" key={d.date} role="row">
            <strong>{day(d.date)}</strong>
            <span title={sky(d.weather_code, d.weather_description)}>
              {num(d.temperature_min_c, 0, locale)}° / {num(d.temperature_max_c, 0, locale)}°
            </span>
            <span className="muted">💧 {num(d.precipitation_mm, 1, locale)} mm</span>
            <span className="muted">ET0 {num(d.et0_mm, 1, locale)}</span>
          </div>
        ))}
      </div>

      <h3>{t("alerts")}</h3>
      {data.alerts.length === 0 ? (
        <p className="muted">{t("noAlerts")}</p>
      ) : (
        <ul className="alerts">
          {data.alerts.map((a, i) => (
            <li key={i}>
              <Badge tone={a.level === "high" ? "bad" : "warn"}>{label("alert", a.type)}</Badge>{" "}
              <strong>{day(a.date)}</strong> — {a.message}
              <details><summary className="muted">{a.rule}</summary><p className="muted small">{a.basis}</p></details>
            </li>
          ))}
        </ul>
      )}
      <p className="muted small">
        {t("weatherSource")}: <a href={data.source.url} target="_blank" rel="noreferrer">{data.source.attribution}</a>{" "}
        ({data.source.license}). {data.disclaimer}
      </p>
    </Card>
  );
}
