import { Camera, MessageCircle } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { post } from "../api/client";
import type { DiseaseAnalysis } from "../api/types";
import { Badge, Card, ErrorBox, num } from "../components/ui";
import { useI18n } from "../i18n";

const MAX_BYTES = 8 * 1024 * 1024;

export function DiseasePage() {
  const { t, label, lang, locale } = useI18n();
  const navigate = useNavigate();
  const [crop, setCrop] = useState<"tomato" | "olive">("tomato");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [result, setResult] = useState<DiseaseAnalysis | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function analyze(e: FormEvent) {
    e.preventDefault();
    if (!file) return;
    if (file.size > MAX_BYTES) return setError(new Error("> 8 MB"));
    const data = new FormData();
    data.append("image", file);
    data.append("crop_type", crop);
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      setResult(await post<DiseaseAnalysis>("/disease/analyze", data));
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  const name = (c: { name_fr: string; name_en: string }) => (lang === "en" ? c.name_en : c.name_fr);

  return (
    <div className="page narrow">
      <h1>{t("navDisease")}</h1>
      <p className="muted">{t("diseaseIntro")}</p>
      <Card>
        <form className="form" onSubmit={analyze}>
          <div className="segmented">
            {(["tomato", "olive"] as const).map((c) => (
              <button type="button" key={c} className={crop === c ? "active" : ""} onClick={() => setCrop(c)}>
                {label("crop", c)}
              </button>
            ))}
          </div>
          {crop === "olive" && <p className="alert alert-info">{t("oliveNotAvailable")}</p>}
          <label className="upload">
            <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment"
              onChange={(e) => { setFile(e.target.files?.[0] ?? null); setResult(null); }} />
            {preview ? <img src={preview} alt="" /> : (
              <span className="upload-empty">
                <span className="upload-icon"><Camera size={30} aria-hidden /></span>
                <strong>{t("dropPhoto")}</strong>
                <small>{t("dropHint")}</small>
              </span>
            )}
          </label>
          {error ? <ErrorBox error={error} /> : null}
          <button className="btn btn-primary btn-block" disabled={!file || busy || crop === "olive"}>
            {busy ? t("analyzing") : t("analyze")}
          </button>
        </form>
      </Card>

      {result && (
        <Card className={`result result-${result.outcome}`}>
          <div className="result-head">
            <Badge tone={result.outcome === "likely" ? "info" : "warn"}>
              {result.outcome === "likely" ? t("likely") : t("uncertain")}
            </Badge>
            <h2>{name(result.top_prediction)}</h2>
            <p className="big">{num(result.top_prediction.probability * 100, 0, locale)} %</p>
            {result.top_prediction.causal_agent && <p className="muted"><em>{result.top_prediction.causal_agent}</em></p>}
          </div>
          <p>{result.message}</p>
          <h3>{t("otherCandidates")}</h3>
          <ul className="bars">
            {result.candidates.map((c) => (
              <li key={c.label}>
                <span>{name(c)}</span>
                <span className="bar"><span style={{ width: `${Math.round(c.probability * 100)}%` }} /></span>
                <span>{num(c.probability * 100, 0, locale)} %</span>
              </li>
            ))}
          </ul>
          {result.model.field_test_accuracy !== null && (
            <p className="muted small">
              {t("modelAccuracy")}: {num(result.model.field_test_accuracy * 100, 0, locale)} % · {result.model.version}
            </p>
          )}
          <p className="alert alert-info small">{result.disclaimer}</p>
          <button className="btn" onClick={() => navigate("/assistant", { state: { disease: result } })}>
            <MessageCircle size={18} aria-hidden /> {t("askAdvisorAboutResult")}
          </button>
        </Card>
      )}
    </div>
  );
}
