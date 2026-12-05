import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { LANGUAGES, useI18n } from "../i18n";
import type { Language } from "../api/types";

export function LanguageSelect() {
  const { lang, setLang, t } = useI18n();
  return (
    <select
      className="lang-select"
      aria-label={t("language")}
      value={lang}
      onChange={(e) => setLang(e.target.value as Language)}
    >
      {LANGUAGES.map((l) => (
        <option key={l.code} value={l.code}>
          {l.name}
        </option>
      ))}
    </select>
  );
}

const NAV = [
  { to: "/", key: "navDashboard", icon: "🌱" },
  { to: "/assistant", key: "navAssistant", icon: "💬" },
  { to: "/disease", key: "navDisease", icon: "📷" },
  { to: "/profile", key: "navProfile", icon: "👤" },
] as const;

export function Layout() {
  const { t } = useI18n();
  const { user, logout } = useAuth();
  return (
    <div className="app">
      <header className="topbar">
        <NavLink to="/" className="brand">
          <img src="/favicon.svg" alt="" width={28} height={28} />
          <span>{t("appName")}</span>
        </NavLink>
        <nav className="nav-desktop">
          {NAV.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.to === "/"}>
              {t(item.key)}
            </NavLink>
          ))}
        </nav>
        <div className="topbar-right">
          <LanguageSelect />
          <span className="user-name">{user?.full_name}</span>
          <button className="btn btn-small btn-ghost" onClick={logout}>
            {t("logout")}
          </button>
        </div>
      </header>
      <main className="content">
        <Outlet />
      </main>
      {/* Bottom navigation for phones. */}
      <nav className="nav-mobile">
        {NAV.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.to === "/"}>
            <span aria-hidden>{item.icon}</span>
            <small>{t(item.key)}</small>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
