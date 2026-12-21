/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  BookOpenCheck,
  CalendarCheck2,
  Globe,
  HeartPulse,
  Home,
  LogIn,
  LogOut,
  Menu,
  Moon,
  MoonStar,
  Sun,
  UserCircle2,
  Wallet,
  X,
} from 'lucide-react';
import { I18nProvider, useI18n } from './i18n';
import { FirebaseProvider, useFirebase } from './firebase/FirebaseProvider';
import { ErrorBoundary } from './components/ErrorBoundary';
import { computeUserLevel, useAppStore } from './store/useAppStore';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWAInstall';
import type { NavRoute } from './types/app';
import { TodayView } from './components/TodayView';
import { RecoveryView } from './components/RecoveryView';
import { HabitsView } from './components/HabitsView';
import { FinanceView } from './components/FinanceView';
import { SpiritualityView } from './components/SpiritualityView';
import { GuidanceView } from './components/GuidanceView';
import { LanguagesSettingsView } from './components/LanguagesSettingsView';

const AppShell: React.FC = () => {
  const { t, lang, meta, formatNumber } = useI18n();
  const { user, authReady, signingIn, signInWithGoogle, signOutUser } = useFirebase();
  const store = useAppStore(lang, {
    uid: user?.uid ?? null,
    displayName: user?.displayName ?? user?.email?.split('@')[0] ?? 'User',
    authReady,
  });
  const levelInfo = computeUserLevel(store.data);
  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, install } = usePWAInstall();

  const [route, setRoute] = useState<NavRoute>('today');
  const [subTab, setSubTab] = useState<string | undefined>(undefined);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  const navigate = (nextRoute: NavRoute, nextSubTab?: string) => {
    setRoute(nextRoute);
    setSubTab(nextSubTab);
    setMobileSheetOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navItems: { id: NavRoute; label: string; icon: React.ComponentType<{ className?: string; strokeWidth?: number }> }[] = [
    { id: 'today', label: t.nav.today, icon: Home },
    { id: 'recovery', label: t.nav.recovery, icon: HeartPulse },
    { id: 'habits', label: t.nav.habits, icon: CalendarCheck2 },
    { id: 'finance', label: t.nav.finance, icon: Wallet },
    { id: 'spirituality', label: t.nav.spirituality, icon: MoonStar },
    { id: 'guidance', label: t.nav.guidance, icon: BookOpenCheck },
    { id: 'languages', label: t.nav.languages, icon: Globe },
  ];

  const mobilePrimary: NavRoute[] = ['today', 'recovery', 'habits', 'spirituality'];

  return (
    <div className="min-h-screen bg-[#F6F8F7] text-[#111E19] transition-colors duration-200 dark:bg-[#07110E] dark:text-[#ECF3F0]">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 start-0 z-30 hidden w-64 flex-col justify-between border-e border-[#DAE3DE] bg-white px-5 py-6 lg:flex dark:border-[#1E352C] dark:bg-[#0D1B16]">
        <div>
          {/* Clean Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigate('today')}
            className="flex items-center gap-3 px-2 text-start"
          >
            <img
              src="/icon.svg"
              alt={t.brand}
              className="h-9 w-9 shrink-0 rounded-xl"
            />
            <span className="font-display text-lg font-bold tracking-tight text-[#064E3B] dark:text-[#ECF3F0] whitespace-nowrap">
              {t.brand}
            </span>
          </button>

          <nav className="mt-8 space-y-1" aria-label="Primary navigation">
            {navItems.map((item) => {
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#EDF2EF] font-semibold text-[#064E3B] dark:bg-[#142720] dark:text-[#34D399]'
                      : 'text-[#506159] hover:bg-[#F6F8F7] hover:text-[#111E19] dark:text-[#93A79E] dark:hover:bg-[#142720]/50 dark:hover:text-[#ECF3F0]'
                  }`}
                >
                  <item.icon className="h-[18px] w-[18px] shrink-0" strokeWidth={active ? 2.2 : 1.75} />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2 border-t border-[#EDF2EF] pt-4 dark:border-[#1E352C]">
          {user ? (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F6F8F7] px-3 py-2 dark:bg-[#142720]">
              <div className="flex min-w-0 items-center gap-2">
                <UserCircle2 className="h-5 w-5 shrink-0 text-[#059669] dark:text-[#34D399]" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[#111E19] dark:text-[#ECF3F0]">
                    {user.displayName || user.email?.split('@')[0]}
                  </p>
                  <p className="text-[11px] tabular-nums text-[#506159] dark:text-[#93A79E]">
                    {t.account.levelLabel} {formatNumber(levelInfo.level)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void signOutUser()}
                aria-label={t.account.signOut}
                title={t.account.signOut}
                className="flex min-h-[34px] min-w-[34px] shrink-0 items-center justify-center rounded-lg text-[#506159] hover:bg-[#EDF2EF] hover:text-rose-600 dark:text-[#93A79E] dark:hover:bg-[#0D1B16]"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void signInWithGoogle()}
              className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#DAE3DE] bg-[#F6F8F7] px-3 text-xs font-semibold text-[#064E3B] transition-colors hover:bg-[#EDF2EF] disabled:opacity-60 dark:border-[#1E352C] dark:bg-[#142720] dark:text-[#34D399]"
            >
              <LogIn className="h-4 w-4 shrink-0" />
              <span className="truncate">{signingIn ? t.account.signingIn : t.account.signIn}</span>
            </button>
          )}
          {!isInstalled && isInstallable && (
            <button
              type="button"
              onClick={install}
              className="min-h-[42px] w-full rounded-xl bg-[#064E3B] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#059669] dark:bg-[#059669]"
            >
              {t.actions.installApp}
            </button>
          )}
          <div className="flex items-center justify-between gap-2 px-1">
            <button
              type="button"
              onClick={() => navigate('languages')}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-[#506159] hover:bg-[#F6F8F7] hover:text-[#111E19] dark:text-[#93A79E] dark:hover:bg-[#142720]"
            >
              <Globe className="h-4 w-4" />
              <span>{meta.nativeName}</span>
            </button>
            <button
              type="button"
              onClick={store.toggleTheme}
              aria-label={t.theme.toggle}
              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#506159] hover:bg-[#F6F8F7] hover:text-[#111E19] dark:text-[#93A79E] dark:hover:bg-[#142720]"
            >
              {store.data.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Compact Sticky Top Bar (52px) */}
      <header className="sticky top-0 z-30 flex h-[52px] items-center justify-between border-b border-[#DAE3DE] bg-white/90 px-4 backdrop-blur-md lg:hidden dark:border-[#1E352C] dark:bg-[#0D1B16]/90">
        <button
          type="button"
          onClick={() => navigate('today')}
          className="font-display text-base font-bold tracking-tight text-[#064E3B] dark:text-[#ECF3F0] whitespace-nowrap"
        >
          {t.brand}
        </button>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => navigate('languages')}
            aria-label={t.nav.languages}
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#506159] hover:bg-[#EDF2EF] dark:text-[#93A79E] dark:hover:bg-[#142720]"
          >
            <Globe className="h-[18px] w-[18px]" />
          </button>
          <button
            type="button"
            onClick={store.toggleTheme}
            aria-label={t.theme.toggle}
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#506159] hover:bg-[#EDF2EF] dark:text-[#93A79E] dark:hover:bg-[#142720]"
          >
            {store.data.theme === 'dark' ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="mx-auto min-h-screen w-full max-w-[1440px] px-4 pt-5 pb-24 sm:px-6 lg:ps-[17.5rem] lg:pe-8 lg:pt-8 lg:pb-10">
        {route === 'today' && (
          <TodayView
            data={store.data}
            onNavigate={navigate}
            onToggleHabit={store.toggleHabitDate}
          />
        )}
        {route === 'recovery' && (
          <RecoveryView
            data={store.data}
            initialTab={subTab}
            onUpdateRecovery={store.updateRecovery}
            onAddCraving={store.addCraving}
            onDeleteCraving={store.deleteCraving}
          />
        )}
        {route === 'habits' && (
          <HabitsView
            data={store.data}
            onAddHabit={store.addHabit}
            onToggleHabit={store.toggleHabitDate}
            onDeleteHabit={store.deleteHabit}
            onSaveJournal={store.saveJournal}
          />
        )}
        {route === 'finance' && (
          <FinanceView
            data={store.data}
            onAddGoal={store.addGoal}
            onContributeGoal={store.contributeGoal}
            onDeleteGoal={store.deleteGoal}
            onAddTransaction={store.addTransaction}
            onDeleteTransaction={store.deleteTransaction}
          />
        )}
        {route === 'spirituality' && (
          <SpiritualityView
            data={store.data}
            initialTab={subTab}
            onTogglePrayer={store.togglePrayerLogged}
            onUpdateLocation={store.updateLocation}
            onSetTasbihPreset={store.setTasbihPreset}
            onIncrementTasbih={store.incrementTasbih}
            onResetTasbih={store.resetTasbihCount}
            onSetTasbihTarget={store.setTasbihTarget}
            onToggleTasbihSound={store.toggleTasbihSound}
            onIncrementAdhkar={store.incrementAdhkar}
            onResetAdhkar={store.resetAdhkar}
            onToggleBookmark={store.toggleBookmarkVerse}
          />
        )}
        {route === 'guidance' && <GuidanceView data={store.data} />}
        {route === 'languages' && (
          <LanguagesSettingsView
            theme={store.data.theme}
            currency={store.data.recovery.currency}
            level={levelInfo.level}
            syncStatus={store.syncStatus}
            onSetTheme={store.setTheme}
            onExportBackup={store.exportBackup}
            onImportBackup={store.importBackup}
            onResetAll={store.resetAllData}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Tab Bar (60px, total sticky 112px <= 15% of standard 812px phone height) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid h-[60px] grid-cols-5 items-center border-t border-[#DAE3DE] bg-white/95 backdrop-blur-md pb-safe lg:hidden dark:border-[#1E352C] dark:bg-[#0D1B16]/95"
      >
        {mobilePrimary.map((id) => {
          const item = navItems.find((n) => n.id === id)!;
          const active = route === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => navigate(id)}
              className={`flex h-full flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                active
                  ? 'text-[#064E3B] dark:text-[#34D399]'
                  : 'text-[#506159] dark:text-[#93A79E]'
              }`}
            >
              <item.icon className="h-[20px] w-[20px]" strokeWidth={active ? 2.2 : 1.75} />
              <span className="max-w-[64px] truncate">{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileSheetOpen(true)}
          className={`flex h-full flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
            ['finance', 'guidance', 'languages'].includes(route)
              ? 'text-[#064E3B] dark:text-[#34D399]'
              : 'text-[#506159] dark:text-[#93A79E]'
          }`}
        >
          <Menu className="h-[20px] w-[20px]" strokeWidth={1.75} />
          <span>{t.nav.more}</span>
        </button>
      </nav>

      {/* Mobile More Bottom Sheet */}
      {mobileSheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-black/50 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileSheetOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full rounded-t-3xl border-t border-[#DAE3DE] bg-white p-5 pb-safe dark:border-[#1E352C] dark:bg-[#0D1B16]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#DAE3DE] dark:bg-[#1E352C]" />
            <div className="flex items-center justify-between pb-3">
              <span className="font-display text-base font-bold text-[#111E19] dark:text-[#ECF3F0]">
                {t.nav.more}
              </span>
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                aria-label={t.actions.close}
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[#506159] dark:text-[#93A79E]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-1.5 pb-3">
              {navItems
                .filter((n) => ['finance', 'guidance', 'languages'].includes(n.id))
                .map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    className="flex min-h-[52px] w-full items-center gap-3.5 rounded-xl px-4 text-sm font-medium text-[#111E19] hover:bg-[#EDF2EF] dark:text-[#ECF3F0] dark:hover:bg-[#142720]"
                  >
                    <item.icon className="h-5 w-5 text-[#064E3B] dark:text-[#34D399]" strokeWidth={1.75} />
                    <span>{item.label}</span>
                  </button>
                ))}
            </div>
            <div className="border-t border-[#EDF2EF] pt-3 pb-4 dark:border-[#1E352C]">
              {user ? (
                <div className="flex items-center justify-between gap-2 px-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#111E19] dark:text-[#ECF3F0]">
                      {user.displayName || user.email?.split('@')[0]}
                    </p>
                    <p className="text-xs tabular-nums text-[#506159] dark:text-[#93A79E]">
                      {t.account.levelLabel} {formatNumber(levelInfo.level)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileSheetOpen(false);
                      void signOutUser();
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#DAE3DE] px-3 text-xs font-semibold text-rose-600 dark:border-[#1E352C] dark:text-rose-400"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>{t.account.signOut}</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={() => {
                    setMobileSheetOpen(false);
                    void signInWithGoogle();
                  }}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#064E3B] px-4 text-sm font-semibold text-white disabled:opacity-60 dark:bg-[#059669]"
                >
                  <LogIn className="h-4 w-4" />
                  <span>{signingIn ? t.account.signingIn : t.account.signIn}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Offline Toast */}
      {!isOnline && (
        <div className="fixed bottom-20 start-4 z-50 rounded-xl bg-[#A98134] px-4 py-2 text-xs font-medium text-white shadow-lg lg:bottom-4">
          {t.offline}
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <I18nProvider>
        <FirebaseProvider>
          <AppShell />
        </FirebaseProvider>
      </I18nProvider>
    </ErrorBoundary>
  );
}
