import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { get } from "../api/client";
import type { Farm, Page } from "../api/types";
import { Card, ErrorBox, Spinner, num } from "../components/ui";
import { ActionPlan } from "../components/ActionPlan";
import { WeatherPanel } from "../components/WeatherPanel";
import { useAsync } from "../hooks/useAsync";
import { useI18n } from "../i18n";

export function DashboardPage() {
  const { t, label, locale } = useI18n();
  const farms = useAsync(() => get<Page<Farm>>("/farms?limit=50"), []);
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => {
    if (farms.data?.items.length && selected === null) setSelected(farms.data.items[0].id);
  }, [farms.data, selected]);

  return (
    <div className="page">
      <div className="page-header">
        <h1>{t("myFarms")}</h1>
        <Link className="btn btn-primary" to="/farms/new">+ {t("newFarm")}</Link>
      </div>

      {farms.loading && <Spinner />}
      {farms.error && <ErrorBox error={farms.error} onRetry={farms.reload} />}
      {farms.data && farms.data.items.length === 0 && (
        <Card><p className="empty">{t("noFarms")}</p></Card>
      )}

      {selected !== null && <ActionPlan farmId={selected} />}

      {farms.data && farms.data.items.length > 0 && (
        <div className="grid-2">
          <div className="farm-list">
            {farms.data.items.map((farm) => (
              <article
                key={farm.id}
                className={`farm-card ${farm.id === selected ? "selected" : ""}`}
                onClick={() => setSelected(farm.id)}
              >
                <div>
                  <h3>{farm.name}</h3>
                  <p className="muted">
                    {label("governorate", farm.governorate)}
                    {farm.total_area_ha ? ` · ${num(farm.total_area_ha, 1, locale)} ${t("hectares")}` : ""}
                  </p>
                </div>
                <Link className="btn btn-small" to={`/farms/${farm.id}`} onClick={(e) => e.stopPropagation()}>
                  {t("openFarm")} →
                </Link>
              </article>
            ))}
          </div>
          {selected !== null && <WeatherPanel farmId={selected} />}
        </div>
      )}
    </div>
  );
}
