import { HADITH_CATALOG, QURAN_TRANSLATION_CATALOG } from './catalog';
import {
  getAllPackMeta,
  replaceHadithCollectionAtomic,
  replaceQuranDataAtomic,
  replaceQuranTranslationAtomic,
  saveOfflinePrefs,
} from './db';
import {
  computeSha256Hex,
  validateCompactHadithFile,
  validateHadithApiResponse,
  validateQuranCompactFile,
  validateQuranTranslationApiResponse,
} from './integrity';
import { normalizeSearchText } from './search';
import { buildHadithRecordsFromCompact, buildQuranRecords } from './seed';
import type {
  AvailableUpdate,
  ContentManifest,
  HadithRecord,
  QuranTranslationRecord,
} from './types';

export interface DownloadProgressInfo {
  loadedBytes: number;
  totalBytes: number | null;
  percent: number | null;
}

async function fetchBufferWithProgress(
  url: string,
  onProgress?: (info: DownloadProgressInfo) => void,
  signal?: AbortSignal
): Promise<Uint8Array> {
  const res = await fetch(url, { signal, cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const lenHeader = res.headers.get('content-length');
  const totalBytes = lenHeader ? Number(lenHeader) : null;

  if (!res.body) {
    const ab = await res.arrayBuffer();
    onProgress?.({ loadedBytes: ab.byteLength, totalBytes: totalBytes ?? ab.byteLength, percent: 100 });
    return new Uint8Array(ab);
  }

  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let loadedBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      loadedBytes += value.byteLength;
      onProgress?.({
        loadedBytes,
        totalBytes,
        percent: totalBytes && totalBytes > 0 ? Math.min(99, Math.round((loadedBytes / totalBytes) * 100)) : null,
      });
    }
  }

  const merged = new Uint8Array(loadedBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  onProgress?.({ loadedBytes, totalBytes: totalBytes ?? loadedBytes, percent: 100 });
  return merged;
}

export async function downloadHadithBookPack(
  collectionId: string,
  lang: 'ara' | 'eng',
  onProgress?: (info: DownloadProgressInfo) => void,
  signal?: AbortSignal
): Promise<{ itemCount: number; byteSize: number }> {
  const catalog = HADITH_CATALOG.find((c) => c.id === collectionId);
  if (!catalog) throw new Error('Unknown Hadith collection');
  const editionSlug = lang === 'ara' ? catalog.araEdition : catalog.engEdition;
  const url = `https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/${editionSlug}.min.json`;

  const bytes = await fetchBufferWithProgress(url, onProgress, signal);
  const sha256 = await computeSha256Hex(bytes);
  const text = new TextDecoder('utf-8').decode(bytes);
  const parsed = JSON.parse(text) as unknown;

  const validItems = validateHadithApiResponse(parsed);
  if (!validItems) {
    throw new Error('Downloaded Hadith data failed integrity validation.');
  }

  const records: HadithRecord[] = validItems.map((h, idx) => ({
    key: `${collectionId}:${lang}:${h.hadithnumber}:${idx}`,
    collection: collectionId,
    lang,
    hadithnumber: h.hadithnumber,
    arabicnumber: h.arabicnumber,
    text: h.text,
    grades: h.grades ?? [],
    reference: h.reference,
    searchText: normalizeSearchText(`${h.hadithnumber} ${h.text}`),
  }));

  await replaceHadithCollectionAtomic(collectionId, lang, records, {
    id: `hadith-${collectionId}-${lang}`,
    kind: 'hadith',
    collection: collectionId,
    lang,
    version: 'api-v1',
    source: `fawazahmed0/hadith-api (${editionSlug})`,
    itemCount: records.length,
    byteSize: bytes.byteLength,
    sha256,
    bundled: catalog.bundledCore,
    updatedAt: new Date().toISOString(),
  });

  return { itemCount: records.length, byteSize: bytes.byteLength };
}

export async function downloadQuranTranslationPack(
  edition: string,
  onProgress?: (info: DownloadProgressInfo) => void,
  signal?: AbortSignal
): Promise<{ itemCount: number; byteSize: number }> {
  const item = QURAN_TRANSLATION_CATALOG.find((t) => t.edition === edition);
  if (!item) throw new Error('Unknown Quran translation edition');

  const bytes = await fetchBufferWithProgress(item.url, onProgress, signal);
  const sha256 = await computeSha256Hex(bytes);
  const text = new TextDecoder('utf-8').decode(bytes);
  const parsed = JSON.parse(text) as unknown;

  const checked = validateQuranTranslationApiResponse(parsed);
  if (!checked.valid) {
    throw new Error('Downloaded Quran translation failed 114-surah / 6236-ayah check.');
  }

  const records: QuranTranslationRecord[] = [];
  for (const s of checked.surahs) {
    for (const a of s.ayahs) {
      records.push({
        key: `${edition}:${a.number}`,
        edition,
        surahNumber: s.number,
        ayahNumber: a.number,
        numberInSurah: a.numberInSurah,
        text: a.text,
        searchText: normalizeSearchText(a.text),
      });
    }
  }

  await replaceQuranTranslationAtomic(edition, records, {
    id: `quran-tr-${edition}`,
    kind: 'quran_translation',
    edition,
    version: '2026.1',
    source: `Al-Quran Cloud (${edition})`,
    itemCount: records.length,
    surahCount: 114,
    byteSize: bytes.byteLength,
    sha256,
    bundled: false,
    updatedAt: new Date().toISOString(),
  });

  return { itemCount: records.length, byteSize: bytes.byteLength };
}

/**
 * Checks local/deployed manifest for any newer verified bundled content versions.
 * Returns empty array if offline or already up to date.
 */
export async function checkForContentUpdates(): Promise<{
  checkedAt: string;
  updates: AvailableUpdate[];
  offline: boolean;
}> {
  const checkedAt = new Date().toISOString();
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { checkedAt, updates: [], offline: true };
  }

  const res = await fetch(`/data/manifest.json?ts=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Manifest check failed (HTTP ${res.status})`);
  const manifest = (await res.json()) as ContentManifest;
  const localPacks = await getAllPackMeta();
  const localMap = new Map(localPacks.map((p) => [p.id, p]));

  const updates: AvailableUpdate[] = [];
  for (const [packId, entry] of Object.entries(manifest.packs)) {
    const local = localMap.get(packId);
    if (!local) continue;
    if (local.version !== entry.version || (entry.sha256 && local.sha256 !== entry.sha256 && local.sha256 !== 'unavailable')) {
      updates.push({
        packId,
        currentVersion: local.version,
        newVersion: entry.version,
        byteSize: entry.byteSize,
        source: entry.source,
        entry,
      });
    }
  }

  await saveOfflinePrefs({ lastUpdateCheck: checkedAt });
  return { checkedAt, updates, offline: false };
}

/**
 * Downloads, verifies SHA-256 + schema invariants, and atomically applies an update.
 * Never modifies existing valid data if fetch, checksum, or validation fails.
 */
export async function applyContentUpdate(
  update: AvailableUpdate,
  onProgress?: (info: DownloadProgressInfo) => void,
  signal?: AbortSignal
): Promise<void> {
  const { entry } = update;
  const bytes = await fetchBufferWithProgress(entry.url, onProgress, signal);
  const actualSha = await computeSha256Hex(bytes);

  if (entry.sha256 && actualSha !== 'unavailable' && actualSha !== entry.sha256) {
    throw new Error('Update verification failed: SHA-256 mismatch. Existing data preserved.');
  }

  const text = new TextDecoder('utf-8').decode(bytes);
  const parsed = JSON.parse(text) as unknown;
  const nowIso = new Date().toISOString();

  if (entry.kind === 'quran') {
    if (!validateQuranCompactFile(parsed)) {
      throw new Error('Update verification failed: invalid Quran structure. Existing data preserved.');
    }
    const { surahs, ayahs } = buildQuranRecords(parsed);
    await replaceQuranDataAtomic(surahs, ayahs, {
      id: entry.id,
      kind: 'quran',
      version: entry.version,
      source: entry.source,
      itemCount: ayahs.length,
      surahCount: surahs.length,
      byteSize: bytes.byteLength,
      sha256: actualSha,
      bundled: entry.bundled,
      updatedAt: nowIso,
    });
    return;
  }

  if (entry.kind === 'hadith') {
    if (!validateCompactHadithFile(parsed)) {
      throw new Error('Update verification failed: invalid Hadith structure. Existing data preserved.');
    }
    const records = buildHadithRecordsFromCompact(parsed);
    await replaceHadithCollectionAtomic(parsed.col, parsed.lang, records, {
      id: entry.id,
      kind: 'hadith',
      collection: parsed.col,
      lang: parsed.lang,
      version: entry.version,
      source: entry.source,
      itemCount: records.length,
      byteSize: bytes.byteLength,
      sha256: actualSha,
      bundled: entry.bundled,
      updatedAt: nowIso,
    });
  }
}
