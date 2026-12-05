import { useState, type FormEvent } from "react";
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

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-brand">
          <img src="/favicon.svg" alt="" width={56} height={56} />
          <h1>{t("appName")}</h1>
          <p>{t("tagline")}</p>
        </div>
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
          <button className="btn btn-primary btn-block" disabled={busy}>
            {busy ? t("loading") : mode === "login" ? t("login") : t("register")}
          </button>
        </form>
        <p className="auth-switch">
          {mode === "login" ? t("noAccount") : t("haveAccount")}{" "}
          <button className="link" onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(null); }}>
            {mode === "login" ? t("register") : t("login")}
          </button>
        </p>
        <div className="auth-lang"><LanguageSelect /></div>
      </div>
    </div>
  );
}
