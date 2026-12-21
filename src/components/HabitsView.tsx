import React, { useMemo, useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { useI18n } from '../i18n';
import type { AppDataState, HabitCategory, JournalMood } from '../types/app';
import { computeHabitStreak, getLastNDays, todayKey } from '../store/useAppStore';
import { ConfirmModal } from './ConfirmModal';

interface HabitsViewProps {
  data: AppDataState;
  onAddHabit: (title: string, category: HabitCategory, note?: string) => void;
  onToggleHabit: (id: string, dateKey?: string) => void;
  onDeleteHabit: (id: string) => void;
  onSaveJournal: (text: string, mood: JournalMood, date?: string) => void;
}

export const HabitsView: React.FC<HabitsViewProps> = ({
  data,
  onAddHabit,
  onToggleHabit,
  onDeleteHabit,
  onSaveJournal,
}) => {
  const { t, formatNumber, formatDate } = useI18n();
  const [filter, setFilter] = useState<'all' | HabitCategory>('all');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<HabitCategory>('health');
  const [note, setNote] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const today = todayKey();
  const last7 = useMemo(() => getLastNDays(7), []);
  const existingTodayJournal = data.journals.find((j) => j.date === today);

  const [mood, setMood] = useState<JournalMood>(existingTodayJournal?.mood ?? 'grateful');
  const [journalText, setJournalText] = useState(existingTodayJournal?.text ?? '');
  const [journalSaved, setJournalSaved] = useState(false);

  const visibleHabits = useMemo(
    () => (filter === 'all' ? data.habits : data.habits.filter((h) => h.category === filter)),
    [data.habits, filter]
  );

  const completedTodayCount = data.habits.filter((h) => h.completedDates.includes(today)).length;
  const bestStreak = data.habits.reduce((max, h) => Math.max(max, computeHabitStreak(h.completedDates)), 0);

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddHabit(title, category, note);
    setTitle('');
    setNote('');
    setShowAddForm(false);
  };

  const handleJournalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!journalText.trim()) return;
    onSaveJournal(journalText, mood, today);
    setJournalSaved(true);
    window.setTimeout(() => setJournalSaved(false), 2500);
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#111E19] dark:text-[#ECF3F0] sm:text-3xl">
            {t.habits.title}
          </h1>
          <p className="mt-1 text-sm text-[#506159] dark:text-[#93A79E]">{t.habits.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddForm((s) => !s)}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 self-start rounded-xl bg-[#064E3B] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#059669] sm:self-auto dark:bg-[#059669] dark:hover:bg-[#10B981] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>{t.habits.newHabit}</span>
        </button>
      </div>

      {/* Add Habit Inline Panel */}
      {showAddForm && (
        <form
          onSubmit={handleAddSubmit}
          className="grid gap-4 rounded-2xl border border-[#DAE3DE] bg-white p-5 sm:grid-cols-12 dark:border-[#1E352C] dark:bg-[#0D1B16]"
        >
          <div className="sm:col-span-5">
            <label className="text-xs font-medium text-[#506159] dark:text-[#93A79E]">{t.habits.habitName}</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DAE3DE] bg-[#F6F8F7] px-3 text-sm text-[#111E19] focus:border-[#059669] focus:outline-none dark:border-[#1E352C] dark:bg-[#142720] dark:text-[#ECF3F0]"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="text-xs font-medium text-[#506159] dark:text-[#93A79E]">{t.habits.category}</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as HabitCategory)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DAE3DE] bg-[#F6F8F7] px-3 text-sm text-[#111E19] focus:border-[#059669] focus:outline-none dark:border-[#1E352C] dark:bg-[#142720] dark:text-[#ECF3F0]"
            >
              {(['health', 'spiritual', 'learning', 'finance', 'personal'] as HabitCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {t.habits.categories[cat]}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-4">
            <label className="text-xs font-medium text-[#506159] dark:text-[#93A79E]">{t.habits.targetPerDay}</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DAE3DE] bg-[#F6F8F7] px-3 text-sm text-[#111E19] focus:border-[#059669] focus:outline-none dark:border-[#1E352C] dark:bg-[#142720] dark:text-[#ECF3F0]"
            />
          </div>
          <div className="flex items-center gap-2 sm:col-span-12">
            <button
              type="submit"
              className="min-h-[42px] rounded-xl bg-[#064E3B] px-5 text-sm font-semibold text-white hover:bg-[#059669] dark:bg-[#059669]"
            >
              {t.actions.add}
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="min-h-[42px] rounded-xl px-4 text-sm font-medium text-[#506159] hover:bg-[#EDF2EF] dark:text-[#93A79E] dark:hover:bg-[#142720]"
            >
              {t.actions.cancel}
            </button>
          </div>
        </form>
      )}

      {/* Metrics Row */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#DAE3DE] bg-white p-5 dark:border-[#1E352C] dark:bg-[#0D1B16]">
          <p className="text-xs text-[#506159] dark:text-[#93A79E]">{t.habits.totalCompleted}</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[#064E3B] dark:text-[#34D399]">
            {formatNumber(completedTodayCount)} / {formatNumber(data.habits.length)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#DAE3DE] bg-white p-5 dark:border-[#1E352C] dark:bg-[#0D1B16]">
          <p className="text-xs text-[#506159] dark:text-[#93A79E]">{t.habits.bestStreak}</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[#111E19] dark:text-[#ECF3F0]">
            {formatNumber(bestStreak)} {t.today.days}
          </p>
        </div>
        <div className="col-span-2 rounded-2xl border border-[#DAE3DE] bg-white p-5 sm:col-span-1 dark:border-[#1E352C] dark:bg-[#0D1B16]">
          <p className="text-xs text-[#506159] dark:text-[#93A79E]">{t.habits.recentEntries}</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[#A98134] dark:text-[#D4AE5F]">
            {formatNumber(data.journals.length)}
          </p>
        </div>
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap gap-2">
        {(['all', 'health', 'spiritual', 'learning', 'finance', 'personal'] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilter(cat)}
            className={`min-h-[38px] rounded-xl px-4 text-xs font-semibold transition-colors whitespace-nowrap ${
              filter === cat
                ? 'bg-[#064E3B] text-white dark:bg-[#059669]'
                : 'bg-[#EDF2EF] text-[#506159] hover:text-[#111E19] dark:bg-[#142720] dark:text-[#93A79E] dark:hover:text-[#ECF3F0]'
            }`}
          >
            {t.habits.categories[cat]}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Habit List with 7-day interactive matrix */}
        <section className="rounded-2xl border border-[#DAE3DE] bg-white p-5 sm:p-6 lg:col-span-7 dark:border-[#1E352C] dark:bg-[#0D1B16]">
          <div className="divide-y divide-[#EDF2EF] dark:divide-[#1E352C]">
            {visibleHabits.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#506159] dark:text-[#93A79E]">{t.today.noHabitsYet}</p>
            ) : (
              visibleHabits.map((habit) => {
                const streak = computeHabitStreak(habit.completedDates);
                const weekDone = last7.filter((k) => habit.completedDates.includes(k)).length;
                const rate = Math.round((weekDone / 7) * 100);
                return (
                  <div key={habit.id} className="py-4 first:pt-1 last:pb-1">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-[#111E19] dark:text-[#ECF3F0]">
                          {habit.title}
                        </h3>
                        <p className="mt-0.5 text-xs text-[#506159] dark:text-[#93A79E] tabular-nums">
                          {t.habits.categories[habit.category]}
                          <span className="mx-1.5 opacity-40" aria-hidden="true">·</span>
                          {formatNumber(streak)} {t.habits.streak}
                          <span className="mx-1.5 opacity-40" aria-hidden="true">·</span>
                          {formatNumber(rate)}% {t.habits.completionRate}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDeleteTargetId(habit.id)}
                        aria-label={t.actions.delete}
                        className="flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-lg text-[#506159] hover:bg-[#EDF2EF] hover:text-rose-600 dark:text-[#93A79E] dark:hover:bg-[#142720]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-3 grid grid-cols-7 gap-1.5">
                      {last7.map((dateKey) => {
                        const [y, m, d] = dateKey.split('-').map(Number);
                        const dt = new Date(y, m - 1, d);
                        const done = habit.completedDates.includes(dateKey);
                        return (
                          <button
                            key={dateKey}
                            type="button"
                            onClick={() => onToggleHabit(habit.id, dateKey)}
                            className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl border text-[11px] transition-colors ${
                              done
                                ? 'border-[#059669] bg-[#059669] text-white'
                                : 'border-[#DAE3DE] bg-[#F6F8F7] text-[#506159] hover:border-[#059669]/60 dark:border-[#1E352C] dark:bg-[#142720] dark:text-[#93A79E]'
                            }`}
                          >
                            <span>{formatDate(dt, { weekday: 'narrow' })}</span>
                            {done ? (
                              <Check className="mt-0.5 h-3 w-3" strokeWidth={2.5} />
                            ) : (
                              <span className="mt-0.5 tabular-nums">{formatNumber(d)}</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Daily Journal */}
        <div className="space-y-6 lg:col-span-5">
          <section className="rounded-2xl border border-[#DAE3DE] bg-white p-6 dark:border-[#1E352C] dark:bg-[#0D1B16]">
            <h2 className="font-display text-lg font-bold text-[#111E19] dark:text-[#ECF3F0]">
              {t.habits.journalTitle}
            </h2>
            <p className="mt-1 text-xs text-[#506159] dark:text-[#93A79E]">{t.habits.moodLabel}</p>

            <form onSubmit={handleJournalSubmit} className="mt-3 space-y-4">
              <div className="flex flex-wrap gap-2">
                {(['peaceful', 'grateful', 'energized', 'challenged', 'anxious'] as JournalMood[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMood(m)}
                    className={`min-h-[38px] rounded-xl px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      mood === m
                        ? 'bg-[#064E3B] text-white dark:bg-[#059669]'
                        : 'bg-[#F6F8F7] text-[#506159] hover:bg-[#EDF2EF] dark:bg-[#142720] dark:text-[#93A79E]'
                    }`}
                  >
                    {t.habits.moods[m]}
                  </button>
                ))}
              </div>

              <textarea
                rows={4}
                value={journalText}
                onChange={(e) => setJournalText(e.target.value)}
                placeholder={t.habits.journalPlaceholder}
                className="w-full rounded-xl border border-[#DAE3DE] bg-[#F6F8F7] p-3.5 text-sm leading-relaxed text-[#111E19] placeholder:text-[#788A82] focus:border-[#059669] focus:outline-none dark:border-[#1E352C] dark:bg-[#142720] dark:text-[#ECF3F0]"
              />

              <div className="flex items-center gap-3">
                <button
                  type="submit"
                  className="min-h-[42px] rounded-xl bg-[#064E3B] px-5 text-sm font-semibold text-white hover:bg-[#059669] dark:bg-[#059669]"
                >
                  {t.habits.saveJournal}
                </button>
                {journalSaved && (
                  <span className="text-xs font-medium text-[#059669] dark:text-[#34D399]">
                    {t.habits.journalSaved}
                  </span>
                )}
              </div>
            </form>
          </section>

          <section className="rounded-2xl border border-[#DAE3DE] bg-white p-6 dark:border-[#1E352C] dark:bg-[#0D1B16]">
            <h3 className="font-display text-base font-bold text-[#111E19] dark:text-[#ECF3F0]">
              {t.habits.recentEntries}
            </h3>
            <div className="mt-4 divide-y divide-[#EDF2EF] dark:divide-[#1E352C]">
              {data.journals.length === 0 ? (
                <p className="py-4 text-sm text-[#506159] dark:text-[#93A79E]">{t.habits.noEntries}</p>
              ) : (
                data.journals.slice(0, 5).map((entry) => (
                  <article key={entry.date} className="py-3.5">
                    <p className="text-xs text-[#506159] dark:text-[#93A79E]">
                      {formatDate(new Date(`${entry.date}T12:00:00`))}
                      <span className="mx-1.5 opacity-40" aria-hidden="true">·</span>
                      {t.habits.moods[entry.mood]}
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#111E19] dark:text-[#ECF3F0]">
                      {entry.text}
                    </p>
                  </article>
                ))
              )}
            </div>
          </section>
        </div>
      </div>

      <ConfirmModal
        open={!!deleteTargetId}
        title={t.confirmTitle}
        message={t.habits.deleteConfirm}
        confirmLabel={t.actions.delete}
        cancelLabel={t.actions.cancel}
        destructive
        onConfirm={() => {
          if (deleteTargetId) onDeleteHabit(deleteTargetId);
          setDeleteTargetId(null);
        }}
        onCancel={() => setDeleteTargetId(null)}
      />
    </div>
  );
};
