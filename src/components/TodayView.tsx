import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  BookOpen,
  Check,
  HeartPulse,
  MoonStar,
  ScrollText,
  ShieldAlert,
  SunMedium,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { QURAN_REFLECTIONS } from '../data/islamic';
import type { AppDataState, NavRoute } from '../types/app';
import { computeRecoveryStats, computeUserLevel, getLastNDays, todayKey } from '../store/useAppStore';
import { calculatePrayerTimes, getNextPrayer } from '../utils/prayerMath';
import { ImageWithFallback } from './ImageWithFallback';

const HERO_IMG = '/src/assets/images/hero_emerald_sanctuary_1797871295186.jpg';

interface TodayViewProps {
  data: AppDataState;
  onNavigate: (route: NavRoute, subTab?: string) => void;
  onToggleHabit: (id: string, dateKey?: string) => void;
}

export const TodayView: React.FC<TodayViewProps> = ({ data, onNavigate, onToggleHabit }) => {
  const { t, isRTL, formatNumber, formatCurrency, formatDate, formatHijriDate, formatTime, lang } = useI18n();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [selectedDay, setSelectedDay] = useState(() => todayKey());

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

  const now = useMemo(() => new Date(nowMs), [nowMs]);
  const stats = useMemo(() => computeRecoveryStats(data.recovery, nowMs), [data.recovery, nowMs]);
  const levelInfo = useMemo(() => computeUserLevel(data, nowMs), [data, nowMs]);

  const prayers = useMemo(
    () => calculatePrayerTimes(now, data.location.lat, data.location.lng, data.location.method),
    [now.toDateString(), data.location.lat, data.location.lng, data.location.method]
  );
  const nextPrayer = useMemo(() => getNextPrayer(prayers, now), [prayers, now]);

  const greeting = useMemo(() => {
    const h = now.getHours();
    if (h < 12) return t.today.greetingMorning;
    if (h < 18) return t.today.greetingAfternoon;
    return t.today.greetingEvening;
  }, [now, t]);

  const weekDays = useMemo(() => getLastNDays(7), []);

  const dailyVerse = useMemo(() => {
    const idx = now.getDate() % QURAN_REFLECTIONS.length;
    return QURAN_REFLECTIONS[idx];
  }, [now]);

  const smartTip = useMemo(() => {
    if (stats.elapsedDays < 3) return t.today.stageEarly;
    if (stats.elapsedDays < 14) return t.today.stageWeek;
    if (stats.elapsedDays < 60) return t.today.stageMonth;
    return t.today.stageLong;
  }, [stats.elapsedDays, t]);

  const countdownStr = useMemo(() => {
    const totalSec = Math.max(0, Math.floor(nextPrayer.msUntil / 1000));
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    return `${formatNumber(h)}${t.today.hoursUnit} ${formatNumber(m)}${t.today.minsUnit}`;
  }, [nextPrayer.msUntil, formatNumber, t]);

  const regainedFormatted = useMemo(() => {
    const hrs = Math.floor(stats.minutesRegained / 60);
    const mins = stats.minutesRegained % 60;
    if (hrs === 0) return `${formatNumber(mins)} ${t.today.minsUnit}`;
    return `${formatNumber(hrs)} ${t.today.hoursUnit} ${formatNumber(mins)} ${t.today.minsUnit}`;
  }, [stats.minutesRegained, formatNumber, t]);

  const completedOnSelected = data.habits.filter((h) => h.completedDates.includes(selectedDay)).length;
  const totalHabits = data.habits.length;
  const ArrowIcon = isRTL ? ArrowLeft : ArrowRight;

  return (
    <div className="space-y-6 pb-8">
      {/* Greeting & Date Row */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-[#506159] dark:text-[#93A79E]">
            {formatDate(now, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
            <span className="mx-2 opacity-50" aria-hidden="true">·</span>
            <span>{formatHijriDate(now)}</span>
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#111E19] dark:text-[#ECF3F0] sm:text-3xl">
            {greeting}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('recovery', 'sos')}
          className="mt-2 inline-flex min-h-[44px] items-center justify-center gap-2 self-start rounded-xl bg-[#064E3B] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#059669] sm:mt-0 sm:self-auto dark:bg-[#059669] dark:hover:bg-[#10B981] whitespace-nowrap shrink-0"
        >
          <ShieldAlert className="h-4 w-4" />
          <span>{t.actions.cravingSos}</span>
        </button>
      </div>

      {/* Hero Split Banner: Focal Anchor */}
      <section className="relative overflow-hidden rounded-3xl bg-[#064E3B] text-white">
        <div className="grid items-stretch lg:grid-cols-12">
          <div className="relative z-10 flex flex-col justify-between p-6 sm:p-8 lg:col-span-7">
            <div>
              <p className="text-xs font-medium tracking-wide text-emerald-100/80">
                {t.today.smokeFreeTitle}
                <span className="mx-2 opacity-50" aria-hidden="true">·</span>
                <span>{data.location.city}, {data.location.country}</span>
              </p>

              {/* Live Smoke-Free Timer */}
              <div className="mt-5 grid grid-cols-4 gap-3 sm:gap-5">
                {[
                  { value: stats.days, label: t.today.days },
                  { value: stats.hours, label: t.today.hours },
                  { value: stats.minutes, label: t.today.minutes },
                  { value: stats.seconds, label: t.today.seconds },
                ].map((unit) => (
                  <div key={unit.label}>
                    <div className="font-display text-3xl font-bold leading-none tabular-nums sm:text-5xl">
                      {formatNumber(unit.value)}
                    </div>
                    <div className="mt-1.5 text-xs text-emerald-100/75">{unit.label}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-8 space-y-4 border-t border-white/15 pt-5">
              <div>
                <div className="flex items-center justify-between text-xs text-emerald-100/85 tabular-nums">
                  <span className="font-semibold text-white">
                    {t.account.levelLabel} {formatNumber(levelInfo.level)}
                  </span>
                  <span>
                    {formatNumber(levelInfo.xpIntoLevel)} / {formatNumber(levelInfo.nextLevelXp)} {t.account.xpLabel}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full rounded-full bg-[#D4AE5F] transition-all duration-300"
                    style={{ width: `${levelInfo.progressPct}%` }}
                  />
                </div>
              </div>
              <p className="max-w-xl text-sm leading-relaxed text-emerald-50/90">
                “{data.recovery.motivation || t.recovery.defaultMotivation}”
              </p>
            </div>
          </div>

          <div className="relative min-h-[200px] lg:col-span-5 lg:min-h-full">
            <ImageWithFallback
              src={HERO_IMG}
              alt="Peaceful emerald architectural courtyard at dawn"
              fallbackLabel={t.brand}
              className="h-full w-full object-cover"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#064E3B]/80 via-[#064E3B]/20 to-transparent lg:bg-gradient-to-r lg:from-[#064E3B]/85 lg:via-[#064E3B]/20 lg:to-transparent" />
          </div>
        </div>
      </section>

      {/* Full-width 3+1 Metrics Row */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate('finance')}
          className="rounded-2xl border border-[#DAE3DE] bg-white p-5 text-start transition-colors hover:border-[#059669]/50 dark:border-[#1E352C] dark:bg-[#0D1B16] dark:hover:border-[#10B981]/50"
        >
          <p className="text-xs text-[#506159] dark:text-[#93A79E]">{t.today.moneySaved}</p>
          <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#064E3B] dark:text-[#34D399]">
            {formatCurrency(stats.moneySaved, data.recovery.currency, 0)}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('recovery')}
          className="rounded-2xl border border-[#DAE3DE] bg-white p-5 text-start transition-colors hover:border-[#059669]/50 dark:border-[#1E352C] dark:bg-[#0D1B16] dark:hover:border-[#10B981]/50"
        >
          <p className="text-xs text-[#506159] dark:text-[#93A79E]">{t.today.cigarettesAvoided}</p>
          <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#111E19] dark:text-[#ECF3F0]">
            {formatNumber(stats.cigsAvoided)}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('recovery')}
          className="rounded-2xl border border-[#DAE3DE] bg-white p-5 text-start transition-colors hover:border-[#059669]/50 dark:border-[#1E352C] dark:bg-[#0D1B16] dark:hover:border-[#10B981]/50"
        >
          <p className="text-xs text-[#506159] dark:text-[#93A79E]">{t.today.lifeRegained}</p>
          <p className="mt-2 font-display text-xl font-bold tabular-nums text-[#111E19] dark:text-[#ECF3F0] sm:text-2xl">
            {regainedFormatted}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('spirituality', 'prayers')}
          className="rounded-2xl border border-[#DAE3DE] bg-white p-5 text-start transition-colors hover:border-[#059669]/50 dark:border-[#1E352C] dark:bg-[#0D1B16] dark:hover:border-[#10B981]/50"
        >
          <p className="text-xs text-[#506159] dark:text-[#93A79E]">
            {t.today.nextPrayer} · {t.spirituality.prayerNames[nextPrayer.name]}
          </p>
          <p className="mt-2 font-display text-2xl font-bold tabular-nums text-[#A98134] dark:text-[#D4AE5F]">
            {formatTime(nextPrayer.time)}
          </p>
          <p className="mt-0.5 text-xs tabular-nums text-[#506159] dark:text-[#93A79E]">
            {t.today.inLabel} {countdownStr}
          </p>
        </button>
      </div>

      {/* Main Content 2-Column Layout */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Weekly Strip + Daily Habits */}
        <div className="space-y-6 lg:col-span-7">
          <section className="rounded-2xl border border-[#DAE3DE] bg-white p-5 sm:p-6 dark:border-[#1E352C] dark:bg-[#0D1B16]">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#111E19] dark:text-[#ECF3F0]">
                  {t.today.dailyHabits}
                </h2>
                <p className="text-xs text-[#506159] dark:text-[#93A79E] tabular-nums">
                  {formatNumber(completedOnSelected)} / {formatNumber(totalHabits)} {t.today.completedToday}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('habits')}
                className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold text-[#064E3B] hover:text-[#059669] dark:text-[#34D399] whitespace-nowrap"
              >
                <span>{t.actions.viewAll}</span>
                <ArrowIcon className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Interactive 7-day Date Strip */}
            <div className="mt-4 grid grid-cols-7 gap-1.5 sm:gap-2">
              {weekDays.map((key) => {
                const [y, m, d] = key.split('-').map(Number);
                const dt = new Date(y, m - 1, d);
                const active = key === selectedDay;
                const dayCount = data.habits.filter((h) => h.completedDates.includes(key)).length;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedDay(key)}
                    className={`flex min-h-[58px] flex-col items-center justify-center rounded-xl py-2 transition-colors ${
                      active
                        ? 'bg-[#064E3B] text-white dark:bg-[#059669]'
                        : 'bg-[#F6F8F7] text-[#111E19] hover:bg-[#EDF2EF] dark:bg-[#142720] dark:text-[#ECF3F0]'
                    }`}
                  >
                    <span className={`text-[11px] ${active ? 'text-emerald-100' : 'text-[#506159] dark:text-[#93A79E]'}`}>
                      {formatDate(dt, { weekday: 'narrow' })}
                    </span>
                    <span className="mt-0.5 text-sm font-bold tabular-nums">{formatNumber(d)}</span>
                    <span className={`text-[10px] tabular-nums ${active ? 'text-emerald-200' : 'text-[#059669] dark:text-[#34D399]'}`}>
                      {dayCount > 0 ? formatNumber(dayCount) : '·'}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Habit Rows */}
            <div className="mt-5 divide-y divide-[#EDF2EF] dark:divide-[#1E352C]">
              {data.habits.length === 0 ? (
                <p className="py-6 text-center text-sm text-[#506159] dark:text-[#93A79E]">{t.today.noHabitsYet}</p>
              ) : (
                data.habits.slice(0, 5).map((habit) => {
                  const done = habit.completedDates.includes(selectedDay);
                  return (
                    <button
                      key={habit.id}
                      type="button"
                      onClick={() => onToggleHabit(habit.id, selectedDay)}
                      className="flex min-h-[56px] w-full items-center justify-between gap-4 py-3 text-start transition-colors hover:opacity-90"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors ${
                            done
                              ? 'border-[#059669] bg-[#059669] text-white'
                              : 'border-[#B8C7C0] bg-transparent dark:border-[#2C4B3F]'
                          }`}
                        >
                          {done && <Check className="h-3.5 w-3.5" strokeWidth={2.5} />}
                        </span>
                        <div className="min-w-0">
                          <p
                            className={`truncate text-sm font-medium ${
                              done
                                ? 'text-[#506159] line-through dark:text-[#93A79E]'
                                : 'text-[#111E19] dark:text-[#ECF3F0]'
                            }`}
                          >
                            {habit.title}
                          </p>
                          <p className="text-xs text-[#506159] dark:text-[#93A79E]">
                            {t.habits.categories[habit.category]}
                          </p>
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </section>

          {/* Quick Actions Grid */}
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: t.spirituality.tabs.quran, icon: BookOpen, action: () => onNavigate('spirituality', 'quran') },
              { label: t.spirituality.tabs.hadith, icon: ScrollText, action: () => onNavigate('spirituality', 'hadith') },
              { label: t.spirituality.tabs.adhkar, icon: SunMedium, action: () => onNavigate('spirituality', 'adhkar') },
              { label: t.today.openTasbih, icon: MoonStar, action: () => onNavigate('spirituality', 'tasbih') },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.action}
                className="flex min-h-[76px] flex-col items-start justify-between rounded-2xl border border-[#DAE3DE] bg-white p-4 text-start transition-colors hover:border-[#059669]/60 hover:bg-[#EDF2EF]/40 dark:border-[#1E352C] dark:bg-[#0D1B16] dark:hover:bg-[#142720]"
              >
                <item.icon className="h-5 w-5 text-[#064E3B] dark:text-[#34D399]" strokeWidth={1.75} />
                <span className="mt-2 text-xs font-semibold text-[#111E19] dark:text-[#ECF3F0] leading-tight">
                  {item.label}
                </span>
              </button>
            ))}
          </section>
        </div>

        {/* Right: Daily Verse + Smart Guidance */}
        <div className="space-y-6 lg:col-span-5">
          <section className="rounded-2xl border border-[#DAE3DE] bg-white p-6 dark:border-[#1E352C] dark:bg-[#0D1B16]">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold text-[#111E19] dark:text-[#ECF3F0]">
                {t.today.dailyReflection}
              </h2>
              <span className="text-xs text-[#506159] dark:text-[#93A79E]">
                {lang === 'ar' ? dailyVerse.surahAr : dailyVerse.surahEn} · {dailyVerse.reference}
              </span>
            </div>
            <p className="font-quran mt-5 text-right text-xl text-[#064E3B] dark:text-[#ECF3F0] sm:text-2xl" dir="rtl">
              {dailyVerse.arabic}
            </p>
            <p className="mt-4 text-sm leading-relaxed text-[#506159] dark:text-[#93A79E]">
              {lang === 'ar' ? dailyVerse.meaningAr : dailyVerse.meaningEn}
            </p>
            <button
              type="button"
              onClick={() => onNavigate('spirituality', 'quran')}
              className="mt-5 inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold text-[#064E3B] hover:text-[#059669] dark:text-[#34D399]"
            >
              <span>{t.spirituality.tabs.quran}</span>
              <ArrowIcon className="h-3.5 w-3.5" />
            </button>
          </section>

          <section className="rounded-2xl border border-[#DAE3DE] bg-[#EDF2EF]/70 p-6 dark:border-[#1E352C] dark:bg-[#10221C]">
            <div className="flex items-center gap-2 text-[#064E3B] dark:text-[#34D399]">
              <HeartPulse className="h-4 w-4" strokeWidth={2} />
              <h2 className="font-display text-base font-bold">{t.today.smartTipTitle}</h2>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[#1E3028] dark:text-[#D1E0D9]">
              {smartTip}
            </p>
            <button
              type="button"
              onClick={() => onNavigate('guidance')}
              className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold text-[#064E3B] hover:text-[#059669] dark:text-[#34D399]"
            >
              <span>{t.nav.guidance}</span>
              <ArrowIcon className="h-3.5 w-3.5" />
            </button>
          </section>
        </div>
      </div>
    </div>
  );
};
