import React, { useMemo, useRef, useState } from 'react';
import { Check, Download, Globe, LogIn, LogOut, Moon, Search, Smartphone, Sun, Upload, UserCircle2 } from 'lucide-react';
import { useI18n } from '../i18n';
import { useFirebase } from '../firebase/FirebaseProvider';
import type { SyncStatus } from '../store/useAppStore';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { ConfirmModal } from './ConfirmModal';

interface LanguagesSettingsViewProps {
  theme: 'light' | 'dark';
  currency: string;
  level: number;
  syncStatus: SyncStatus;
  onSetTheme: (theme: 'light' | 'dark') => void;
  onExportBackup: () => string;
  onImportBackup: (json: string) => boolean;
  onResetAll: () => void;
}

export const LanguagesSettingsView: React.FC<LanguagesSettingsViewProps> = ({
  theme,
  currency,
  level,
  syncStatus,
  onSetTheme,
  onExportBackup,
  onImportBackup,
  onResetAll,
}) => {
  const {
    lang,
    meta,
    t,
    languages,
    numeralStyle,
    setLanguage,
    detectAndSetLanguage,
    setNumeralStyle,
    formatNumber,
    formatCurrency,
    formatDate,
  } = useI18n();

  const { user, signingIn, authError, signInWithGoogle, signOutUser } = useFirebase();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [search, setSearch] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ text: string; isError?: boolean } | null>(null);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return languages;
    return languages.filter(
      (l) =>
        l.nativeName.toLowerCase().includes(q) ||
        l.englishName.toLowerCase().includes(q) ||
        l.code.toLowerCase().includes(q) ||
        l.regionSample.toLowerCase().includes(q)
    );
  }, [languages, search]);

  const handleExport = () => {
    const json = onExportBackup();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hayah-gadida-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = onImportBackup(String(reader.result ?? ''));
      setStatusMsg({
        text: ok ? t.languages.importSuccess : t.languages.importError,
        isError: !ok,
      });
      window.setTimeout(() => setStatusMsg(null), 3500);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#111E19] dark:text-[#ECF3F0] sm:text-3xl">
            {t.languages.title}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[#506159] dark:text-[#93A79E]">
            {t.languages.subtitle}
          </p>
        </div>
        <button
          type="button"
          onClick={detectAndSetLanguage}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 self-start rounded-xl border border-[#DAE3DE] bg-white px-4 text-xs font-semibold text-[#064E3B] hover:bg-[#EDF2EF] sm:self-auto dark:border-[#1E352C] dark:bg-[#0D1B16] dark:text-[#34D399] whitespace-nowrap"
        >
          <Globe className="h-4 w-4" />
          <span>{t.actions.detectDevice}</span>
        </button>
      </div>

      {/* Account & Cloud Saved Progress */}
      <section className="rounded-2xl border border-[#DAE3DE] bg-white p-6 dark:border-[#1E352C] dark:bg-[#0D1B16]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <UserCircle2 className="mt-0.5 h-8 w-8 shrink-0 text-[#059669] dark:text-[#34D399]" />
            <div>
              <h2 className="font-display text-lg font-bold text-[#111E19] dark:text-[#ECF3F0]">
                {t.account.title}
              </h2>
              <p className="mt-1 max-w-xl text-xs leading-relaxed text-[#506159] dark:text-[#93A79E]">
                {user ? t.account.signedInDesc : t.account.guestDesc}
              </p>
              <p className="mt-2 text-xs font-semibold tabular-nums text-[#064E3B] dark:text-[#34D399]">
                {user
                  ? `${user.displayName || user.email?.split('@')[0]} · ${t.account.levelLabel} ${formatNumber(level)} · ${
                      syncStatus === 'loading'
                        ? t.account.syncLoading
                        : syncStatus === 'offline'
                          ? t.account.syncOffline
                          : t.account.savedCloud
                    }`
                  : `${t.account.levelLabel} ${formatNumber(level)} · ${t.account.savedLocal}`}
              </p>
              {authError && (
                <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">{authError}</p>
              )}
            </div>
          </div>

          {user ? (
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#DAE3DE] px-4 text-xs font-semibold text-[#111E19] hover:bg-[#EDF2EF] dark:border-[#1E352C] dark:text-[#ECF3F0] dark:hover:bg-[#142720] whitespace-nowrap"
            >
              <LogOut className="h-4 w-4" />
              <span>{t.account.signOut}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void signInWithGoogle()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#064E3B] px-5 text-xs font-semibold text-white hover:bg-[#059669] disabled:opacity-60 dark:bg-[#059669] whitespace-nowrap"
            >
              <LogIn className="h-4 w-4" />
              <span>{signingIn ? t.account.signingIn : t.account.signIn}</span>
            </button>
          )}
        </div>
      </section>

      {/* Format Preview & Numeral Style */}
      <section className="grid gap-4 rounded-2xl border border-[#DAE3DE] bg-white p-6 md:grid-cols-12 dark:border-[#1E352C] dark:bg-[#0D1B16]">
        <div className="md:col-span-5">
          <p className="text-xs text-[#506159] dark:text-[#93A79E]">{t.languages.activeLanguage}</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#064E3B] dark:text-[#34D399]">
            {meta.nativeName}
          </p>
          <p className="mt-1 text-xs text-[#506159] dark:text-[#93A79E]">
            {meta.englishName}
            <span className="mx-1.5 opacity-40" aria-hidden="true">·</span>
            {meta.dir === 'rtl' ? t.languages.rtl : t.languages.ltr}
          </p>

          {meta.supportsEasternDigits && (
            <div className="mt-4">
              <p className="text-xs font-medium text-[#506159] dark:text-[#93A79E]">{t.languages.numerals}</p>
              <div className="mt-2 inline-flex rounded-xl bg-[#EDF2EF] p-1 dark:bg-[#142720]">
                <button
                  type="button"
                  onClick={() => setNumeralStyle('western')}
                  className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold ${
                    numeralStyle === 'western'
                      ? 'bg-white text-[#064E3B] shadow-xs dark:bg-[#0D1B16] dark:text-[#34D399]'
                      : 'text-[#506159] dark:text-[#93A79E]'
                  }`}
                >
                  {t.languages.westernDigits}
                </button>
                <button
                  type="button"
                  onClick={() => setNumeralStyle('eastern')}
                  className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold ${
                    numeralStyle === 'eastern'
                      ? 'bg-white text-[#064E3B] shadow-xs dark:bg-[#0D1B16] dark:text-[#34D399]'
                      : 'text-[#506159] dark:text-[#93A79E]'
                  }`}
                >
                  {t.languages.easternDigits}
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-3 gap-3 md:col-span-7">
          <div className="rounded-xl bg-[#F6F8F7] p-4 dark:bg-[#142720]">
            <p className="text-[11px] text-[#506159] dark:text-[#93A79E]">{t.languages.sampleDate}</p>
            <p className="mt-1.5 text-xs font-bold tabular-nums text-[#111E19] dark:text-[#ECF3F0] sm:text-sm">
              {formatDate(new Date())}
            </p>
          </div>
          <div className="rounded-xl bg-[#F6F8F7] p-4 dark:bg-[#142720]">
            <p className="text-[11px] text-[#506159] dark:text-[#93A79E]">{t.languages.sampleCurrency}</p>
            <p className="mt-1.5 text-xs font-bold tabular-nums text-[#064E3B] dark:text-[#34D399] sm:text-sm">
              {formatCurrency(1250, currency, 0)}
            </p>
          </div>
          <div className="rounded-xl bg-[#F6F8F7] p-4 dark:bg-[#142720]">
            <p className="text-[11px] text-[#506159] dark:text-[#93A79E]">{t.languages.sampleNumber}</p>
            <p className="mt-1.5 text-xs font-bold tabular-nums text-[#111E19] dark:text-[#ECF3F0] sm:text-sm">
              {formatNumber(48392)}
            </p>
          </div>
          <p className="col-span-3 text-xs text-[#506159] dark:text-[#93A79E]">
            {t.languages.instantSwitchNote}
          </p>
        </div>
      </section>

      {/* Searchable Native Language Grid */}
      <section className="rounded-2xl border border-[#DAE3DE] bg-white p-6 dark:border-[#1E352C] dark:bg-[#0D1B16]">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-[#506159] dark:text-[#93A79E]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.languages.searchPlaceholder}
            className="min-h-[44px] w-full rounded-xl border border-[#DAE3DE] bg-[#F6F8F7] ps-10 pe-4 text-sm text-[#111E19] focus:border-[#059669] focus:outline-none dark:border-[#1E352C] dark:bg-[#142720] dark:text-[#ECF3F0]"
          />
        </div>

        <div className="mt-5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {filtered.map((l) => {
            const active = l.code === lang;
            return (
              <button
                key={l.code}
                type="button"
                onClick={() => setLanguage(l.code)}
                className={`flex min-h-[68px] items-center justify-between gap-3 rounded-xl border p-4 text-start transition-colors ${
                  active
                    ? 'border-[#059669] bg-[#EDF2EF] dark:border-[#10B981] dark:bg-[#142720]'
                    : 'border-[#DAE3DE] bg-white hover:border-[#059669]/50 dark:border-[#1E352C] dark:bg-[#0D1B16] dark:hover:bg-[#142720]/60'
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate font-display text-base font-bold text-[#111E19] dark:text-[#ECF3F0]">
                    {l.nativeName}
                  </p>
                  <p className="truncate text-xs text-[#506159] dark:text-[#93A79E]">
                    {l.englishName} · {l.dir.toUpperCase()}
                  </p>
                </div>
                {active && (
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#059669] text-white">
                    <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Preferences, PWA Install & Data Backup */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-[#DAE3DE] bg-white p-6 dark:border-[#1E352C] dark:bg-[#0D1B16]">
          <h2 className="font-display text-lg font-bold text-[#111E19] dark:text-[#ECF3F0]">
            {t.languages.appearance}
          </h2>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onSetTheme('light')}
              className={`flex min-h-[52px] items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition-colors ${
                theme === 'light'
                  ? 'border-[#059669] bg-[#EDF2EF] text-[#064E3B]'
                  : 'border-[#DAE3DE] text-[#506159] dark:border-[#1E352C] dark:text-[#93A79E]'
              }`}
            >
              <Sun className="h-4 w-4" />
              <span>{t.theme.light}</span>
            </button>
            <button
              type="button"
              onClick={() => onSetTheme('dark')}
              className={`flex min-h-[52px] items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition-colors ${
                theme === 'dark'
                  ? 'border-[#10B981] bg-[#142720] text-[#34D399]'
                  : 'border-[#DAE3DE] text-[#506159] dark:border-[#1E352C] dark:text-[#93A79E]'
              }`}
            >
              <Moon className="h-4 w-4" />
              <span>{t.theme.dark}</span>
            </button>
          </div>

          {!isInstalled && (
            <div className="mt-6 border-t border-[#EDF2EF] pt-5 dark:border-[#1E352C]">
              <div className="flex items-center gap-2 text-[#064E3B] dark:text-[#34D399]">
                <Smartphone className="h-4 w-4" />
                <h3 className="text-sm font-bold">{t.languages.installTitle}</h3>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#506159] dark:text-[#93A79E]">
                {t.languages.installDesc}
              </p>
              {isInstallable ? (
                <button
                  type="button"
                  onClick={install}
                  className="mt-3 min-h-[42px] rounded-xl bg-[#064E3B] px-5 text-xs font-semibold text-white hover:bg-[#059669] dark:bg-[#059669]"
                >
                  {t.actions.installApp}
                </button>
              ) : (
                <p className="mt-2.5 text-xs text-[#506159] dark:text-[#93A79E]">
                  {isIOS ? t.languages.iosHint : t.languages.androidHint}
                </p>
              )}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-[#DAE3DE] bg-white p-6 dark:border-[#1E352C] dark:bg-[#0D1B16]">
          <h2 className="font-display text-lg font-bold text-[#111E19] dark:text-[#ECF3F0]">
            {t.languages.dataTitle}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[#506159] dark:text-[#93A79E]">
            {t.languages.dataDesc}
          </p>

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#064E3B] px-4 text-xs font-semibold text-white hover:bg-[#059669] dark:bg-[#059669] whitespace-nowrap"
            >
              <Download className="h-4 w-4" />
              <span>{t.actions.exportData}</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#DAE3DE] px-4 text-xs font-semibold text-[#111E19] hover:bg-[#EDF2EF] dark:border-[#1E352C] dark:text-[#ECF3F0] dark:hover:bg-[#142720] whitespace-nowrap"
            >
              <Upload className="h-4 w-4" />
              <span>{t.actions.importData}</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          {statusMsg && (
            <p className={`mt-3 text-xs font-medium ${statusMsg.isError ? 'text-rose-600' : 'text-[#059669] dark:text-[#34D399]'}`}>
              {statusMsg.text}
            </p>
          )}

          <div className="mt-6 border-t border-[#EDF2EF] pt-4 dark:border-[#1E352C]">
            <button
              type="button"
              onClick={() => setResetModalOpen(true)}
              className="min-h-[40px] rounded-xl text-xs font-semibold text-rose-600 hover:underline dark:text-rose-400"
            >
              {t.languages.resetAll}
            </button>
          </div>
        </section>
      </div>

      <ConfirmModal
        open={resetModalOpen}
        title={t.languages.resetAll}
        message={t.languages.resetConfirm}
        confirmLabel={t.actions.confirm}
        cancelLabel={t.actions.cancel}
        destructive
        onConfirm={() => {
          onResetAll();
          setResetModalOpen(false);
        }}
        onCancel={() => setResetModalOpen(false)}
      />
    </div>
  );
};
