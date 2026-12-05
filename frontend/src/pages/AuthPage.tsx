import { useState, type FormEvent } from "react";
import { CalendarCheck, Languages, ScanSearch, Sparkles } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { ErrorBox, Field } from "../components/ui";
import { LanguageSelect } from "../components/Layout";
import { useI18n } from "../i18n";

export function AuthPage() {
  const { t, lang } = useI18n();
  const { login, register } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (mode === "login") await login(email, password);
      else await register(fullName, email, password, lang);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  const features = [
    { icon: CalendarCheck, text: t("authFeature1") },
    { icon: ScanSearch, text: t("authFeature2") },
    { icon: Sparkles, text: t("authFeature3") },
    { icon: Languages, text: t("authFeature4") },
  ];

  return (
    <div className="auth-page">
      <section className="auth-hero">
        <div className="auth-hero-brand">
          <img src="/favicon.svg" alt="" width={44} height={44} />
          <span>{t("appName")}</span>
        </div>
        <h1>{t("authHeadline")}</h1>
        <p className="auth-lead">{t("authLead")}</p>
        <ul className="auth-features">
          {features.map(({ icon: Icon, text }) => (
            <li key={text}>
              <span className="feature-icon"><Icon size={20} aria-hidden /></span>
              {text}
            </li>
          ))}
        </ul>
        <p className="auth-credits">FAO-56 · Open-Meteo · PlantVillage / PlantDoc</p>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          <div className="auth-card-top">
            <LanguageSelect />
          </div>
          <h2>{mode === "login" ? t("welcomeBack") : t("createAccountTitle")}</h2>
          <p className="muted">{t("tagline")}</p>
          <form onSubmit={submit} className="form">
            {mode === "register" && (
              <Field label={t("fullName")}>
                <input value={fullName} onChange={(e) => setFullName(e.target.value)} required minLength={2}
                  autoComplete="name" />
              </Field>
            )}
            <Field label={t("email")}>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required
                autoComplete="email" />
            </Field>
            <Field label={t("password")} hint={mode === "register" ? t("passwordHint") : undefined}>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required
                minLength={mode === "register" ? 8 : 1}
                autoComplete={mode === "login" ? "current-password" : "new-password"} />
            </Field>
            {error ? <ErrorBox error={error} /> : null}
            <button className="btn btn-primary btn-block btn-large" disabled={busy}>
              {busy ? t("loading") : mode === "login" ? t("login") : t("register")}
            </button>
          </form>
          <p className="auth-switch">
            {mode === "login" ? t("noAccount") : t("haveAccount")}{" "}
            <button className="link" onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(null); }}>
              {mode === "login" ? t("register") : t("login")}
            </button>
          </p>
        </div>
      </section>
    </div>
  );
}
