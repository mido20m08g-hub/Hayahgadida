import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Compass,
  Copy,
  Loader2,
  LocateFixed,
  Navigation,
  RotateCcw,
  Search,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { TASBIH_PRESETS } from '../data/islamic';
import {
  ADHKAR_CATEGORY_META,
  COMPLETE_ADHKAR_LIBRARY,
  type CompleteDhikrCategory,
} from '../data/adhkarComplete';
import type { AppDataState, CalcMethod, PrayerLocation, PrayerName } from '../types/app';
import {
  CALC_METHOD_PARAMS,
  calculateDistanceToMakkah,
  calculatePrayerTimes,
  calculateQiblaBearing,
  getNextPrayer,
  WORLD_CITIES,
} from '../utils/prayerMath';
import { todayKey } from '../store/useAppStore';
import {
  useDeviceCompass,
  useGeoLocation,
  type CompassStatus,
  type GpsStatus,
} from '../hooks/useQiblaSensors';
import { ImageWithFallback } from './ImageWithFallback';
import { QuranLibraryView } from './QuranLibraryView';
import { QuranTasmeeView } from './QuranTasmeeView';
import { HadithLibraryView } from './HadithLibraryView';
import { DuaLibraryView } from './DuaLibraryView';
import { OfflineManagerView } from './OfflineManagerView';
import { getAllAdhkar, setLibraryValue } from '../offline/db';
import { ensureOfflineSeeded } from '../offline/seed';
import { normalizeSearchText } from '../offline/search';
import type { AdhkarRecord } from '../offline/types';

const LANTERN_IMG = '/src/assets/images/islamic_geometric_lantern_1797871295585.jpg';

interface SpiritualityViewProps {
  data: AppDataState;
  initialTab?: string;
  onTogglePrayer: (prayer: PrayerName) => void;
  onUpdateLocation: (loc: PrayerLocation) => void;
  onSetTasbihPreset: (id: string, target: number) => void;
  onIncrementTasbih: () => void;
  onResetTasbih: () => void;
  onSetTasbihTarget: (target: number) => void;
  onToggleTasbihSound: () => void;
  onIncrementAdhkar: (id: string, maxRepeat: number) => void;
  onResetAdhkar: (id: string) => void;
  onToggleBookmark: (id: string) => void;
}

type SpiritTab = 'prayers' | 'quran' | 'tasmee' | 'hadith' | 'adhkar' | 'duas' | 'tasbih' | 'qibla' | 'offline';

function playSoftClick() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, ctx.currentTime);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.09);
  } catch {
    // ignore audio block
  }
}

export const SpiritualityView: React.FC<SpiritualityViewProps> = ({
  data,
  initialTab,
  onTogglePrayer,
  onUpdateLocation,
  onSetTasbihPreset,
  onIncrementTasbih,
  onResetTasbih,
  onSetTasbihTarget,
  onToggleTasbihSound,
  onIncrementAdhkar,
  onResetAdhkar,
  onToggleBookmark,
}) => {
  const { t, lang, formatNumber, formatTime, formatHijriDate } = useI18n();
  const isAr = lang === 'ar';

  const validTabs: SpiritTab[] = ['prayers', 'quran', 'tasmee', 'hadith', 'adhkar', 'duas', 'tasbih', 'qibla', 'offline'];
  const [tab, setTab] = useState<SpiritTab>(
    initialTab && validTabs.includes(initialTab as SpiritTab)
      ? (initialTab as SpiritTab)
      : 'quran'
  );

  useEffect(() => {
    if (initialTab && validTabs.includes(initialTab as SpiritTab)) {
      setTab(initialTab as SpiritTab);
    }
  }, [initialTab]);

  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const gps = useGeoLocation();
  const compass = useDeviceCompass();
  const [manualHeading, setManualHeading] = useState(0);
  const [adhkarCat, setAdhkarCat] = useState<'all' | CompleteDhikrCategory>('all');
  const [adhkarSearch, setAdhkarSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [adhkarItems, setAdhkarItems] = useState<AdhkarRecord[]>(() =>
    COMPLETE_ADHKAR_LIBRARY.map((a) => ({
      ...a,
      searchText: normalizeSearchText(`${a.arabic} ${a.meaningEn} ${a.meaningAr} ${a.transliteration} ${a.reference}`),
    }))
  );

  useEffect(() => {
    let active = true;
    ensureOfflineSeeded()
      .then(() => getAllAdhkar())
      .then((rows) => {
        if (active && rows.length > 0) setAdhkarItems(rows);
      })
      .catch(() => {
        // Keep bundled fallback active
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setLibraryValue('adhkar_progress', data.adhkarProgress).catch(() => {
      // ignore IndexedDB mirror failures when quota is restricted
    });
  }, [data.adhkarProgress]);

  const prayers = useMemo(
    () => calculatePrayerTimes(now, data.location.lat, data.location.lng, data.location.method),
    [now.toDateString(), data.location.lat, data.location.lng, data.location.method]
  );
  const nextPrayer = useMemo(() => getNextPrayer(prayers, now), [prayers, now]);
  const today = todayKey();
  const loggedPrayers = data.prayerLogs[today] ?? [];

  const qiblaBearing = useMemo(
    () => calculateQiblaBearing(data.location.lat, data.location.lng),
    [data.location.lat, data.location.lng]
  );
  const makkahDistance = useMemo(
    () => calculateDistanceToMakkah(data.location.lat, data.location.lng),
    [data.location.lat, data.location.lng]
  );

  const isGpsLive = data.location.source === 'gps';
  const liveHeading = compass.status === 'active' ? compass.heading : null;
  const isCompassLive = liveHeading !== null;
  const activeHeading = liveHeading ?? manualHeading;
  const dialRotation =
    isCompassLive && compass.smoothAngle !== null ? compass.smoothAngle : manualHeading;
  const qiblaDiff = ((qiblaBearing - activeHeading + 540) % 360) - 180;
  const isFacingQibla = Math.abs(qiblaDiff) <= 5;

  const handleDetectLocation = () => {
    gps.requestLocation((res) => {
      onUpdateLocation({
        ...data.location,
        city: `${res.lat.toFixed(4)}°, ${res.lng.toFixed(4)}°`,
        country: 'GPS',
        lat: res.lat,
        lng: res.lng,
        source: 'gps',
        accuracy: Math.round(res.accuracy),
        updatedAt: res.timestamp,
      });
    });
  };

  const getGpsStatusText = (status: GpsStatus): string => {
    switch (status) {
      case 'loading':
        return t.spirituality.qibla.gpsLoading;
      case 'success':
        return t.spirituality.qibla.gpsSuccess;
      case 'permission_denied':
        return t.spirituality.qibla.gpsDenied;
      case 'timeout':
        return t.spirituality.qibla.gpsTimeout;
      case 'unavailable':
        return t.spirituality.qibla.gpsUnavailable;
      case 'unsupported':
        return t.spirituality.qibla.gpsUnsupported;
      case 'insecure_context':
        return t.spirituality.qibla.insecureContext;
      default:
        return t.spirituality.qibla.gpsIdle;
    }
  };

  const getGpsTone = (status: GpsStatus): string => {
    if (status === 'success') return 'text-[#059669] dark:text-[#34D399]';
    if (
      status === 'permission_denied' ||
      status === 'timeout' ||
      status === 'unavailable' ||
      status === 'unsupported' ||
      status === 'insecure_context'
    ) {
      return 'text-amber-700 dark:text-amber-400';
    }
    return 'text-[#506159] dark:text-[#93A79E]';
  };

  const getCompassStatusText = (status: CompassStatus): string => {
    switch (status) {
      case 'requesting':
        return t.spirituality.qibla.compassRequesting;
      case 'active':
        return t.spirituality.qibla.compassActive;
      case 'relative_only':
        return t.spirituality.qibla.compassRelative;
      case 'permission_denied':
        return t.spirituality.qibla.compassDenied;
      case 'unsupported':
        return t.spirituality.qibla.compassUnsupported;
      case 'no_data':
        return t.spirituality.qibla.compassNoData;
      case 'insecure_context':
        return t.spirituality.qibla.insecureContext;
      default:
        return t.spirituality.qibla.compassIdle;
    }
  };

  const getCompassTone = (status: CompassStatus): string => {
    if (status === 'active') return 'text-[#059669] dark:text-[#34D399]';
    if (
      status === 'permission_denied' ||
      status === 'unsupported' ||
      status === 'no_data' ||
      status === 'relative_only' ||
      status === 'insecure_context'
    ) {
      return 'text-amber-700 dark:text-amber-400';
    }
    return 'text-[#506159] dark:text-[#93A79E]';
  };

  const activePreset = TASBIH_PRESETS.find((p) => p.id === data.tasbih.presetId) ?? TASBIH_PRESETS[0];
  const tasbihTotalToday = data.tasbih.dailyTotals[today] ?? 0;
  const tasbihPct =
    data.tasbih.target > 0 ? Math.min(100, (data.tasbih.count / data.tasbih.target) * 100) : 0;

  const visibleAdhkar = useMemo(() => {
    const q = normalizeSearchText(adhkarSearch);
    return adhkarItems.filter((a) => {
      if (adhkarCat !== 'all' && a.category !== adhkarCat) return false;
      if (!q) return true;
      return a.searchText.includes(q);
    });
  }, [adhkarItems, adhkarCat, adhkarSearch]);

  const completedAdhkarCount = useMemo(() => {
    const map = data.adhkarProgress[today] ?? {};
    return adhkarItems.filter((a) => (map[a.id] ?? 0) >= a.repeat).length;
  }, [adhkarItems, data.adhkarProgress, today]);

  const handleCopyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const ringCirc = 2 * Math.PI * 88;
  const ringOffset = ringCirc * (1 - tasbihPct / 100);

  return (
    <div className="space-y-6 pb-8">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#111E19] dark:text-[#ECF3F0] sm:text-3xl">
          {t.spirituality.title}
        </h1>
        <p className="mt-1 text-sm text-[#506159] dark:text-[#93A79E]">
          {t.spirituality.subtitle}
          <span className="mx-1.5 opacity-40" aria-hidden="true">·</span>
          {formatHijriDate(now)}
        </p>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-xl bg-[#EDF2EF] p-1 dark:bg-[#142720] w-fit max-w-full">
        {validTabs.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`min-h-[40px] rounded-lg px-4 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === key
                ? 'bg-white text-[#064E3B] shadow-xs dark:bg-[#0D1B16] dark:text-[#34D399]'
                : 'text-[#506159] hover:text-[#111E19] dark:text-[#93A79E] dark:hover:text-[#ECF3F0]'
            }`}
          >
            {t.spirituality.tabs[key]}
          </button>
        ))}
      </div>

      {/* TAB: Full Holy Quran + Great Reciters */}
      {tab === 'quran' && (
        <QuranLibraryView
          bookmarkedVerses={data.bookmarkedVerses}
          onToggleBookmark={onToggleBookmark}
        />
      )}

      {/* TAB: Quran Memorization & Recitation Assistant (Tasmee') */}
      {tab === 'tasmee' && <QuranTasmeeView />}

      {/* TAB: Authentic Hadith Collections */}
      {tab === 'hadith' && <HadithLibraryView />}

      {/* TAB: Categorized Dua Library (Offline-First IndexedDB) */}
      {tab === 'duas' && <DuaLibraryView />}

      {/* TAB: Offline Library, Updates & Audio Downloads Manager */}
      {tab === 'offline' && <OfflineManagerView />}

      {/* TAB: Prayer Times */}
      {tab === 'prayers' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="rounded-2xl border border-[#DAE3DE] bg-white p-6 lg:col-span-8 dark:border-[#1E352C] dark:bg-[#0D1B16]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#111E19] dark:text-[#ECF3F0]">
                  {data.location.city}, {data.location.country}
                </h2>
                <p className="text-xs text-[#506159] dark:text-[#93A79E] tabular-nums">
                  {t.spirituality.prayersLoggedToday}: {formatNumber(loggedPrayers.length)} / {formatNumber(5)}
                </p>
              </div>
              <button
                type="button"
                onClick={handleDetectLocation}
                disabled={gps.status === 'loading'}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#DAE3DE] px-4 text-xs font-semibold text-[#111E19] hover:bg-[#EDF2EF] disabled:opacity-60 dark:border-[#1E352C] dark:text-[#ECF3F0] dark:hover:bg-[#142720] whitespace-nowrap"
              >
                {gps.status === 'loading' ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#059669]" />
                ) : (
                  <LocateFixed className="h-4 w-4 text-[#059669]" />
                )}
                <span>{t.spirituality.qibla.detectLocation}</span>
              </button>
            </div>
            <p className={`mt-2.5 text-xs ${gps.status !== 'idle' ? getGpsTone(gps.status) : 'text-[#506159] dark:text-[#93A79E]'}`}>
              {gps.status !== 'idle'
                ? getGpsStatusText(gps.status)
                : isGpsLive
                  ? t.spirituality.qibla.gpsSourceLive
                  : t.spirituality.qibla.gpsSourcePreset}
            </p>

            <div className="mt-5 divide-y divide-[#EDF2EF] dark:divide-[#1E352C]">
              {(['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const).map((key) => {
                const isNext = nextPrayer.name === key;
                const isObligatory = key !== 'sunrise';
                const done = isObligatory && loggedPrayers.includes(key as PrayerName);
                return (
                  <div
                    key={key}
                    className={`flex min-h-[60px] items-center justify-between gap-4 py-3 ${
                      isNext ? 'text-[#064E3B] dark:text-[#34D399]' : 'text-[#111E19] dark:text-[#ECF3F0]'
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      {isObligatory ? (
                        <button
                          type="button"
                          onClick={() => onTogglePrayer(key as PrayerName)}
                          aria-label={t.spirituality.prayerNames[key]}
                          className={`flex h-7 w-7 items-center justify-center rounded-full border transition-colors ${
                            done
                              ? 'border-[#059669] bg-[#059669] text-white'
                              : 'border-[#B8C7C0] hover:border-[#059669] dark:border-[#2C4B3F]'
                          }`}
                        >
                          {done && <Check className="h-3.5 w-3.5" strokeWidth={2.5} />}
                        </button>
                      ) : (
                        <span className="inline-block h-7 w-7" />
                      )}
                      <div>
                        <p className="text-sm font-semibold">{t.spirituality.prayerNames[key]}</p>
                        {isNext && (
                          <p className="text-[11px] text-[#A98134] dark:text-[#D4AE5F]">
                            {t.today.nextPrayer}
                          </p>
                        )}
                      </div>
                    </div>
                    <span className="font-display text-base font-bold tabular-nums">
                      {formatTime(prayers[key])}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          <aside className="space-y-6 lg:col-span-4">
            <section className="rounded-2xl border border-[#DAE3DE] bg-white p-6 dark:border-[#1E352C] dark:bg-[#0D1B16]">
              <label className="text-xs font-medium text-[#506159] dark:text-[#93A79E]">
                {t.spirituality.cityLabel}
              </label>
              <select
                value={WORLD_CITIES.find((c) => c.city === data.location.city)?.id ?? ''}
                onChange={(e) => {
                  const found = WORLD_CITIES.find((c) => c.id === e.target.value);
                  if (found) {
                    onUpdateLocation({
                      city: found.city,
                      country: found.country,
                      lat: found.lat,
                      lng: found.lng,
                      method: found.defaultMethod,
                      source: 'preset',
                      accuracy: undefined,
                      updatedAt: new Date().toISOString(),
                    });
                  }
                }}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#DAE3DE] bg-[#F6F8F7] px-3 text-sm text-[#111E19] focus:border-[#059669] focus:outline-none dark:border-[#1E352C] dark:bg-[#142720] dark:text-[#ECF3F0]"
              >
                <option value="" disabled>
                  {data.location.city}
                </option>
                {WORLD_CITIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.city}, {c.country}
                  </option>
                ))}
              </select>

              <label className="mt-4 block text-xs font-medium text-[#506159] dark:text-[#93A79E]">
                {t.spirituality.methodLabel}
              </label>
              <select
                value={data.location.method}
                onChange={(e) => onUpdateLocation({ ...data.location, method: e.target.value as CalcMethod })}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#DAE3DE] bg-[#F6F8F7] px-3 text-xs text-[#111E19] focus:border-[#059669] focus:outline-none dark:border-[#1E352C] dark:bg-[#142720] dark:text-[#ECF3F0]"
              >
                {(Object.keys(CALC_METHOD_PARAMS) as CalcMethod[]).map((m) => (
                  <option key={m} value={m}>
                    {CALC_METHOD_PARAMS[m].label}
                  </option>
                ))}
              </select>
            </section>

            <div className="overflow-hidden rounded-2xl border border-[#DAE3DE] dark:border-[#1E352C]">
              <ImageWithFallback
                src={LANTERN_IMG}
                alt="Brass lantern and open journal beside emerald ceramic vessel"
                fallbackLabel={t.brand}
                className="h-44 w-full object-cover"
              />
            </div>
          </aside>
        </div>
      )}

      {/* TAB: Qibla Compass */}
      {tab === 'qibla' && (
        <section className="mx-auto max-w-2xl rounded-2xl border border-[#DAE3DE] bg-white p-6 text-center sm:p-8 dark:border-[#1E352C] dark:bg-[#0D1B16]">
          <h2 className="font-display text-xl font-bold text-[#111E19] dark:text-[#ECF3F0]">
            {t.spirituality.qiblaTitle}
          </h2>
          <p className="mt-1 text-sm text-[#506159] dark:text-[#93A79E]">
            {t.spirituality.qiblaSubtitle}
          </p>

          {/* Primary Sensor Action Buttons */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleDetectLocation}
              disabled={gps.status === 'loading'}
              className="inline-flex min-h-[46px] flex-1 basis-48 items-center justify-center gap-2 rounded-xl bg-[#064E3B] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#059669] disabled:opacity-60 dark:bg-[#059669] dark:hover:bg-[#047857]"
            >
              {gps.status === 'loading' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LocateFixed className="h-4 w-4" />
              )}
              <span>{t.spirituality.qibla.detectLocation}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (compass.status === 'active' || compass.status === 'requesting') {
                  compass.disableCompass();
                } else {
                  void compass.enableCompass();
                }
              }}
              className={`inline-flex min-h-[46px] flex-1 basis-48 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold transition-colors ${
                compass.status === 'active' || compass.status === 'requesting'
                  ? 'border border-[#059669] bg-[#EDF2EF] text-[#064E3B] hover:bg-[#E1ECE6] dark:border-[#34D399] dark:bg-[#142720] dark:text-[#34D399]'
                  : 'border border-[#DAE3DE] bg-[#F6F8F7] text-[#111E19] hover:bg-[#EDF2EF] dark:border-[#1E352C] dark:bg-[#142720] dark:text-[#ECF3F0] dark:hover:bg-[#1B332A]'
              }`}
            >
              {compass.status === 'requesting' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Compass className="h-4 w-4" />
              )}
              <span>
                {compass.status === 'active' || compass.status === 'requesting'
                  ? t.spirituality.qibla.disableCompass
                  : t.spirituality.qibla.enableCompass}
              </span>
            </button>
          </div>

          {/* Compass Dial */}
          <div className="relative mx-auto mt-7 mb-4 flex h-72 w-72 items-center justify-center sm:h-80 sm:w-80">
            <svg viewBox="0 0 280 280" className="h-full w-full" role="img" aria-label={t.spirituality.qiblaTitle}>
              {/* Fixed phone-top direction pointer */}
              <polygon points="140,8 134,20 146,20" fill={isFacingQibla && isCompassLive ? '#059669' : '#6B7E75'} />

              <circle
                cx="140"
                cy="140"
                r="122"
                fill="none"
                stroke={isFacingQibla && isCompassLive ? '#059669' : 'currentColor'}
                strokeOpacity={isFacingQibla && isCompassLive ? 0.55 : 0.14}
                strokeWidth={isFacingQibla && isCompassLive ? 2.5 : 2}
              />
              <circle cx="140" cy="140" r="98" fill="none" stroke="currentColor" strokeOpacity="0.08" strokeWidth="1" strokeDasharray="4 6" />

              {/* Rotating compass rose (North relative to real device heading or manual fallback) */}
              <g
                style={{
                  transform: `rotate(${-dialRotation}deg)`,
                  transformOrigin: '140px 140px',
                  transition: isCompassLive ? 'transform 70ms linear' : 'transform 180ms ease-out',
                }}
              >
                {Array.from({ length: 12 }, (_, idx) => (
                  <line
                    key={idx}
                    x1="140"
                    y1="22"
                    x2="140"
                    y2={idx % 3 === 0 ? 31 : 27}
                    stroke="currentColor"
                    strokeOpacity={idx % 3 === 0 ? 0.45 : 0.2}
                    strokeWidth={idx % 3 === 0 ? 2 : 1}
                    transform={`rotate(${idx * 30} 140 140)`}
                  />
                ))}
                <text x="140" y="46" textAnchor="middle" className="fill-rose-600 text-xs font-bold">N</text>
                <text x="140" y="246" textAnchor="middle" className="fill-current text-xs font-medium opacity-55">S</text>
                <text x="242" y="144" textAnchor="middle" className="fill-current text-xs font-medium opacity-55">E</text>
                <text x="38" y="144" textAnchor="middle" className="fill-current text-xs font-medium opacity-55">W</text>
              </g>

              {/* Rotating Qibla bearing needle relative to current heading */}
              <g
                style={{
                  transform: `rotate(${qiblaBearing - dialRotation}deg)`,
                  transformOrigin: '140px 140px',
                  transition: isCompassLive ? 'transform 70ms linear' : 'transform 180ms ease-out',
                }}
              >
                <line x1="140" y1="140" x2="140" y2="50" stroke="#059669" strokeWidth="4" strokeLinecap="round" />
                <polygon points="140,36 129,58 151,58" fill="#064E3B" />
                <rect x="132" y="72" width="16" height="16" rx="2" fill="#D4AE5F" stroke="#064E3B" strokeWidth="1" />
              </g>
              <circle cx="140" cy="140" r="7" fill="#064E3B" />
            </svg>
          </div>

          {/* Turn Guidance Indicator */}
          <div className="mb-6 flex min-h-[28px] items-center justify-center gap-2 text-sm font-semibold">
            {isCompassLive ? (
              isFacingQibla ? (
                <span className="inline-flex items-center gap-1.5 text-[#059669] dark:text-[#34D399]">
                  <Navigation className="h-4 w-4" />
                  <span>{t.spirituality.qibla.facingQibla}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[#111E19] tabular-nums dark:text-[#ECF3F0]">
                  <Navigation className="h-4 w-4 text-[#059669]" />
                  <span>
                    {qiblaDiff > 0 ? t.spirituality.qibla.turnRight : t.spirituality.qibla.turnLeft}{' '}
                    {formatNumber(Math.round(Math.abs(qiblaDiff)))}°
                  </span>
                </span>
              )
            ) : (
              <span className="text-xs font-medium text-[#506159] dark:text-[#93A79E]">
                {isFacingQibla
                  ? t.spirituality.qibla.facingQibla
                  : `${qiblaDiff > 0 ? t.spirituality.qibla.turnRight : t.spirituality.qibla.turnLeft} ${formatNumber(Math.round(Math.abs(qiblaDiff)))}°`}
              </span>
            )}
          </div>

          {/* Readouts: Qibla Bearing, Current Device Heading, Distance to Makkah */}
          <div className="grid grid-cols-1 gap-3 text-center sm:grid-cols-3">
            <div className="rounded-xl bg-[#F6F8F7] p-4 dark:bg-[#142720]">
              <p className="text-xs text-[#506159] dark:text-[#93A79E]">{t.spirituality.bearingFromNorth}</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[#064E3B] dark:text-[#34D399]">
                {formatNumber(Math.round(qiblaBearing))}°
              </p>
            </div>
            <div className="rounded-xl bg-[#F6F8F7] p-4 dark:bg-[#142720]">
              <p className="text-xs text-[#506159] dark:text-[#93A79E]">{t.spirituality.qibla.currentHeading}</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[#111E19] dark:text-[#ECF3F0]">
                {liveHeading !== null ? `${formatNumber(Math.round(liveHeading))}°` : '—'}
              </p>
            </div>
            <div className="rounded-xl bg-[#F6F8F7] p-4 dark:bg-[#142720]">
              <p className="text-xs text-[#506159] dark:text-[#93A79E]">{t.spirituality.distanceToMakkah}</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[#111E19] dark:text-[#ECF3F0]">
                {formatNumber(Math.round(makkahDistance))} {t.spirituality.km}
              </p>
            </div>
          </div>

          {/* Sensor & Location Status Summary */}
          <div className="mt-5 divide-y divide-[#EDF2EF] rounded-xl border border-[#DAE3DE] bg-[#FAFBFB] text-start text-xs dark:divide-[#1E352C] dark:border-[#1E352C] dark:bg-[#0A1511]">
            <div className="p-3.5">
              <p className="font-semibold text-[#111E19] dark:text-[#ECF3F0]">{t.spirituality.qibla.gpsStatus}</p>
              <p className={`mt-1 leading-relaxed ${getGpsTone(gps.status)}`}>
                {gps.status !== 'idle'
                  ? getGpsStatusText(gps.status)
                  : isGpsLive
                    ? t.spirituality.qibla.gpsSourceLive
                    : t.spirituality.qibla.gpsSourcePreset}
              </p>
              <p className="mt-1 text-[#506159] tabular-nums dark:text-[#93A79E]" dir="ltr">
                {t.spirituality.qibla.coordinatesLabel}: {data.location.lat.toFixed(4)}°, {data.location.lng.toFixed(4)}°
                {isGpsLive && typeof data.location.accuracy === 'number'
                  ? ` · ${t.spirituality.qibla.accuracyLabel}: ±${formatNumber(data.location.accuracy)} ${t.spirituality.qibla.metersShort}`
                  : ''}
                {!isGpsLive ? ` (${data.location.city}, ${data.location.country})` : ''}
              </p>
            </div>
            <div className="p-3.5">
              <p className="font-semibold text-[#111E19] dark:text-[#ECF3F0]">{t.spirituality.qibla.compassStatus}</p>
              <p className={`mt-1 leading-relaxed ${getCompassTone(compass.status)}`}>
                {getCompassStatusText(compass.status)}
                {isCompassLive && typeof compass.accuracy === 'number'
                  ? ` · ${t.spirituality.qibla.accuracyLabel}: ±${formatNumber(Math.round(compass.accuracy))}°`
                  : ''}
              </p>
            </div>
          </div>

          {/* Manual Fallback Dial */}
          <div className="mt-6 border-t border-[#EDF2EF] pt-5 text-start dark:border-[#1E352C]">
            <label className="flex items-center justify-between text-xs font-medium text-[#506159] dark:text-[#93A79E]">
              <span>{t.spirituality.manualDial}</span>
              <span className="tabular-nums">{formatNumber(manualHeading)}°</span>
            </label>
            <input
              type="range"
              min={0}
              max={359}
              value={manualHeading}
              disabled={isCompassLive}
              onChange={(e) => setManualHeading(Number(e.target.value))}
              className="mt-2 min-h-[32px] w-full accent-[#064E3B] disabled:opacity-40"
            />
            <p className="mt-1 text-xs text-[#506159] dark:text-[#93A79E]">{t.spirituality.headingPreview}</p>
          </div>
        </section>
      )}

      {/* TAB: Digital Tasbih */}
      {tab === 'tasbih' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="flex flex-col items-center rounded-2xl border border-[#DAE3DE] bg-white p-6 text-center sm:p-8 lg:col-span-7 dark:border-[#1E352C] dark:bg-[#0D1B16]">
            <p className="font-quran text-2xl text-[#064E3B] dark:text-[#34D399] sm:text-3xl" dir="rtl">
              {activePreset.arabic}
            </p>
            <p className="mt-2 text-sm font-medium text-[#111E19] dark:text-[#ECF3F0]">
              {activePreset.transliteration}
            </p>
            <p className="mt-0.5 text-xs text-[#506159] dark:text-[#93A79E]">
              {isAr ? activePreset.meaningAr : activePreset.meaningEn}
            </p>

            <button
              type="button"
              onClick={() => {
                onIncrementTasbih();
                if (data.tasbih.soundEnabled) playSoftClick();
              }}
              className="group relative my-8 flex h-56 w-56 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-[#059669] active:scale-[0.97] transition-transform"
              aria-label={t.spirituality.tapToCount}
            >
              <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full -rotate-90">
                <circle cx="100" cy="100" r="88" fill="none" stroke="currentColor" strokeOpacity="0.1" strokeWidth="10" />
                {data.tasbih.target > 0 && (
                  <circle
                    cx="100"
                    cy="100"
                    r="88"
                    fill="none"
                    stroke="#059669"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={ringCirc}
                    strokeDashoffset={ringOffset}
                    className="transition-all duration-150"
                  />
                )}
              </svg>
              <div className="flex h-40 w-40 flex-col items-center justify-center rounded-full bg-[#064E3B] text-white transition-colors group-hover:bg-[#059669] dark:bg-[#059669]">
                <span className="font-display text-5xl font-bold tabular-nums">
                  {formatNumber(data.tasbih.count)}
                </span>
                <span className="mt-1 text-xs text-emerald-100">
                  {data.tasbih.target > 0 ? `/ ${formatNumber(data.tasbih.target)}` : t.spirituality.freeCount}
                </span>
              </div>
            </button>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onResetTasbih}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#DAE3DE] px-4 text-xs font-semibold text-[#111E19] hover:bg-[#EDF2EF] dark:border-[#1E352C] dark:text-[#ECF3F0] dark:hover:bg-[#142720]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{t.actions.reset}</span>
              </button>
              <button
                type="button"
                onClick={onToggleTasbihSound}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#DAE3DE] px-4 text-xs font-semibold text-[#111E19] hover:bg-[#EDF2EF] dark:border-[#1E352C] dark:text-[#ECF3F0] dark:hover:bg-[#142720]"
              >
                {data.tasbih.soundEnabled ? <Volume2 className="h-3.5 w-3.5 text-[#059669]" /> : <VolumeX className="h-3.5 w-3.5" />}
                <span>{data.tasbih.soundEnabled ? t.spirituality.soundOn : t.spirituality.soundOff}</span>
              </button>
            </div>

            <p className="mt-5 text-xs text-[#506159] dark:text-[#93A79E] tabular-nums">
              {t.spirituality.totalDhikrToday}: <strong className="text-[#111E19] dark:text-[#ECF3F0]">{formatNumber(tasbihTotalToday)}</strong>
            </p>
          </section>

          <aside className="space-y-6 lg:col-span-5">
            <section className="rounded-2xl border border-[#DAE3DE] bg-white p-6 dark:border-[#1E352C] dark:bg-[#0D1B16]">
              <h3 className="text-sm font-bold text-[#111E19] dark:text-[#ECF3F0]">{t.spirituality.target}</h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {[33, 99, 100, 1000, 0].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => onSetTasbihTarget(val)}
                    className={`min-h-[38px] rounded-xl px-4 text-xs font-semibold tabular-nums transition-colors ${
                      data.tasbih.target === val
                        ? 'bg-[#064E3B] text-white dark:bg-[#059669]'
                        : 'bg-[#F6F8F7] text-[#506159] hover:bg-[#EDF2EF] dark:bg-[#142720] dark:text-[#93A79E]'
                    }`}
                  >
                    {val === 0 ? t.spirituality.freeCount : formatNumber(val)}
                  </button>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-[#DAE3DE] bg-white p-4 dark:border-[#1E352C] dark:bg-[#0D1B16]">
              <div className="divide-y divide-[#EDF2EF] dark:divide-[#1E352C]">
                {TASBIH_PRESETS.map((p) => {
                  const selected = p.id === activePreset.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onSetTasbihPreset(p.id, p.defaultTarget)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl p-3 text-start transition-colors ${
                        selected
                          ? 'bg-[#EDF2EF] dark:bg-[#142720]'
                          : 'hover:bg-[#F6F8F7] dark:hover:bg-[#142720]/50'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#111E19] dark:text-[#ECF3F0]">
                          {p.transliteration}
                        </p>
                        <p className="truncate text-xs text-[#506159] dark:text-[#93A79E]">
                          {isAr ? p.meaningAr : p.meaningEn}
                        </p>
                      </div>
                      <span className="shrink-0 text-xs tabular-nums text-[#059669] dark:text-[#34D399]">
                        ×{formatNumber(p.defaultTarget)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </aside>
        </div>
      )}

      {/* TAB: Complete Prophetic Adhkar (14 Authentic Categories) */}
      {tab === 'adhkar' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full max-w-md">
              <Search className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-[#506159] dark:text-[#93A79E]" />
              <input
                type="search"
                value={adhkarSearch}
                onChange={(e) => setAdhkarSearch(e.target.value)}
                placeholder={isAr ? 'ابحث في كل الأذكار النبوية...' : 'Search all Prophetic adhkar...'}
                className="min-h-[44px] w-full rounded-xl border border-[#DAE3DE] bg-white ps-10 pe-4 text-sm text-[#111E19] focus:border-[#059669] focus:outline-none dark:border-[#1E352C] dark:bg-[#0D1B16] dark:text-[#ECF3F0]"
              />
            </div>
            <p className="text-xs font-semibold tabular-nums text-[#506159] dark:text-[#93A79E]">
              {isAr ? 'أذكار مكتملة اليوم:' : 'Completed today:'} {formatNumber(completedAdhkarCount)} /{' '}
              {formatNumber(adhkarItems.length)}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setAdhkarCat('all')}
              className={`min-h-[38px] rounded-xl px-4 text-xs font-semibold transition-colors whitespace-nowrap ${
                adhkarCat === 'all'
                  ? 'bg-[#064E3B] text-white dark:bg-[#059669]'
                  : 'bg-[#EDF2EF] text-[#506159] dark:bg-[#142720] dark:text-[#93A79E]'
              }`}
            >
              {isAr ? 'كل الأذكار' : 'All'} ({formatNumber(adhkarItems.length)})
            </button>
            {(Object.keys(ADHKAR_CATEGORY_META) as CompleteDhikrCategory[]).map((c) => {
              const countInCat = adhkarItems.filter((x) => x.category === c).length;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setAdhkarCat(c)}
                  className={`min-h-[38px] rounded-xl px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    adhkarCat === c
                      ? 'bg-[#064E3B] text-white dark:bg-[#059669]'
                      : 'bg-[#EDF2EF] text-[#506159] dark:bg-[#142720] dark:text-[#93A79E]'
                  }`}
                >
                  {isAr ? ADHKAR_CATEGORY_META[c].labelAr : ADHKAR_CATEGORY_META[c].labelEn}{' '}
                  <span className="opacity-70 tabular-nums">({formatNumber(countInCat)})</span>
                </button>
              );
            })}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {visibleAdhkar.map((item) => {
              const count = data.adhkarProgress[today]?.[item.id] ?? 0;
              const remaining = Math.max(0, item.repeat - count);
              const done = remaining === 0;
              return (
                <article
                  key={item.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#DAE3DE] bg-white p-6 dark:border-[#1E352C] dark:bg-[#0D1B16]"
                >
                  <div>
                    <p className="text-xs text-[#506159] dark:text-[#93A79E]">
                      {(() => {
                        const meta = ADHKAR_CATEGORY_META[item.category as CompleteDhikrCategory];
                        return meta ? (isAr ? meta.labelAr : meta.labelEn) : item.category;
                      })()}
                      <span className="mx-1.5 opacity-40" aria-hidden="true">·</span>
                      {item.reference}
                    </p>
                    <p className="font-quran mt-4 text-right text-xl leading-[2.05] text-[#064E3B] dark:text-[#ECF3F0]" dir="rtl">
                      {item.arabic}
                    </p>
                    <p className="mt-3 text-xs italic text-[#506159] dark:text-[#93A79E]">
                      {item.transliteration}
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-[#111E19] dark:text-[#D1E0D9]">
                      {isAr ? item.meaningAr : item.meaningEn}
                    </p>
                  </div>

                  <div className="mt-5 flex items-center gap-2 border-t border-[#EDF2EF] pt-4 dark:border-[#1E352C]">
                    <button
                      type="button"
                      onClick={() => onIncrementAdhkar(item.id, item.repeat)}
                      disabled={done}
                      className={`min-h-[42px] flex-1 rounded-xl px-4 text-xs font-semibold tabular-nums transition-colors ${
                        done
                          ? 'bg-[#EDF2EF] text-[#059669] dark:bg-[#142720] dark:text-[#34D399]'
                          : 'bg-[#064E3B] text-white hover:bg-[#059669] dark:bg-[#059669]'
                      }`}
                    >
                      {done
                        ? t.spirituality.completed
                        : `${t.spirituality.repeatLabel}: ${formatNumber(remaining)} ${t.spirituality.timesLeft}`}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyText(item.id, `${item.arabic}\n(${item.reference})`)}
                      aria-label={t.actions.copy}
                      className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border border-[#DAE3DE] text-[#506159] hover:bg-[#EDF2EF] dark:border-[#1E352C] dark:text-[#93A79E]"
                    >
                      {copiedId === item.id ? <Check className="h-4 w-4 text-[#059669]" /> : <Copy className="h-4 w-4" />}
                    </button>
                    {count > 0 && (
                      <button
                        type="button"
                        onClick={() => onResetAdhkar(item.id)}
                        aria-label={t.actions.reset}
                        className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border border-[#DAE3DE] text-[#506159] hover:bg-[#EDF2EF] dark:border-[#1E352C] dark:text-[#93A79E]"
                      >
                        <RotateCcw className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
          {visibleAdhkar.length === 0 && (
            <p className="rounded-2xl border border-[#DAE3DE] bg-white p-10 text-center text-sm text-[#506159] dark:border-[#1E352C] dark:bg-[#0D1B16] dark:text-[#93A79E]">
              {isAr ? 'لا توجد أذكار مطابقة لبحثك.' : 'No Adhkar match your search.'}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
