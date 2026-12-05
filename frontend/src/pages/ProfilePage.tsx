import { useState, type FormEvent } from "react";
import { patch, post } from "../api/client";
import type { Language, User } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { Card, ErrorBox, Field } from "../components/ui";
import { LANGUAGES, useI18n } from "../i18n";

export function ProfilePage() {
  const { t, setLang } = useI18n();
  const { user, refresh } = useAuth();
  const [fullName, setFullName] = useState(user?.full_name ?? "");
  const [language, setLanguage] = useState<Language>(user?.preferred_language ?? "fr");
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<unknown>(null);
  const [passwords, setPasswords] = useState({ current_password: "", new_password: "" });
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [pwError, setPwError] = useState<unknown>(null);

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    setProfileMsg(null);
    setProfileError(null);
    try {
      await patch<User>("/users/me", { full_name: fullName, preferred_language: language });
      setLang(language);
      await refresh();
      setProfileMsg(t("saved"));
    } catch (err) {
      setProfileError(err);
    }
  }

  async function changePassword(e: FormEvent) {
    e.preventDefault();
    setPwMsg(null);
    setPwError(null);
    try {
      await post("/users/me/password", passwords);
      setPasswords({ current_password: "", new_password: "" });
      setPwMsg(t("passwordChanged"));
    } catch (err) {
      setPwError(err);
    }
  }

  return (
    <div className="page narrow">
      <h1>{t("profile")}</h1>
      <Card>
        <form className="form" onSubmit={saveProfile}>
          <p className="muted">{user?.email} · {t("role")}: {user?.role}</p>
          <Field label={t("fullName")}>
            <input value={fullName} onChange={(e) => setFullName(e.target.value)} required minLength={2} />
          </Field>
          <Field label={t("language")}>
            <select value={language} onChange={(e) => setLanguage(e.target.value as Language)}>
              {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
            </select>
          </Field>
          {profileError ? <ErrorBox error={profileError} /> : null}
          {profileMsg && <p className="alert alert-success">{profileMsg}</p>}
          <button className="btn btn-primary">{t("save")}</button>
        </form>
      </Card>
      <Card title={t("changePassword")}>
        <form className="form" onSubmit={changePassword}>
          <Field label={t("currentPassword")}>
            <input type="password" autoComplete="current-password" value={passwords.current_password}
              onChange={(e) => setPasswords({ ...passwords, current_password: e.target.value })} required />
          </Field>
          <Field label={t("newPassword")} hint={t("passwordHint")}>
            <input type="password" autoComplete="new-password" minLength={8} value={passwords.new_password}
              onChange={(e) => setPasswords({ ...passwords, new_password: e.target.value })} required />
          </Field>
          {pwError ? <ErrorBox error={pwError} /> : null}
          {pwMsg && <p className="alert alert-success">{pwMsg}</p>}
          <button className="btn">{t("changePassword")}</button>
        </form>
      </Card>
    </div>
  );
}
