import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Language } from "../api/types";
import { aeb } from "./aeb";
import { en } from "./en";
import { fr, type Dictionary, type MessageKey } from "./fr";
import { labelFor } from "./labels";

const DICTIONARIES: Record<Language, Dictionary> = { fr, en, aeb };
const STORAGE_KEY = "afa.language";

export const LANGUAGES: { code: Language; name: string }[] = [
  { code: "fr", name: "Français" },
  { code: "en", name: "English" },
  { code: "aeb", name: "تونسي" },
];

interface I18n {
  lang: Language;
  setLang: (lang: Language) => void;
  t: (key: MessageKey) => string;
  label: (group: string, value: string | null | undefined) => string;
  /** Locale for number/date formatting. */
  locale: string;
}

const I18nContext = createContext<I18n | null>(null);

function initialLanguage(): Language {
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved === "fr" || saved === "en" || saved === "aeb" ? saved : "fr";
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>(initialLanguage);

  useEffect(() => {
    // Arabic script is written right to left.
    document.documentElement.lang = lang === "aeb" ? "ar-TN" : lang;
    document.documentElement.dir = lang === "aeb" ? "rtl" : "ltr";
  }, [lang]);

  const setLang = useCallback((next: Language) => {
    localStorage.setItem(STORAGE_KEY, next);
    setLangState(next);
  }, []);

  const value = useMemo<I18n>(() => {
    const dict = DICTIONARIES[lang];
    return {
      lang,
      setLang,
      t: (key) => dict[key] ?? fr[key],
      label: (group, v) => labelFor(group, v, lang),
      locale: lang === "aeb" ? "ar-TN" : lang === "en" ? "en-GB" : "fr-TN",
    };
  }, [lang, setLang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider");
  return ctx;
}
