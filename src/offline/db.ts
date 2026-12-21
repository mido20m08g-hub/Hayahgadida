import type {
  AdhkarRecord,
  AudioBlobMeta,
  AudioBlobRecord,
  ContentPackMeta,
  DuaRecord,
  HadithRecord,
  OfflinePrefs,
  QuranAyahRecord,
  QuranReadingProgress,
  QuranSurahRecord,
  QuranTranslationRecord,
  StorageSummary,
} from './types';
import { normalizeSearchText } from './search';

const DB_NAME = 'hayah_gadida_db';
const DB_VERSION = 1;

export const STORES = {
  metaPacks: 'meta_packs',
  quranSurahs: 'quran_surahs',
  quranAyahs: 'quran_ayahs',
  quranTranslations: 'quran_translations',
  hadithItems: 'hadith_items',
  adhkarItems: 'adhkar_items',
  duaItems: 'dua_items',
  userLibrary: 'user_library',
  userPrefs: 'user_prefs',
  audioBlobs: 'audio_blobs',
} as const;

let dbPromise: Promise<IDBDatabase> | null = null;

export function isIndexedDBSupported(): boolean {
  return typeof indexedDB !== 'undefined';
}

export function openOfflineDB(): Promise<IDBDatabase> {
  if (!isIndexedDBSupported()) {
    return Promise.reject(new Error('IndexedDB is not supported in this environment.'));
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = () => {
      const db = req.result;

      if (!db.objectStoreNames.contains(STORES.metaPacks)) {
        db.createObjectStore(STORES.metaPacks, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.quranSurahs)) {
        db.createObjectStore(STORES.quranSurahs, { keyPath: 'number' });
      }
      if (!db.objectStoreNames.contains(STORES.quranAyahs)) {
        const s = db.createObjectStore(STORES.quranAyahs, { keyPath: 'number' });
        s.createIndex('by_surah', 'surahNumber', { unique: false });
        s.createIndex('by_juz', 'juz', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.quranTranslations)) {
        const s = db.createObjectStore(STORES.quranTranslations, { keyPath: 'key' });
        s.createIndex('by_edition', 'edition', { unique: false });
        s.createIndex('by_edition_surah', ['edition', 'surahNumber'], { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.hadithItems)) {
        const s = db.createObjectStore(STORES.hadithItems, { keyPath: 'key' });
        s.createIndex('by_col_lang', ['collection', 'lang'], { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.adhkarItems)) {
        const s = db.createObjectStore(STORES.adhkarItems, { keyPath: 'id' });
        s.createIndex('by_category', 'category', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.duaItems)) {
        const s = db.createObjectStore(STORES.duaItems, { keyPath: 'id' });
        s.createIndex('by_category', 'category', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.userLibrary)) {
        db.createObjectStore(STORES.userLibrary, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORES.userPrefs)) {
        db.createObjectStore(STORES.userPrefs, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORES.audioBlobs)) {
        const s = db.createObjectStore(STORES.audioBlobs, { keyPath: 'id' });
        s.createIndex('by_kind', 'kind', { unique: false });
      }
    };

    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };

    req.onerror = () => {
      dbPromise = null;
      reject(req.error ?? new Error('Failed to open IndexedDB'));
    };
  });

  return dbPromise;
}

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed'));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });
}

// ---------- Pack Metadata ----------
export async function getAllPackMeta(): Promise<ContentPackMeta[]> {
  const db = await openOfflineDB();
  const tx = db.transaction(STORES.metaPacks, 'readonly');
  const res = await reqToPromise(tx.objectStore(STORES.metaPacks).getAll());
  return (res as ContentPackMeta[]) ?? [];
}

export async function getPackMeta(id: string): Promise<ContentPackMeta | undefined> {
  const db = await openOfflineDB();
  const tx = db.transaction(STORES.metaPacks, 'readonly');
  return (await reqToPromise(tx.objectStore(STORES.metaPacks).get(id))) as ContentPackMeta | undefined;
}

// ---------- Quran Atomic Write & Reads ----------
export async function replaceQuranDataAtomic(
  surahs: QuranSurahRecord[],
  ayahs: QuranAyahRecord[],
  meta: ContentPackMeta
): Promise<void> {
  const db = await openOfflineDB();
  const tx = db.transaction([STORES.quranSurahs, STORES.quranAyahs, STORES.metaPacks], 'readwrite');
  const surahStore = tx.objectStore(STORES.quranSurahs);
  const ayahStore = tx.objectStore(STORES.quranAyahs);
  const metaStore = tx.objectStore(STORES.metaPacks);

  surahStore.clear();
  for (const s of surahs) surahStore.put(s);

  ayahStore.clear();
  for (const a of ayahs) ayahStore.put(a);

  metaStore.put(meta);
  await txDone(tx);
}

export async function getQuranSurahs(): Promise<QuranSurahRecord[]> {
  const db = await openOfflineDB();
  const tx = db.transaction(STORES.quranSurahs, 'readonly');
  const list = (await reqToPromise(tx.objectStore(STORES.quranSurahs).getAll())) as QuranSurahRecord[];
  return list.sort((a, b) => a.number - b.number);
}

export async function getQuranAyahsBySurah(surahNumber: number): Promise<QuranAyahRecord[]> {
  const db = await openOfflineDB();
  const tx = db.transaction(STORES.quranAyahs, 'readonly');
  const idx = tx.objectStore(STORES.quranAyahs).index('by_surah');
  const list = (await reqToPromise(idx.getAll(surahNumber))) as QuranAyahRecord[];
  return list.sort((a, b) => a.numberInSurah - b.numberInSurah);
}

export async function searchQuranAyahs(
  query: string,
  limit = 60
): Promise<(QuranAyahRecord & { surahNameAr?: string; surahNameEn?: string })[]> {
  const q = normalizeSearchText(query);
  if (q.length < 2) return [];
  const db = await openOfflineDB();
  const surahs = await getQuranSurahs();
  const surahMap = new Map(surahs.map((s) => [s.number, s]));

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORES.quranAyahs, 'readonly');
    const results: (QuranAyahRecord & { surahNameAr?: string; surahNameEn?: string })[] = [];
    const cursorReq = tx.objectStore(STORES.quranAyahs).openCursor();

    cursorReq.onsuccess = () => {
      const cursor = cursorReq.result;
      if (!cursor || results.length >= limit) {
        resolve(results);
        return;
      }
      const val = cursor.value as QuranAyahRecord;
      if (val.searchText.includes(q)) {
        const s = surahMap.get(val.surahNumber);
        results.push({ ...val, surahNameAr: s?.name, surahNameEn: s?.englishName });
      }
      cursor.continue();
    };
    cursorReq.onerror = () => reject(cursorReq.error ?? new Error('Search cursor failed'));
  });
}

// ---------- Quran Translations ----------
export async function replaceQuranTranslationAtomic(
  edition: string,
  records: QuranTranslationRecord[],
  meta: ContentPackMeta
): Promise<void> {
  const db = await openOfflineDB();
  const tx = db.transaction([STORES.quranTranslations, STORES.metaPacks], 'readwrite');
  const store = tx.objectStore(STORES.quranTranslations);
  const idx = store.index('by_edition');

  // Remove old entries for this edition only inside the same transaction
  await new Promise<void>((resolve, reject) => {
    const delCursor = idx.openKeyCursor(IDBKeyRange.only(edition));
    delCursor.onsuccess = () => {
      const c = delCursor.result;
      if (!c) {
        resolve();
        return;
      }
      store.delete(c.primaryKey);
      c.continue();
    };
    delCursor.onerror = () => reject(delCursor.error);
  });

  for (const r of records) store.put(r);
  tx.objectStore(STORES.metaPacks).put(meta);
  await txDone(tx);
}

export async function getTranslationForSurah(
  edition: string,
  surahNumber: number
): Promise<Map<number, string>> {
  const db = await openOfflineDB();
  const tx = db.transaction(STORES.quranTranslations, 'readonly');
  const idx = tx.objectStore(STORES.quranTranslations).index('by_edition_surah');
  const list = (await reqToPromise(idx.getAll([edition, surahNumber]))) as QuranTranslationRecord[];
  const map = new Map<number, string>();
  for (const r of list) map.set(r.numberInSurah, r.text);
  return map;
}

export async function deleteQuranTranslationPack(edition: string): Promise<void> {
  const db = await openOfflineDB();
  const tx = db.transaction([STORES.quranTranslations, STORES.metaPacks], 'readwrite');
  const store = tx.objectStore(STORES.quranTranslations);
  const idx = store.index('by_edition');
  await new Promise<void>((resolve, reject) => {
    const cursorReq = idx.openKeyCursor(IDBKeyRange.only(edition));
    cursorReq.onsuccess = () => {
      const c = cursorReq.result;
      if (!c) {
        resolve();
        return;
      }
      store.delete(c.primaryKey);
      c.continue();
    };
    cursorReq.onerror = () => reject(cursorReq.error);
  });
  tx.objectStore(STORES.metaPacks).delete(`quran-tr-${edition}`);
  await txDone(tx);
}

// ---------- Hadith ----------
export async function replaceHadithCollectionAtomic(
  collection: string,
  lang: 'ara' | 'eng',
  items: HadithRecord[],
  meta: ContentPackMeta
): Promise<void> {
  const db = await openOfflineDB();
  const tx = db.transaction([STORES.hadithItems, STORES.metaPacks], 'readwrite');
  const store = tx.objectStore(STORES.hadithItems);
  const idx = store.index('by_col_lang');

  await new Promise<void>((resolve, reject) => {
    const delReq = idx.openKeyCursor(IDBKeyRange.only([collection, lang]));
    delReq.onsuccess = () => {
      const c = delReq.result;
      if (!c) {
        resolve();
        return;
      }
      store.delete(c.primaryKey);
      c.continue();
    };
    delReq.onerror = () => reject(delReq.error);
  });

  for (const item of items) store.put(item);
  tx.objectStore(STORES.metaPacks).put(meta);
  await txDone(tx);
}

export async function getHadithByCollection(
  collection: string,
  lang: 'ara' | 'eng'
): Promise<HadithRecord[]> {
  const db = await openOfflineDB();
  const tx = db.transaction(STORES.hadithItems, 'readonly');
  const idx = tx.objectStore(STORES.hadithItems).index('by_col_lang');
  const list = (await reqToPromise(idx.getAll([collection, lang]))) as HadithRecord[];
  return list.sort((a, b) => a.hadithnumber - b.hadithnumber);
}

export async function deleteHadithPack(collection: string, lang: 'ara' | 'eng'): Promise<void> {
  const db = await openOfflineDB();
  const tx = db.transaction([STORES.hadithItems, STORES.metaPacks], 'readwrite');
  const store = tx.objectStore(STORES.hadithItems);
  const idx = store.index('by_col_lang');
  await new Promise<void>((resolve, reject) => {
    const delReq = idx.openKeyCursor(IDBKeyRange.only([collection, lang]));
    delReq.onsuccess = () => {
      const c = delReq.result;
      if (!c) {
        resolve();
        return;
      }
      store.delete(c.primaryKey);
      c.continue();
    };
    delReq.onerror = () => reject(delReq.error);
  });
  tx.objectStore(STORES.metaPacks).delete(`hadith-${collection}-${lang}`);
  await txDone(tx);
}

// ---------- Adhkar & Dua ----------
export async function replaceAdhkarAtomic(
  items: AdhkarRecord[],
  meta: ContentPackMeta
): Promise<void> {
  const db = await openOfflineDB();
  const tx = db.transaction([STORES.adhkarItems, STORES.metaPacks], 'readwrite');
  const store = tx.objectStore(STORES.adhkarItems);
  store.clear();
  for (const item of items) store.put(item);
  tx.objectStore(STORES.metaPacks).put(meta);
  await txDone(tx);
}

export async function getAllAdhkar(): Promise<AdhkarRecord[]> {
  const db = await openOfflineDB();
  const tx = db.transaction(STORES.adhkarItems, 'readonly');
  return (await reqToPromise(tx.objectStore(STORES.adhkarItems).getAll())) as AdhkarRecord[];
}

export async function replaceDuasAtomic(
  items: DuaRecord[],
  meta: ContentPackMeta
): Promise<void> {
  const db = await openOfflineDB();
  const tx = db.transaction([STORES.duaItems, STORES.metaPacks], 'readwrite');
  const store = tx.objectStore(STORES.duaItems);
  store.clear();
  for (const item of items) store.put(item);
  tx.objectStore(STORES.metaPacks).put(meta);
  await txDone(tx);
}

export async function getAllDuas(): Promise<DuaRecord[]> {
  const db = await openOfflineDB();
  const tx = db.transaction(STORES.duaItems, 'readonly');
  return (await reqToPromise(tx.objectStore(STORES.duaItems).getAll())) as DuaRecord[];
}

// ---------- User Library (Bookmarks, Favorites, Reading Progress, Counters) ----------
export async function setLibraryValue<T>(key: string, value: T): Promise<void> {
  const db = await openOfflineDB();
  const tx = db.transaction(STORES.userLibrary, 'readwrite');
  tx.objectStore(STORES.userLibrary).put({ key, value, updatedAt: new Date().toISOString() });
  await txDone(tx);
}

export async function getLibraryValue<T>(key: string): Promise<T | null> {
  const db = await openOfflineDB();
  const tx = db.transaction(STORES.userLibrary, 'readonly');
  const entry = (await reqToPromise(tx.objectStore(STORES.userLibrary).get(key))) as
    | { key: string; value: T }
    | undefined;
  return entry ? entry.value : null;
}

export async function saveQuranReadingProgress(progress: QuranReadingProgress): Promise<void> {
  await setLibraryValue('quran_last_read', progress);
}

export async function getQuranReadingProgress(): Promise<QuranReadingProgress | null> {
  return getLibraryValue<QuranReadingProgress>('quran_last_read');
}

// ---------- User Offline Prefs ----------
const DEFAULT_PREFS: OfflinePrefs = {
  autoUpdate: false,
  selectedReciterId: 'ar.alafasy',
  selectedAdhanId: 'makkah',
};

export async function getOfflinePrefs(): Promise<OfflinePrefs> {
  try {
    const db = await openOfflineDB();
    const tx = db.transaction(STORES.userPrefs, 'readonly');
    const row = (await reqToPromise(tx.objectStore(STORES.userPrefs).get('offline_prefs'))) as
      | { key: string; value: Partial<OfflinePrefs> }
      | undefined;
    return { ...DEFAULT_PREFS, ...(row?.value ?? {}) };
  } catch {
    return DEFAULT_PREFS;
  }
}

export async function saveOfflinePrefs(patch: Partial<OfflinePrefs>): Promise<OfflinePrefs> {
  const current = await getOfflinePrefs();
  const next = { ...current, ...patch };
  const db = await openOfflineDB();
  const tx = db.transaction(STORES.userPrefs, 'readwrite');
  tx.objectStore(STORES.userPrefs).put({ key: 'offline_prefs', value: next });
  await txDone(tx);
  return next;
}

// ---------- Audio Blob Storage ----------
export async function saveAudioBlob(record: AudioBlobRecord): Promise<void> {
  const db = await openOfflineDB();
  const tx = db.transaction(STORES.audioBlobs, 'readwrite');
  tx.objectStore(STORES.audioBlobs).put(record);
  await txDone(tx);
}

export async function getAudioBlob(id: string): Promise<AudioBlobRecord | undefined> {
  const db = await openOfflineDB();
  const tx = db.transaction(STORES.audioBlobs, 'readonly');
  return (await reqToPromise(tx.objectStore(STORES.audioBlobs).get(id))) as AudioBlobRecord | undefined;
}

export async function listAudioBlobMeta(): Promise<AudioBlobMeta[]> {
  const db = await openOfflineDB();
  const tx = db.transaction(STORES.audioBlobs, 'readonly');
  const rows = (await reqToPromise(tx.objectStore(STORES.audioBlobs).getAll())) as AudioBlobRecord[];
  return rows
    .map(({ blob: _blob, ...meta }) => meta)
    .sort((a, b) => b.downloadedAt.localeCompare(a.downloadedAt));
}

export async function deleteAudioBlob(id: string): Promise<void> {
  const db = await openOfflineDB();
  const tx = db.transaction(STORES.audioBlobs, 'readwrite');
  tx.objectStore(STORES.audioBlobs).delete(id);
  await txDone(tx);
}

export async function clearAllAudioBlobs(): Promise<void> {
  const db = await openOfflineDB();
  const tx = db.transaction(STORES.audioBlobs, 'readwrite');
  tx.objectStore(STORES.audioBlobs).clear();
  await txDone(tx);
}

// ---------- Storage Usage Summary ----------
export async function getStorageSummary(): Promise<StorageSummary> {
  const [packs, audios] = await Promise.all([
    getAllPackMeta().catch(() => [] as ContentPackMeta[]),
    listAudioBlobMeta().catch(() => [] as AudioBlobMeta[]),
  ]);
  const totalPackBytes = packs.reduce((sum, p) => sum + (p.byteSize || 0), 0);
  const totalAudioBytes = audios.reduce((sum, a) => sum + (a.byteSize || 0), 0);

  let browserUsageBytes: number | null = null;
  let browserQuotaBytes: number | null = null;
  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      browserUsageBytes = typeof est.usage === 'number' ? est.usage : null;
      browserQuotaBytes = typeof est.quota === 'number' ? est.quota : null;
    } catch {
      // ignore
    }
  }

  return {
    totalAudioBytes,
    audioCount: audios.length,
    totalPackBytes,
    browserUsageBytes,
    browserQuotaBytes,
  };
}
