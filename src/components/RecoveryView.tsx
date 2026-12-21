import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Clock, Trash2, Wind } from 'lucide-react';
import { useI18n } from '../i18n';
import { SUPPORTED_CURRENCIES } from '../i18n/languages';
import { HEALTH_MILESTONES } from '../data/islamic';
import type { AppDataState, CravingLog, CravingTrigger, RecoveryProfile } from '../types/app';
import { computeRecoveryStats } from '../store/useAppStore';
import { ConfirmModal } from './ConfirmModal';
import { ImageWithFallback } from './ImageWithFallback';

const BREATH_IMG = '/src/assets/images/breathing_calm_nature_1797871295065.jpg';

interface RecoveryViewProps {
  data: AppDataState;
  initialTab?: string;
  onUpdateRecovery: (patch: Partial<RecoveryProfile>) => void;
  onAddCraving: (entry: Omit<CravingLog, 'id' | 'timestamp'>, resetClock?: boolean) => void;
  onDeleteCraving: (id: string) => void;
}

type BreathMode = '478' | 'box';
type BreathPhase = 'ready' | 'in' | 'hold' | 'out';

export const RecoveryView: React.FC<RecoveryViewProps> = ({
  data,
  initialTab,
  onUpdateRecovery,
  onAddCraving,
  onDeleteCraving,
}) => {
  const { t, lang, formatNumber, formatCurrency, formatDate } = useI18n();
  const [subTab, setSubTab] = useState<'timeline' | 'sos' | 'plan'>(
    initialTab === 'sos' ? 'sos' : initialTab === 'plan' ? 'plan' : 'timeline'
  );

  useEffect(() => {
    if (initialTab === 'sos' || initialTab === 'plan' || initialTab === 'timeline') {
      setSubTab(initialTab);
    }
  }, [initialTab]);

  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const syncNow = () => setNowMs(Date.now());
    const onVisibility = () => {
      if (document.visibilityState === 'visible') syncNow();
    };
    const id = window.setInterval(syncNow, 1000);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', syncNow);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', syncNow);
    };
  }, []);

  const stats = useMemo(() => computeRecoveryStats(data.recovery, nowMs), [data.recovery, nowMs]);

  // Breathing Exercise State
  const [breathMode, setBreathMode] = useState<BreathMode>('478');
  const [breathing, setBreathing] = useState(false);
  const [phase, setPhase] = useState<BreathPhase>('ready');
  const [phaseSec, setPhaseSec] = useState(0);
  const [urgeTimer, setUrgeTimer] = useState(300); // 5 minutes
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!breathing) {
      setPhase('ready');
      setPhaseSec(0);
      if (timerRef.current) window.clearInterval(timerRef.current);
      return;
    }

    const durations = breathMode === '478' ? { in: 4, hold: 7, out: 8 } : { in: 4, hold: 4, out: 4 };
    const sequence: { p: BreathPhase; d: number }[] = [
      { p: 'in', d: durations.in },
      { p: 'hold', d: durations.hold },
      { p: 'out', d: durations.out },
    ];
    let idx = 0;
    let remaining = sequence[0].d;
    setPhase(sequence[0].p);
    setPhaseSec(remaining);

    timerRef.current = window.setInterval(() => {
      setUrgeTimer((prev) => (prev > 0 ? prev - 1 : 0));
      remaining -= 1;
      if (remaining <= 0) {
        idx = (idx + 1) % sequence.length;
        remaining = sequence[idx].d;
        setPhase(sequence[idx].p);
      }
      setPhaseSec(remaining);
    }, 1000);

    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [breathing, breathMode]);

  // Craving log form
  const [intensity, setIntensity] = useState(3);
  const [trigger, setTrigger] = useState<CravingTrigger>('stress');
  const [slipModalOpen, setSlipModalOpen] = useState(false);

  // Plan edit form
  const toLocalInput = (iso: string) => {
    const d = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };
  const [quitInput, setQuitInput] = useState(() => toLocalInput(data.recovery.quitDateISO));
  const [cigsDay, setCigsDay] = useState(String(data.recovery.cigarettesPerDay));
  const [packCost, setPackCost] = useState(String(data.recovery.packCost));
  const [cigsPack, setCigsPack] = useState(String(data.recovery.cigarettesPerPack));
  const [currency, setCurrency] = useState(data.recovery.currency);
  const [motivation, setMotivation] = useState(data.recovery.motivation);
  const [planSavedMsg, setPlanSavedMsg] = useState(false);

  useEffect(() => {
    setQuitInput(toLocalInput(data.recovery.quitDateISO));
    setCigsDay(String(data.recovery.cigarettesPerDay));
    setPackCost(String(data.recovery.packCost));
    setCigsPack(String(data.recovery.cigarettesPerPack));
    setCurrency(data.recovery.currency);
    setMotivation(data.recovery.motivation);
  }, [data.recovery]);

  const handleSavePlan = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedDate = new Date(quitInput);
    onUpdateRecovery({
      quitDateISO: Number.isNaN(parsedDate.getTime()) ? data.recovery.quitDateISO : parsedDate.toISOString(),
      cigarettesPerDay: Math.max(1, Number(cigsDay) || 1),
      packCost: Math.max(0.1, Number(packCost) || 1),
      cigarettesPerPack: Math.max(1, Number(cigsPack) || 20),
      currency,
      motivation: motivation.trim(),
    });
    setPlanSavedMsg(true);
    window.setTimeout(() => setPlanSavedMsg(false), 3000);
  };

  const resistedTotal = data.cravings.filter((c) => c.outcome === 'resisted').length;
  const successRate =
    data.cravings.length > 0 ? Math.round((resistedTotal / data.cravings.length) * 100) : 100;

  const breathScale =
    phase === 'in' ? 'scale-110 opacity-100' : phase === 'hold' ? 'scale-110 opacity-95' : 'scale-75 opacity-80';
  const breathLabel =
    phase === 'in'
      ? t.recovery.breathIn
      : phase === 'hold'
      ? t.recovery.breathHold
      : phase === 'out'
      ? t.recovery.breathOut
      : t.recovery.breathReady;

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#111E19] dark:text-[#ECF3F0] sm:text-3xl">
            {t.recovery.title}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[#506159] dark:text-[#93A79E]">
            {t.recovery.subtitle}
          </p>
        </div>

        {/* Interactive Segmented Tabs */}
        <div className="inline-flex rounded-xl bg-[#EDF2EF] p-1 dark:bg-[#142720] self-start">
          {(
            [
              { id: 'timeline', label: t.recovery.milestonesTitle.split(' ')[0] },
              { id: 'sos', label: t.actions.cravingSos },
              { id: 'plan', label: t.actions.updateProfile.split(' ').slice(-1)[0] },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`min-h-[38px] rounded-lg px-4 text-xs font-semibold transition-colors whitespace-nowrap ${
                subTab === tab.id
                  ? 'bg-white text-[#064E3B] shadow-xs dark:bg-[#0D1B16] dark:text-[#34D399]'
                  : 'text-[#506159] hover:text-[#111E19] dark:text-[#93A79E] dark:hover:text-[#ECF3F0]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#DAE3DE] bg-white p-5 dark:border-[#1E352C] dark:bg-[#0D1B16]">
          <p className="text-xs text-[#506159] dark:text-[#93A79E]">{t.today.days}</p>
          <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[#064E3B] dark:text-[#34D399]">
            {formatNumber(stats.days)}d {formatNumber(stats.hours)}h
          </p>
        </div>
        <div className="rounded-2xl border border-[#DAE3DE] bg-white p-5 dark:border-[#1E352C] dark:bg-[#0D1B16]">
          <p className="text-xs text-[#506159] dark:text-[#93A79E]">{t.today.moneySaved}</p>
          <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[#111E19] dark:text-[#ECF3F0]">
            {formatCurrency(stats.moneySaved, data.recovery.currency, 0)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#DAE3DE] bg-white p-5 dark:border-[#1E352C] dark:bg-[#0D1B16]">
          <p className="text-xs text-[#506159] dark:text-[#93A79E]">{t.recovery.resistedCount}</p>
          <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[#111E19] dark:text-[#ECF3F0]">
            {formatNumber(resistedTotal)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#DAE3DE] bg-white p-5 dark:border-[#1E352C] dark:bg-[#0D1B16]">
          <p className="text-xs text-[#506159] dark:text-[#93A79E]">{t.recovery.resistanceRate}</p>
          <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[#A98134] dark:text-[#D4AE5F]">
            {formatNumber(successRate)}%
          </p>
        </div>
      </div>

      {/* TAB 1: Health Recovery Timeline */}
      {subTab === 'timeline' && (
        <section className="rounded-2xl border border-[#DAE3DE] bg-white p-6 dark:border-[#1E352C] dark:bg-[#0D1B16]">
          <h2 className="font-display text-lg font-bold text-[#111E19] dark:text-[#ECF3F0]">
            {t.recovery.milestonesTitle}
          </h2>
          <div className="mt-6 grid gap-5 md:grid-cols-2">
            {HEALTH_MILESTONES.map((ms) => {
              const pct = Math.min(100, (stats.elapsedMinutes / ms.minutes) * 100);
              const done = pct >= 100;
              return (
                <div
                  key={ms.id}
                  className="flex flex-col justify-between rounded-xl border border-[#EDF2EF] bg-[#F6F8F7]/60 p-4 dark:border-[#1E352C] dark:bg-[#142720]/45"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#064E3B] dark:text-[#34D399]">
                        {lang === 'ar' ? ms.timeframeAr : ms.timeframeEn}
                      </span>
                      <span className="inline-flex items-center gap-1 tabular-nums text-[#506159] dark:text-[#93A79E]">
                        {done ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5 text-[#059669]" />
                            <span>{t.recovery.achieved}</span>
                          </>
                        ) : (
                          <>
                            <Clock className="h-3.5 w-3.5" />
                            <span>{formatNumber(Math.round(pct))}%</span>
                          </>
                        )}
                      </span>
                    </div>
                    <h3 className="mt-2 font-display text-sm font-bold text-[#111E19] dark:text-[#ECF3F0]">
                      {lang === 'ar' ? ms.labelAr : ms.labelEn}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#506159] dark:text-[#93A79E]">
                      {lang === 'ar' ? ms.descAr : ms.descEn}
                    </p>
                  </div>
                  <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-[#DAE3DE] dark:bg-[#1E352C]">
                    <div
                      className="h-full rounded-full bg-[#059669] transition-all duration-300 dark:bg-[#10B981]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 2: Craving SOS & Breathing Coach */}
      {subTab === 'sos' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="relative overflow-hidden rounded-2xl border border-[#DAE3DE] bg-white p-6 lg:col-span-7 dark:border-[#1E352C] dark:bg-[#0D1B16]">
            <div className="relative z-10 flex flex-col items-center text-center">
              <div className="flex items-center gap-2 text-[#064E3B] dark:text-[#34D399]">
                <Wind className="h-5 w-5" />
                <h2 className="font-display text-lg font-bold">{t.recovery.sosTitle}</h2>
              </div>
              <p className="mt-2 max-w-md text-sm text-[#506159] dark:text-[#93A79E]">{t.recovery.sosDesc}</p>

              {/* Mode Switch */}
              <div className="mt-5 inline-flex rounded-xl bg-[#EDF2EF] p-1 dark:bg-[#142720]">
                <button
                  type="button"
                  onClick={() => {
                    setBreathing(false);
                    setBreathMode('478');
                  }}
                  className={`min-h-[36px] rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    breathMode === '478'
                      ? 'bg-white text-[#064E3B] shadow-xs dark:bg-[#0D1B16] dark:text-[#34D399]'
                      : 'text-[#506159] dark:text-[#93A79E]'
                  }`}
                >
                  {t.recovery.breathCycle}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBreathing(false);
                    setBreathMode('box');
                  }}
                  className={`min-h-[36px] rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    breathMode === 'box'
                      ? 'bg-white text-[#064E3B] shadow-xs dark:bg-[#0D1B16] dark:text-[#34D399]'
                      : 'text-[#506159] dark:text-[#93A79E]'
                  }`}
                >
                  {t.recovery.boxCycle}
                </button>
              </div>

              {/* Animated Breathing Sphere */}
              <div className="relative my-8 flex h-52 w-52 items-center justify-center">
                <div
                  className={`absolute inset-0 rounded-full bg-gradient-to-br from-[#064E3B]/20 to-[#059669]/35 transition-transform duration-[4000ms] ease-in-out ${breathScale}`}
                />
                <div
                  className={`flex h-36 w-36 flex-col items-center justify-center rounded-full bg-[#064E3B] text-white transition-transform duration-[4000ms] ease-in-out dark:bg-[#059669] ${breathScale}`}
                >
                  <span className="font-display text-lg font-bold">{breathLabel}</span>
                  {breathing && (
                    <span className="mt-1 text-2xl font-bold tabular-nums">{formatNumber(phaseSec)}</span>
                  )}
                </div>
              </div>

              <div className="text-xs text-[#506159] dark:text-[#93A79E] tabular-nums">
                {t.recovery.timerRemaining}: {formatNumber(Math.floor(urgeTimer / 60))}:
                {String(urgeTimer % 60).padStart(2, '0')}
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (!breathing) setUrgeTimer(300);
                    setBreathing((b) => !b);
                  }}
                  className="min-h-[44px] rounded-xl bg-[#064E3B] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#059669] dark:bg-[#059669] dark:hover:bg-[#10B981]"
                >
                  {breathing ? t.actions.stop : t.actions.startBreathing}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBreathing(false);
                    setUrgeTimer(300);
                  }}
                  className="min-h-[44px] rounded-xl border border-[#DAE3DE] px-5 text-sm font-medium text-[#111E19] hover:bg-[#EDF2EF] dark:border-[#1E352C] dark:text-[#ECF3F0] dark:hover:bg-[#142720]"
                >
                  {t.actions.reset}
                </button>
              </div>
            </div>

            <div className="mt-8 overflow-hidden rounded-xl">
              <ImageWithFallback
                src={BREATH_IMG}
                alt="Calm morning mist through emerald pine and olive trees"
                fallbackLabel={t.brand}
                className="h-36 w-full object-cover"
              />
            </div>
          </section>

          {/* Log Craving + History */}
          <div className="space-y-6 lg:col-span-5">
            <section className="rounded-2xl border border-[#DAE3DE] bg-white p-6 dark:border-[#1E352C] dark:bg-[#0D1B16]">
              <h2 className="font-display text-lg font-bold text-[#111E19] dark:text-[#ECF3F0]">
                {t.recovery.logCraving}
              </h2>

              <div className="mt-4 space-y-4">
                <div>
                  <label className="text-xs font-medium text-[#506159] dark:text-[#93A79E]">
                    {t.recovery.intensity}: <strong className="text-[#111E19] dark:text-[#ECF3F0] tabular-nums">{formatNumber(intensity)} / 5</strong>
                  </label>
                  <div className="mt-2 grid grid-cols-5 gap-2">
                    {[1, 2, 3, 4, 5].map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setIntensity(lvl)}
                        className={`min-h-[42px] rounded-xl text-sm font-bold tabular-nums transition-colors ${
                          intensity === lvl
                            ? 'bg-[#064E3B] text-white dark:bg-[#059669]'
                            : 'bg-[#F6F8F7] text-[#111E19] hover:bg-[#EDF2EF] dark:bg-[#142720] dark:text-[#ECF3F0]'
                        }`}
                      >
                        {formatNumber(lvl)}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-xs font-medium text-[#506159] dark:text-[#93A79E]">
                    {t.recovery.trigger}
                  </label>
                  <select
                    value={trigger}
                    onChange={(e) => setTrigger(e.target.value as CravingTrigger)}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#DAE3DE] bg-[#F6F8F7] px-3 text-sm text-[#111E19] focus:border-[#059669] focus:outline-none dark:border-[#1E352C] dark:bg-[#142720] dark:text-[#ECF3F0]"
                  >
                    {(Object.keys(t.recovery.triggers) as CravingTrigger[]).map((key) => (
                      <option key={key} value={key}>
                        {t.recovery.triggers[key]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => onAddCraving({ intensity, trigger, outcome: 'resisted' }, false)}
                    className="min-h-[44px] rounded-xl bg-[#059669] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#047857]"
                  >
                    {t.recovery.resisted}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSlipModalOpen(true)}
                    className="min-h-[44px] rounded-xl border border-rose-200 px-4 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-300 dark:hover:bg-rose-950/40"
                  >
                    {t.actions.logSlip}
                  </button>
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-[#DAE3DE] bg-white p-6 dark:border-[#1E352C] dark:bg-[#0D1B16]">
              <h3 className="font-display text-base font-bold text-[#111E19] dark:text-[#ECF3F0]">
                {t.recovery.cravingHistory}
              </h3>
              <div className="mt-4 divide-y divide-[#EDF2EF] dark:divide-[#1E352C]">
                {data.cravings.length === 0 ? (
                  <p className="py-5 text-sm text-[#506159] dark:text-[#93A79E]">{t.recovery.noCravings}</p>
                ) : (
                  data.cravings.slice(0, 8).map((c) => (
                    <div key={c.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#111E19] dark:text-[#ECF3F0]">
                          {t.recovery.triggers[c.trigger]}
                          <span className="mx-1.5 opacity-40" aria-hidden="true">·</span>
                          <span className={c.outcome === 'resisted' ? 'text-[#059669] dark:text-[#34D399]' : 'text-rose-600 dark:text-rose-400'}>
                            {c.outcome === 'resisted' ? t.recovery.resisted : t.recovery.slipped}
                          </span>
                        </p>
                        <p className="text-xs tabular-nums text-[#506159] dark:text-[#93A79E]">
                          {formatDate(new Date(c.timestamp), { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          <span className="mx-1.5 opacity-40" aria-hidden="true">·</span>
                          {t.recovery.intensity} {formatNumber(c.intensity)}/5
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteCraving(c.id)}
                        aria-label={t.actions.delete}
                        className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#506159] hover:bg-[#EDF2EF] hover:text-rose-600 dark:text-[#93A79E] dark:hover:bg-[#142720]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* TAB 3: Editable Quit Plan */}
      {subTab === 'plan' && (
        <section className="max-w-2xl rounded-2xl border border-[#DAE3DE] bg-white p-6 dark:border-[#1E352C] dark:bg-[#0D1B16]">
          <h2 className="font-display text-lg font-bold text-[#111E19] dark:text-[#ECF3F0]">
            {t.actions.updateProfile}
          </h2>
          <p className="mt-1 text-xs text-[#506159] dark:text-[#93A79E]">{t.recovery.profileSavedNote}</p>

          <form onSubmit={handleSavePlan} className="mt-5 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="text-xs font-medium text-[#506159] dark:text-[#93A79E]">{t.recovery.quitDate}</label>
              <input
                type="datetime-local"
                value={quitInput}
                onChange={(e) => setQuitInput(e.target.value)}
                required
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#DAE3DE] bg-[#F6F8F7] px-3 text-sm tabular-nums text-[#111E19] focus:border-[#059669] focus:outline-none dark:border-[#1E352C] dark:bg-[#142720] dark:text-[#ECF3F0]"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-[#506159] dark:text-[#93A79E]">{t.recovery.cigsPerDay}</label>
              <input
                type="number"
                min={1}
                max={120}
                value={cigsDay}
                onChange={(e) => setCigsDay(e.target.value)}
                required
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#DAE3DE] bg-[#F6F8F7] px-3 text-sm tabular-nums text-[#111E19] focus:border-[#059669] focus:outline-none dark:border-[#1E352C] dark:bg-[#142720] dark:text-[#ECF3F0]"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-[#506159] dark:text-[#93A79E]">{t.recovery.cigsPerPack}</label>
              <input
                type="number"
                min={1}
                max={100}
                value={cigsPack}
                onChange={(e) => setCigsPack(e.target.value)}
                required
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#DAE3DE] bg-[#F6F8F7] px-3 text-sm tabular-nums text-[#111E19] focus:border-[#059669] focus:outline-none dark:border-[#1E352C] dark:bg-[#142720] dark:text-[#ECF3F0]"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-[#506159] dark:text-[#93A79E]">{t.recovery.packCost}</label>
              <input
                type="number"
                min={0.1}
                step="0.01"
                value={packCost}
                onChange={(e) => setPackCost(e.target.value)}
                required
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#DAE3DE] bg-[#F6F8F7] px-3 text-sm tabular-nums text-[#111E19] focus:border-[#059669] focus:outline-none dark:border-[#1E352C] dark:bg-[#142720] dark:text-[#ECF3F0]"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-[#506159] dark:text-[#93A79E]">{t.recovery.currency}</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#DAE3DE] bg-[#F6F8F7] px-3 text-sm text-[#111E19] focus:border-[#059669] focus:outline-none dark:border-[#1E352C] dark:bg-[#142720] dark:text-[#ECF3F0]"
              >
                {SUPPORTED_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} — {c.label} ({c.symbol})
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="text-xs font-medium text-[#506159] dark:text-[#93A79E]">{t.recovery.motivation}</label>
              <textarea
                rows={3}
                value={motivation}
                onChange={(e) => setMotivation(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#DAE3DE] bg-[#F6F8F7] p-3 text-sm text-[#111E19] focus:border-[#059669] focus:outline-none dark:border-[#1E352C] dark:bg-[#142720] dark:text-[#ECF3F0]"
              />
            </div>

            <div className="flex items-center gap-4 sm:col-span-2">
              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-[#064E3B] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#059669] dark:bg-[#059669] dark:hover:bg-[#10B981]"
              >
                {t.actions.save}
              </button>
              {planSavedMsg && (
                <span className="text-sm font-medium text-[#059669] dark:text-[#34D399]">
                  {t.recovery.saveProfileSuccess}
                </span>
              )}
            </div>
          </form>
        </section>
      )}

      <ConfirmModal
        open={slipModalOpen}
        title={t.actions.logSlip}
        message={t.recovery.slipWarning}
        confirmLabel={t.recovery.resetClock}
        cancelLabel={t.actions.cancel}
        destructive
        secondaryAction={{
          label: t.recovery.keepClock,
          onClick: () => {
            onAddCraving({ intensity, trigger, outcome: 'slipped' }, false);
            setSlipModalOpen(false);
          },
        }}
        onConfirm={() => {
          onAddCraving({ intensity, trigger, outcome: 'slipped' }, true);
          setSlipModalOpen(false);
        }}
        onCancel={() => setSlipModalOpen(false)}
      />
    </div>
  );
};
