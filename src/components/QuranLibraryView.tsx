import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Loader2,
  Pause,
  Play,
  Repeat,
  Search,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { QURAN_REFLECTIONS } from '../data/islamic';
import {
  formatBytes,
  getAyahStreamUrl,
  RECITER_CATALOG,
} from '../offline/catalog';
import {
  getAudioBlob,
  getPackMeta,
  getQuranAyahsBySurah,
  getQuranReadingProgress,
  getQuranSurahs,
  getTranslationForSurah,
  saveQuranReadingProgress,
  searchQuranAyahs,
} from '../offline/db';
import { ensureOfflineSeeded } from '../offline/seed';
import {
  downloadSurahAudio,
  getOfflineAudioObjectUrl,
  makeSurahAudioId,
  removeOfflineAudio,
} from '../offline/audioManager';
import { downloadQuranTranslationPack } from '../offline/contentSync';
import type {
  QuranAyahRecord,
  QuranReadingProgress,
  QuranSurahRecord,
} from '../offline/types';

export type Reciter = {
  id: string;
  nameAr: string;
  nameEn: string;
  styleAr: string;
  styleEn: string;
};

/** Preserved export for compatibility with any existing imports */
export const GREAT_RECITERS: Reciter[] = RECITER_CATALOG.map((r) => ({
  id: r.id,
  nameAr: r.nameAr,
  nameEn: r.nameEn,
  styleAr: r.styleAr,
  styleEn: r.styleEn,
}));

const RECITER_KEY = 'hayah_quran_reciter_v1';

interface QuranLibraryViewProps {
  bookmarkedVerses: string[];
  onToggleBookmark: (id: string) => void;
}

export const QuranLibraryView: React.FC<QuranLibraryViewProps> = ({
  bookmarkedVerses,
  onToggleBookmark,
}) => {
  const { lang, formatNumber, isRTL } = useI18n();
  const isAr = lang === 'ar';

  const [mode, setMode] = useState<'mushaf' | 'saved'>('mushaf');
  const [surahs, setSurahs] = useState<QuranSurahRecord[]>([]);
  const [surahLoading, setSurahLoading] = useState(true);
  const [surahError, setSurahError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [revFilter, setRevFilter] = useState<'all' | 'Meccan' | 'Medinan'>('all');

  // Instant full-text Quran search across all 6,236 ayahs in IndexedDB
  const [ayahMatches, setAyahMatches] = useState<
    (QuranAyahRecord & { surahNameAr?: string; surahNameEn?: string })[]
  >([]);
  const [searchingAyahs, setSearchingAyahs] = useState(false);

  const [activeSurah, setActiveSurah] = useState<QuranSurahRecord | null>(null);
  const [ayahs, setAyahs] = useState<QuranAyahRecord[]>([]);
  const [translationMap, setTranslationMap] = useState<Map<number, string>>(new Map());
  const [hasEnTranslationPack, setHasEnTranslationPack] = useState(false);
  const [downloadingTranslation, setDownloadingTranslation] = useState(false);
  const [ayahLoading, setAyahLoading] = useState(false);
  const [ayahError, setAyahError] = useState<string | null>(null);
  const [showTranslation, setShowTranslation] = useState(false);
  const [fontScale, setFontScale] = useState(26);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Reading progress
  const [lastRead, setLastRead] = useState<QuranReadingProgress | null>(null);

  // Audio player state
  const [reciterId, setReciterId] = useState<string>(() => {
    try {
      return localStorage.getItem(RECITER_KEY) || RECITER_CATALOG[0].id;
    } catch {
      return RECITER_CATALOG[0].id;
    }
  });
  const [playingIdx, setPlayingIdx] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playingFullSurahOffline, setPlayingFullSurahOffline] = useState(false);
  const [repeatAyah, setRepeatAyah] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [audioCurrentTime, setAudioCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [audioError, setAudioError] = useState<string | null>(null);

  // Per-Surah offline audio download state
  const [surahAudioSavedBytes, setSurahAudioSavedBytes] = useState<number | null>(null);
  const [downloadingSurahAudio, setDownloadingSurahAudio] = useState(false);
  const [downloadPct, setDownloadPct] = useState<number | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const ayahRefs = useRef<Record<number, HTMLDivElement | null>>({});

  useEffect(() => {
    try {
      localStorage.setItem(RECITER_KEY, reciterId);
    } catch {
      // ignore
    }
  }, [reciterId]);

  const loadInitialOfflineData = async () => {
    setSurahLoading(true);
    setSurahError(null);
    try {
      await ensureOfflineSeeded();
      const [list, progress, enMeta] = await Promise.all([
        getQuranSurahs(),
        getQuranReadingProgress(),
        getPackMeta('quran-tr-en.sahih'),
      ]);
      setSurahs(list);
      setLastRead(progress);
      setHasEnTranslationPack(Boolean(enMeta));
      if (enMeta && !isAr) setShowTranslation(true);
    } catch {
      setSurahError(
        isAr
          ? 'تعذر تهيئة قاعدة بيانات القرآن الكريم المحلية.'
          : 'Could not initialize the local offline Quran database.'
      );
    } finally {
      setSurahLoading(false);
    }
  };

  useEffect(() => {
    void loadInitialOfflineData();
  }, []);

  // Refresh saved offline audio status when active surah or reciter changes
  useEffect(() => {
    if (!activeSurah) {
      setSurahAudioSavedBytes(null);
      return;
    }
    let active = true;
    const id = makeSurahAudioId(reciterId, activeSurah.number);
    getAudioBlob(id)
      .then((rec) => {
        if (!active) return;
        setSurahAudioSavedBytes(rec ? rec.byteSize : null);
      })
      .catch(() => {
        if (active) setSurahAudioSavedBytes(null);
      });
    return () => {
      active = false;
    };
  }, [activeSurah, reciterId]);

  // Debounced full-text Quran search across all 6,236 ayahs in IndexedDB
  useEffect(() => {
    const q = search.trim();
    if (activeSurah || q.length < 2) {
      setAyahMatches([]);
      setSearchingAyahs(false);
      return;
    }
    let cancelled = false;
    setSearchingAyahs(true);
    const timer = window.setTimeout(() => {
      searchQuranAyahs(q, 50)
        .then((res) => {
          if (!cancelled) setAyahMatches(res);
        })
        .catch(() => {
          if (!cancelled) setAyahMatches([]);
        })
        .finally(() => {
          if (!cancelled) setSearchingAyahs(false);
        });
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [search, activeSurah]);

  const cleanupObjectUrl = () => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  };

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    cleanupObjectUrl();
    setIsPlaying(false);
    setPlayingIdx(null);
    setPlayingFullSurahOffline(false);
    setAudioCurrentTime(0);
    setAudioDuration(0);
    setAudioError(null);
  };

  const openSurah = async (surah: QuranSurahRecord, scrollToAyah?: number) => {
    stopAudio();
    setActiveSurah(surah);
    setAyahLoading(true);
    setAyahError(null);
    setAyahs([]);

    const progress: QuranReadingProgress = {
      surahNumber: surah.number,
      ayahNumber: scrollToAyah ?? 1,
      surahNameAr: surah.name,
      surahNameEn: surah.englishName,
      updatedAt: new Date().toISOString(),
    };
    setLastRead(progress);
    void saveQuranReadingProgress(progress).catch(() => {});

    try {
      const [localAyahs, trMap] = await Promise.all([
        getQuranAyahsBySurah(surah.number),
        getTranslationForSurah('en.sahih', surah.number),
      ]);
      setAyahs(localAyahs);
      setTranslationMap(trMap);
      setHasEnTranslationPack(trMap.size > 0);

      if (scrollToAyah && scrollToAyah > 1) {
        window.setTimeout(() => {
          ayahRefs.current[scrollToAyah]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 120);
      }
    } catch {
      setAyahError(
        isAr
          ? 'تعذر قراءة آيات السورة من قاعدة البيانات المحلية.'
          : 'Could not read Surah verses from local offline database.'
      );
    } finally {
      setAyahLoading(false);
    }
  };

  const handleSaveProgressAyah = (ayahNumber: number) => {
    if (!activeSurah) return;
    const progress: QuranReadingProgress = {
      surahNumber: activeSurah.number,
      ayahNumber,
      surahNameAr: activeSurah.name,
      surahNameEn: activeSurah.englishName,
      updatedAt: new Date().toISOString(),
    };
    setLastRead(progress);
    void saveQuranReadingProgress(progress).catch(() => {});
  };

  const handleDownloadEnTranslation = async () => {
    setDownloadingTranslation(true);
    setAyahError(null);
    try {
      await downloadQuranTranslationPack('en.sahih');
      setHasEnTranslationPack(true);
      setShowTranslation(true);
      if (activeSurah) {
        const trMap = await getTranslationForSurah('en.sahih', activeSurah.number);
        setTranslationMap(trMap);
      }
    } catch {
      setAudioError(
        isAr
          ? 'تعذر تحميل الترجمة الإنجليزية. تأكد من الاتصال بالإنترنت.'
          : 'Could not download English translation. Check your connection.'
      );
    } finally {
      setDownloadingTranslation(false);
    }
  };

  const handleDownloadSurahAudio = async () => {
    if (!activeSurah) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setDownloadingSurahAudio(true);
    setDownloadPct(0);
    setAudioError(null);
    try {
      const rec = await downloadSurahAudio(
        reciterId,
        activeSurah.number,
        activeSurah.name,
        activeSurah.englishName,
        (p) => setDownloadPct(p.percent),
        controller.signal
      );
      setSurahAudioSavedBytes(rec.byteSize);
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setAudioError(
          isAr
            ? 'تعذر تحميل تلاوة السورة للاستماع بدون إنترنت.'
            : 'Could not download Surah audio for offline playback.'
        );
      }
    } finally {
      setDownloadingSurahAudio(false);
      setDownloadPct(null);
      abortRef.current = null;
    }
  };

  const handleDeleteSurahAudio = async () => {
    if (!activeSurah) return;
    if (playingFullSurahOffline) stopAudio();
    await removeOfflineAudio(makeSurahAudioId(reciterId, activeSurah.number));
    setSurahAudioSavedBytes(null);
  };

  const playFullSurahFromOffline = async () => {
    if (!activeSurah) return;
    const id = makeSurahAudioId(reciterId, activeSurah.number);
    const localUrl = await getOfflineAudioObjectUrl(id);
    if (!localUrl) return false;

    if (audioRef.current) audioRef.current.pause();
    cleanupObjectUrl();
    objectUrlRef.current = localUrl;

    const audio = audioRef.current ?? new Audio();
    audioRef.current = audio;
    audio.src = localUrl;
    audio.playbackRate = playbackRate;
    setPlayingIdx(null);
    setPlayingFullSurahOffline(true);
    setAudioError(null);

    try {
      await audio.play();
      setIsPlaying(true);
      return true;
    } catch {
      setIsPlaying(false);
      return false;
    }
  };

  const playAyahAtIndex = (index: number, customReciterId?: string) => {
    if (!ayahs[index]) return;
    const rid = customReciterId ?? reciterId;
    const ayah = ayahs[index];
    const url = getAyahStreamUrl(rid, ayah.number);
    cleanupObjectUrl();
    setPlayingFullSurahOffline(false);
    setAudioError(null);
    setPlayingIdx(index);

    if (!audioRef.current) {
      audioRef.current = new Audio();
    }
    const audio = audioRef.current;
    audio.src = url;
    audio.playbackRate = playbackRate;
    audio
      .play()
      .then(() => {
        setIsPlaying(true);
        handleSaveProgressAyah(ayah.numberInSurah);
        ayahRefs.current[ayah.numberInSurah]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      })
      .catch(() => {
        setAudioError(
          isAr
            ? 'البث الصوتي غير متاح بدون إنترنت. حمّل السورة الكاملة للاستماع دون اتصال.'
            : 'Online ayah stream unavailable offline. Download the full Surah audio to listen offline.'
        );
        setIsPlaying(false);
      });
  };

  const repeatRef = useRef(repeatAyah);
  const playingIdxRef = useRef(playingIdx);
  const ayahsRef = useRef(ayahs);
  const reciterRef = useRef(reciterId);
  const fullOfflineRef = useRef(playingFullSurahOffline);
  repeatRef.current = repeatAyah;
  playingIdxRef.current = playingIdx;
  ayahsRef.current = ayahs;
  reciterRef.current = reciterId;
  fullOfflineRef.current = playingFullSurahOffline;

  useEffect(() => {
    const audio = audioRef.current ?? new Audio();
    audioRef.current = audio;

    const handleEnded = () => {
      if (fullOfflineRef.current) {
        if (repeatRef.current) {
          audio.currentTime = 0;
          audio.play().catch(() => {});
        } else {
          setIsPlaying(false);
        }
        return;
      }
      const idx = playingIdxRef.current;
      if (idx === null) return;
      if (repeatRef.current) {
        audio.currentTime = 0;
        audio.play().catch(() => {});
        return;
      }
      if (idx + 1 < ayahsRef.current.length) {
        playAyahAtIndex(idx + 1, reciterRef.current);
      } else {
        setIsPlaying(false);
        setPlayingIdx(null);
      }
    };

    const handleTime = () => {
      setAudioCurrentTime(audio.currentTime || 0);
      setAudioDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
    };

    const handleError = () => {
      setAudioError(
        isAr
          ? 'تعذر تشغيل التلاوة. تحقق من الاتصال أو حمّل السورة للاستماع بدون إنترنت.'
          : 'Could not play recitation. Check connection or download this Surah for offline playback.'
      );
      setIsPlaying(false);
    };

    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('timeupdate', handleTime);
    audio.addEventListener('loadedmetadata', handleTime);
    audio.addEventListener('error', handleError);
    return () => {
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('timeupdate', handleTime);
      audio.removeEventListener('loadedmetadata', handleTime);
      audio.removeEventListener('error', handleError);
    };
  }, [isAr]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (audioRef.current) audioRef.current.pause();
      cleanupObjectUrl();
    };
  }, []);

  const togglePlayPause = async () => {
    if (ayahs.length === 0) return;
    const audio = audioRef.current;
    if (isPlaying && audio) {
      audio.pause();
      setIsPlaying(false);
      return;
    }
    if ((playingIdx !== null || playingFullSurahOffline) && audio && audio.src) {
      audio.play().then(() => setIsPlaying(true)).catch(() => {});
      return;
    }
    // Prefer locally downloaded full-Surah MP3 whenever available (offline-first!)
    if (surahAudioSavedBytes !== null) {
      const ok = await playFullSurahFromOffline();
      if (ok) return;
    }
    playAyahAtIndex(0);
  };

  const handleReciterChange = (newId: string) => {
    setReciterId(newId);
    if (playingFullSurahOffline) {
      stopAudio();
    } else if (playingIdx !== null && isPlaying) {
      playAyahAtIndex(playingIdx, newId);
    }
  };

  const filteredSurahs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return surahs.filter((s) => {
      if (revFilter !== 'all' && s.revelationType !== revFilter) return false;
      if (!q) return true;
      return (
        s.searchText.includes(q) ||
        s.name.includes(q) ||
        s.englishName.toLowerCase().includes(q) ||
        String(s.number) === q
      );
    });
  }, [surahs, search, revFilter]);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore
    }
  };

  const formatAudioTime = (sec: number) => {
    if (!Number.isFinite(sec) || sec <= 0) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const activeReciter = RECITER_CATALOG.find((r) => r.id === reciterId) ?? RECITER_CATALOG[0];

  // Saved / curated view
  if (mode === 'saved') {
    const savedList = QURAN_REFLECTIONS.filter((v) => bookmarkedVerses.includes(v.id));
    const displayBookmarks = bookmarkedVerses.filter((b) => b.startsWith('ayah:'));
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setMode('mushaf')}
            className="min-h-[38px] rounded-xl bg-[#EDF2EF] px-4 text-xs font-semibold text-[#506159] dark:bg-[#142720] dark:text-[#93A79E]"
          >
            {isAr ? 'المصحف الكامل (114 سورة)' : 'Full Quran (114 Surahs)'}
          </button>
          <button
            type="button"
            onClick={() => setMode('saved')}
            className="min-h-[38px] rounded-xl bg-[#064E3B] px-4 text-xs font-semibold text-white dark:bg-[#059669]"
          >
            {isAr ? 'الآيات المحفوظة' : 'Saved Verses'} ({formatNumber(savedList.length + displayBookmarks.length)})
          </button>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {savedList.map((v) => (
            <article key={v.id} className="rounded-2xl border border-[#DAE3DE] bg-white p-6 dark:border-[#1E352C] dark:bg-[#0D1B16]">
              <p className="text-xs text-[#506159] dark:text-[#93A79E]">
                {isAr ? v.surahAr : v.surahEn} · {v.reference}
              </p>
              <p className="font-quran mt-4 text-right text-2xl text-[#064E3B] dark:text-[#ECF3F0]" dir="rtl">
                {v.arabic}
              </p>
              <p className="mt-3 text-sm leading-relaxed text-[#506159] dark:text-[#93A79E]">
                {isAr ? v.meaningAr : v.meaningEn}
              </p>
              <button
                type="button"
                onClick={() => onToggleBookmark(v.id)}
                className="mt-4 inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#EDF2EF] px-3.5 text-xs font-semibold text-[#064E3B] dark:bg-[#142720] dark:text-[#34D399]"
              >
                <Bookmark className="h-3.5 w-3.5" fill="currentColor" />
                <span>{isAr ? 'إزالة من المحفوظات' : 'Remove Bookmark'}</span>
              </button>
            </article>
          ))}
          {displayBookmarks.length > 0 && (
            <div className="col-span-full rounded-2xl border border-[#DAE3DE] bg-white p-5 dark:border-[#1E352C] dark:bg-[#0D1B16]">
              <h3 className="text-sm font-bold text-[#111E19] dark:text-[#ECF3F0]">
                {isAr ? 'علامات الآيات المحفوظة من المصحف' : 'Bookmarked Quran Ayahs'}
              </h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {displayBookmarks.map((b) => {
                  const [, sNum, aNum] = b.split(':');
                  const s = surahs.find((x) => x.number === Number(sNum));
                  return (
                    <button
                      key={b}
                      type="button"
                      onClick={() => {
                        setMode('mushaf');
                        if (s) void openSurah(s, Number(aNum));
                      }}
                      className="min-h-[38px] rounded-xl border border-[#DAE3DE] px-3.5 text-xs font-semibold text-[#064E3B] hover:bg-[#EDF2EF] dark:border-[#1E352C] dark:text-[#34D399]"
                    >
                      {s ? (isAr ? s.name : s.englishName) : `${isAr ? 'سورة' : 'Surah'} ${sNum}`} · {isAr ? 'آية' : 'Ayah'} {formatNumber(Number(aNum))}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {savedList.length === 0 && displayBookmarks.length === 0 && (
            <p className="col-span-full py-10 text-center text-sm text-[#506159] dark:text-[#93A79E]">
              {isAr ? 'لا توجد آيات محفوظة بعد.' : 'No saved verses yet.'}
            </p>
          )}
        </div>
      </div>
    );
  }

  // Active Surah Reader + Offline Audio Player
  if (activeSurah) {
    const BackIcon = isRTL ? ChevronRight : ChevronLeft;
    const currentIdxInList = surahs.findIndex((s) => s.number === activeSurah.number);
    const prevSurah = currentIdxInList > 0 ? surahs[currentIdxInList - 1] : null;
    const nextSurah = currentIdxInList >= 0 && currentIdxInList < surahs.length - 1 ? surahs[currentIdxInList + 1] : null;

    return (
      <div className="space-y-5">
        {/* Reader Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DAE3DE] bg-white p-4 sm:p-5 dark:border-[#1E352C] dark:bg-[#0D1B16]">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                stopAudio();
                setActiveSurah(null);
              }}
              className="inline-flex min-h-[42px] items-center gap-1 rounded-xl border border-[#DAE3DE] px-3 text-xs font-semibold text-[#111E19] hover:bg-[#EDF2EF] dark:border-[#1E352C] dark:text-[#ECF3F0] dark:hover:bg-[#142720]"
            >
              <BackIcon className="h-4 w-4" />
              <span>{isAr ? 'السور' : 'Surahs'}</span>
            </button>
            <div>
              <h2 className="font-quran text-xl font-bold text-[#064E3B] dark:text-[#34D399]">
                {activeSurah.name}
              </h2>
              <p className="text-xs text-[#506159] dark:text-[#93A79E] tabular-nums">
                {activeSurah.englishName} · {formatNumber(activeSurah.numberOfAyahs)} {isAr ? 'آية' : 'ayahs'} ·{' '}
                {activeSurah.revelationType === 'Meccan'
                  ? isAr ? 'مكية' : 'Meccan'
                  : isAr ? 'مدنية' : 'Medinan'}
                {' · '}
                {isAr ? 'متاح بدون إنترنت' : 'Offline Ready'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasEnTranslationPack ? (
              <button
                type="button"
                onClick={() => setShowTranslation((v) => !v)}
                className="min-h-[38px] rounded-xl bg-[#EDF2EF] px-3 text-xs font-semibold text-[#064E3B] dark:bg-[#142720] dark:text-[#34D399]"
              >
                {showTranslation ? (isAr ? 'إخفاء الترجمة' : 'Hide EN') : isAr ? 'إظهار الترجمة' : 'Show EN'}
              </button>
            ) : (
              <button
                type="button"
                disabled={downloadingTranslation}
                onClick={() => void handleDownloadEnTranslation()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#EDF2EF] px-3 text-xs font-semibold text-[#064E3B] disabled:opacity-60 dark:bg-[#142720] dark:text-[#34D399]"
              >
                {downloadingTranslation ? <Loader2 className="h-3 w-3 animate-spin" /> : <Download className="h-3 w-3" />}
                <span>{isAr ? 'تحميل الترجمة EN' : 'Download EN'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setFontScale((s) => Math.max(20, s - 2))}
              className="min-h-[38px] min-w-[38px] rounded-xl border border-[#DAE3DE] text-xs font-bold dark:border-[#1E352C]"
            >
              A-
            </button>
            <button
              type="button"
              onClick={() => setFontScale((s) => Math.min(40, s + 2))}
              className="min-h-[38px] min-w-[38px] rounded-xl border border-[#DAE3DE] text-xs font-bold dark:border-[#1E352C]"
            >
              A+
            </button>
          </div>
        </div>

        {/* Great Reciters Audio Bar + Per-Surah Offline Download */}
        <section className="rounded-2xl border border-[#064E3B]/20 bg-[#064E3B] p-4 text-white sm:p-5 dark:border-[#1E352C] dark:bg-[#0B2C22]">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-1 flex-wrap items-center gap-3">
              <Volume2 className="h-5 w-5 shrink-0 text-[#D4AE5F]" />
              <div className="min-w-[200px] flex-1">
                <label className="block text-[11px] text-emerald-100/75">
                  {isAr ? 'اختر صوت الشيخ القارئ' : 'Select Reciter'}
                </label>
                <select
                  value={reciterId}
                  onChange={(e) => handleReciterChange(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded-xl bg-white/10 px-3 text-sm font-semibold text-white focus:outline-none"
                >
                  {RECITER_CATALOG.map((r) => (
                    <option key={r.id} value={r.id} className="bg-[#064E3B] text-white">
                      {isAr ? `${r.nameAr} (${r.styleAr})` : `${r.nameEn} (${r.styleEn})`}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!playingFullSurahOffline && (
                <button
                  type="button"
                  onClick={() => playAyahAtIndex(Math.max(0, (playingIdx ?? 0) - 1))}
                  aria-label="Previous Ayah"
                  className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl bg-white/10 hover:bg-white/20"
                >
                  <SkipBack className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => void togglePlayPause()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-white px-5 text-sm font-bold text-[#064E3B] transition-colors hover:bg-emerald-50"
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                <span>
                  {isPlaying
                    ? isAr ? 'إيقاف مؤقت' : 'Pause'
                    : surahAudioSavedBytes !== null
                      ? isAr ? 'تشغيل بدون إنترنت' : 'Play Offline'
                      : isAr ? 'تشغيل السورة' : 'Play Surah'}
                </span>
              </button>
              {!playingFullSurahOffline && (
                <button
                  type="button"
                  onClick={() => playAyahAtIndex(Math.min(ayahs.length - 1, (playingIdx ?? -1) + 1))}
                  aria-label="Next Ayah"
                  className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl bg-white/10 hover:bg-white/20"
                >
                  <SkipForward className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setRepeatAyah((r) => !r)}
                aria-label="Repeat"
                className={`flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl transition-colors ${
                  repeatAyah ? 'bg-[#D4AE5F] text-[#064E3B]' : 'bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                <Repeat className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setPlaybackRate((r) => (r === 1 ? 1.25 : r === 1.25 ? 0.75 : 1))}
                className="min-h-[42px] rounded-xl bg-white/10 px-3 text-xs font-bold tabular-nums hover:bg-white/20"
              >
                {playbackRate}x
              </button>

              {/* Download / Delete Surah Audio for Offline Playback */}
              {surahAudioSavedBytes !== null ? (
                <button
                  type="button"
                  onClick={() => void handleDeleteSurahAudio()}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-white/15 px-3 text-xs font-semibold hover:bg-white/25"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{formatBytes(surahAudioSavedBytes)}</span>
                </button>
              ) : downloadingSurahAudio ? (
                <button
                  type="button"
                  onClick={() => abortRef.current?.abort()}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-white/20 px-3 text-xs font-semibold tabular-nums"
                >
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>{downloadPct !== null ? `${downloadPct}%` : '...'}</span>
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleDownloadSurahAudio()}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#D4AE5F] px-3.5 text-xs font-bold text-[#064E3B] hover:bg-[#e0bf75]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{isAr ? 'تحميل MP3' : 'Save Offline'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Seek Bar for Full Surah Offline Playback */}
          {playingFullSurahOffline && audioDuration > 0 && (
            <div className="mt-3 flex items-center gap-3 text-[11px] text-emerald-100 tabular-nums" dir="ltr">
              <span>{formatAudioTime(audioCurrentTime)}</span>
              <input
                type="range"
                min={0}
                max={audioDuration}
                value={audioCurrentTime}
                onChange={(e) => {
                  if (audioRef.current) audioRef.current.currentTime = Number(e.target.value);
                }}
                className="flex-1 accent-[#D4AE5F]"
              />
              <span>{formatAudioTime(audioDuration)}</span>
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-100/80 tabular-nums">
            <span>
              {playingFullSurahOffline
                ? `${isAr ? 'تشغيل محلي بدون إنترنت' : 'Playing offline'} · ${isAr ? activeReciter.nameAr : activeReciter.nameEn}`
                : playingIdx !== null && ayahs[playingIdx]
                  ? `${isAr ? 'الآية الحالية:' : 'Playing Ayah'} ${formatNumber(ayahs[playingIdx].numberInSurah)} / ${formatNumber(ayahs.length)} · ${isAr ? activeReciter.nameAr : activeReciter.nameEn}`
                  : isAr
                    ? 'اضغط على أي آية للاستماع أو حمّل السورة الكاملة للاستماع دون إنترنت'
                    : 'Tap any ayah to stream or save this Surah offline as MP3'}
            </span>
            {audioError && <span className="text-amber-200">{audioError}</span>}
          </div>
        </section>

        {/* Bismillah header (except Surah 9 At-Tawbah and Surah 1 where it's Ayah 1) */}
        {activeSurah.number !== 9 && activeSurah.number !== 1 && (
          <div className="rounded-2xl border border-[#DAE3DE] bg-white py-5 text-center dark:border-[#1E352C] dark:bg-[#0D1B16]">
            <p className="font-quran text-2xl text-[#064E3B] dark:text-[#ECF3F0]" dir="rtl">
              بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
            </p>
          </div>
        )}

        {/* Ayahs List */}
        {ayahLoading ? (
          <div className="space-y-3 rounded-2xl border border-[#DAE3DE] bg-white p-8 text-center dark:border-[#1E352C] dark:bg-[#0D1B16]">
            <p className="text-sm text-[#506159] dark:text-[#93A79E]">
              {isAr ? 'جاري فتح السورة من قاعدة البيانات المحلية...' : 'Loading Surah from local database...'}
            </p>
          </div>
        ) : ayahError ? (
          <div className="rounded-2xl border border-[#DAE3DE] bg-white p-8 text-center dark:border-[#1E352C] dark:bg-[#0D1B16]">
            <p className="text-sm text-rose-600 dark:text-rose-400">{ayahError}</p>
          </div>
        ) : (
          <div className="divide-y divide-[#EDF2EF] rounded-2xl border border-[#DAE3DE] bg-white dark:divide-[#1E352C] dark:border-[#1E352C] dark:bg-[#0D1B16]">
            {ayahs.map((ayah, idx) => {
              const isCurrent = playingIdx === idx;
              const bmKey = `ayah:${activeSurah.number}:${ayah.numberInSurah}`;
              const bookmarked = bookmarkedVerses.includes(bmKey);
              const isLastRead =
                lastRead?.surahNumber === activeSurah.number && lastRead?.ayahNumber === ayah.numberInSurah;
              const trText = translationMap.get(ayah.numberInSurah);

              return (
                <div
                  key={ayah.number}
                  ref={(el) => {
                    ayahRefs.current[ayah.numberInSurah] = el;
                  }}
                  className={`p-5 transition-colors sm:p-6 ${
                    isCurrent ? 'bg-[#EDF2EF]/80 dark:bg-[#142720]' : ''
                  }`}
                >
                  <p
                    className="font-quran text-right leading-[2.25] text-[#111E19] dark:text-[#ECF3F0]"
                    style={{ fontSize: `${fontScale}px` }}
                    dir="rtl"
                  >
                    {ayah.text}{' '}
                    <span className="mx-1 inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#064E3B]/30 align-middle font-display text-xs font-bold text-[#064E3B] tabular-nums dark:border-[#34D399]/40 dark:text-[#34D399]">
                      {formatNumber(ayah.numberInSurah)}
                    </span>
                  </p>

                  {showTranslation && trText && (
                    <p className="mt-3 text-sm leading-relaxed text-[#506159] dark:text-[#93A79E]">
                      {trText}
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-[#506159] dark:text-[#93A79E] tabular-nums">
                      {isAr ? 'جزء' : 'Juz'} {formatNumber(ayah.juz)} · {isAr ? 'صفحة' : 'Page'} {formatNumber(ayah.page)}
                      {isLastRead && (
                        <>
                          <span className="mx-1.5 opacity-40" aria-hidden="true">·</span>
                          <span className="font-semibold text-[#059669] dark:text-[#34D399]">
                            {isAr ? 'موضع القراءة' : 'Last read'}
                          </span>
                        </>
                      )}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => playAyahAtIndex(idx)}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#EDF2EF] px-3 text-xs font-semibold text-[#064E3B] hover:bg-[#DAE3DE] dark:bg-[#142720] dark:text-[#34D399]"
                      >
                        {isCurrent && isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                        <span>{isAr ? 'استماع' : 'Listen'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onToggleBookmark(bmKey);
                          handleSaveProgressAyah(ayah.numberInSurah);
                        }}
                        aria-label="Bookmark"
                        className={`flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border transition-colors ${
                          bookmarked
                            ? 'border-[#059669] bg-[#EDF2EF] text-[#059669] dark:bg-[#142720] dark:text-[#34D399]'
                            : 'border-[#DAE3DE] text-[#506159] dark:border-[#1E352C] dark:text-[#93A79E]'
                        }`}
                      >
                        <Bookmark className="h-3.5 w-3.5" fill={bookmarked ? 'currentColor' : 'none'} />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(bmKey, `${ayah.text} (${activeSurah.name} ${ayah.numberInSurah})`)
                        }
                        aria-label="Copy"
                        className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-[#DAE3DE] text-[#506159] dark:border-[#1E352C] dark:text-[#93A79E]"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      {copiedId === bmKey && (
                        <span className="text-[11px] font-medium text-[#059669]">{isAr ? 'تم النسخ' : 'Copied'}</span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Prev / Next Surah Footer */}
        <div className="flex items-center justify-between gap-3 pt-2">
          {prevSurah ? (
            <button
              type="button"
              onClick={() => void openSurah(prevSurah)}
              className="min-h-[44px] rounded-xl border border-[#DAE3DE] bg-white px-4 text-xs font-semibold text-[#111E19] hover:bg-[#EDF2EF] dark:border-[#1E352C] dark:bg-[#0D1B16] dark:text-[#ECF3F0]"
            >
              {isAr ? `السورة السابقة: ${prevSurah.name}` : `Previous: ${prevSurah.englishName}`}
            </button>
          ) : (
            <span />
          )}
          {nextSurah && (
            <button
              type="button"
              onClick={() => void openSurah(nextSurah)}
              className="min-h-[44px] rounded-xl bg-[#064E3B] px-4 text-xs font-semibold text-white hover:bg-[#059669] dark:bg-[#059669]"
            >
              {isAr ? `السورة التالية: ${nextSurah.name}` : `Next: ${nextSurah.englishName}`}
            </button>
          )}
        </div>
      </div>
    );
  }

  // Surah Index View (All 114 Surahs bundled offline + instant Ayah search)
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setMode('mushaf')}
            className="min-h-[38px] rounded-xl bg-[#064E3B] px-4 text-xs font-semibold text-white dark:bg-[#059669]"
          >
            {isAr ? 'المصحف الكامل (114 سورة)' : 'Full Quran (114 Surahs)'}
          </button>
          <button
            type="button"
            onClick={() => setMode('saved')}
            className="min-h-[38px] rounded-xl bg-[#EDF2EF] px-4 text-xs font-semibold text-[#506159] dark:bg-[#142720] dark:text-[#93A79E]"
          >
            {isAr ? 'الآيات المحفوظة' : 'Saved Verses'} ({formatNumber(bookmarkedVerses.length)})
          </button>
        </div>

        {lastRead && (
          <button
            type="button"
            onClick={() => {
              const found = surahs.find((s) => s.number === lastRead.surahNumber);
              if (found) void openSurah(found, lastRead.ayahNumber);
            }}
            className="min-h-[38px] rounded-xl border border-[#DAE3DE] bg-white px-4 text-xs font-semibold text-[#064E3B] hover:bg-[#EDF2EF] dark:border-[#1E352C] dark:bg-[#0D1B16] dark:text-[#34D399]"
          >
            {isAr
              ? `متابعة: ${lastRead.surahNameAr} (آية ${formatNumber(lastRead.ayahNumber)})`
              : `Resume: ${lastRead.surahNameEn} (${formatNumber(lastRead.ayahNumber)})`}
          </button>
        )}
      </div>

      {/* Offline Search (Surahs & All 6,236 Ayahs) + Reciter + Filter */}
      <div className="grid gap-3 md:grid-cols-12">
        <div className="relative md:col-span-5">
          <Search className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-[#506159] dark:text-[#93A79E]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              isAr
                ? 'ابحث باسم السورة أو نص أي آية (بدون تشكيل)...'
                : 'Search Surah names or any Quran verse offline...'
            }
            className="min-h-[44px] w-full rounded-xl border border-[#DAE3DE] bg-white ps-10 pe-4 text-sm text-[#111E19] focus:border-[#059669] focus:outline-none dark:border-[#1E352C] dark:bg-[#0D1B16] dark:text-[#ECF3F0]"
          />
        </div>

        <div className="md:col-span-4">
          <select
            value={reciterId}
            onChange={(e) => setReciterId(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-[#DAE3DE] bg-white px-3 text-sm text-[#111E19] focus:border-[#059669] focus:outline-none dark:border-[#1E352C] dark:bg-[#0D1B16] dark:text-[#ECF3F0]"
          >
            {RECITER_CATALOG.map((r) => (
              <option key={r.id} value={r.id}>
                {isAr ? `الشيخ ${r.nameAr}` : r.nameEn}
              </option>
            ))}
          </select>
        </div>

        <div className="inline-flex rounded-xl bg-[#EDF2EF] p-1 md:col-span-3 dark:bg-[#142720]">
          {(['all', 'Meccan', 'Medinan'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setRevFilter(f)}
              className={`min-h-[36px] flex-1 rounded-lg px-2 text-xs font-semibold transition-colors ${
                revFilter === f
                  ? 'bg-white text-[#064E3B] shadow-xs dark:bg-[#0D1B16] dark:text-[#34D399]'
                  : 'text-[#506159] dark:text-[#93A79E]'
              }`}
            >
              {f === 'all' ? (isAr ? 'الكل' : 'All') : f === 'Meccan' ? (isAr ? 'مكية' : 'Meccan') : isAr ? 'مدنية' : 'Medinan'}
            </button>
          ))}
        </div>
      </div>

      {/* Instant Local Full-Text Ayah Search Matches */}
      {search.trim().length >= 2 && (searchingAyahs || ayahMatches.length > 0) && (
        <section className="rounded-2xl border border-[#DAE3DE] bg-white p-5 dark:border-[#1E352C] dark:bg-[#0D1B16]">
          <p className="text-xs font-semibold text-[#506159] tabular-nums dark:text-[#93A79E]">
            {searchingAyahs
              ? isAr ? 'جاري البحث المحلي في جميع الآيات...' : 'Searching all 6,236 ayahs offline...'
              : `${isAr ? 'نتائج البحث في الآيات:' : 'Matching Ayahs:'} ${formatNumber(ayahMatches.length)}`}
          </p>
          {ayahMatches.length > 0 && (
            <div className="mt-3 divide-y divide-[#EDF2EF] dark:divide-[#1E352C]">
              {ayahMatches.slice(0, 12).map((m) => (
                <button
                  key={m.number}
                  type="button"
                  onClick={() => {
                    const s = surahs.find((x) => x.number === m.surahNumber);
                    if (s) void openSurah(s, m.numberInSurah);
                  }}
                  className="block w-full py-3 text-start hover:opacity-80"
                >
                  <p className="text-[11px] font-semibold text-[#059669] tabular-nums dark:text-[#34D399]">
                    {isAr ? m.surahNameAr : m.surahNameEn} · {isAr ? 'آية' : 'Ayah'} {formatNumber(m.numberInSurah)}
                  </p>
                  <p className="font-quran mt-1 line-clamp-2 text-right text-lg text-[#111E19] dark:text-[#ECF3F0]" dir="rtl">
                    {m.text}
                  </p>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Surah Grid */}
      {surahLoading && surahs.length === 0 ? (
        <div className="rounded-2xl border border-[#DAE3DE] bg-white p-10 text-center text-sm text-[#506159] dark:border-[#1E352C] dark:bg-[#0D1B16] dark:text-[#93A79E]">
          {isAr ? 'جاري تجهيز المصحف الكامل (114 سورة) للعمل بدون إنترنت...' : 'Preparing all 114 Surahs for offline reading...'}
        </div>
      ) : surahError && surahs.length === 0 ? (
        <div className="rounded-2xl border border-[#DAE3DE] bg-white p-8 text-center dark:border-[#1E352C] dark:bg-[#0D1B16]">
          <p className="text-sm text-rose-600 dark:text-rose-400">{surahError}</p>
          <button
            type="button"
            onClick={() => void loadInitialOfflineData()}
            className="mt-4 min-h-[42px] rounded-xl bg-[#064E3B] px-5 text-xs font-semibold text-white"
          >
            {isAr ? 'إعادة المحاولة' : 'Retry'}
          </button>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filteredSurahs.map((s) => (
            <button
              key={s.number}
              type="button"
              onClick={() => void openSurah(s)}
              className="flex min-h-[72px] items-center justify-between gap-3 rounded-2xl border border-[#DAE3DE] bg-white p-4 text-start transition-colors hover:border-[#059669]/60 hover:bg-[#EDF2EF]/40 dark:border-[#1E352C] dark:bg-[#0D1B16] dark:hover:bg-[#142720]"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EDF2EF] font-display text-sm font-bold text-[#064E3B] tabular-nums dark:bg-[#142720] dark:text-[#34D399]">
                  {formatNumber(s.number)}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-bold text-[#111E19] dark:text-[#ECF3F0]">
                    {isAr ? s.name : s.englishName}
                  </p>
                  <p className="truncate text-xs text-[#506159] tabular-nums dark:text-[#93A79E]">
                    {s.revelationType === 'Meccan' ? (isAr ? 'مكية' : 'Meccan') : isAr ? 'مدنية' : 'Medinan'} ·{' '}
                    {formatNumber(s.numberOfAyahs)} {isAr ? 'آية' : 'ayahs'}
                  </p>
                </div>
              </div>
              <span className="font-quran shrink-0 text-lg text-[#064E3B] dark:text-[#34D399]" dir="rtl">
                {s.name.replace(/^سُورَةُ\s*/, '')}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
