import React, { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useI18n } from '../i18n';
import type { AppDataState, TransactionCategory, TransactionType } from '../types/app';
import { computeRecoveryStats, todayKey } from '../store/useAppStore';

interface FinanceViewProps {
  data: AppDataState;
  onAddGoal: (title: string, targetAmount: number, savedAmount?: number) => void;
  onContributeGoal: (id: string, delta: number) => void;
  onDeleteGoal: (id: string) => void;
  onAddTransaction: (tx: {
    type: TransactionType;
    category: TransactionCategory;
    description: string;
    amount: number;
    date: string;
  }) => void;
  onDeleteTransaction: (id: string) => void;
}

export const FinanceView: React.FC<FinanceViewProps> = ({
  data,
  onAddGoal,
  onContributeGoal,
  onDeleteGoal,
  onAddTransaction,
  onDeleteTransaction,
}) => {
  const { t, formatCurrency, formatNumber, formatDate } = useI18n();
  const recoveryStats = useMemo(() => computeRecoveryStats(data.recovery), [data.recovery]);
  const currency = data.recovery.currency;

  // Goal creation
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [contributeAmounts, setContributeAmounts] = useState<Record<string, string>>({});

  // Transaction creation
  const [txType, setTxType] = useState<TransactionType>('expense');
  const [txCat, setTxCat] = useState<TransactionCategory>('food');
  const [txDesc, setTxDesc] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txFilter, setTxFilter] = useState<'all' | TransactionType>('all');

  const totals = useMemo(() => {
    const income = data.transactions
      .filter((tx) => tx.type === 'income')
      .reduce((acc, tx) => acc + tx.amount, 0);
    const expense = data.transactions
      .filter((tx) => tx.type === 'expense')
      .reduce((acc, tx) => acc + tx.amount, 0);
    return { income, expense, net: income - expense };
  }, [data.transactions]);

  const filteredTx = useMemo(
    () => (txFilter === 'all' ? data.transactions : data.transactions.filter((tx) => tx.type === txFilter)),
    [data.transactions, txFilter]
  );

  const projections = [
    { label: t.finance.daily, value: recoveryStats.dailySavings },
    { label: t.finance.weekly, value: recoveryStats.dailySavings * 7 },
    { label: t.finance.monthly, value: recoveryStats.dailySavings * 30 },
    { label: t.finance.yearly, value: recoveryStats.dailySavings * 365 },
    { label: t.finance.fiveYears, value: recoveryStats.dailySavings * 365 * 5 },
  ];

  const handleGoalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const target = Number(goalTarget);
    if (!goalTitle.trim() || !target || target <= 0) return;
    onAddGoal(goalTitle, target, 0);
    setGoalTitle('');
    setGoalTarget('');
    setShowGoalForm(false);
  };

  const handleTxSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(txAmount);
    if (!txDesc.trim() || !amount || amount <= 0) return;
    onAddTransaction({
      type: txType,
      category: txCat,
      description: txDesc.trim(),
      amount,
      date: todayKey(),
    });
    setTxDesc('');
    setTxAmount('');
  };

  return (
    <div className="space-y-6 pb-8">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#111E19] dark:text-[#ECF3F0] sm:text-3xl">
          {t.finance.title}
        </h1>
        <p className="mt-1 text-sm text-[#506159] dark:text-[#93A79E]">
          {t.finance.subtitle}
          <span className="mx-1.5 opacity-40" aria-hidden="true">·</span>
          {t.finance.clearNote}
        </p>
      </div>

      {/* Smoke-Free Savings Projections */}
      <section className="rounded-2xl border border-[#DAE3DE] bg-white p-6 dark:border-[#1E352C] dark:bg-[#0D1B16]">
        <h2 className="font-display text-lg font-bold text-[#111E19] dark:text-[#ECF3F0]">
          {t.finance.projectedSavings}
        </h2>
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {projections.map((p) => (
            <div key={p.label} className="rounded-xl bg-[#F6F8F7] p-4 dark:bg-[#142720]">
              <p className="text-xs text-[#506159] dark:text-[#93A79E]">{p.label}</p>
              <p className="mt-1.5 font-display text-lg font-bold tabular-nums text-[#064E3B] dark:text-[#34D399]">
                {formatCurrency(p.value, currency, 0)}
              </p>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Savings Goals */}
        <section className="rounded-2xl border border-[#DAE3DE] bg-white p-6 lg:col-span-6 dark:border-[#1E352C] dark:bg-[#0D1B16]">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold text-[#111E19] dark:text-[#ECF3F0]">
              {t.finance.goalsTitle}
            </h2>
            <button
              type="button"
              onClick={() => setShowGoalForm((s) => !s)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#064E3B] px-4 text-xs font-semibold text-white hover:bg-[#059669] dark:bg-[#059669] whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t.finance.newGoal}</span>
            </button>
          </div>

          {showGoalForm && (
            <form onSubmit={handleGoalSubmit} className="mt-4 grid gap-3 rounded-xl bg-[#F6F8F7] p-4 sm:grid-cols-2 dark:bg-[#142720]">
              <input
                type="text"
                placeholder={t.finance.goalName}
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
                required
                className="min-h-[42px] rounded-xl border border-[#DAE3DE] bg-white px-3 text-sm text-[#111E19] focus:border-[#059669] focus:outline-none dark:border-[#1E352C] dark:bg-[#0D1B16] dark:text-[#ECF3F0]"
              />
              <input
                type="number"
                min={1}
                placeholder={t.finance.targetAmount}
                value={goalTarget}
                onChange={(e) => setGoalTarget(e.target.value)}
                required
                className="min-h-[42px] rounded-xl border border-[#DAE3DE] bg-white px-3 text-sm tabular-nums text-[#111E19] focus:border-[#059669] focus:outline-none dark:border-[#1E352C] dark:bg-[#0D1B16] dark:text-[#ECF3F0]"
              />
              <div className="flex gap-2 sm:col-span-2">
                <button
                  type="submit"
                  className="min-h-[40px] rounded-xl bg-[#064E3B] px-4 text-xs font-semibold text-white dark:bg-[#059669]"
                >
                  {t.actions.save}
                </button>
                <button
                  type="button"
                  onClick={() => setShowGoalForm(false)}
                  className="min-h-[40px] rounded-xl px-3 text-xs font-medium text-[#506159] dark:text-[#93A79E]"
                >
                  {t.actions.cancel}
                </button>
              </div>
            </form>
          )}

          <div className="mt-5 space-y-5">
            {data.goals.length === 0 ? (
              <p className="py-6 text-sm text-[#506159] dark:text-[#93A79E]">{t.finance.noGoals}</p>
            ) : (
              data.goals.map((goal) => {
                const pct = Math.min(100, (goal.savedAmount / Math.max(1, goal.targetAmount)) * 100);
                const val = contributeAmounts[goal.id] ?? '';
                return (
                  <div key={goal.id} className="rounded-xl border border-[#EDF2EF] p-4 dark:border-[#1E352C]">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-[#111E19] dark:text-[#ECF3F0]">{goal.title}</h3>
                        <p className="mt-0.5 text-xs tabular-nums text-[#506159] dark:text-[#93A79E]">
                          {formatCurrency(goal.savedAmount, currency, 0)} / {formatCurrency(goal.targetAmount, currency, 0)}
                          <span className="mx-1.5 opacity-40" aria-hidden="true">·</span>
                          {pct >= 100 ? t.finance.goalComplete : `${formatNumber(Math.round(pct))}%`}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteGoal(goal.id)}
                        aria-label={t.actions.delete}
                        className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-[#506159] hover:text-rose-600 dark:text-[#93A79E]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#EDF2EF] dark:bg-[#142720]">
                      <div
                        className="h-full rounded-full bg-[#059669] transition-all duration-300 dark:bg-[#10B981]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="mt-3 flex gap-2">
                      <input
                        type="number"
                        min={1}
                        placeholder={t.finance.addAmount}
                        value={val}
                        onChange={(e) => setContributeAmounts((prev) => ({ ...prev, [goal.id]: e.target.value }))}
                        className="min-h-[40px] flex-1 rounded-xl border border-[#DAE3DE] bg-[#F6F8F7] px-3 text-xs tabular-nums text-[#111E19] focus:border-[#059669] focus:outline-none dark:border-[#1E352C] dark:bg-[#142720] dark:text-[#ECF3F0]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const num = Number(val);
                          if (num > 0) {
                            onContributeGoal(goal.id, num);
                            setContributeAmounts((prev) => ({ ...prev, [goal.id]: '' }));
                          }
                        }}
                        className="min-h-[40px] rounded-xl bg-[#EDF2EF] px-4 text-xs font-semibold text-[#064E3B] hover:bg-[#DAE3DE] dark:bg-[#142720] dark:text-[#34D399] whitespace-nowrap"
                      >
                        {t.actions.contribute}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Budget & Expense Ledger */}
        <section className="rounded-2xl border border-[#DAE3DE] bg-white p-6 lg:col-span-6 dark:border-[#1E352C] dark:bg-[#0D1B16]">
          <h2 className="font-display text-lg font-bold text-[#111E19] dark:text-[#ECF3F0]">
            {t.finance.budgetTitle}
          </h2>

          <div className="mt-4 grid grid-cols-3 gap-3 text-center">
            <div className="rounded-xl bg-[#F6F8F7] p-3 dark:bg-[#142720]">
              <p className="text-[11px] text-[#506159] dark:text-[#93A79E]">{t.finance.totalIncome}</p>
              <p className="mt-1 text-sm font-bold tabular-nums text-[#059669] dark:text-[#34D399]">
                {formatCurrency(totals.income, currency, 0)}
              </p>
            </div>
            <div className="rounded-xl bg-[#F6F8F7] p-3 dark:bg-[#142720]">
              <p className="text-[11px] text-[#506159] dark:text-[#93A79E]">{t.finance.totalExpenses}</p>
              <p className="mt-1 text-sm font-bold tabular-nums text-rose-600 dark:text-rose-400">
                {formatCurrency(totals.expense, currency, 0)}
              </p>
            </div>
            <div className="rounded-xl bg-[#F6F8F7] p-3 dark:bg-[#142720]">
              <p className="text-[11px] text-[#506159] dark:text-[#93A79E]">{t.finance.netBalance}</p>
              <p className="mt-1 text-sm font-bold tabular-nums text-[#111E19] dark:text-[#ECF3F0]">
                {formatCurrency(totals.net, currency, 0)}
              </p>
            </div>
          </div>

          <form onSubmit={handleTxSubmit} className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#EDF2EF] p-1 dark:bg-[#142720]">
              {(['expense', 'income'] as TransactionType[]).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setTxType(type)}
                  className={`min-h-[36px] rounded-lg text-xs font-semibold transition-colors ${
                    txType === type
                      ? 'bg-white text-[#064E3B] shadow-xs dark:bg-[#0D1B16] dark:text-[#34D399]'
                      : 'text-[#506159] dark:text-[#93A79E]'
                  }`}
                >
                  {t.finance[type]}
                </button>
              ))}
            </div>
            <select
              value={txCat}
              onChange={(e) => setTxCat(e.target.value as TransactionCategory)}
              className="min-h-[42px] rounded-xl border border-[#DAE3DE] bg-[#F6F8F7] px-3 text-xs text-[#111E19] focus:border-[#059669] focus:outline-none dark:border-[#1E352C] dark:bg-[#142720] dark:text-[#ECF3F0]"
            >
              {(Object.keys(t.finance.categories) as TransactionCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {t.finance.categories[cat]}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder={t.finance.description}
              value={txDesc}
              onChange={(e) => setTxDesc(e.target.value)}
              required
              className="min-h-[42px] rounded-xl border border-[#DAE3DE] bg-[#F6F8F7] px-3 text-sm text-[#111E19] focus:border-[#059669] focus:outline-none dark:border-[#1E352C] dark:bg-[#142720] dark:text-[#ECF3F0]"
            />
            <div className="flex gap-2">
              <input
                type="number"
                min={0.01}
                step="0.01"
                placeholder={t.finance.amount}
                value={txAmount}
                onChange={(e) => setTxAmount(e.target.value)}
                required
                className="min-h-[42px] w-full rounded-xl border border-[#DAE3DE] bg-[#F6F8F7] px-3 text-sm tabular-nums text-[#111E19] focus:border-[#059669] focus:outline-none dark:border-[#1E352C] dark:bg-[#142720] dark:text-[#ECF3F0]"
              />
              <button
                type="submit"
                className="min-h-[42px] rounded-xl bg-[#064E3B] px-4 text-xs font-semibold text-white hover:bg-[#059669] dark:bg-[#059669] whitespace-nowrap"
              >
                {t.actions.add}
              </button>
            </div>
          </form>

          {/* Filter */}
          <div className="mt-5 flex items-center gap-2 border-b border-[#EDF2EF] pb-3 dark:border-[#1E352C]">
            {(['all', 'income', 'expense'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setTxFilter(f)}
                className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                  txFilter === f
                    ? 'bg-[#064E3B] text-white dark:bg-[#059669]'
                    : 'text-[#506159] hover:bg-[#EDF2EF] dark:text-[#93A79E] dark:hover:bg-[#142720]'
                }`}
              >
                {f === 'all' ? t.finance.allFilter : t.finance[f]}
              </button>
            ))}
          </div>

          <div className="mt-2 divide-y divide-[#EDF2EF] dark:divide-[#1E352C]">
            {filteredTx.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#506159] dark:text-[#93A79E]">{t.finance.noTransactions}</p>
            ) : (
              filteredTx.slice(0, 12).map((tx) => (
                <div key={tx.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#111E19] dark:text-[#ECF3F0]">{tx.description}</p>
                    <p className="text-xs text-[#506159] dark:text-[#93A79E]">
                      {t.finance.categories[tx.category]}
                      <span className="mx-1.5 opacity-40" aria-hidden="true">·</span>
                      {formatDate(new Date(`${tx.date}T12:00:00`))}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-sm font-bold tabular-nums ${
                        tx.type === 'income'
                          ? 'text-[#059669] dark:text-[#34D399]'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatCurrency(tx.amount, currency, 0)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteTransaction(tx.id)}
                      aria-label={t.actions.delete}
                      className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-[#506159] hover:text-rose-600 dark:text-[#93A79E]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
