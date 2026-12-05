import { Droplets, MessageCircle } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { get, post } from "../api/client";
import type { Activity, Catalog, Crop, CropType, Farm, Field as FieldT, FieldRecommendation, Page } from "../api/types";
import { Badge, Card, ErrorBox, Field, Spinner, Stat, num } from "../components/ui";
import { ActionPlan } from "../components/ActionPlan";
import { WeatherPanel } from "../components/WeatherPanel";
import { useAsync } from "../hooks/useAsync";
import { useI18n } from "../i18n";

const today = () => new Date().toISOString().slice(0, 10);

export function FarmPage() {
  const { farmId } = useParams();
  const id = Number(farmId);
  const { t, label, locale } = useI18n();
  const farm = useAsync(() => get<Farm>(`/farms/${id}`), [id]);
  const catalog = useAsync(() => get<Catalog>("/farms/catalog"), []);
  const fields = useAsync(() => get<FieldT[]>(`/farms/${id}/fields`), [id]);
  const [showFieldForm, setShowFieldForm] = useState(false);

  if (farm.loading) return <div className="page"><Spinner /></div>;
  if (farm.error || !farm.data) return <div className="page"><ErrorBox error={farm.error} onRetry={farm.reload} /></div>;

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>{farm.data.name}</h1>
          <p className="muted">
            {label("governorate", farm.data.governorate)} · {num(farm.data.latitude, 4, locale)},{" "}
            {num(farm.data.longitude, 4, locale)}
            {farm.data.total_area_ha ? ` · ${num(farm.data.total_area_ha, 1, locale)} ${t("hectares")}` : ""}
          </p>
        </div>
        <Link className="btn" to={`/assistant?farm=${id}`}><MessageCircle size={18} aria-hidden /> {t("askAboutFarm")}</Link>
      </div>

      <div className="grid-2">
        <div className="stack">
          <Card
            title={t("fields")}
            actions={<button className="btn btn-small" onClick={() => setShowFieldForm((v) => !v)}>+ {t("newField")}</button>}
          >
            {showFieldForm && catalog.data && (
              <FieldForm farmId={id} catalog={catalog.data}
                onDone={() => { setShowFieldForm(false); fields.reload(); }} />
            )}
            {fields.loading && <Spinner />}
            {fields.error && <ErrorBox error={fields.error} onRetry={fields.reload} />}
            {fields.data?.length === 0 && <p className="empty">{t("noFields")}</p>}
            {fields.data?.map((f) => (
              <FieldCard key={f.id} farmId={id} field={f} catalog={catalog.data} />
            ))}
          </Card>
          <Journal farmId={id} catalog={catalog.data} fields={fields.data ?? []} />
        </div>
        <div className="stack">
          <ActionPlan farmId={id} />
          <WeatherPanel farmId={id} />
        </div>
      </div>
    </div>
  );
}

function FieldForm({ farmId, catalog, onDone }: { farmId: number; catalog: Catalog; onDone: () => void }) {
  const { t, label } = useI18n();
  const [form, setForm] = useState({ name: "", area_ha: "", soil_texture: "unknown", irrigation_method: "drip" });
  const [error, setError] = useState<unknown>(null);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: FormEvent) {
    e.preventDefault();
    try {
      await post(`/farms/${farmId}/fields`, { ...form, area_ha: Number(form.area_ha) });
      onDone();
    } catch (err) {
      setError(err);
    }
  }

  return (
    <form className="form inline-form" onSubmit={submit}>
      <div className="row">
        <Field label={t("fieldName")}><input value={form.name} onChange={set("name")} required /></Field>
        <Field label={t("area")}><input type="number" step="any" min={0.01} value={form.area_ha} onChange={set("area_ha")} required /></Field>
      </div>
      <div className="row">
        <Field label={t("soilTexture")}>
          <select value={form.soil_texture} onChange={set("soil_texture")}>
            {catalog.soil_textures.map((s) => <option key={s} value={s}>{label("soil", s)}</option>)}
          </select>
        </Field>
        <Field label={t("irrigationMethod")}>
          <select value={form.irrigation_method} onChange={set("irrigation_method")}>
            {catalog.irrigation_methods.map((m) => <option key={m} value={m}>{label("irrigation", m)}</option>)}
          </select>
        </Field>
      </div>
      {error ? <ErrorBox error={error} /> : null}
      <button className="btn btn-primary btn-small">{t("save")}</button>
    </form>
  );
}

function FieldCard({ farmId, field, catalog }: { farmId: number; field: FieldT; catalog: Catalog | null }) {
  const { t, label, locale } = useI18n();
  const base = `/farms/${farmId}/fields/${field.id}`;
  const crops = useAsync(() => get<Crop[]>(`${base}/crops`), [base]);
  const [showCropForm, setShowCropForm] = useState(false);
  const [irrigation, setIrrigation] = useState<FieldRecommendation | null>(null);
  const [irrigationError, setIrrigationError] = useState<unknown>(null);
  const [irrigationBusy, setIrrigationBusy] = useState(false);

  async function computeIrrigation() {
    setIrrigationBusy(true);
    setIrrigationError(null);
    try {
      setIrrigation(await get<FieldRecommendation>(`/irrigation/farms/${farmId}/fields/${field.id}?days=7`));
    } catch (err) {
      setIrrigationError(err);
    } finally {
      setIrrigationBusy(false);
    }
  }

  return (
    <article className="field-card">
      <header>
        <div>
          <h3>{field.name}</h3>
          <p className="muted">
            {num(field.area_ha, 2, locale)} {t("hectares")} · {label("soil", field.soil_texture)} ·{" "}
            {label("irrigation", field.irrigation_method)}
          </p>
        </div>
        <button className="btn btn-small btn-ghost" onClick={() => setShowCropForm((v) => !v)}>+ {t("newCrop")}</button>
      </header>

      {showCropForm && catalog && (
        <CropForm base={base} catalog={catalog} onDone={() => { setShowCropForm(false); crops.reload(); }} />
      )}
      {crops.loading && <Spinner />}
      {crops.error && <ErrorBox error={crops.error} onRetry={crops.reload} />}
      <ul className="crop-list">
        {crops.data?.map((c) => (
          <CropRow key={c.id} base={base} crop={c} catalog={catalog} onChange={crops.reload} />
        ))}
      </ul>

      {field.irrigation_method !== "rainfed" && (crops.data?.length ?? 0) > 0 && (
        <div className="irrigation">
          <button className="btn btn-small btn-primary" onClick={computeIrrigation} disabled={irrigationBusy}>
            <Droplets size={18} aria-hidden /> {irrigationBusy ? t("loading") : t("computeIrrigation")}
          </button>
          {irrigationError ? <ErrorBox error={irrigationError} /> : null}
          {irrigation?.recommendations.map(({ crop_id, result }) => (
            <div key={crop_id} className="irrigation-result">
              <div className="stats">
                <Stat label={`${t("netNeed")} · 7 j`} value={num(result.totals.net_irrigation_mm, 1, locale)} unit="mm" />
                <Stat label={t("grossNeed")} value={num(result.totals.gross_volume_m3, 0, locale)} unit="m³" />
                {result.totals.litres_per_plant !== null && (
                  <Stat label={t("perPlant")} value={num(result.totals.litres_per_plant, 0, locale)} unit="L" />
                )}
                <Stat label="Kc" value={num(result.crop_coefficient.value, 2, locale)} />
              </div>
              <p>{result.schedule.advice}</p>
              <details>
                <summary className="muted">{t("limitations")} / FAO-56</summary>
                <ul className="small muted">
                  {[...result.limitations, ...result.assumptions].map((x, i) => <li key={i}>{x}</li>)}
                </ul>
              </details>
            </div>
          ))}
          {irrigation?.skipped.map((s) => <p key={s.crop_id} className="muted small">⚠ {s.reason}</p>)}
        </div>
      )}
    </article>
  );
}

function CropForm({ base, catalog, onDone }: { base: string; catalog: Catalog; onDone: () => void }) {
  const { t, label } = useI18n();
  const [form, setForm] = useState({ crop_type: "olive" as CropType, variety: "", planting_date: today(), growth_stage: "", plant_count: "" });
  const [error, setError] = useState<unknown>(null);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: FormEvent) {
    e.preventDefault();
    try {
      await post(`${base}/crops`, {
        crop_type: form.crop_type,
        variety: form.variety || null,
        planting_date: form.planting_date,
        growth_stage: form.growth_stage || null,
        plant_count: form.plant_count ? Number(form.plant_count) : null,
      });
      onDone();
    } catch (err) {
      setError(err);
    }
  }

  return (
    <form className="form inline-form" onSubmit={submit}>
      <div className="row">
        <Field label={t("cropType")}>
          <select value={form.crop_type} onChange={(e) => setForm({ ...form, crop_type: e.target.value as CropType, growth_stage: "" })}>
            {(Object.keys(catalog.crops) as CropType[]).map((c) => <option key={c} value={c}>{label("crop", c)}</option>)}
          </select>
        </Field>
        <Field label={`${t("variety")} (${t("optional")})`}><input value={form.variety} onChange={set("variety")} maxLength={80} /></Field>
      </div>
      <div className="row">
        <Field label={t("plantingDate")}><input type="date" value={form.planting_date} onChange={set("planting_date")} max={today()} required /></Field>
        <Field label={t("growthStage")}>
          <select value={form.growth_stage} onChange={set("growth_stage")}>
            <option value="">—</option>
            {catalog.crops[form.crop_type].growth_stages.map((s) => <option key={s} value={s}>{label("stage", s)}</option>)}
          </select>
        </Field>
      </div>
      <Field label={`${t("plantCount")} (${t("optional")})`}><input type="number" min={1} value={form.plant_count} onChange={set("plant_count")} /></Field>
      {error ? <ErrorBox error={error} /> : null}
      <button className="btn btn-primary btn-small">{t("save")}</button>
    </form>
  );
}

function CropRow({ base, crop, catalog, onChange }: { base: string; crop: Crop; catalog: Catalog | null; onChange: () => void }) {
  const { t, label, locale } = useI18n();
  const [stage, setStage] = useState("");
  const [error, setError] = useState<unknown>(null);

  async function recordStage(e: FormEvent) {
    e.preventDefault();
    try {
      await post(`${base}/crops/${crop.id}/stages`, { stage, observed_on: today() });
      setStage("");
      onChange();
    } catch (err) {
      setError(err);
    }
  }

  return (
    <li className="crop-row">
      <div>
        <strong>{label("crop", crop.crop_type)}</strong>
        {crop.variety && <span> · {crop.variety}</span>}{" "}
        <Badge tone={crop.status === "active" ? "good" : "neutral"}>{label("status", crop.status)}</Badge>
        <p className="muted small">
          {crop.growth_stage ? label("stage", crop.growth_stage) : t("noStage")}
          {crop.days_since_planting !== null && ` · ${num(crop.days_since_planting, 0, locale)} ${t("daysSincePlanting")}`}
          {crop.plant_count ? ` · ${num(crop.plant_count, 0, locale)} ${t("plantsShort")}` : ""}
        </p>
      </div>
      {catalog && crop.status === "active" && (
        <form className="stage-form" onSubmit={recordStage}>
          <select value={stage} onChange={(e) => setStage(e.target.value)} aria-label={t("recordStage")} required>
            <option value="">{t("recordStage")}…</option>
            {catalog.crops[crop.crop_type].growth_stages.map((s) => <option key={s} value={s}>{label("stage", s)}</option>)}
          </select>
          <button className="btn btn-small" disabled={!stage}>✓</button>
        </form>
      )}
      {error ? <ErrorBox error={error} /> : null}
    </li>
  );
}

function Journal({ farmId, catalog, fields }: { farmId: number; catalog: Catalog | null; fields: FieldT[] }) {
  const { t, label, locale } = useI18n();
  const activities = useAsync(() => get<Page<Activity>>(`/farms/${farmId}/activities?limit=20`), [farmId]);
  const [form, setForm] = useState({ activity_type: "irrigation", performed_on: today(), field_id: "", quantity: "", unit: "", product: "", notes: "" });
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: FormEvent) {
    e.preventDefault();
    try {
      await post(`/farms/${farmId}/activities`, {
        activity_type: form.activity_type,
        performed_on: form.performed_on,
        field_id: form.field_id ? Number(form.field_id) : null,
        quantity: form.quantity ? Number(form.quantity) : null,
        unit: form.unit || null,
        product: form.product || null,
        notes: form.notes || null,
      });
      setOpen(false);
      setForm({ ...form, quantity: "", unit: "", product: "", notes: "" });
      activities.reload();
    } catch (err) {
      setError(err);
    }
  }

  return (
    <Card title={t("journal")} actions={<button className="btn btn-small" onClick={() => setOpen((v) => !v)}>+ {t("newActivity")}</button>}>
      {open && catalog && (
        <form className="form inline-form" onSubmit={submit}>
          <div className="row">
            <Field label={t("activityType")}>
              <select value={form.activity_type} onChange={set("activity_type")}>
                {catalog.activity_types.map((a) => <option key={a} value={a}>{label("activity", a)}</option>)}
              </select>
            </Field>
            <Field label={t("date")}><input type="date" value={form.performed_on} max={today()} onChange={set("performed_on")} required /></Field>
          </div>
          <div className="row">
            <Field label={`${t("fields")} (${t("optional")})`}>
              <select value={form.field_id} onChange={set("field_id")}>
                <option value="">—</option>
                {fields.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </Field>
            <Field label={`${t("product")} (${t("optional")})`}><input value={form.product} onChange={set("product")} maxLength={120} /></Field>
          </div>
          <div className="row">
            <Field label={`${t("quantity")} (${t("optional")})`}><input type="number" step="any" min={0} value={form.quantity} onChange={set("quantity")} /></Field>
            <Field label={t("unit")}><input value={form.unit} onChange={set("unit")} placeholder="m3, kg, L" maxLength={20} required={!!form.quantity} /></Field>
          </div>
          {error ? <ErrorBox error={error} /> : null}
          <button className="btn btn-primary btn-small">{t("save")}</button>
        </form>
      )}
      {activities.loading && <Spinner />}
      {activities.data?.items.length === 0 && <p className="empty">{t("noActivities")}</p>}
      <ul className="journal">
        {activities.data?.items.map((a) => (
          <li key={a.id}>
            <span className="journal-date">{new Date(a.performed_on).toLocaleDateString(locale)}</span>
            <strong>{label("activity", a.activity_type)}</strong>
            {a.quantity !== null && <span> · {num(a.quantity, 2, locale)} {a.unit}</span>}
            {a.product && <span className="muted"> · {a.product}</span>}
          </li>
        ))}
      </ul>
    </Card>
  );
}
