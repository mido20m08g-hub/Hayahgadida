import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  detectDeviceLanguage,
  getLanguageMeta,
  SUPPORTED_LANGUAGES,
  type LanguageMeta,
} from './languages';
import { ar } from './translations/ar';
import { en, type TranslationDict } from './translations/en';
import { worldOverrides } from './translations/world';

const STORAGE_LANG_KEY = 'hayah_gadida_lang';
const STORAGE_NUMERALS_KEY = 'hayah_gadida_numerals';

export type NumeralStyle = 'western' | 'eastern';

function deepMerge<T extends Record<string, unknown>>(base: T, override?: Record<string, unknown>): T {
  if (!override) return base;
  const result: Record<string, unknown> = { ...base };
  for (const key of Object.keys(override)) {
    const baseVal = base[key];
    const overVal = override[key];
    if (
      overVal &&
      typeof overVal === 'object' &&
      !Array.isArray(overVal) &&
      baseVal &&
      typeof baseVal === 'object' &&
      !Array.isArray(baseVal)
    ) {
      result[key] = deepMerge(baseVal as Record<string, unknown>, overVal as Record<string, unknown>);
    } else if (overVal !== undefined) {
      result[key] = overVal;
    }
  }
  return result as T;
}

function getDict(code: string): TranslationDict {
  if (code === 'en') return en;
  if (code === 'ar') return ar;
  const override = worldOverrides[code];
  return override ? deepMerge(en as unknown as Record<string, unknown>, override as Record<string, unknown>) as unknown as TranslationDict : en;
}

const EASTERN_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

function applyNumeralStyle(text: string, style: NumeralStyle, supportsEastern?: boolean): string {
  if (style === 'eastern' && supportsEastern) {
    return text.replace(/[0-9]/g, (d) => EASTERN_DIGITS[Number(d)]);
  }
  return text;
}

interface I18nContextValue {
  lang: string;
  meta: LanguageMeta;
  t: TranslationDict;
  isRTL: boolean;
  numeralStyle: NumeralStyle;
  setLanguage: (code: string) => void;
  detectAndSetLanguage: () => void;
  setNumeralStyle: (style: NumeralStyle) => void;
  formatNumber: (value: number, maxFractionDigits?: number) => string;
  formatCurrency: (value: number, currencyCode: string, maxFractionDigits?: number) => string;
  formatDate: (date: Date, options?: Intl.DateTimeFormatOptions) => string;
  formatHijriDate: (date: Date) => string;
  formatTime: (date: Date) => string;
  formatDigits: (raw: string | number) => string;
  languages: LanguageMeta[];
}

const I18nContext = createContext<I18nContextValue | null>(null);

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLang] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_LANG_KEY);
      if (saved && SUPPORTED_LANGUAGES.some((l) => l.code === saved)) {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return detectDeviceLanguage();
  });

  const [numeralStyle, setNumeralStyleState] = useState<NumeralStyle>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_NUMERALS_KEY);
      if (saved === 'eastern' || saved === 'western') return saved;
    } catch {
      // ignore
    }
    return 'western';
  });

  const meta = useMemo(() => getLanguageMeta(lang), [lang]);
  const dict = useMemo(() => getDict(lang), [lang]);
  const isRTL = meta.dir === 'rtl';

  useEffect(() => {
    const html = document.documentElement;
    html.lang = meta.code;
    html.dir = meta.dir;
    html.setAttribute('data-script', meta.script);
    document.title = `${dict.brand} — ${dict.brandSubtitle}`;
  }, [meta, dict.brand, dict.brandSubtitle]);

  const setLanguage = useCallback((code: string) => {
    if (!SUPPORTED_LANGUAGES.some((l) => l.code === code)) return;
    setLang(code);
    try {
      localStorage.setItem(STORAGE_LANG_KEY, code);
    } catch {
      // ignore
    }
  }, []);

  const detectAndSetLanguage = useCallback(() => {
    setLanguage(detectDeviceLanguage());
  }, [setLanguage]);

  const setNumeralStyle = useCallback((style: NumeralStyle) => {
    setNumeralStyleState(style);
    try {
      localStorage.setItem(STORAGE_NUMERALS_KEY, style);
    } catch {
      // ignore
    }
  }, []);

  const formatDigits = useCallback(
    (raw: string | number) => applyNumeralStyle(String(raw), numeralStyle, meta.supportsEasternDigits),
    [numeralStyle, meta.supportsEasternDigits]
  );

  const formatNumber = useCallback(
    (value: number, maxFractionDigits = 0) => {
      const formatted = new Intl.NumberFormat(meta.locale, {
        numberingSystem: numeralStyle === 'eastern' && meta.supportsEasternDigits ? 'arab' : 'latn',
        maximumFractionDigits: maxFractionDigits,
      }).format(value);
      return formatted;
    },
    [meta.locale, meta.supportsEasternDigits, numeralStyle]
  );

  const formatCurrency = useCallback(
    (value: number, currencyCode: string, maxFractionDigits = 0) => {
      try {
        return new Intl.NumberFormat(meta.locale, {
          style: 'currency',
          currency: currencyCode || meta.defaultCurrency,
          numberingSystem: numeralStyle === 'eastern' && meta.supportsEasternDigits ? 'arab' : 'latn',
          maximumFractionDigits: maxFractionDigits,
        }).format(value);
      } catch {
        return `${currencyCode} ${formatNumber(value, maxFractionDigits)}`;
      }
    },
    [meta.locale, meta.defaultCurrency, meta.supportsEasternDigits, numeralStyle, formatNumber]
  );

  const formatDate = useCallback(
    (date: Date, options?: Intl.DateTimeFormatOptions) => {
      try {
        return new Intl.DateTimeFormat(meta.locale, {
          numberingSystem: numeralStyle === 'eastern' && meta.supportsEasternDigits ? 'arab' : 'latn',
          ...(options ?? { year: 'numeric', month: 'short', day: 'numeric' }),
        }).format(date);
      } catch {
        return date.toDateString();
      }
    },
    [meta.locale, meta.supportsEasternDigits, numeralStyle]
  );

  const formatHijriDate = useCallback(
    (date: Date) => {
      try {
        return new Intl.DateTimeFormat(`${meta.locale}-u-ca-islamic-umalqura`, {
          numberingSystem: numeralStyle === 'eastern' && meta.supportsEasternDigits ? 'arab' : 'latn',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        }).format(date);
      } catch {
        try {
          return new Intl.DateTimeFormat('en-u-ca-islamic', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          }).format(date);
        } catch {
          return '';
        }
      }
    },
    [meta.locale, meta.supportsEasternDigits, numeralStyle]
  );

  const formatTime = useCallback(
    (date: Date) => {
      try {
        return new Intl.DateTimeFormat(meta.locale, {
          hour: '2-digit',
          minute: '2-digit',
          numberingSystem: numeralStyle === 'eastern' && meta.supportsEasternDigits ? 'arab' : 'latn',
        }).format(date);
      } catch {
        return date.toTimeString().slice(0, 5);
      }
    },
    [meta.locale, meta.supportsEasternDigits, numeralStyle]
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      lang,
      meta,
      t: dict,
      isRTL,
      numeralStyle,
      setLanguage,
      detectAndSetLanguage,
      setNumeralStyle,
      formatNumber,
      formatCurrency,
      formatDate,
      formatHijriDate,
      formatTime,
      formatDigits,
      languages: SUPPORTED_LANGUAGES,
    }),
    [
      lang,
      meta,
      dict,
      isRTL,
      numeralStyle,
      setLanguage,
      detectAndSetLanguage,
      setNumeralStyle,
      formatNumber,
      formatCurrency,
      formatDate,
      formatHijriDate,
      formatTime,
      formatDigits,
    ]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used within I18nProvider');
  return ctx;
}
