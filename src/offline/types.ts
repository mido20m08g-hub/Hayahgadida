export type PackKind = 'quran' | 'quran_translation' | 'hadith' | 'adhkar' | 'dua';

export interface ContentPackMeta {
  id: string;
  kind: PackKind;
  version: string;
  source: string;
  itemCount: number;
  surahCount?: number;
  byteSize: number;
  sha256: string;
  bundled: boolean;
  collection?: string;
  lang?: 'ara' | 'eng';
  edition?: string;
  updatedAt: string;
}

export interface QuranSurahRecord {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  numberOfAyahs: number;
  revelationType: 'Meccan' | 'Medinan';
  searchText: string;
}

export interface QuranAyahRecord {
  number: number; // 1..6236 global
  surahNumber: number;
  numberInSurah: number;
  text: string;
  juz: number;
  page: number;
  searchText: string;
}

export interface QuranTranslationRecord {
  key: string; // `${edition}:${globalAyahNumber}`
  edition: string;
  surahNumber: number;
  ayahNumber: number; // global 1..6236
  numberInSurah: number;
  text: string;
  searchText: string;
}

export interface HadithGrade {
  name: string;
  grade: string;
}

export interface HadithRecord {
  key: string; // `${collection}:${lang}:${hadithnumber}:${idx}`
  collection: string;
  lang: 'ara' | 'eng';
  hadithnumber: number;
  arabicnumber?: number;
  text: string;
  grades: HadithGrade[];
  reference?: { book: number; hadith: number };
  searchText: string;
}

export interface AdhkarRecord {
  id: string;
  category: string;
  arabic: string;
  transliteration: string;
  meaningEn: string;
  meaningAr: string;
  reference: string;
  repeat: number;
  searchText: string;
}

export type DuaCategory =
  | 'rabbana'
  | 'forgiveness'
  | 'guidance'
  | 'patience'
  | 'family'
  | 'protection'
  | 'provision'
  | 'gratitude';

export interface DuaRecord {
  id: string;
  category: DuaCategory;
  titleAr: string;
  titleEn: string;
  arabic: string;
  transliteration: string;
  meaningAr: string;
  meaningEn: string;
  reference: string;
  searchText: string;
}

export interface AudioBlobMeta {
  id: string; // `surah:${reciterId}:${surahNumber}` | `adhan:${adhanId}`
  kind: 'surah' | 'adhan';
  titleEn: string;
  titleAr: string;
  subtitleEn: string;
  subtitleAr: string;
  reciterId?: string;
  surahNumber?: number;
  adhanId?: string;
  byteSize: number;
  mimeType: string;
  sourceUrl: string;
  downloadedAt: string;
}

export interface AudioBlobRecord extends AudioBlobMeta {
  blob: Blob;
}

export interface QuranReadingProgress {
  surahNumber: number;
  ayahNumber: number; // numberInSurah
  surahNameAr: string;
  surahNameEn: string;
  updatedAt: string;
}

export interface UpdateManifestEntry {
  id: string;
  kind: PackKind;
  version: string;
  url: string;
  source: string;
  itemCount: number;
  surahCount?: number;
  byteSize: number;
  sha256: string;
  bundled: boolean;
  collection?: string;
  lang?: 'ara' | 'eng';
  edition?: string;
}

export interface ContentManifest {
  schemaVersion: number;
  generatedAt: string;
  packs: Record<string, UpdateManifestEntry>;
}

export interface AvailableUpdate {
  packId: string;
  currentVersion: string;
  newVersion: string;
  byteSize: number;
  source: string;
  entry: UpdateManifestEntry;
}

export interface OfflinePrefs {
  autoUpdate: boolean;
  selectedReciterId: string;
  selectedAdhanId: string;
  lastUpdateCheck?: string;
  activeQuranTranslation?: string;
}

export interface StorageSummary {
  totalAudioBytes: number;
  audioCount: number;
  totalPackBytes: number;
  browserUsageBytes: number | null;
  browserQuotaBytes: number | null;
}

export interface CompactQuranFile {
  v: string;
  src: string;
  surahs: {
    n: number;
    name: string;
    en: string;
    tr: string;
    t: 'M' | 'D';
    c: number;
    a: [number, number, string, number, number][];
  }[];
}

export interface CompactHadithFile {
  v: string;
  col: string;
  lang: 'ara' | 'eng';
  src: string;
  items: {
    n: number;
    an?: number;
    tx: string;
    g?: HadithGrade[];
    r?: { book: number; hadith: number };
  }[];
}
