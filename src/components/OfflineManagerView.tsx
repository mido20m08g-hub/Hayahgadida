import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  HardDrive,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n';
import {
  ADHAN_VOICES,
  formatBytes,
  HADITH_CATALOG,
  QURAN_TRANSLATION_CATALOG,
} from '../offline/catalog';
import {
  clearAllAudioBlobs,
  deleteHadithPack,
  deleteQuranTranslationPack,
} from '../offline/db';
import {
  applyContentUpdate,
  downloadHadithBookPack,
  downloadQuranTranslationPack,
} from '../offline/contentSync';
import {
  downloadAdhanAudio,
  getOfflineAudioObjectUrl,
  makeAdhanAudioId,
  removeOfflineAudio,
} from '../offline/audioManager';
import { useOfflineLibrary } from '../offline/useOfflineLibrary';
import { ConfirmModal } from './ConfirmModal';

export const OfflineManagerView: React.FC = () => {
  const { t, lang, formatNumber } = useI18n();
  const isAr = lang === 'ar';
  const lib = useOfflineLibrary();

  const [busyId, setBusyId] = useState<string | null>(null);
  const [progressMap, setProgressMap] = useState<Record<string, number | null>>({});
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [confirmClearAudio, setConfirmClearAudio] = useState(false);

  // Audio preview player (for offline Adhan & downloaded Surahs)
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const cleanupAudioUrl = () => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (audioRef.current) audioRef.current.pause();
      cleanupAudioUrl();
    };
  }, []);

  const setMsg = (kind: 'ok' | 'err', text: string) => {
    setFeedback({ kind, text });
  };

  const handleTogglePlay = async (audioId: string, fallbackUrl?: string) => {
    if (playingAudioId === audioId && audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
      } else {
        await audioRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
      }
      return;
    }

    if (audioRef.current) {
      audioRef.current.pause();
    }
    cleanupAudioUrl();

    const localUrl = await getOfflineAudioObjectUrl(audioId);
    const src = localUrl ?? fallbackUrl;
    if (!src) {
      setMsg('err', t.spirituality.offline.audioUnavailable);
      return;
    }
    if (localUrl) objectUrlRef.current = localUrl;

    const audio = audioRef.current ?? new Audio();
    audioRef.current = audio;
    audio.src = src;
    audio.onended = () => {
      setIsPlaying(false);
      setPlayingAudioId(null);
    };
    audio.onerror = () => {
      setIsPlaying(false);
      setMsg('err', t.spirituality.offline.audioUnavailable);
    };

    try {
      await audio.play();
      setPlayingAudioId(audioId);
      setIsPlaying(true);
    } catch {
      setIsPlaying(false);
      setMsg('err', t.spirituality.offline.audioUnavailable);
    }
  };

  const handleCancelActive = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setBusyId(null);
  };

  const handleDownloadHadith = async (collectionId: string, editionLang: 'ara' | 'eng') => {
    const key = `hadith-${collectionId}-${editionLang}`;
    const controller = new AbortController();
    abortRef.current = controller;
    setBusyId(key);
    setProgressMap((m) => ({ ...m, [key]: 0 }));
    setFeedback(null);
    try {
      const res = await downloadHadithBookPack(
        collectionId,
        editionLang,
        (p) => setProgressMap((m) => ({ ...m, [key]: p.percent })),
        controller.signal
      );
      await lib.refresh();
      setMsg(
        'ok',
        `${t.spirituality.offline.downloadSuccess} (${formatNumber(res.itemCount)} · ${formatBytes(res.byteSize)})`
      );
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setMsg('err', (err as Error).message || t.spirituality.offline.downloadFailed);
      }
    } finally {
      setBusyId(null);
      abortRef.current = null;
    }
  };

  const handleDownloadTranslation = async (edition: string) => {
    const key = `quran-tr-${edition}`;
    const controller = new AbortController();
    abortRef.current = controller;
    setBusyId(key);
    setProgressMap((m) => ({ ...m, [key]: 0 }));
    setFeedback(null);
    try {
      await downloadQuranTranslationPack(
        edition,
        (p) => setProgressMap((m) => ({ ...m, [key]: p.percent })),
        controller.signal
      );
      await lib.updatePrefs({ activeQuranTranslation: edition });
      await lib.refresh();
      setMsg('ok', t.spirituality.offline.downloadSuccess);
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setMsg('err', (err as Error).message || t.spirituality.offline.downloadFailed);
      }
    } finally {
      setBusyId(null);
      abortRef.current = null;
    }
  };

  const handleDownloadAdhan = async (adhanId: string) => {
    const key = makeAdhanAudioId(adhanId);
    const controller = new AbortController();
    abortRef.current = controller;
    setBusyId(key);
    setProgressMap((m) => ({ ...m, [key]: 0 }));
    setFeedback(null);
    try {
      await downloadAdhanAudio(
        adhanId,
        (p) => setProgressMap((m) => ({ ...m, [key]: p.percent })),
        controller.signal
      );
      await lib.refresh();
      setMsg('ok', t.spirituality.offline.downloadSuccess);
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setMsg('err', (err as Error).message || t.spirituality.offline.downloadFailed);
      }
    } finally {
      setBusyId(null);
      abortRef.current = null;
    }
  };

  const handleApplyUpdate = async (updateIdx: number) => {
    const update = lib.updates[updateIdx];
    if (!update) return;
    setBusyId(`upd-${update.packId}`);
    setFeedback(null);
    try {
      await applyContentUpdate(update, (p) =>
        setProgressMap((m) => ({ ...m, [`upd-${update.packId}`]: p.percent }))
      );
      await lib.refresh();
      await lib.checkUpdates();
      setMsg('ok', t.spirituality.offline.updateApplied);
    } catch (err) {
      setMsg('err', (err as Error).message || t.spirituality.offline.updateFailed);
    } finally {
      setBusyId(null);
    }
  };

  const packMap = new Map(lib.packs.map((p) => [p.id, p]));
  const audioMap = new Map(lib.audios.map((a) => [a.id, a]));
  const downloadedSurahs = lib.audios.filter((a) => a.kind === 'surah');

  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;

  return (
    <div className="space-y-6">
      {/* Storage & Verified Content Overview */}
      <section className="rounded-2xl border border-[#DAE3DE] bg-white p-6 dark:border-[#1E352C] dark:bg-[#0D1B16]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#111E19] dark:text-[#ECF3F0]">
              {t.spirituality.offline.title}
            </h2>
            <p className="mt-1 text-xs text-[#506159] dark:text-[#93A79E]">
              {isOnline ? t.spirituality.offline.onlineHint : t.spirituality.offline.offlineHint}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void lib.checkUpdates()}
              disabled={lib.checkingUpdates || !isOnline}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#DAE3DE] px-4 text-xs font-semibold text-[#111E19] hover:bg-[#EDF2EF] disabled:opacity-50 dark:border-[#1E352C] dark:text-[#ECF3F0] dark:hover:bg-[#142720]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${lib.checkingUpdates ? 'animate-spin' : ''}`} />
              <span>{t.spirituality.offline.checkUpdates}</span>
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-[#F6F8F7] p-4 dark:bg-[#142720]">
            <p className="text-xs text-[#506159] dark:text-[#93A79E]">{t.spirituality.offline.bundledText}</p>
            <p className="mt-1 font-display text-xl font-bold tabular-nums text-[#064E3B] dark:text-[#34D399]">
              {formatBytes(lib.storage.totalPackBytes)}
            </p>
          </div>
          <div className="rounded-xl bg-[#F6F8F7] p-4 dark:bg-[#142720]">
            <p className="text-xs text-[#506159] dark:text-[#93A79E]">{t.spirituality.offline.downloadedAudio}</p>
            <p className="mt-1 font-display text-xl font-bold tabular-nums text-[#111E19] dark:text-[#ECF3F0]">
              {formatBytes(lib.storage.totalAudioBytes)} · {formatNumber(lib.storage.audioCount)}
            </p>
          </div>
          <div className="rounded-xl bg-[#F6F8F7] p-4 dark:bg-[#142720]">
            <p className="text-xs text-[#506159] dark:text-[#93A79E]">{t.spirituality.offline.deviceQuota}</p>
            <p className="mt-1 font-display text-xl font-bold tabular-nums text-[#111E19] dark:text-[#ECF3F0]">
              {lib.storage.browserQuotaBytes ? formatBytes(lib.storage.browserQuotaBytes) : '—'}
            </p>
          </div>
        </div>

        {/* Auto-update preference & last checked */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#EDF2EF] pt-4 dark:border-[#1E352C]">
          <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-[#111E19] dark:text-[#ECF3F0]">
            <input
              type="checkbox"
              checked={lib.prefs.autoUpdate}
              onChange={(e) => void lib.updatePrefs({ autoUpdate: e.target.checked })}
              className="h-4 w-4 rounded accent-[#064E3B]"
            />
            <span>{t.spirituality.offline.autoUpdateLabel}</span>
          </label>
          <span className="text-[11px] text-[#506159] tabular-nums dark:text-[#93A79E]">
            {lib.updates.length > 0
              ? `${formatNumber(lib.updates.length)} ${t.spirituality.offline.updatesAvailable}`
              : t.spirituality.offline.upToDate}
          </span>
        </div>

        {feedback && (
          <p
            className={`mt-3 text-xs font-medium ${
              feedback.kind === 'ok'
                ? 'text-[#059669] dark:text-[#34D399]'
                : 'text-amber-700 dark:text-amber-400'
            }`}
          >
            {feedback.text}
          </p>
        )}

        {lib.updates.length > 0 && (
          <div className="mt-4 space-y-2 border-t border-[#EDF2EF] pt-4 dark:border-[#1E352C]">
            {lib.updates.map((u, idx) => (
              <div
                key={u.packId}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#EDF2EF]/60 p-3.5 text-xs dark:bg-[#142720]"
              >
                <div>
                  <p className="font-semibold text-[#111E19] dark:text-[#ECF3F0]">{u.packId}</p>
                  <p className="text-[#506159] tabular-nums dark:text-[#93A79E]">
                    {u.currentVersion} → {u.newVersion} · {formatBytes(u.byteSize)}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyId !== null}
                  onClick={() => void handleApplyUpdate(idx)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#064E3B] px-4 text-xs font-semibold text-white disabled:opacity-50 dark:bg-[#059669]"
                >
                  {busyId === `upd-${u.packId}` ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  <span>{t.spirituality.offline.applyUpdate}</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Bundled Core Verified Summary */}
      <section className="rounded-2xl border border-[#DAE3DE] bg-white p-6 dark:border-[#1E352C] dark:bg-[#0D1B16]">
        <h3 className="font-display text-base font-bold text-[#111E19] dark:text-[#ECF3F0]">
          {t.spirituality.offline.bundledSection}
        </h3>
        <div className="mt-3 divide-y divide-[#EDF2EF] text-xs dark:divide-[#1E352C]">
          {lib.packs
            .filter((p) => p.bundled)
            .map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div className="min-w-0">
                  <p className="font-semibold text-[#111E19] dark:text-[#ECF3F0]">{p.source}</p>
                  <p className="text-[#506159] tabular-nums dark:text-[#93A79E]">
                    {formatNumber(p.itemCount)} {isAr ? 'عنصر' : 'entries'} · {formatBytes(p.byteSize)} · v{p.version}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-[#059669] dark:text-[#34D399]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{t.spirituality.offline.verifiedOffline}</span>
                </span>
              </div>
            ))}
        </div>
      </section>

      {/* Optional Quran Translations */}
      <section className="rounded-2xl border border-[#DAE3DE] bg-white p-6 dark:border-[#1E352C] dark:bg-[#0D1B16]">
        <h3 className="font-display text-base font-bold text-[#111E19] dark:text-[#ECF3F0]">
          {t.spirituality.offline.translationsSection}
        </h3>
        <div className="mt-3 divide-y divide-[#EDF2EF] dark:divide-[#1E352C]">
          {QURAN_TRANSLATION_CATALOG.map((tr) => {
            const packKey = `quran-tr-${tr.edition}`;
            const installed = packMap.get(packKey);
            const isBusy = busyId === packKey;
            const pct = progressMap[packKey];
            return (
              <div key={tr.edition} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-semibold text-[#111E19] dark:text-[#ECF3F0]">
                    {isAr ? tr.nameAr : tr.nameEn}
                  </p>
                  <p className="text-xs text-[#506159] tabular-nums dark:text-[#93A79E]">
                    {installed
                      ? `${t.spirituality.offline.downloadedLabel} · ${formatBytes(installed.byteSize)}`
                      : tr.langLabel}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {installed ? (
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteQuranTranslationPack(tr.edition);
                        await lib.refresh();
                      }}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#DAE3DE] px-3 text-xs font-semibold text-[#506159] hover:text-rose-600 dark:border-[#1E352C] dark:text-[#93A79E]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{t.actions.delete}</span>
                    </button>
                  ) : isBusy ? (
                    <button
                      type="button"
                      onClick={handleCancelActive}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#EDF2EF] px-3 text-xs font-semibold text-[#111E19] tabular-nums dark:bg-[#142720] dark:text-[#ECF3F0]"
                    >
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>{pct !== null && pct !== undefined ? `${pct}%` : '...'}</span>
                      <X className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busyId !== null}
                      onClick={() => void handleDownloadTranslation(tr.edition)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#064E3B] px-3.5 text-xs font-semibold text-white disabled:opacity-50 dark:bg-[#059669]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{t.spirituality.offline.download}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Expandable Full Hadith Books */}
      <section className="rounded-2xl border border-[#DAE3DE] bg-white p-6 dark:border-[#1E352C] dark:bg-[#0D1B16]">
        <h3 className="font-display text-base font-bold text-[#111E19] dark:text-[#ECF3F0]">
          {t.spirituality.offline.hadithPacksSection}
        </h3>
        <div className="mt-3 divide-y divide-[#EDF2EF] dark:divide-[#1E352C]">
          {HADITH_CATALOG.filter((c) => !c.bundledCore).map((col) => {
            const edLang: 'ara' | 'eng' = isAr ? 'ara' : 'eng';
            const packKey = `hadith-${col.id}-${edLang}`;
            const installed = packMap.get(packKey);
            const isBusy = busyId === packKey;
            const pct = progressMap[packKey];
            return (
              <div key={col.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-semibold text-[#111E19] dark:text-[#ECF3F0]">
                    {isAr ? col.nameAr : col.nameEn}
                  </p>
                  <p className="text-xs text-[#506159] tabular-nums dark:text-[#93A79E]">
                    {installed
                      ? `${formatNumber(installed.itemCount)} · ${formatBytes(installed.byteSize)}`
                      : isAr
                        ? col.descAr
                        : col.descEn}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {installed ? (
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteHadithPack(col.id, edLang);
                        await lib.refresh();
                      }}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#DAE3DE] px-3 text-xs font-semibold text-[#506159] hover:text-rose-600 dark:border-[#1E352C] dark:text-[#93A79E]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{t.actions.delete}</span>
                    </button>
                  ) : isBusy ? (
                    <button
                      type="button"
                      onClick={handleCancelActive}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#EDF2EF] px-3 text-xs font-semibold tabular-nums dark:bg-[#142720]"
                    >
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>{pct !== null && pct !== undefined ? `${pct}%` : '...'}</span>
                      <X className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busyId !== null}
                      onClick={() => void handleDownloadHadith(col.id, edLang)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#064E3B] px-3.5 text-xs font-semibold text-white disabled:opacity-50 dark:bg-[#059669]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{t.spirituality.offline.download}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Adhan Voices (On-Demand Audio Downloads) */}
      <section className="rounded-2xl border border-[#DAE3DE] bg-white p-6 dark:border-[#1E352C] dark:bg-[#0D1B16]">
        <div className="flex items-center gap-2">
          <Volume2 className="h-4 w-4 text-[#059669]" />
          <h3 className="font-display text-base font-bold text-[#111E19] dark:text-[#ECF3F0]">
            {t.spirituality.offline.adhanSection}
          </h3>
        </div>
        <div className="mt-3 divide-y divide-[#EDF2EF] dark:divide-[#1E352C]">
          {ADHAN_VOICES.map((voice) => {
            const audioId = makeAdhanAudioId(voice.id);
            const saved = audioMap.get(audioId);
            const isBusy = busyId === audioId;
            const pct = progressMap[audioId];
            const activePlay = playingAudioId === audioId && isPlaying;
            return (
              <div key={voice.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-semibold text-[#111E19] dark:text-[#ECF3F0]">
                    {isAr ? voice.nameAr : voice.nameEn}
                  </p>
                  <p className="text-xs text-[#506159] tabular-nums dark:text-[#93A79E]">
                    {isAr ? voice.originAr : voice.originEn} ·{' '}
                    {formatBytes(saved ? saved.byteSize : voice.approxBytes)}
                    {saved ? ` · ${t.spirituality.offline.savedOffline}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleTogglePlay(audioId, voice.url)}
                    aria-label={activePlay ? 'Pause' : 'Play'}
                    className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border border-[#DAE3DE] text-[#064E3B] hover:bg-[#EDF2EF] dark:border-[#1E352C] dark:text-[#34D399]"
                  >
                    {activePlay ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  </button>
                  {saved ? (
                    <button
                      type="button"
                      onClick={async () => {
                        if (playingAudioId === audioId) {
                          audioRef.current?.pause();
                          setIsPlaying(false);
                          setPlayingAudioId(null);
                        }
                        await removeOfflineAudio(audioId);
                        await lib.refresh();
                      }}
                      aria-label={t.actions.delete}
                      className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border border-[#DAE3DE] text-[#506159] hover:text-rose-600 dark:border-[#1E352C] dark:text-[#93A79E]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  ) : isBusy ? (
                    <button
                      type="button"
                      onClick={handleCancelActive}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#EDF2EF] px-3 text-xs font-semibold tabular-nums dark:bg-[#142720]"
                    >
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>{pct !== null && pct !== undefined ? `${pct}%` : '...'}</span>
                      <X className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busyId !== null}
                      onClick={() => void handleDownloadAdhan(voice.id)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#064E3B] px-3.5 text-xs font-semibold text-white disabled:opacity-50 dark:bg-[#059669]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{t.spirituality.offline.download}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Downloaded Quran Surah Audio Files */}
      <section className="rounded-2xl border border-[#DAE3DE] bg-white p-6 dark:border-[#1E352C] dark:bg-[#0D1B16]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <HardDrive className="h-4 w-4 text-[#059669]" />
            <h3 className="font-display text-base font-bold text-[#111E19] dark:text-[#ECF3F0]">
              {t.spirituality.offline.savedSurahsSection}
            </h3>
          </div>
          {lib.audios.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmClearAudio(true)}
              className="min-h-[36px] rounded-xl border border-rose-200 px-3 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-900/40 dark:text-rose-400 dark:hover:bg-rose-950/30"
            >
              {t.spirituality.offline.clearAllAudio}
            </button>
          )}
        </div>
        {downloadedSurahs.length === 0 ? (
          <p className="mt-3 text-xs text-[#506159] dark:text-[#93A79E]">
            {t.spirituality.offline.noSavedSurahs}
          </p>
        ) : (
          <div className="mt-3 divide-y divide-[#EDF2EF] dark:divide-[#1E352C]">
            {downloadedSurahs.map((a) => {
              const activePlay = playingAudioId === a.id && isPlaying;
              return (
                <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-sm font-semibold text-[#111E19] dark:text-[#ECF3F0]">
                      {isAr ? a.titleAr : a.titleEn}
                    </p>
                    <p className="text-xs text-[#506159] tabular-nums dark:text-[#93A79E]">
                      {isAr ? a.subtitleAr : a.subtitleEn} · {formatBytes(a.byteSize)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleTogglePlay(a.id)}
                      className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border border-[#DAE3DE] text-[#064E3B] dark:border-[#1E352C] dark:text-[#34D399]"
                    >
                      {activePlay ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (playingAudioId === a.id) {
                          audioRef.current?.pause();
                          setIsPlaying(false);
                          setPlayingAudioId(null);
                        }
                        await removeOfflineAudio(a.id);
                        await lib.refresh();
                      }}
                      className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border border-[#DAE3DE] text-[#506159] hover:text-rose-600 dark:border-[#1E352C] dark:text-[#93A79E]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <ConfirmModal
        open={confirmClearAudio}
        title={t.spirituality.offline.clearAllAudio}
        message={t.spirituality.offline.clearAllAudioConfirm}
        confirmLabel={t.actions.delete}
        cancelLabel={t.actions.cancel}
        destructive
        onCancel={() => setConfirmClearAudio(false)}
        onConfirm={async () => {
          setConfirmClearAudio(false);
          audioRef.current?.pause();
          setIsPlaying(false);
          setPlayingAudioId(null);
          cleanupAudioUrl();
          await clearAllAudioBlobs();
          await lib.refresh();
          setMsg('ok', t.spirituality.offline.audioCleared);
        }}
      />
    </div>
  );
};
