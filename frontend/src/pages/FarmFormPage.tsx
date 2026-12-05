import { MapPin } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { get, post } from "../api/client";
import type { Catalog, Farm } from "../api/types";
import { Card, ErrorBox, Field } from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { useI18n } from "../i18n";

export function FarmFormPage() {
  const { t, label } = useI18n();
  const navigate = useNavigate();
  const catalog = useAsync(() => get<Catalog>("/farms/catalog"), []);
  const [form, setForm] = useState({ name: "", governorate: "", latitude: "", longitude: "", total_area_ha: "", notes: "" });
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm({ ...form, [key]: e.target.value });

  function useLocation() {
    navigator.geolocation?.getCurrentPosition(
      (pos) => setForm((f) => ({
        ...f,
        latitude: pos.coords.latitude.toFixed(5),
        longitude: pos.coords.longitude.toFixed(5),
      })),
      (err) => setError(new Error(err.message)),
    );
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const farm = await post<Farm>("/farms", {
        name: form.name,
        governorate: form.governorate || null,
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
        total_area_ha: form.total_area_ha ? Number(form.total_area_ha) : null,
        notes: form.notes || null,
      });
      navigate(`/farms/${farm.id}`);
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  return (
    <div className="page narrow">
      <h1>{t("newFarm")}</h1>
      <Card>
        <form className="form" onSubmit={submit}>
          <Field label={t("farmName")}>
            <input value={form.name} onChange={set("name")} required maxLength={120} />
          </Field>
          <Field label={t("governorate")}>
            <select value={form.governorate} onChange={set("governorate")}>
              <option value="">—</option>
              {catalog.data?.governorates.map((g) => <option key={g} value={g}>{label("governorate", g)}</option>)}
            </select>
          </Field>
          <div className="row">
            <Field label={t("latitude")}>
              <input type="number" step="any" min={-90} max={90} value={form.latitude} onChange={set("latitude")} required />
            </Field>
            <Field label={t("longitude")}>
              <input type="number" step="any" min={-180} max={180} value={form.longitude} onChange={set("longitude")} required />
            </Field>
          </div>
          <button type="button" className="btn btn-small btn-ghost" onClick={useLocation}><MapPin size={16} aria-hidden /> {t("useMyLocation")}</button>
          <Field label={`${t("totalArea")} (${t("optional")})`}>
            <input type="number" step="any" min={0.01} value={form.total_area_ha} onChange={set("total_area_ha")} />
          </Field>
          <Field label={`${t("notes")} (${t("optional")})`}>
            <textarea value={form.notes} onChange={set("notes")} rows={3} maxLength={2000} />
          </Field>
          {error ? <ErrorBox error={error} /> : null}
          <div className="form-actions">
            <button type="button" className="btn btn-ghost" onClick={() => navigate(-1)}>{t("cancel")}</button>
            <button className="btn btn-primary" disabled={busy}>{busy ? t("loading") : t("save")}</button>
          </div>
        </form>
      </Card>
    </div>
  );
}
