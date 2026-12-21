import React, { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, Search, X } from 'lucide-react';
import { useI18n } from '../i18n';
import { PRACTICAL_GUIDES, type PracticalGuide } from '../data/islamic';
import type { AppDataState } from '../types/app';
import { todayKey } from '../store/useAppStore';

interface GuidanceViewProps {
  data: AppDataState;
}

export const GuidanceView: React.FC<GuidanceViewProps> = ({ data }) => {
  const { t, lang, formatNumber } = useI18n();
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<'all' | PracticalGuide['category']>('all');
  const [activeGuide, setActiveGuide] = useState<PracticalGuide | null>(null);

  const today = todayKey();
  const prayersDone = (data.prayerLogs[today] ?? []).length;
  const habitsDone = data.habits.filter((h) => h.completedDates.includes(today)).length;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PRACTICAL_GUIDES.filter((g) => {
      if (cat !== 'all' && g.category !== cat) return false;
      if (!q) return true;
      return (
        g.titleEn.toLowerCase().includes(q) ||
        g.titleAr.includes(q) ||
        g.summaryEn.toLowerCase().includes(q) ||
        g.summaryAr.includes(q)
      );
    });
  }, [query, cat]);

  const focusItems = [
    { text: t.guidance.focusPrayer, done: prayersDone >= 5 },
    { text: t.guidance.focusRecovery, done: data.cravings.some((c) => c.outcome === 'resisted') },
    { text: t.guidance.focusHabit, done: habitsDone >= 1 },
    { text: t.guidance.focusFinance, done: data.goals.length > 0 },
  ];

  return (
    <div className="space-y-6 pb-8">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#111E19] dark:text-[#ECF3F0] sm:text-3xl">
          {t.guidance.title}
        </h1>
        <p className="mt-1 text-sm text-[#506159] dark:text-[#93A79E]">{t.guidance.subtitle}</p>
      </div>

      {/* Dynamic Daily Focus Plan */}
      <section className="rounded-2xl border border-[#DAE3DE] bg-white p-6 dark:border-[#1E352C] dark:bg-[#0D1B16]">
        <h2 className="font-display text-lg font-bold text-[#111E19] dark:text-[#ECF3F0]">
          {t.guidance.planTitle}
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {focusItems.map((item) => (
            <div
              key={item.text}
              className="flex items-start gap-3 rounded-xl bg-[#F6F8F7] p-4 dark:bg-[#142720]"
            >
              <CheckCircle2
                className={`mt-0.5 h-4 w-4 shrink-0 ${
                  item.done ? 'text-[#059669] dark:text-[#34D399]' : 'text-[#9BAEA6] dark:text-[#426356]'
                }`}
              />
              <span className="text-sm text-[#111E19] dark:text-[#ECF3F0]">{item.text}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Search & Category Filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full max-w-md">
          <Search className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-[#506159] dark:text-[#93A79E]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.guidance.searchPlaceholder}
            className="min-h-[44px] w-full rounded-xl border border-[#DAE3DE] bg-white ps-10 pe-4 text-sm text-[#111E19] focus:border-[#059669] focus:outline-none dark:border-[#1E352C] dark:bg-[#0D1B16] dark:text-[#ECF3F0]"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {(['all', 'cessation', 'habits', 'finance', 'spiritual'] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCat(c)}
              className={`min-h-[38px] rounded-xl px-4 text-xs font-semibold transition-colors whitespace-nowrap ${
                cat === c
                  ? 'bg-[#064E3B] text-white dark:bg-[#059669]'
                  : 'bg-[#EDF2EF] text-[#506159] dark:bg-[#142720] dark:text-[#93A79E]'
              }`}
            >
              {t.guidance.categories[c]}
            </button>
          ))}
        </div>
      </div>

      {/* Guides Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        {filtered.length === 0 ? (
          <p className="col-span-full py-10 text-center text-sm text-[#506159] dark:text-[#93A79E]">
            {t.guidance.emptySearch}
          </p>
        ) : (
          filtered.map((guide) => (
            <button
              key={guide.id}
              type="button"
              onClick={() => setActiveGuide(guide)}
              className="flex flex-col items-start rounded-2xl border border-[#DAE3DE] bg-white p-6 text-start transition-colors hover:border-[#059669]/60 dark:border-[#1E352C] dark:bg-[#0D1B16]"
            >
              <p className="text-xs text-[#506159] dark:text-[#93A79E]">
                {t.guidance.categories[guide.category]}
                <span className="mx-1.5 opacity-40" aria-hidden="true">·</span>
                {formatNumber(guide.readMinutes)} {t.guidance.readTime}
              </p>
              <h3 className="mt-2 font-display text-lg font-bold text-[#111E19] dark:text-[#ECF3F0]">
                {lang === 'ar' ? guide.titleAr : guide.titleEn}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#506159] dark:text-[#93A79E]">
                {lang === 'ar' ? guide.summaryAr : guide.summaryEn}
              </p>
              <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#064E3B] dark:text-[#34D399]">
                <BookOpen className="h-3.5 w-3.5" />
                <span>{t.guidance.libraryTitle}</span>
              </span>
            </button>
          ))
        )}
      </div>

      {/* Guide Reader Modal */}
      {activeGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setActiveGuide(null)}
        >
          <div
            className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#DAE3DE] bg-white p-6 sm:p-8 dark:border-[#1E352C] dark:bg-[#0D1B16]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-[#506159] dark:text-[#93A79E]">
                  {t.guidance.categories[activeGuide.category]}
                  <span className="mx-1.5 opacity-40" aria-hidden="true">·</span>
                  {formatNumber(activeGuide.readMinutes)} {t.guidance.readTime}
                </p>
                <h2 className="mt-1 font-display text-xl font-bold text-[#111E19] dark:text-[#ECF3F0]">
                  {lang === 'ar' ? activeGuide.titleAr : activeGuide.titleEn}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveGuide(null)}
                aria-label={t.actions.close}
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[#506159] hover:bg-[#EDF2EF] dark:text-[#93A79E] dark:hover:bg-[#142720]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-[#506159] dark:text-[#93A79E]">
              {lang === 'ar' ? activeGuide.summaryAr : activeGuide.summaryEn}
            </p>
            <ol className="mt-6 space-y-3">
              {(lang === 'ar' ? activeGuide.stepsAr : activeGuide.stepsEn).map((step, i) => (
                <li
                  key={step}
                  className="flex items-start gap-3 rounded-xl bg-[#F6F8F7] p-3.5 text-sm leading-relaxed text-[#111E19] dark:bg-[#142720] dark:text-[#ECF3F0]"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#064E3B] text-xs font-bold text-white tabular-nums dark:bg-[#059669]">
                    {formatNumber(i + 1)}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setActiveGuide(null)}
                className="min-h-[42px] rounded-xl bg-[#064E3B] px-5 text-sm font-semibold text-white hover:bg-[#059669] dark:bg-[#059669]"
              >
                {t.actions.close}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
