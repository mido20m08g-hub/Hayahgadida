import { COMPLETE_ADHKAR_LIBRARY } from '../data/adhkarComplete';
import { COMPLETE_DUA_LIBRARY } from '../data/duasComplete';
import {
  getAllPackMeta,
  getLibraryValue,
  isIndexedDBSupported,
  replaceAdhkarAtomic,
  replaceDuasAtomic,
  replaceHadithCollectionAtomic,
  replaceQuranDataAtomic,
  setLibraryValue,
} from './db';
import {
  computeSha256Hex,
  validateCompactHadithFile,
  validateQuranCompactFile,
} from './integrity';
import { normalizeSearchText } from './search';
import type {
  AdhkarRecord,
  CompactHadithFile,
  CompactQuranFile,
  ContentManifest,
  DuaRecord,
  HadithRecord,
  QuranAyahRecord,
  QuranSurahRecord,
} from './types';

let seedPromise: Promise<void> | null = null;

async function fetchVerifiedBundledBytes(
  url: string,
  expectedSha256?: string
): Promise<{ text: string; sha256: string; byteSize: number }> {
  const res = await fetch(url, { cache: 'default' });
  if (!res.ok) throw new Error(`Failed to load bundled offline asset: ${url}`);
  const buffer = await res.arrayBuffer();
  const actualSha = await computeSha256Hex(buffer);
  if (
    expectedSha256 &&
    actualSha !== 'unavailable' &&
    actualSha !== expectedSha256
  ) {
    throw new Error(`Integrity check failed for ${url}`);
  }
  const text = new TextDecoder('utf-8').decode(buffer);
  return { text, sha256: actualSha, byteSize: buffer.byteLength };
}

export function buildQuranRecords(file: CompactQuranFile): {
  surahs: QuranSurahRecord[];
  ayahs: QuranAyahRecord[];
} {
  const surahs: QuranSurahRecord[] = [];
  const ayahs: QuranAyahRecord[] = [];

  for (const s of file.surahs) {
    surahs.push({
      number: s.n,
      name: s.name,
      englishName: s.en,
      englishNameTranslation: s.tr,
      numberOfAyahs: s.c,
      revelationType: s.t === 'M' ? 'Meccan' : 'Medinan',
      searchText: normalizeSearchText(`${s.n} ${s.name} ${s.en} ${s.tr}`),
    });

    for (const row of s.a) {
      const [globalNum, numInSurah, text, juz, page] = row;
      ayahs.push({
        number: globalNum,
        surahNumber: s.n,
        numberInSurah: numInSurah,
        text,
        juz,
        page,
        searchText: normalizeSearchText(text),
      });
    }
  }
  return { surahs, ayahs };
}

export function buildHadithRecordsFromCompact(file: CompactHadithFile): HadithRecord[] {
  return file.items.map((item, idx) => ({
    key: `${file.col}:${file.lang}:${item.n}:${idx}`,
    collection: file.col,
    lang: file.lang,
    hadithnumber: item.n,
    arabicnumber: item.an,
    text: item.tx,
    grades: item.g ?? [],
    reference: item.r,
    searchText: normalizeSearchText(`${item.n} ${item.tx}`),
  }));
}

async function migrateLegacyLocalStorage(): Promise<void> {
  try {
    const migrated = await getLibraryValue<boolean>('legacy_ls_migrated_v1');
    if (migrated) return;

    const rawHadithBm = localStorage.getItem('hayah_hadith_bookmarks_v1');
    if (rawHadithBm) {
      const parsed = JSON.parse(rawHadithBm);
      if (Array.isArray(parsed) && parsed.length > 0) {
        await setLibraryValue('hadith_bookmarks', parsed);
      }
    }

    const rawLastRead = localStorage.getItem('hayah_quran_last_read_v1');
    if (rawLastRead) {
      const parsed = JSON.parse(rawLastRead) as {
        surahNumber?: number;
        name?: string;
        englishName?: string;
      };
      if (parsed && typeof parsed.surahNumber === 'number') {
        await setLibraryValue('quran_last_read', {
          surahNumber: parsed.surahNumber,
          ayahNumber: 1,
          surahNameAr: parsed.name ?? '',
          surahNameEn: parsed.englishName ?? '',
          updatedAt: new Date().toISOString(),
        });
      }
    }

    await setLibraryValue('legacy_ls_migrated_v1', true);
  } catch {
    // non-fatal migration error
  }
}

async function runSeed(): Promise<void> {
  if (!isIndexedDBSupported()) return;

  const existing = await getAllPackMeta();
  const packMap = new Map(existing.map((p) => [p.id, p]));
  const nowIso = new Date().toISOString();

  // Load bundled manifest describing SHA-256 checksums for bundled files
  let manifest: ContentManifest | null = null;
  try {
    const mRes = await fetch('/data/manifest.json', { cache: 'default' });
    if (mRes.ok) manifest = (await mRes.json()) as ContentManifest;
  } catch {
    // If manifest fails to fetch, rely on structural invariants below
  }

  // 1. Seed complete Quran Uthmani Arabic (114 Surahs / 6,236 Ayahs)
  const qEntry = manifest?.packs['quran-uthmani'];
  const qExisting = packMap.get('quran-uthmani');
  if (!qExisting || (qEntry && qExisting.version !== qEntry.version && qExisting.bundled)) {
    const { text, sha256, byteSize } = await fetchVerifiedBundledBytes(
      qEntry?.url ?? '/data/quran-uthmani.json',
      qEntry?.sha256
    );
    const parsed = JSON.parse(text) as unknown;
    if (!validateQuranCompactFile(parsed)) {
      throw new Error('Bundled Quran dataset failed invariant validation.');
    }
    const { surahs, ayahs } = buildQuranRecords(parsed);
    await replaceQuranDataAtomic(surahs, ayahs, {
      id: 'quran-uthmani',
      kind: 'quran',
      version: qEntry?.version ?? parsed.v ?? '2026.1',
      source: qEntry?.source ?? 'Al-Quran Cloud (quran-uthmani)',
      itemCount: ayahs.length,
      surahCount: surahs.length,
      byteSize,
      sha256,
      bundled: true,
      updatedAt: nowIso,
    });
  }

  // 2. Seed bundled core authentic Hadith (Nawawi 40 + Hadith Qudsi, AR & EN)
  const coreKeys = [
    'hadith-nawawi-ara',
    'hadith-nawawi-eng',
    'hadith-qudsi-ara',
    'hadith-qudsi-eng',
  ];
  for (const packId of coreKeys) {
    const entry = manifest?.packs[packId];
    const ex = packMap.get(packId);
    if (!ex || (entry && ex.version !== entry.version && ex.bundled)) {
      const { text, sha256, byteSize } = await fetchVerifiedBundledBytes(
        entry?.url ?? `/data/${packId}.json`,
        entry?.sha256
      );
      const parsed = JSON.parse(text) as unknown;
      if (!validateCompactHadithFile(parsed)) {
        throw new Error(`Bundled Hadith pack ${packId} failed validation.`);
      }
      const records = buildHadithRecordsFromCompact(parsed);
      await replaceHadithCollectionAtomic(parsed.col, parsed.lang, records, {
        id: packId,
        kind: 'hadith',
        collection: parsed.col,
        lang: parsed.lang,
        version: entry?.version ?? parsed.v ?? '2026.1',
        source: entry?.source ?? parsed.src,
        itemCount: records.length,
        byteSize,
        sha256,
        bundled: true,
        updatedAt: nowIso,
      });
    }
  }

  // 3. Seed complete categorized Adhkar library
  const adhkarVersion = '2026.1';
  if (packMap.get('adhkar-core')?.version !== adhkarVersion) {
    const records: AdhkarRecord[] = COMPLETE_ADHKAR_LIBRARY.map((a) => ({
      ...a,
      searchText: normalizeSearchText(
        `${a.arabic} ${a.transliteration} ${a.meaningAr} ${a.meaningEn} ${a.reference}`
      ),
    }));
    const byteSize = new TextEncoder().encode(JSON.stringify(records)).byteLength;
    await replaceAdhkarAtomic(records, {
      id: 'adhkar-core',
      kind: 'adhkar',
      version: adhkarVersion,
      source: 'Hisn al-Muslim / Sahih Hadith References',
      itemCount: records.length,
      byteSize,
      sha256: 'bundled-module',
      bundled: true,
      updatedAt: nowIso,
    });
  }

  // 4. Seed complete categorized Dua library
  const duaVersion = '2026.1';
  if (packMap.get('dua-core')?.version !== duaVersion) {
    const records: DuaRecord[] = COMPLETE_DUA_LIBRARY.map((d) => ({
      ...d,
      searchText: normalizeSearchText(
        `${d.titleAr} ${d.titleEn} ${d.arabic} ${d.transliteration} ${d.meaningAr} ${d.meaningEn} ${d.reference}`
      ),
    }));
    const byteSize = new TextEncoder().encode(JSON.stringify(records)).byteLength;
    await replaceDuasAtomic(records, {
      id: 'dua-core',
      kind: 'dua',
      version: duaVersion,
      source: 'Holy Quran & Sahih Hadith Collections',
      itemCount: records.length,
      byteSize,
      sha256: 'bundled-module',
      bundled: true,
      updatedAt: nowIso,
    });
  }

  await migrateLegacyLocalStorage();
}

export function ensureOfflineSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}
