import type { CompactHadithFile, CompactQuranFile } from './types';

export async function computeSha256Hex(buffer: ArrayBuffer | Uint8Array): Promise<string> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    // Graceful indicator when SubtleCrypto is unavailable (e.g. non-HTTPS context)
    return 'unavailable';
  }
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const digest = await crypto.subtle.digest('SHA-256', bytes as BufferSource);
  const arr = Array.from(new Uint8Array(digest));
  return arr.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function validateQuranCompactFile(data: unknown): data is CompactQuranFile {
  if (!data || typeof data !== 'object') return false;
  const obj = data as Partial<CompactQuranFile>;
  if (!Array.isArray(obj.surahs) || obj.surahs.length !== 114) return false;
  let totalAyahs = 0;
  for (let i = 0; i < obj.surahs.length; i++) {
    const s = obj.surahs[i];
    if (!s || s.n !== i + 1 || !s.name || !Array.isArray(s.a) || s.a.length === 0) return false;
    totalAyahs += s.a.length;
    for (const row of s.a) {
      if (!Array.isArray(row) || row.length < 5 || typeof row[0] !== 'number' || typeof row[2] !== 'string' || !row[2].trim()) {
        return false;
      }
    }
  }
  return totalAyahs === 6236;
}

export function validateQuranTranslationApiResponse(data: unknown): {
  valid: boolean;
  edition?: string;
  surahs: { number: number; ayahs: { number: number; numberInSurah: number; text: string }[] }[];
} {
  if (!data || typeof data !== 'object') return { valid: false, surahs: [] };
  const obj = data as { code?: number; data?: { edition?: { identifier?: string }; surahs?: unknown[] } };
  if (obj.code !== 200 || !obj.data || !Array.isArray(obj.data.surahs) || obj.data.surahs.length !== 114) {
    return { valid: false, surahs: [] };
  }
  const surahs = obj.data.surahs as { number: number; ayahs: { number: number; numberInSurah: number; text: string }[] }[];
  let total = 0;
  for (const s of surahs) {
    if (!s || typeof s.number !== 'number' || !Array.isArray(s.ayahs) || s.ayahs.length === 0) {
      return { valid: false, surahs: [] };
    }
    total += s.ayahs.length;
    for (const a of s.ayahs) {
      if (typeof a.number !== 'number' || typeof a.numberInSurah !== 'number' || typeof a.text !== 'string') {
        return { valid: false, surahs: [] };
      }
    }
  }
  if (total !== 6236) return { valid: false, surahs: [] };
  return { valid: true, edition: obj.data.edition?.identifier, surahs };
}

export function validateCompactHadithFile(data: unknown): data is CompactHadithFile {
  if (!data || typeof data !== 'object') return false;
  const obj = data as Partial<CompactHadithFile>;
  if (!obj.col || (obj.lang !== 'ara' && obj.lang !== 'eng') || !Array.isArray(obj.items) || obj.items.length === 0) {
    return false;
  }
  for (const item of obj.items) {
    if (!item || typeof item.n !== 'number' || typeof item.tx !== 'string' || !item.tx.trim()) {
      return false;
    }
  }
  return true;
}

export interface RawHadithApiItem {
  hadithnumber: number;
  arabicnumber?: number;
  text: string;
  grades?: { name: string; grade: string }[];
  reference?: { book: number; hadith: number };
}

export function validateHadithApiResponse(data: unknown): RawHadithApiItem[] | null {
  if (!data || typeof data !== 'object') return null;
  const obj = data as { hadiths?: unknown };
  if (!Array.isArray(obj.hadiths) || obj.hadiths.length === 0) return null;
  const validItems: RawHadithApiItem[] = [];
  for (const raw of obj.hadiths) {
    if (!raw || typeof raw !== 'object') continue;
    const h = raw as Partial<RawHadithApiItem>;
    if (typeof h.hadithnumber === 'number' && typeof h.text === 'string' && h.text.trim().length > 0) {
      validItems.push({
        hadithnumber: h.hadithnumber,
        arabicnumber: h.arabicnumber,
        text: h.text,
        grades: Array.isArray(h.grades) ? h.grades : [],
        reference: h.reference,
      });
    }
  }
  return validItems.length > 0 ? validItems : null;
}
