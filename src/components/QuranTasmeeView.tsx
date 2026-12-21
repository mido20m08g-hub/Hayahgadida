import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Eye,
  EyeOff,
  HelpCircle,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { ensureOfflineSeeded } from '../offline/seed';
import { getQuranAyahsBySurah, getQuranSurahs } from '../offline/db';
import type { QuranAyahRecord, QuranSurahRecord } from '../offline/types';
import {
  doesSpokenMatchQuranWord,
  normalizeQuranWord,
  playMistakeAlertSound,
  playSuccessChimeSound,
  stripLeadingBasmalahIfNeeded,
  tokenizeArabicWords,
} from '../utils/quranTasmee';

type WordStatus = 'pending' | 'correct' | 'mistake' | 'hint';

interface TasmeeWord {
  index: number;
  ayahNumber: number;
  text: string;
  status: WordStatus;
}

interface SpeechRecognitionResultItem {
  readonly isFinal: boolean;
  readonly [index: number]: { readonly transcript: string; readonly confidence: number };
}

interface SpeechRecognitionEventLike {
  readonly resultIndex: number;
  readonly results: ArrayLike<SpeechRecognitionResultItem>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const QuranTasmeeView: React.FC = () => {
  const { lang, formatNumber } = useI18n();
  const isAr = lang === 'ar';

  const [surahs, setSurahs] = useState<QuranSurahRecord[]>([]);
  const [selectedSurah, setSelectedSurah] = useState<number>(1);
  const [ayahs, setAyahs] = useState<QuranAyahRecord[]>([]);
  const [fromAyah, setFromAyah] = useState<number>(1);
  const [toAyah, setToAyah] = useState<number>(7);
  const [loading, setLoading] = useState(true);

  // Recitation session state
  const [words, setWords] = useState<TasmeeWord[]>([]);
  const [cursor, setCursor] = useState<number>(0);
  const [mistakes, setMistakes] = useState<number>(0);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [hideText, setHideText] = useState(true);
  const [speechLang, setSpeechLang] = useState<'ar-SA' | 'ar-EG' | 'ar-AE'>('ar-SA');

  const [listening, setListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [lastSpoken, setLastSpoken] = useState('');
  const [lastMistake, setLastMistake] = useState<{
    heard: string;
    expected: string;
    ayahNumber: number;
  } | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const listeningRef = useRef(false);
  const completedRef = useRef(false);
  const wordsRef = useRef<TasmeeWord[]>([]);
  const cursorRef = useRef(0);
  const soundEnabledRef = useRef(soundEnabled);
  const processedResultCountRef = useRef(0);

  wordsRef.current = words;
  cursorRef.current = cursor;
  soundEnabledRef.current = soundEnabled;
  completedRef.current = completed;

  const speechSupported = useMemo(() => getSpeechRecognitionCtor() !== null, []);

  // Load 114 Surahs from offline IndexedDB
  useEffect(() => {
    let active = true;
    ensureOfflineSeeded()
      .then(() => getQuranSurahs())
      .then((list) => {
        if (!active) return;
        setSurahs(list);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Load Ayahs when Surah changes
  useEffect(() => {
    let active = true;
    setLoading(true);
    ensureOfflineSeeded()
      .then(() => getQuranAyahsBySurah(selectedSurah))
      .then((list) => {
        if (!active) return;
        setAyahs(list);
        setFromAyah(1);
        setToAyah(Math.min(list.length, selectedSurah === 1 ? list.length : 10));
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedSurah]);

  // Stop speech recognition cleanly
  const stopRecognition = useCallback(() => {
    listeningRef.current = false;
    setListening(false);
    setInterimTranscript('');
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // ignore stop errors
      }
      recognitionRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopRecognition();
    };
  }, [stopRecognition]);

  // Build expected word list whenever Surah or Ayah range changes
  const resetSession = useCallback(
    (sourceAyahs = ayahs, start = fromAyah, end = toAyah) => {
      stopRecognition();
      const safeStart = Math.max(1, Math.min(start, sourceAyahs.length || 1));
      const safeEnd = Math.max(safeStart, Math.min(end, sourceAyahs.length || safeStart));
      const built: TasmeeWord[] = [];
      for (const ayah of sourceAyahs) {
        if (ayah.numberInSurah < safeStart || ayah.numberInSurah > safeEnd) continue;
        const cleanText = stripLeadingBasmalahIfNeeded(
          selectedSurah,
          ayah.numberInSurah,
          ayah.text
        );
        const tokens = tokenizeArabicWords(cleanText);
        for (const tok of tokens) {
          built.push({
            index: built.length,
            ayahNumber: ayah.numberInSurah,
            text: tok,
            status: 'pending',
          });
        }
      }
      setWords(built);
      setCursor(0);
      setMistakes(0);
      setLastMistake(null);
      setLastSpoken('');
      setMicError(null);
      setCompleted(false);
      processedResultCountRef.current = 0;
    },
    [ayahs, fromAyah, toAyah, selectedSurah, stopRecognition]
  );

  useEffect(() => {
    if (ayahs.length > 0) {
      resetSession(ayahs, fromAyah, toAyah);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ayahs, fromAyah, toAyah]);

  const triggerMistakeAlert = useCallback((heard: string, expected: TasmeeWord) => {
    if (soundEnabledRef.current) {
      playMistakeAlertSound();
    }
    setMistakes((m) => m + 1);
    setLastMistake({ heard, expected: expected.text, ayahNumber: expected.ayahNumber });
    setWords((prev) =>
      prev.map((w, idx) => (idx === expected.index && w.status === 'pending' ? { ...w, status: 'mistake' } : w))
    );
  }, []);

  const processSpokenTokens = useCallback(
    (rawTranscript: string) => {
      const tokens = tokenizeArabicWords(rawTranscript);
      if (tokens.length === 0) return;

      const curWords = [...wordsRef.current];
      let idx = cursorRef.current;

      if (idx >= curWords.length) return;

      // Allow reciter to say Basmalah at the start of any Surah (except Fatihah/Tawbah) without penalty
      let tIdx = 0;
      if (idx === 0 && selectedSurah !== 1 && selectedSurah !== 9 && tokens.length >= 4) {
        const prefix = tokens.slice(0, 4).map(normalizeQuranWord).join(' ');
        if (prefix.startsWith('بسم الله') && prefix.includes('الرحيم')) {
          tIdx = 4;
        }
      }

      let updatedWords = false;
      while (tIdx < tokens.length && idx < curWords.length) {
        const spoken = tokens[tIdx];
        const expected = curWords[idx];

        // 1. Direct match
        if (doesSpokenMatchQuranWord(spoken, expected.text)) {
          curWords[idx] = { ...expected, status: 'correct' };
          idx += 1;
          tIdx += 1;
          updatedWords = true;
          setLastMistake(null);
          continue;
        }

        // 2. Skip harmless duplicated previous word from SpeechRecognition segmentation
        if (idx > 0 && doesSpokenMatchQuranWord(spoken, curWords[idx - 1].text)) {
          tIdx += 1;
          continue;
        }

        // 3. Lookahead 1 word (user skipped a word or recognizer dropped a short connector)
        if (idx + 1 < curWords.length && doesSpokenMatchQuranWord(spoken, curWords[idx + 1].text)) {
          triggerMistakeAlert(spoken, expected);
          curWords[idx] = { ...expected, status: 'mistake' };
          curWords[idx + 1] = { ...curWords[idx + 1], status: 'correct' };
          idx += 2;
          tIdx += 1;
          updatedWords = true;
          continue;
        }

        // 4. Genuine mistake on the expected word!
        triggerMistakeAlert(spoken, expected);
        curWords[idx] = { ...expected, status: 'mistake' };
        updatedWords = true;
        // Advance past this spoken token so we stay on the expected word for retry
        tIdx += 1;
      }

      if (updatedWords) {
        setWords(curWords);
        setCursor(idx);
        if (idx >= curWords.length && curWords.length > 0) {
          setCompleted(true);
          completedRef.current = true;
          stopRecognition();
          if (soundEnabledRef.current) {
            playSuccessChimeSound();
          }
        }
      }
    },
    [selectedSurah, triggerMistakeAlert, stopRecognition]
  );

  const startRecognition = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setMicError(
        isAr
          ? 'هذا المتصفح لا يدعم التعرف على الصوت. يُنصح باستخدام Chrome أو Edge أو Safari، أو يمكنك استخدام وضع الاختبار اليدوي بالأسفل.'
          : 'Speech recognition is not supported in this browser. Use Chrome, Edge, or Safari, or try the manual self-check controls below.'
      );
      return;
    }

    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setMicError(
        isAr
          ? 'يتطلب تشغيل الميكروفون اتصالاً آمناً (HTTPS).'
          : 'Microphone access requires a secure HTTPS connection.'
      );
      return;
    }

    if (completedRef.current || cursorRef.current >= wordsRef.current.length) {
      resetSession();
    }

    setMicError(null);
    processedResultCountRef.current = 0;

    const launch = () => {
      try {
        const rec = new Ctor();
        rec.lang = speechLang;
        rec.continuous = true;
        rec.interimResults = true;
        rec.maxAlternatives = 1;

        rec.onstart = () => {
          listeningRef.current = true;
          setListening(true);
          processedResultCountRef.current = 0;
        };

        rec.onresult = (event) => {
          let interim = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const res = event.results[i];
            const transcript = res[0]?.transcript ?? '';
            if (res.isFinal) {
              if (i >= processedResultCountRef.current) {
                processedResultCountRef.current = i + 1;
                setLastSpoken(transcript.trim());
                processSpokenTokens(transcript);
              }
            } else {
              interim += transcript + ' ';
            }
          }
          setInterimTranscript(interim.trim());
        };

        rec.onerror = (event) => {
          const code = event.error ?? '';
          if (code === 'not-allowed' || code === 'service-not-allowed') {
            setMicError(
              isAr
                ? 'تم رفض إذن الميكروفون. اسمح للمتصفح باستخدام الميكروفون من الإعدادات ثم حاول مجدداً.'
                : 'Microphone permission denied. Allow microphone access in browser settings and try again.'
            );
            listeningRef.current = false;
            setListening(false);
          } else if (code === 'audio-capture') {
            setMicError(
              isAr
                ? 'لم يتم العثور على ميكروفون متاح في الجهاز.'
                : 'No microphone was found on this device.'
            );
            listeningRef.current = false;
            setListening(false);
          }
        };

        rec.onend = () => {
          if (listeningRef.current && !completedRef.current) {
            // Smoothly continue listening across natural recitation pauses
            processedResultCountRef.current = 0;
            try {
              rec.start();
            } catch {
              window.setTimeout(() => {
                if (listeningRef.current && !completedRef.current) launch();
              }, 250);
            }
          } else {
            setListening(false);
          }
        };

        recognitionRef.current = rec;
        rec.start();
      } catch {
        setMicError(
          isAr
            ? 'تعذر تشغيل الميكروفون حالياً. حاول مرة أخرى.'
            : 'Unable to start the microphone right now. Please try again.'
        );
        listeningRef.current = false;
        setListening(false);
      }
    };

    launch();
  }, [isAr, speechLang, processSpokenTokens, resetSession]);

  const handleRevealHint = () => {
    if (cursor >= words.length) return;
    setWords((prev) =>
      prev.map((w, idx) => (idx === cursor ? { ...w, status: 'hint' } : w))
    );
  };

  const handleSkipWord = () => {
    if (cursor >= words.length) return;
    const nextIdx = cursor + 1;
    setWords((prev) =>
      prev.map((w, idx) => (idx === cursor && w.status === 'pending' ? { ...w, status: 'hint' } : w))
    );
    setCursor(nextIdx);
    setLastMistake(null);
    if (nextIdx >= words.length) {
      setCompleted(true);
      completedRef.current = true;
      stopRecognition();
      if (soundEnabled) playSuccessChimeSound();
    }
  };

  const handleManualMarkCorrect = () => {
    if (cursor >= words.length) return;
    const nextIdx = cursor + 1;
    setWords((prev) =>
      prev.map((w, idx) => (idx === cursor ? { ...w, status: 'correct' } : w))
    );
    setCursor(nextIdx);
    setLastMistake(null);
    if (nextIdx >= words.length) {
      setCompleted(true);
      completedRef.current = true;
      if (soundEnabled) playSuccessChimeSound();
    }
  };

  const handleManualMarkMistake = () => {
    if (cursor >= words.length) return;
    triggerMistakeAlert('—', words[cursor]);
  };

  const currentSurahMeta = surahs.find((s) => s.number === selectedSurah);
  const correctCount = words.filter((w) => w.status === 'correct').length;
  const totalWords = words.length;
  const progressPct = totalWords > 0 ? Math.min(100, Math.round((cursor / totalWords) * 100)) : 0;
  const accuracyPct =
    correctCount + mistakes > 0
      ? Math.round((correctCount / (correctCount + mistakes)) * 100)
      : 100;

  // Group words by ayah for clean Quran reading layout
  const groupedByAyah = useMemo(() => {
    const map = new Map<number, TasmeeWord[]>();
    for (const w of words) {
      const list = map.get(w.ayahNumber) ?? [];
      list.push(w);
      map.set(w.ayahNumber, list);
    }
    return Array.from(map.entries());
  }, [words]);

  return (
    <div className="space-y-5">
      {/* Header & Controls Card */}
      <section className="rounded-2xl border border-[#DAE3DE] bg-white p-5 sm:p-6 dark:border-[#1E352C] dark:bg-[#0D1B16]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#111E19] dark:text-[#ECF3F0]">
              {isAr ? 'مساعد تسميع القرآن الكريم' : 'Quran Memorization & Recitation Assistant'}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#506159] dark:text-[#93A79E]">
              {isAr
                ? 'اختر السورة والآيات ثم ابدأ التلاوة بصوتك — سيصدر التطبيق صوت تنبيه فوراً عند أي خطأ أو نسيان كلمة.'
                : 'Choose a Surah and verse range, then recite aloud — the app plays an alert tone immediately whenever a word is missed or mispronounced.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSoundEnabled((v) => !v);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#DAE3DE] px-3 text-xs font-semibold text-[#111E19] hover:bg-[#EDF2EF] dark:border-[#1E352C] dark:text-[#ECF3F0] dark:hover:bg-[#142720]"
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4 text-[#059669]" />
              ) : (
                <VolumeX className="h-4 w-4 text-rose-500" />
              )}
              <span>{soundEnabled ? (isAr ? 'صوت الخطأ مفعل' : 'Alert Sound On') : (isAr ? 'مكتوم' : 'Muted')}</span>
            </button>
            <button
              type="button"
              onClick={() => playMistakeAlertSound()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#DAE3DE] px-3 text-xs font-semibold text-[#506159] hover:bg-[#EDF2EF] dark:border-[#1E352C] dark:text-[#93A79E] dark:hover:bg-[#142720]"
            >
              <Bell className="h-3.5 w-3.5" />
              <span>{isAr ? 'اختبار الصوت' : 'Test Sound'}</span>
            </button>
          </div>
        </div>

        {/* Selectors */}
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block">
            <span className="text-xs font-medium text-[#506159] dark:text-[#93A79E]">
              {isAr ? 'السورة' : 'Surah'}
            </span>
            <select
              value={selectedSurah}
              onChange={(e) => setSelectedSurah(Number(e.target.value))}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DAE3DE] bg-[#F6F8F7] px-3 text-sm text-[#111E19] focus:border-[#059669] focus:outline-none dark:border-[#1E352C] dark:bg-[#142720] dark:text-[#ECF3F0]"
            >
              {surahs.map((s) => (
                <option key={s.number} value={s.number}>
                  {formatNumber(s.number)}. {isAr ? s.name : `${s.englishName} (${s.name})`}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-xs font-medium text-[#506159] dark:text-[#93A79E]">
              {isAr ? 'من الآية' : 'From Ayah'}
            </span>
            <input
              type="number"
              min={1}
              max={Math.max(1, ayahs.length)}
              value={fromAyah}
              onChange={(e) => {
                const v = Math.max(1, Math.min(ayahs.length || 1, Number(e.target.value) || 1));
                setFromAyah(v);
                if (v > toAyah) setToAyah(v);
              }}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DAE3DE] bg-[#F6F8F7] px-3 text-sm tabular-nums text-[#111E19] focus:border-[#059669] focus:outline-none dark:border-[#1E352C] dark:bg-[#142720] dark:text-[#ECF3F0]"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-[#506159] dark:text-[#93A79E]">
              {isAr ? 'إلى الآية' : 'To Ayah'}
            </span>
            <input
              type="number"
              min={fromAyah}
              max={Math.max(fromAyah, ayahs.length)}
              value={toAyah}
              onChange={(e) => {
                const v = Math.max(fromAyah, Math.min(ayahs.length || fromAyah, Number(e.target.value) || fromAyah));
                setToAyah(v);
              }}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DAE3DE] bg-[#F6F8F7] px-3 text-sm tabular-nums text-[#111E19] focus:border-[#059669] focus:outline-none dark:border-[#1E352C] dark:bg-[#142720] dark:text-[#ECF3F0]"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-[#506159] dark:text-[#93A79E]">
              {isAr ? 'محرك التعرف الصوتي' : 'Speech Accent'}
            </span>
            <select
              value={speechLang}
              onChange={(e) => setSpeechLang(e.target.value as 'ar-SA' | 'ar-EG' | 'ar-AE')}
              disabled={listening}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DAE3DE] bg-[#F6F8F7] px-3 text-sm text-[#111E19] focus:border-[#059669] focus:outline-none disabled:opacity-60 dark:border-[#1E352C] dark:bg-[#142720] dark:text-[#ECF3F0]"
            >
              <option value="ar-SA">{isAr ? 'العربية الفصحى (ar-SA)' : 'Arabic Standard (ar-SA)'}</option>
              <option value="ar-EG">{isAr ? 'العربية — مصر (ar-EG)' : 'Arabic — Egypt (ar-EG)'}</option>
              <option value="ar-AE">{isAr ? 'العربية — الخليج (ar-AE)' : 'Arabic — Gulf (ar-AE)'}</option>
            </select>
          </label>
        </div>

        {/* Action Row */}
        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={loading || totalWords === 0}
            onClick={() => (listening ? stopRecognition() : startRecognition())}
            className={`inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold transition-colors disabled:opacity-50 ${
              listening
                ? 'bg-rose-600 text-white hover:bg-rose-700'
                : 'bg-[#064E3B] text-white hover:bg-[#059669] dark:bg-[#059669] dark:hover:bg-[#047857]'
            }`}
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : listening ? (
              <MicOff className="h-4 w-4" />
            ) : (
              <Mic className="h-4 w-4" />
            )}
            <span>
              {listening
                ? isAr
                  ? 'إيقاف التسميع'
                  : 'Stop Reciting'
                : isAr
                  ? 'ابدأ التسميع بالصوت'
                  : 'Start Reciting'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setHideText((v) => !v)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#DAE3DE] px-4 text-xs font-semibold text-[#111E19] hover:bg-[#EDF2EF] dark:border-[#1E352C] dark:text-[#ECF3F0] dark:hover:bg-[#142720]"
          >
            {hideText ? <Eye className="h-4 w-4 text-[#059669]" /> : <EyeOff className="h-4 w-4" />}
            <span>
              {hideText
                ? isAr
                  ? 'إظهار الآيات'
                  : 'Show Verses'
                : isAr
                  ? 'إخفاء للاختبار'
                  : 'Hide to Test'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleRevealHint}
            disabled={completed || cursor >= totalWords}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#DAE3DE] px-4 text-xs font-semibold text-[#111E19] hover:bg-[#EDF2EF] disabled:opacity-40 dark:border-[#1E352C] dark:text-[#ECF3F0] dark:hover:bg-[#142720]"
          >
            <HelpCircle className="h-4 w-4 text-[#A98134]" />
            <span>{isAr ? 'تلميح الكلمة' : 'Hint'}</span>
          </button>

          <button
            type="button"
            onClick={handleSkipWord}
            disabled={completed || cursor >= totalWords}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#DAE3DE] px-4 text-xs font-semibold text-[#111E19] hover:bg-[#EDF2EF] disabled:opacity-40 dark:border-[#1E352C] dark:text-[#ECF3F0] dark:hover:bg-[#142720]"
          >
            <SkipForward className="h-4 w-4" />
            <span>{isAr ? 'تخطي كلمة' : 'Skip'}</span>
          </button>

          <button
            type="button"
            onClick={() => resetSession()}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#DAE3DE] px-4 text-xs font-semibold text-[#506159] hover:bg-[#EDF2EF] dark:border-[#1E352C] dark:text-[#93A79E] dark:hover:bg-[#142720]"
          >
            <RotateCcw className="h-4 w-4" />
            <span>{isAr ? 'إعادة' : 'Reset'}</span>
          </button>
        </div>

        {micError && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{micError}</span>
          </div>
        )}

        {!speechSupported && !micError && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {isAr
                ? 'متصفحك الحالي لا يدعم التعرف التلقائي على الصوت؛ يمكنك استخدام Chrome أو Edge أو Safari للتسميع الصوتي، أو استخدم أزرار التحقق اليدوي بالأسفل.'
                : 'Your browser does not support automatic speech recognition; use Chrome, Edge, or Safari for voice checking, or use the manual check buttons below.'}
            </span>
          </div>
        )}
      </section>

      {/* Live Metrics Strip */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-[#DAE3DE] bg-white p-4 text-center dark:border-[#1E352C] dark:bg-[#0D1B16]">
          <p className="text-xs text-[#506159] dark:text-[#93A79E]">{isAr ? 'التقدم' : 'Progress'}</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[#064E3B] dark:text-[#34D399]">
            {formatNumber(progressPct)}%
          </p>
        </div>
        <div className="rounded-2xl border border-[#DAE3DE] bg-white p-4 text-center dark:border-[#1E352C] dark:bg-[#0D1B16]">
          <p className="text-xs text-[#506159] dark:text-[#93A79E]">{isAr ? 'الأخطاء' : 'Mistakes'}</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-rose-600 dark:text-rose-400">
            {formatNumber(mistakes)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#DAE3DE] bg-white p-4 text-center dark:border-[#1E352C] dark:bg-[#0D1B16]">
          <p className="text-xs text-[#506159] dark:text-[#93A79E]">{isAr ? 'الدقة' : 'Accuracy'}</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[#111E19] dark:text-[#ECF3F0]">
            {formatNumber(accuracyPct)}%
          </p>
        </div>
      </div>

      {/* Feedback Banner (Mistake / Completed / Hearing) */}
      {completed && (
        <div className="flex items-center gap-3 rounded-2xl border border-[#059669]/40 bg-[#EDF2EF] p-4 text-sm font-semibold text-[#064E3B] dark:border-[#34D399]/40 dark:bg-[#142720] dark:text-[#34D399]">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <span>
            {isAr
              ? `ما شاء الله! أتممت تسميع المقطع بدقة ${formatNumber(accuracyPct)}% (${formatNumber(mistakes)} أخطاء).`
              : `Completed! You recited this passage with ${formatNumber(accuracyPct)}% accuracy (${formatNumber(mistakes)} mistakes).`}
          </span>
        </div>
      )}

      {lastMistake && !completed && (
        <div
          className="rounded-2xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900 dark:border-rose-800/70 dark:bg-rose-950/35 dark:text-rose-200"
          dir={isAr ? 'rtl' : 'ltr'}
        >
          <div className="flex items-center gap-2 font-bold">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <span>
              {isAr
                ? `انتبه — خطأ في الآية ${formatNumber(lastMistake.ayahNumber)}`
                : `Mistake detected — Ayah ${formatNumber(lastMistake.ayahNumber)}`}
            </span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed">
            {isAr ? (
              <>
                المسموع: <strong className="font-quran text-base">{lastMistake.heard}</strong>
                <span className="mx-2 opacity-50">·</span>
                الصحيح: <strong className="font-quran text-base text-[#064E3B] dark:text-[#34D399]">{lastMistake.expected}</strong>
              </>
            ) : (
              <>
                Heard: <strong className="font-quran text-base">{lastMistake.heard}</strong>
                <span className="mx-2 opacity-50">·</span>
                Expected: <strong className="font-quran text-base text-[#064E3B] dark:text-[#34D399]">{lastMistake.expected}</strong>
              </>
            )}
          </p>
        </div>
      )}

      {(listening || interimTranscript || lastSpoken) && !completed && (
        <div className="rounded-xl border border-[#DAE3DE] bg-[#FAFBFB] px-4 py-3 text-xs text-[#506159] dark:border-[#1E352C] dark:bg-[#0A1511] dark:text-[#93A79E]">
          <span className="font-semibold text-[#064E3B] dark:text-[#34D399]">
            {listening ? (isAr ? 'جاري الاستماع: ' : 'Listening: ') : isAr ? 'آخر ما سُمع: ' : 'Last heard: '}
          </span>
          <span className="font-quran text-base text-[#111E19] dark:text-[#ECF3F0]" dir="rtl">
            {interimTranscript || lastSpoken || (isAr ? 'ابدأ بالقراءة...' : 'Start reciting...')}
          </span>
        </div>
      )}

      {/* Quran Recitation Display Sheet */}
      <section className="rounded-2xl border border-[#DAE3DE] bg-white p-6 sm:p-8 dark:border-[#1E352C] dark:bg-[#0D1B16]">
        {currentSurahMeta && (
          <div className="mb-5 border-b border-[#EDF2EF] pb-4 text-center dark:border-[#1E352C]">
            <h3 className="font-quran text-2xl font-bold text-[#064E3B] dark:text-[#34D399]">
              {currentSurahMeta.name}
            </h3>
            <p className="mt-1 text-xs text-[#506159] tabular-nums dark:text-[#93A79E]">
              {isAr
                ? `الآيات ${formatNumber(fromAyah)} – ${formatNumber(toAyah)}`
                : `Ayahs ${formatNumber(fromAyah)} – ${formatNumber(toAyah)}`}
            </p>
          </div>
        )}

        {loading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-[#059669]" />
          </div>
        ) : (
          <div className="space-y-6 text-right" dir="rtl">
            {groupedByAyah.map(([ayahNum, ayahWords]) => (
              <div key={ayahNum} className="leading-[2.6]">
                <span className="font-quran text-2xl sm:text-3xl">
                  {ayahWords.map((w) => {
                    const isCurrent = w.index === cursor && !completed;
                    const visible =
                      !hideText ||
                      w.status === 'correct' ||
                      w.status === 'mistake' ||
                      w.status === 'hint';
                    let colorClass = 'text-[#111E19] dark:text-[#ECF3F0]';
                    if (w.status === 'correct') {
                      colorClass = 'text-[#059669] dark:text-[#34D399]';
                    } else if (w.status === 'mistake') {
                      colorClass = 'text-rose-600 underline decoration-rose-400 underline-offset-8 dark:text-rose-400';
                    } else if (w.status === 'hint') {
                      colorClass = 'text-[#A98134] dark:text-[#D4AE5F]';
                    }
                    return (
                      <span
                        key={w.index}
                        onClick={() => {
                          if (isCurrent) handleRevealHint();
                        }}
                        className={`me-2 inline-block rounded-lg px-1.5 py-0.5 transition-colors ${colorClass} ${
                          isCurrent
                            ? 'cursor-pointer ring-2 ring-[#059669]/50 bg-[#EDF2EF]/80 dark:bg-[#142720]'
                            : ''
                        }`}
                      >
                        {visible ? w.text : '••••'}
                      </span>
                    );
                  })}
                </span>
                <span className="ms-1 inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#A98134]/50 font-display text-xs font-bold tabular-nums text-[#A98134] dark:text-[#D4AE5F]">
                  {formatNumber(ayahNum)}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Manual Self-Check Controls (always accessible as fallback or silent review) */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5 border-t border-[#EDF2EF] pt-5 dark:border-[#1E352C]">
          <button
            type="button"
            disabled={completed || cursor >= totalWords}
            onClick={handleManualMarkCorrect}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#EDF2EF] px-4 text-xs font-semibold text-[#064E3B] hover:bg-[#dce8e2] disabled:opacity-40 dark:bg-[#142720] dark:text-[#34D399]"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>{isAr ? 'أصبت الكلمة التالية' : 'Mark Next Correct'}</span>
          </button>
          <button
            type="button"
            disabled={completed || cursor >= totalWords}
            onClick={handleManualMarkMistake}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-rose-50 px-4 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-40 dark:bg-rose-950/35 dark:text-rose-300"
          >
            <AlertTriangle className="h-4 w-4" />
            <span>{isAr ? 'أخطأت (تشغيل التنبيه)' : 'Mark Mistake (Play Alert)'}</span>
          </button>
        </div>
      </section>
    </div>
  );
};
