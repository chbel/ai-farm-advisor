import {
  Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, Droplets, Sun, Wind,
  type LucideIcon,
} from "lucide-react";
import { getCached } from "../api/client";
import type { FarmWeather } from "../api/types";
import { useAsync } from "../hooks/useAsync";
import { useI18n } from "../i18n";
import { skyKey } from "../i18n/labels";
import { Badge, Card, ErrorBox, Spinner, num } from "./ui";

const SKY_ICONS: Record<string, LucideIcon> = {
  clear: Sun, mainly_clear: CloudSun, partly_cloudy: CloudSun, overcast: Cloud, fog: CloudFog,
  drizzle: CloudDrizzle, rain: CloudRain, freezing_rain: CloudRain, snow: CloudSnow,
  showers: CloudRain, thunderstorm: CloudLightning,
};

/** Weather icon for a WMO weather code. */
export function SkyIcon({ code, size = 22 }: { code: number | null; size?: number }) {
  const Icon = SKY_ICONS[skyKey(code) ?? ""] ?? CloudSun;
  return <Icon size={size} aria-hidden />;
}

export function WeatherPanel({ farmId }: { farmId: number }) {
  const { t, label, locale } = useI18n();
  const { data, error, loading, reload } = useAsync(
    () => getCached<FarmWeather>(`/weather/farms/${farmId}?days=7`), [farmId],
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
  const c = data.current;

  return (
    <Card className="weather">
      <div className="weather-now">
        <div className="weather-now-main">
          <span className="weather-now-icon"><SkyIcon code={c.weather_code} size={44} /></span>
          <div>
            <span className="weather-now-temp">{num(c.temperature_c, 0, locale)}°</span>
            <span className="weather-now-sky">{sky(c.weather_code, c.weather_description)}</span>
          </div>
        </div>
        <div className="weather-now-meta">
          <span><Droplets size={16} aria-hidden /> {num(c.relative_humidity_pct, 0, locale)} %</span>
          <span><Wind size={16} aria-hidden /> {num(c.wind_speed_kmh, 0, locale)} km/h</span>
        </div>
        <p className="weather-now-title">{t("weatherNow")}</p>
      </div>

      <div className="weather-totals">
        <div><span>{t("et0")} · 7 j</span><strong>{num(data.summary.total_et0_mm, 1, locale)} mm</strong></div>
        <div><span>{t("rain")} · 7 j</span><strong>{num(data.summary.total_precipitation_mm, 1, locale)} mm</strong></div>
        <div>
          <span>{t("waterBalance")}</span>
          <strong className={(data.summary.water_balance_mm ?? 0) < 0 ? "negative" : ""}>
            {num(data.summary.water_balance_mm, 1, locale)} mm
          </strong>
        </div>
      </div>

      <h3 className="section-title">{t("next7Days")}</h3>
      <div className="forecast" role="list">
        {data.daily.map((d) => (
          <div className="forecast-day" key={d.date} role="listitem" title={sky(d.weather_code, d.weather_description)}>
            <span className="forecast-name">{day(d.date)}</span>
            <SkyIcon code={d.weather_code} size={24} />
            <span className="forecast-temp">
              <strong>{num(d.temperature_max_c, 0, locale)}°</strong> <span className="muted">{num(d.temperature_min_c, 0, locale)}°</span>
            </span>
            <span className="forecast-rain"><Droplets size={12} aria-hidden /> {num(d.precipitation_mm, 1, locale)}</span>
          </div>
        ))}
      </div>

      <h3 className="section-title">{t("alerts")}</h3>
      {data.alerts.length === 0 ? (
        <p className="muted small">{t("noAlerts")}</p>
      ) : (
        <ul className="alerts">
          {data.alerts.map((a, i) => (
            <li key={i}>
              <Badge tone={a.level === "high" ? "bad" : "warn"}>{label("alert", a.type)}</Badge>{" "}
              <strong>{day(a.date)}</strong>
              <details><summary className="muted small">{t("why")}</summary>
                <p className="small">{a.message}</p>
                <p className="muted tiny"><code>{a.rule}</code> · {a.basis}</p>
              </details>
            </li>
          ))}
        </ul>
      )}
      <p className="muted tiny">
        {t("weatherSource")}: <a href={data.source.url} target="_blank" rel="noreferrer">{data.source.attribution}</a>{" "}
        ({data.source.license})
      </p>
    </Card>
  );
}
