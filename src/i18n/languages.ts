export type TextDirection = 'ltr' | 'rtl';
export type ScriptGroup = 'latin' | 'arabic' | 'cyrillic' | 'cjk-sc' | 'cjk-jp' | 'cjk-kr' | 'devanagari';

export interface LanguageMeta {
  code: string;
  locale: string;
  nativeName: string;
  englishName: string;
  dir: TextDirection;
  script: ScriptGroup;
  defaultCurrency: string;
  supportsEasternDigits?: boolean;
  regionSample: string;
}

export const SUPPORTED_LANGUAGES: LanguageMeta[] = [
  { code: 'ar', locale: 'ar-EG', nativeName: 'العربية', englishName: 'Arabic', dir: 'rtl', script: 'arabic', defaultCurrency: 'EGP', supportsEasternDigits: true, regionSample: 'مصر / العالم العربي' },
  { code: 'en', locale: 'en-US', nativeName: 'English', englishName: 'English', dir: 'ltr', script: 'latin', defaultCurrency: 'USD', regionSample: 'Global' },
  { code: 'fr', locale: 'fr-FR', nativeName: 'Français', englishName: 'French', dir: 'ltr', script: 'latin', defaultCurrency: 'EUR', regionSample: 'France / Maghreb' },
  { code: 'de', locale: 'de-DE', nativeName: 'Deutsch', englishName: 'German', dir: 'ltr', script: 'latin', defaultCurrency: 'EUR', regionSample: 'Deutschland / DACH' },
  { code: 'it', locale: 'it-IT', nativeName: 'Italiano', englishName: 'Italian', dir: 'ltr', script: 'latin', defaultCurrency: 'EUR', regionSample: 'Italia' },
  { code: 'es', locale: 'es-ES', nativeName: 'Español', englishName: 'Spanish', dir: 'ltr', script: 'latin', defaultCurrency: 'EUR', regionSample: 'España / América' },
  { code: 'pt', locale: 'pt-BR', nativeName: 'Português', englishName: 'Portuguese', dir: 'ltr', script: 'latin', defaultCurrency: 'BRL', regionSample: 'Brasil / Portugal' },
  { code: 'tr', locale: 'tr-TR', nativeName: 'Türkçe', englishName: 'Turkish', dir: 'ltr', script: 'latin', defaultCurrency: 'TRY', regionSample: 'Türkiye' },
  { code: 'ru', locale: 'ru-RU', nativeName: 'Русский', englishName: 'Russian', dir: 'ltr', script: 'cyrillic', defaultCurrency: 'RUB', regionSample: 'Россия / СНГ' },
  { code: 'zh', locale: 'zh-CN', nativeName: '中文', englishName: 'Chinese', dir: 'ltr', script: 'cjk-sc', defaultCurrency: 'CNY', regionSample: '中国 / 全球' },
  { code: 'ja', locale: 'ja-JP', nativeName: '日本語', englishName: 'Japanese', dir: 'ltr', script: 'cjk-jp', defaultCurrency: 'JPY', regionSample: '日本' },
  { code: 'ko', locale: 'ko-KR', nativeName: '한국어', englishName: 'Korean', dir: 'ltr', script: 'cjk-kr', defaultCurrency: 'KRW', regionSample: '대한민국' },
  { code: 'ur', locale: 'ur-PK', nativeName: 'اردو', englishName: 'Urdu', dir: 'rtl', script: 'arabic', defaultCurrency: 'PKR', supportsEasternDigits: true, regionSample: 'پاکستان / بھارت' },
  { code: 'id', locale: 'id-ID', nativeName: 'Bahasa Indonesia', englishName: 'Indonesian', dir: 'ltr', script: 'latin', defaultCurrency: 'IDR', regionSample: 'Indonesia' },
  { code: 'hi', locale: 'hi-IN', nativeName: 'हिन्दी', englishName: 'Hindi', dir: 'ltr', script: 'devanagari', defaultCurrency: 'INR', regionSample: 'भारत' },
  { code: 'fa', locale: 'fa-IR', nativeName: 'فارسی', englishName: 'Persian', dir: 'rtl', script: 'arabic', defaultCurrency: 'USD', supportsEasternDigits: true, regionSample: 'ایران / افغانستان' },
];

export const SUPPORTED_CURRENCIES: { code: string; label: string; symbol: string }[] = [
  { code: 'USD', label: 'US Dollar', symbol: '$' },
  { code: 'EUR', label: 'Euro', symbol: '€' },
  { code: 'GBP', label: 'British Pound', symbol: '£' },
  { code: 'SAR', label: 'Saudi Riyal', symbol: '﷼' },
  { code: 'AED', label: 'UAE Dirham', symbol: 'د.إ' },
  { code: 'EGP', label: 'Egyptian Pound', symbol: 'E£' },
  { code: 'KWD', label: 'Kuwaiti Dinar', symbol: 'د.ك' },
  { code: 'TRY', label: 'Turkish Lira', symbol: '₺' },
  { code: 'PKR', label: 'Pakistani Rupee', symbol: '₨' },
  { code: 'IDR', label: 'Indonesian Rupiah', symbol: 'Rp' },
  { code: 'INR', label: 'Indian Rupee', symbol: '₹' },
  { code: 'MYR', label: 'Malaysian Ringgit', symbol: 'RM' },
  { code: 'BRL', label: 'Brazilian Real', symbol: 'R$' },
  { code: 'RUB', label: 'Russian Ruble', symbol: '₽' },
  { code: 'CNY', label: 'Chinese Yuan', symbol: '¥' },
  { code: 'JPY', label: 'Japanese Yen', symbol: '¥' },
  { code: 'KRW', label: 'Korean Won', symbol: '₩' },
];

export function detectDeviceLanguage(): string {
  if (typeof navigator === 'undefined') return 'en';
  const candidates = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const tag of candidates) {
    if (!tag) continue;
    const base = tag.toLowerCase().split('-')[0];
    if (SUPPORTED_LANGUAGES.some((l) => l.code === base)) {
      return base;
    }
  }
  return 'en';
}

export function getLanguageMeta(code: string): LanguageMeta {
  return SUPPORTED_LANGUAGES.find((l) => l.code === code) ?? SUPPORTED_LANGUAGES[1];
}
