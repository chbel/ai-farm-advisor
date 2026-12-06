import { Camera, LayoutDashboard, MessageCircle, Settings, type LucideIcon } from "lucide-react";
import { NavLink, Outlet } from "react-router-dom";
import { LANGUAGES, useI18n } from "../i18n";
import type { Language } from "../api/types";
import { UserMenu } from "./UserMenu";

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

const NAV: { to: string; key: "navDashboard" | "navAssistant" | "navDisease" | "navSettings"; icon: LucideIcon }[] = [
  { to: "/", key: "navDashboard", icon: LayoutDashboard },
  { to: "/assistant", key: "navAssistant", icon: MessageCircle },
  { to: "/disease", key: "navDisease", icon: Camera },
  { to: "/settings", key: "navSettings", icon: Settings },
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

export function Layout() {
  const { t } = useI18n();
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
          <UserMenu placement="up" />
        </div>
      </aside>

      <header className="topbar">
        <Brand />
        <div className="topbar-right">
          <LanguageSelect className="on-dark" />
          <UserMenu placement="down" compact />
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
