import { Camera, LayoutDashboard, LogOut, MessageCircle, User as UserIcon, type LucideIcon } from "lucide-react";
import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { LANGUAGES, useI18n } from "../i18n";
import type { Language } from "../api/types";

export function LanguageSelect({ className = "" }: { className?: string }) {
  const { lang, setLang, t } = useI18n();
  return (
    <select
      className={`lang-select ${className}`}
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

const NAV: { to: string; key: "navDashboard" | "navAssistant" | "navDisease" | "navProfile"; icon: LucideIcon }[] = [
  { to: "/", key: "navDashboard", icon: LayoutDashboard },
  { to: "/assistant", key: "navAssistant", icon: MessageCircle },
  { to: "/disease", key: "navDisease", icon: Camera },
  { to: "/profile", key: "navProfile", icon: UserIcon },
];

export function Brand() {
  const { t } = useI18n();
  return (
    <NavLink to="/" className="brand">
      <img src="/favicon.svg" alt="" width={34} height={34} />
      <span>{t("appName")}</span>
    </NavLink>
  );
}

function initials(name: string | undefined): string {
  return (name ?? "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
}

export function Layout() {
  const { t } = useI18n();
  const { user, logout } = useAuth();
  return (
    <div className="app">
      {/* Desktop: fixed sidebar. Phones: compact top bar + bottom navigation. */}
      <aside className="sidebar">
        <Brand />
        <nav className="side-nav">
          {NAV.map(({ to, key, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === "/"}>
              <Icon size={20} strokeWidth={2} aria-hidden />
              <span>{t(key)}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer">
          <LanguageSelect className="on-dark" />
          <div className="user-chip">
            <span className="avatar" aria-hidden>{initials(user?.full_name)}</span>
            <span className="user-chip-name">{user?.full_name}</span>
            <button className="icon-btn" onClick={logout} title={t("logout")} aria-label={t("logout")}>
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </aside>

      <header className="topbar">
        <Brand />
        <div className="topbar-right">
          <LanguageSelect className="on-dark" />
          <button className="icon-btn" onClick={logout} title={t("logout")} aria-label={t("logout")}>
            <LogOut size={18} />
          </button>
        </div>
      </header>

      <main className="content">
        <Outlet />
      </main>

      <nav className="nav-mobile">
        {NAV.map(({ to, key, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === "/"}>
            <Icon size={22} aria-hidden />
            <small>{t(key)}</small>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
