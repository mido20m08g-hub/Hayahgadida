import { ADHAN_VOICES, getSurahAudioUrl, RECITER_CATALOG } from './catalog';
import { deleteAudioBlob, getAudioBlob, saveAudioBlob } from './db';
import type { AudioBlobRecord } from './types';

export interface AudioDownloadProgress {
  id: string;
  loadedBytes: number;
  totalBytes: number | null;
  percent: number | null;
}

export function makeSurahAudioId(reciterId: string, surahNumber: number): string {
  return `surah:${reciterId}:${surahNumber}`;
}

export function makeAdhanAudioId(adhanId: string): string {
  return `adhan:${adhanId}`;
}

async function checkQuotaBeforeSave(expectedBytes: number): Promise<void> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return;
  try {
    const est = await navigator.storage.estimate();
    if (typeof est.quota === 'number' && typeof est.usage === 'number') {
      const remaining = est.quota - est.usage;
      if (expectedBytes > 0 && remaining < expectedBytes * 1.15) {
        throw new Error('Insufficient device storage space for this recording.');
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('storage space')) throw err;
  }
}

async function downloadMp3Blob(
  url: string,
  id: string,
  onProgress?: (p: AudioDownloadProgress) => void,
  signal?: AbortSignal
): Promise<{ blob: Blob; byteSize: number; mimeType: string }> {
  const res = await fetch(url, { signal, cache: 'default' });
  if (!res.ok) throw new Error(`Audio download failed (HTTP ${res.status})`);

  const contentType = res.headers.get('content-type') || 'audio/mpeg';
  if (contentType.includes('text/html') || contentType.includes('application/xml')) {
    throw new Error('Audio source returned invalid content.');
  }

  const lenHeader = res.headers.get('content-length');
  const totalBytes = lenHeader ? Number(lenHeader) : null;
  if (totalBytes) await checkQuotaBeforeSave(totalBytes);

  if (!res.body) {
    const blob = await res.blob();
    if (blob.size < 1024) throw new Error('Downloaded audio file appears empty.');
    onProgress?.({ id, loadedBytes: blob.size, totalBytes: blob.size, percent: 100 });
    return { blob, byteSize: blob.size, mimeType: blob.type || contentType };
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
        id,
        loadedBytes,
        totalBytes,
        percent: totalBytes && totalBytes > 0 ? Math.min(99, Math.round((loadedBytes / totalBytes) * 100)) : null,
      });
    }
  }

  if (loadedBytes < 1024) throw new Error('Downloaded audio file appears incomplete.');
  const blob = new Blob(chunks as BlobPart[], { type: 'audio/mpeg' });
  onProgress?.({ id, loadedBytes, totalBytes: totalBytes ?? loadedBytes, percent: 100 });
  return { blob, byteSize: blob.size, mimeType: 'audio/mpeg' };
}

export async function downloadSurahAudio(
  reciterId: string,
  surahNumber: number,
  surahNameAr: string,
  surahNameEn: string,
  onProgress?: (p: AudioDownloadProgress) => void,
  signal?: AbortSignal
): Promise<AudioBlobRecord> {
  const id = makeSurahAudioId(reciterId, surahNumber);
  const url = getSurahAudioUrl(reciterId, surahNumber);
  const reciter = RECITER_CATALOG.find((r) => r.id === reciterId) ?? RECITER_CATALOG[0];

  const { blob, byteSize, mimeType } = await downloadMp3Blob(url, id, onProgress, signal);
  const record: AudioBlobRecord = {
    id,
    kind: 'surah',
    titleAr: surahNameAr,
    titleEn: `${surahNumber}. ${surahNameEn}`,
    subtitleAr: reciter.nameAr,
    subtitleEn: reciter.nameEn,
    reciterId: reciter.id,
    surahNumber,
    byteSize,
    mimeType,
    sourceUrl: url,
    downloadedAt: new Date().toISOString(),
    blob,
  };
  await saveAudioBlob(record);
  return record;
}

export async function downloadAdhanAudio(
  adhanId: string,
  onProgress?: (p: AudioDownloadProgress) => void,
  signal?: AbortSignal
): Promise<AudioBlobRecord> {
  const voice = ADHAN_VOICES.find((v) => v.id === adhanId);
  if (!voice) throw new Error('Unknown Adhan voice');
  const id = makeAdhanAudioId(voice.id);

  const { blob, byteSize, mimeType } = await downloadMp3Blob(voice.url, id, onProgress, signal);
  const record: AudioBlobRecord = {
    id,
    kind: 'adhan',
    titleAr: voice.nameAr,
    titleEn: voice.nameEn,
    subtitleAr: voice.originAr,
    subtitleEn: voice.originEn,
    adhanId: voice.id,
    byteSize,
    mimeType,
    sourceUrl: voice.url,
    downloadedAt: new Date().toISOString(),
    blob,
  };
  await saveAudioBlob(record);
  return record;
}

export async function getOfflineAudioObjectUrl(id: string): Promise<string | null> {
  const rec = await getAudioBlob(id);
  if (!rec?.blob) return null;
  return URL.createObjectURL(rec.blob);
}

export async function removeOfflineAudio(id: string): Promise<void> {
  await deleteAudioBlob(id);
}
