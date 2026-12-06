import { useState, type ReactNode } from "react";
import { Bot, ChevronRight, Globe, ShieldCheck, Trash2, UserCog } from "lucide-react";
import { Link } from "react-router-dom";
import { del, get, patch } from "../api/client";
import type { ConversationSummary, Farm, Language, Page, Preferences, User } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { Card, ErrorBox } from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { LANGUAGES, useI18n } from "../i18n";

/** On/off switch with a label and a hint; saves immediately. */
function Toggle({ label, hint, checked, onChange, disabled }: {
  label: string; hint: string; checked: boolean; onChange: (value: boolean) => void; disabled?: boolean;
}) {
  return (
    <label className="setting-row">
      <span className="setting-text">
        <strong>{label}</strong>
        <small>{hint}</small>
      </span>
      <span className="switch">
        <input type="checkbox" role="switch" checked={checked} disabled={disabled}
          onChange={(e) => onChange(e.target.checked)} />
        <span className="switch-track" aria-hidden />
      </span>
    </label>
  );
}

function Section({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <Card className="settings-section">
      <h2 className="title-with-icon">{icon} {title}</h2>
      {children}
    </Card>
  );
}

export function SettingsPage() {
  const { t, setLang, lang } = useI18n();
  const { user, updatePreferences, refresh } = useAuth();
  const farms = useAsync(() => get<Page<Farm>>("/farms?limit=50"), []);
  const chats = useAsync(() => get<ConversationSummary[]>("/advisor/conversations?limit=200"), []);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (!user) return null;
  const prefs = user.preferences;

  async function save(changes: Partial<Preferences>) {
    setSaving(true);
    setError(null);
    try {
      await updatePreferences(changes);
      setSavedAt(Date.now());
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }

  async function changeLanguage(next: Language) {
    setError(null);
    try {
      await patch<User>("/users/me", { preferred_language: next });
      setLang(next);
      await refresh();
      setSavedAt(Date.now());
    } catch (err) {
      setError(err);
    }
  }

  async function deleteAll() {
    if (!window.confirm(t("confirmDeleteAll"))) return;
    setError(null);
    try {
      await del("/advisor/conversations");
      chats.reload();
      setNotice(t("historyDeleted"));
    } catch (err) {
      setError(err);
    }
  }

  const count = chats.data?.length ?? 0;

  return (
    <div className="page narrow">
      <div className="page-header">
        <div>
          <h1>{t("settingsTitle")}</h1>
          <p className="muted">{t("settingsIntro")}</p>
        </div>
        {savedAt && !saving && <span className="badge badge-good" key={savedAt}>✓ {t("saved")}</span>}
      </div>
      {error ? <ErrorBox error={error} /> : null}

      <Section icon={<Bot size={20} aria-hidden />} title={t("settingsAssistant")}>
        <div className="setting-list">
          <Toggle label={t("settingSaveHistory")} hint={t("settingSaveHistoryHint")} disabled={saving}
            checked={prefs.save_chat_history} onChange={(v) => save({ save_chat_history: v })} />
          <Toggle label={t("settingShowPanel")} hint={t("settingShowPanelHint")} disabled={saving}
            checked={prefs.show_history_panel} onChange={(v) => save({ show_history_panel: v })} />
          <Toggle label={t("settingAutoRead")} hint={t("settingAutoReadHint")} disabled={saving}
            checked={prefs.auto_read_aloud} onChange={(v) => save({ auto_read_aloud: v })} />
          <label className="setting-row">
            <span className="setting-text">
              <strong>{t("settingDefaultFarm")}</strong>
              <small>{t("settingDefaultFarmHint")}</small>
            </span>
            <select className="setting-select" value={prefs.default_farm_id ?? ""} disabled={saving}
              onChange={(e) => save({ default_farm_id: e.target.value ? Number(e.target.value) : null })}>
              <option value="">{t("firstFarm")}</option>
              {farms.data?.items.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
          </label>
        </div>
      </Section>

      <Section icon={<Globe size={20} aria-hidden />} title={t("settingsLanguage")}>
        <div className="segmented segmented-3" role="radiogroup" aria-label={t("settingsLanguage")}>
          {LANGUAGES.map((l) => (
            <button key={l.code} type="button" role="radio" aria-checked={lang === l.code}
              className={lang === l.code ? "active" : ""} onClick={() => changeLanguage(l.code)}>
              {l.name}
            </button>
          ))}
        </div>
      </Section>

      <Section icon={<ShieldCheck size={20} aria-hidden />} title={t("settingsPrivacy")}>
        <p className="muted small">{t("privacyNote")}</p>
        <div className="setting-row">
          <span className="setting-text">
            <strong>{count} {t("chatCount")}</strong>
          </span>
          <button type="button" className="btn btn-danger" onClick={deleteAll} disabled={count === 0}>
            <Trash2 size={16} aria-hidden /> {t("deleteAllChats")}
          </button>
        </div>
        {notice && <p className="alert alert-success">{notice}</p>}
      </Section>

      <Section icon={<UserCog size={20} aria-hidden />} title={t("settingsAccount")}>
        <Link to="/profile" className="setting-link">
          <span className="setting-text">
            <strong>{t("manageProfile")}</strong>
            <small>{user.email}</small>
          </span>
          <ChevronRight size={18} aria-hidden className="flip-rtl" />
        </Link>
      </Section>
    </div>
  );
}
