import { useEffect, useRef, useState } from "react";
import { ChevronsUpDown, History, LogOut, Settings, User as UserIcon } from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { useI18n } from "../i18n";

export function initials(name: string | undefined): string {
  return (name ?? "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
}

/**
 * Account button with a menu: profile, settings, conversation history and logout.
 * `placement="up"` for the sidebar (menu opens above), "down" for the phone top bar.
 */
export function UserMenu({ placement, compact = false }: { placement: "up" | "down"; compact?: boolean }) {
  const { t, label } = useI18n();
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const location = useLocation();

  // Close on navigation, outside click and Escape.
  useEffect(() => {
    setOpen(false);
  }, [location.pathname, location.search]);
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!user) return null;
  return (
    <div className={`user-menu user-menu-${placement}`} ref={root}>
      <button
        type="button"
        className={compact ? "avatar-btn" : "user-chip"}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t("openUserMenu")}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="avatar" aria-hidden>{initials(user.full_name)}</span>
        {!compact && (
          <>
            <span className="user-chip-text">
              <span className="user-chip-name">{user.full_name}</span>
              <span className="user-chip-email">{user.email}</span>
            </span>
            <ChevronsUpDown size={16} aria-hidden />
          </>
        )}
      </button>
      {open && (
        <div className="menu" role="menu">
          <div className="menu-header">
            <span className="avatar avatar-lg" aria-hidden>{initials(user.full_name)}</span>
            <div>
              <strong>{user.full_name}</strong>
              <span>{user.email}</span>
              <span className="menu-role">{label("role", user.role)}</span>
            </div>
          </div>
          <NavLink role="menuitem" to="/profile" className="menu-item"><UserIcon size={18} aria-hidden /> {t("navProfile")}</NavLink>
          <NavLink role="menuitem" to="/settings" className="menu-item"><Settings size={18} aria-hidden /> {t("navSettings")}</NavLink>
          <NavLink role="menuitem" to="/assistant" className="menu-item" end><History size={18} aria-hidden /> {t("chatHistory")}</NavLink>
          <hr />
          <button role="menuitem" type="button" className="menu-item menu-danger" onClick={logout}>
            <LogOut size={18} aria-hidden /> {t("logout")}
          </button>
        </div>
      )}
    </div>
  );
}
