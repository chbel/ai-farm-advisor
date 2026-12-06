import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { clearCache, get, patch, post, setUnauthorizedHandler, tokenStore } from "../api/client";
import type { Language, Preferences, TokenResponse, User } from "../api/types";
import { useI18n } from "../i18n";

interface Auth {
  user: User | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (fullName: string, email: string, password: string, language: Language) => Promise<void>;
  logout: () => void;
  /** Save some settings on the account; the returned user replaces the current one. */
  updatePreferences: (changes: Partial<Preferences>) => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const { setLang } = useI18n();

  const logout = useCallback(() => {
    tokenStore.clear();
    clearCache(); // never show the previous user's data
    setUser(null);
  }, []);

  const refresh = useCallback(async () => {
    if (!tokenStore.get()) {
      setUser(null);
      return;
    }
    const me = await get<User>("/users/me");
    setUser(me);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => setUser(null));
    refresh()
      .catch(() => logout())
      .finally(() => setReady(true));
  }, [refresh, logout]);

  const login = useCallback(
    async (email: string, password: string) => {
      const token = await post<TokenResponse>("/auth/login", { email, password });
      tokenStore.set(token.access_token);
      const me = await get<User>("/users/me");
      setUser(me);
      setLang(me.preferred_language);
    },
    [setLang],
  );

  const register = useCallback(
    async (fullName: string, email: string, password: string, language: Language) => {
      await post<User>("/auth/register", {
        full_name: fullName,
        email,
        password,
        preferred_language: language,
      });
      await login(email, password);
    },
    [login],
  );

  const updatePreferences = useCallback(async (changes: Partial<Preferences>) => {
    setUser(await patch<User>("/users/me", { preferences: changes }));
  }, []);

  const value = useMemo(() => ({ user, ready, login, register, logout, refresh, updatePreferences }), [
    user, ready, login, register, logout, refresh, updatePreferences,
  ]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): Auth {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
