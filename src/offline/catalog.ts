export interface ReciterCatalogItem {
  id: string;
  nameAr: string;
  nameEn: string;
  styleAr: string;
  styleEn: string;
  /** Full-Surah CORS-enabled MP3 base directory (3-digit zero-padded filename: 001.mp3..114.mp3) */
  surahBaseUrl: string;
  /** Per-ayah streaming URL edition (used when online for single-ayah playback) */
  ayahEdition: string;
}

export const RECITER_CATALOG: ReciterCatalogItem[] = [
  {
    id: 'ar.alafasy',
    nameAr: 'مشاري راشد العفاسي',
    nameEn: 'Mishary Rashid Alafasy',
    styleAr: 'مرتل',
    styleEn: 'Murattal',
    surahBaseUrl: 'https://download.quranicaudio.com/quran/mishaari_raashid_al_3afaasee',
    ayahEdition: 'ar.alafasy',
  },
  {
    id: 'ar.abdulbasitmurattal',
    nameAr: 'عبد الباسط عبد الصمد',
    nameEn: 'Abdul Basit Abdul Samad',
    styleAr: 'مرتل',
    styleEn: 'Murattal',
    surahBaseUrl: 'https://download.quranicaudio.com/quran/abdul_basit_murattal',
    ayahEdition: 'ar.abdulbasitmurattal',
  },
  {
    id: 'ar.husary',
    nameAr: 'محمود خليل الحصري',
    nameEn: 'Mahmoud Khalil Al-Husary',
    styleAr: 'مرتل',
    styleEn: 'Murattal',
    surahBaseUrl: 'https://download.quranicaudio.com/quran/mahmood_khaleel_al-husaree',
    ayahEdition: 'ar.husary',
  },
  {
    id: 'ar.minshawi',
    nameAr: 'محمد صديق المنشاوي',
    nameEn: 'Muhammad Siddiq Al-Minshawi',
    styleAr: 'مرتل',
    styleEn: 'Murattal',
    surahBaseUrl: 'https://download.quranicaudio.com/quran/muhammad_siddeeq_al-minshaawee',
    ayahEdition: 'ar.minshawi',
  },
  {
    id: 'ar.mahermuaiqly',
    nameAr: 'ماهر المعيقلي',
    nameEn: 'Maher Al-Muaiqly',
    styleAr: 'مرتل',
    styleEn: 'Murattal',
    surahBaseUrl: 'https://download.quranicaudio.com/quran/maher_almu3aiqly/year1440',
    ayahEdition: 'ar.mahermuaiqly',
  },
  {
    id: 'ar.abdurrahmaansudais',
    nameAr: 'عبد الرحمن السديس',
    nameEn: 'Abdurrahman Al-Sudais',
    styleAr: 'الحرم المكي',
    styleEn: 'Makkah',
    surahBaseUrl: 'https://download.quranicaudio.com/quran/abdurrahmaan_as-sudays',
    ayahEdition: 'ar.abdurrahmaansudais',
  },
  {
    id: 'ar.saoodshuraym',
    nameAr: 'سعود الشريم',
    nameEn: 'Saud Al-Shuraim',
    styleAr: 'الحرم المكي',
    styleEn: 'Makkah',
    surahBaseUrl: 'https://download.quranicaudio.com/quran/sa3ood_al-shuraym',
    ayahEdition: 'ar.saoodshuraym',
  },
  {
    id: 'ar.shaatree',
    nameAr: 'أبو بكر الشاطري',
    nameEn: 'Abu Bakr Al-Shatri',
    styleAr: 'مرتل',
    styleEn: 'Murattal',
    surahBaseUrl: 'https://download.quranicaudio.com/quran/abu_bakr_ash-shaatree',
    ayahEdition: 'ar.shaatree',
  },
];

export function getSurahAudioUrl(reciterId: string, surahNumber: number): string {
  const reciter = RECITER_CATALOG.find((r) => r.id === reciterId) ?? RECITER_CATALOG[0];
  const padded = String(surahNumber).padStart(3, '0');
  return `${reciter.surahBaseUrl}/${padded}.mp3`;
}

export function getAyahStreamUrl(reciterId: string, globalAyahNumber: number): string {
  const reciter = RECITER_CATALOG.find((r) => r.id === reciterId) ?? RECITER_CATALOG[0];
  return `https://cdn.islamic.network/quran/audio/128/${reciter.ayahEdition}/${globalAyahNumber}.mp3`;
}

export interface AdhanVoiceItem {
  id: string;
  nameAr: string;
  nameEn: string;
  originAr: string;
  originEn: string;
  approxBytes: number;
  url: string;
}

/** Verified CORS-enabled public Adhan MP3 recordings served via jsDelivr CDN */
export const ADHAN_VOICES: AdhanVoiceItem[] = [
  {
    id: 'makkah',
    nameAr: 'أذان الحرم المكي',
    nameEn: 'Makkah al-Mukarramah',
    originAr: 'المسجد الحرام',
    originEn: 'Al-Masjid al-Haram',
    approxBytes: 405632,
    url: 'https://cdn.jsdelivr.net/gh/abodehq/Athan-MP3@master/Sounds/Athan%20Makkah.mp3',
  },
  {
    id: 'madinah',
    nameAr: 'أذان الحرم المدني',
    nameEn: 'Madinah al-Munawwarah',
    originAr: 'المسجد النبوي',
    originEn: 'Al-Masjid an-Nabawi',
    approxBytes: 379784,
    url: 'https://cdn.jsdelivr.net/gh/Kiwifu/adhan-mp3@main/Adhan_Al_Haram_Al_Madani_-_Al_Madinah_1_(%D8%A3%D8%B0%D8%A7%D9%86_%D8%A7%D9%84%D8%AD%D8%B1%D9%85_%D8%A7%D9%84%D9%85%D8%AF%D9%86%D9%8A_-_%D8%A7%D9%84%D9%85%D8%AF%D9%8A%D9%86%D8%A9_%D8%A7%D9%84%D9%85%D9%86%D9%88%D8%B1%D8%A9).mp3',
  },
  {
    id: 'alaqsa',
    nameAr: 'أذان المسجد الأقصى',
    nameEn: 'Al-Aqsa Mosque',
    originAr: 'القدس الشريف',
    originEn: 'Jerusalem',
    approxBytes: 307298,
    url: 'https://cdn.jsdelivr.net/gh/Kiwifu/adhan-mp3@main/Adhan_Al_Aqsa_-_Jerusalem_(%D8%A3%D8%B0%D8%A7%D9%86_%D8%A7%D9%84%D9%85%D8%B3%D8%AC%D8%AF_%D8%A7%D9%84%D8%A3%D9%82%D8%B5%D9%89_-_%D8%A7%D9%84%D9%82%D8%AF%D8%B3).mp3',
  },
  {
    id: 'alafasy',
    nameAr: 'مشاري راشد العفاسي',
    nameEn: 'Mishary Rashid Alafasy',
    originAr: 'الكويت',
    originEn: 'Kuwait',
    approxBytes: 1930973,
    url: 'https://cdn.jsdelivr.net/gh/abodehq/Athan-MP3@master/Sounds/Athan%20Mishary%20Alafasi.mp3',
  },
  {
    id: 'abdulbasit',
    nameAr: 'عبد الباسط عبد الصمد',
    nameEn: 'Abdul Basit Abdul Samad',
    originAr: 'مصر',
    originEn: 'Egypt',
    approxBytes: 403584,
    url: 'https://cdn.jsdelivr.net/gh/abodehq/Athan-MP3@master/Sounds/Athan%20Abed%20Albase6.mp3',
  },
  {
    id: 'minshawi',
    nameAr: 'محمد صديق المنشاوي',
    nameEn: 'Muhammad Siddiq Al-Minshawi',
    originAr: 'مصر',
    originEn: 'Egypt',
    approxBytes: 503264,
    url: 'https://cdn.jsdelivr.net/gh/abodehq/Athan-MP3@master/Sounds/Athan%20Mohammad%20Almenshawy.mp3',
  },
  {
    id: 'qatami',
    nameAr: 'ناصر القطامي',
    nameEn: 'Nasser Al-Qatami',
    originAr: 'السعودية',
    originEn: 'Saudi Arabia',
    approxBytes: 1119975,
    url: 'https://cdn.jsdelivr.net/gh/abodehq/Athan-MP3@master/Sounds/Athan%20Nasser%20Alqatami.mp3',
  },
];

export interface HadithCatalogItem {
  id: string;
  araEdition: string;
  engEdition: string;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  bundledCore: boolean;
}

export const HADITH_CATALOG: HadithCatalogItem[] = [
  { id: 'nawawi', araEdition: 'ara-nawawi', engEdition: 'eng-nawawi', nameAr: 'الأربعون النووية', nameEn: 'Nawawi’s 40 Hadith', descAr: 'جوامع الكلم وأصول الدين', descEn: 'Foundational principles of Islam', bundledCore: true },
  { id: 'qudsi', araEdition: 'ara-qudsi', engEdition: 'eng-qudsi', nameAr: 'الأحاديث القدسية', nameEn: 'Hadith Qudsi', descAr: 'المروية عن رب العزة', descEn: 'Sacred sayings narrated from Allah', bundledCore: true },
  { id: 'bukhari', araEdition: 'ara-bukhari', engEdition: 'eng-bukhari', nameAr: 'صحيح البخاري', nameEn: 'Sahih al-Bukhari', descAr: 'أصح الكتب بعد كتاب الله', descEn: 'Most authentic Hadith collection', bundledCore: false },
  { id: 'muslim', araEdition: 'ara-muslim', engEdition: 'eng-muslim', nameAr: 'صحيح مسلم', nameEn: 'Sahih Muslim', descAr: 'الجامع الصحيح للإمام مسلم', descEn: 'Authentic collection of Imam Muslim', bundledCore: false },
  { id: 'abudawud', araEdition: 'ara-abudawud', engEdition: 'eng-abudawud', nameAr: 'سنن أبي داود', nameEn: 'Sunan Abi Dawud', descAr: 'أحاديث الأحكام والسنن', descEn: 'Major Sunan collection', bundledCore: false },
  { id: 'tirmidhi', araEdition: 'ara-tirmidhi', engEdition: 'eng-tirmidhi', nameAr: 'جامع الترمذي', nameEn: 'Jami` at-Tirmidhi', descAr: 'السنن والأخلاق والآداب', descEn: 'Comprehensive Sunan & ethics', bundledCore: false },
  { id: 'nasai', araEdition: 'ara-nasai', engEdition: 'eng-nasai', nameAr: 'سنن النسائي', nameEn: 'Sunan an-Nasa’i', descAr: 'السنن الصغرى المجتبى', descEn: 'Carefully graded Sunan', bundledCore: false },
  { id: 'ibnmajah', araEdition: 'ara-ibnmajah', engEdition: 'eng-ibnmajah', nameAr: 'سنن ابن ماجه', nameEn: 'Sunan Ibn Majah', descAr: 'أحد الكتب الستة المعتمدة', descEn: 'One of the six canonical books', bundledCore: false },
  { id: 'malik', araEdition: 'ara-malik', engEdition: 'eng-malik', nameAr: 'موطأ مالك', nameEn: 'Muwatta Malik', descAr: 'من أقدم مصنفات الحديث والفقه', descEn: 'Classic Madinan compilation', bundledCore: false },
];

export interface QuranTranslationCatalogItem {
  edition: string;
  nameAr: string;
  nameEn: string;
  langLabel: string;
  url: string;
}

export const QURAN_TRANSLATION_CATALOG: QuranTranslationCatalogItem[] = [
  {
    edition: 'en.sahih',
    nameAr: 'الترجمة الإنجليزية (صحيح إنترناشيونال)',
    nameEn: 'English — Saheeh International',
    langLabel: 'English',
    url: 'https://api.alquran.cloud/v1/quran/en.sahih',
  },
  {
    edition: 'fr.hamidullah',
    nameAr: 'الترجمة الفرنسية (حميد الله)',
    nameEn: 'French — Muhammad Hamidullah',
    langLabel: 'Français',
    url: 'https://api.alquran.cloud/v1/quran/fr.hamidullah',
  },
  {
    edition: 'tr.diyanet',
    nameAr: 'الترجمة التركية (ديانت)',
    nameEn: 'Turkish — Diyanet İşleri',
    langLabel: 'Türkçe',
    url: 'https://api.alquran.cloud/v1/quran/tr.diyanet',
  },
  {
    edition: 'id.indonesian',
    nameAr: 'الترجمة الإندونيسية',
    nameEn: 'Indonesian — Bahasa Indonesia',
    langLabel: 'Bahasa Indonesia',
    url: 'https://api.alquran.cloud/v1/quran/id.indonesian',
  },
  {
    edition: 'ur.jalandhry',
    nameAr: 'الترجمة الأردية (جالندهري)',
    nameEn: 'Urdu — Fateh Muhammad Jalandhry',
    langLabel: 'اردو',
    url: 'https://api.alquran.cloud/v1/quran/ur.jalandhry',
  },
];

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
