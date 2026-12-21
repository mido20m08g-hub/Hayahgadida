import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AppDataState,
  CravingLog,
  HabitCategory,
  HabitItem,
  JournalEntry,
  JournalMood,
  PrayerLocation,
  PrayerName,
  RecoveryProfile,
  SavingsGoal,
  TransactionItem,
} from '../types/app';
import { getLanguageMeta } from '../i18n/languages';
import {
  createCravingCloud,
  createTransactionCloud,
  deleteCravingCloud,
  deleteGoalCloud,
  deleteHabitCloud,
  deleteTransactionCloud,
  loadOrCreateUserCloudState,
  resetUserCloudState,
  syncProfileToCloud,
  upsertDailyLogCloud,
  upsertGoalCloud,
  upsertHabitCloud,
  upsertJournalCloud,
} from '../firebase/userSync';

const GUEST_STORAGE_KEY = 'hayah_gadida_data_v2';
const LEGACY_STORAGE_KEY = 'hayah_gadida_data_v1';

function userStorageKey(uid: string): string {
  return `hayah_gadida_user_${uid}`;
}

export function todayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLastNDays(n: number): string[] {
  const days: string[] = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    days.push(todayKey(d));
  }
  return days;
}

export function computeHabitStreak(completedDates: string[]): number {
  const set = new Set(completedDates);
  const d = new Date();
  let streak = 0;
  if (!set.has(todayKey(d))) {
    d.setDate(d.getDate() - 1);
  }
  while (set.has(todayKey(d))) {
    streak += 1;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

export interface UserLevelInfo {
  level: number;
  xp: number;
  xpIntoLevel: number;
  nextLevelXp: number;
  progressPct: number;
}

export function computeUserLevel(data: AppDataState, nowMs = Date.now()): UserLevelInfo {
  const totalHabitsCompleted = data.habits.reduce((acc, h) => acc + h.completedDates.length, 0);
  const totalPrayersLogged = Object.values(data.prayerLogs).reduce((acc, list) => acc + list.length, 0);
  const totalTasbihCount = Object.values(data.tasbih.dailyTotals).reduce((acc, n) => acc + n, 0);
  const totalAdhkarCompleted = Object.values(data.adhkarProgress).reduce(
    (acc, dayMap) => acc + Object.values(dayMap).reduce((s, n) => s + n, 0),
    0
  );
  const quitMs = new Date(data.recovery.quitDateISO).getTime();
  const elapsedDays = Number.isNaN(quitMs) ? 0 : Math.max(0, (nowMs - quitMs) / 86400000);
  const xp =
    Math.floor(elapsedDays) * 40 +
    totalHabitsCompleted * 15 +
    totalPrayersLogged * 10 +
    Math.floor(totalTasbihCount / 10) * 5 +
    totalAdhkarCompleted * 2;
  const level = Math.min(100, 1 + Math.floor(xp / 100));
  const xpIntoLevel = xp % 100;
  return {
    level,
    xp,
    xpIntoLevel,
    nextLevelXp: 100,
    progressPct: level >= 100 ? 100 : xpIntoLevel,
  };
}

function createInitialState(defaultLang: string): AppDataState {
  const langMeta = getLanguageMeta(defaultLang);
  const isAr = defaultLang === 'ar';
  const nowISO = new Date().toISOString();

  const cityByLang: Record<string, PrayerLocation> = {
    ar: { city: 'Cairo', country: 'Egypt', lat: 30.0444, lng: 31.2357, method: 'EGYPT' },
    tr: { city: 'Istanbul', country: 'Türkiye', lat: 41.0082, lng: 28.9784, method: 'MWL' },
    id: { city: 'Jakarta', country: 'Indonesia', lat: -6.2088, lng: 106.8456, method: 'MWL' },
    ur: { city: 'Karachi', country: 'Pakistan', lat: 24.8607, lng: 67.0011, method: 'KARACHI' },
    fr: { city: 'Paris', country: 'France', lat: 48.8566, lng: 2.3522, method: 'MWL' },
    de: { city: 'Berlin', country: 'Germany', lat: 52.52, lng: 13.405, method: 'MWL' },
  };

  return {
    version: 2,
    recovery: {
      quitDateISO: nowISO,
      cigarettesPerDay: 20,
      packCost: langMeta.defaultCurrency === 'EGP' ? 85 : langMeta.defaultCurrency === 'JPY' ? 600 : 10,
      cigarettesPerPack: 20,
      currency: langMeta.defaultCurrency,
      motivation: isAr
        ? 'صحة أفضل، وقلب مطمئن، ومستقبل أقوى لي ولعائلتي.'
        : 'Better health, clearer faith, and a stronger future for my family.',
    },
    cravings: [],
    habits: [
      {
        id: 'h_adhkar',
        title: isAr ? 'أذكار الصباح والمساء' : 'Morning & Evening Adhkar',
        category: 'spiritual',
        completedDates: [],
        createdAt: nowISO,
      },
      {
        id: 'h_water',
        title: isAr ? 'شرب 2 لتر ماء' : 'Drink 2L of Water',
        category: 'health',
        completedDates: [],
        createdAt: nowISO,
      },
      {
        id: 'h_walk',
        title: isAr ? 'مشي 20 دقيقة يومياً' : '20-Minute Walk',
        category: 'health',
        completedDates: [],
        createdAt: nowISO,
      },
      {
        id: 'h_quran',
        title: isAr ? 'قراءة صفحة من القرآن' : 'Read a Page of Quran',
        category: 'spiritual',
        completedDates: [],
        createdAt: nowISO,
      },
    ],
    journals: [],
    goals: [
      {
        id: 'g_reserve',
        title: isAr ? 'صندوق الطوارئ والبركة' : 'Emergency & Umrah Reserve',
        targetAmount: langMeta.defaultCurrency === 'EGP' ? 5000 : 500,
        savedAmount: 0,
        createdAt: nowISO,
      },
    ],
    transactions: [],
    prayerLogs: {},
    location: cityByLang[defaultLang] ?? { city: 'Cairo', country: 'Egypt', lat: 30.0444, lng: 31.2357, method: 'EGYPT' },
    tasbih: {
      presetId: 'subhanallah',
      count: 0,
      target: 33,
      dailyTotals: {},
      soundEnabled: false,
    },
    adhkarProgress: {},
    bookmarkedVerses: [],
    theme: 'light',
  };
}

function loadLocalState(storageKey: string, defaultLang: string, checkLegacy: boolean): AppDataState {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) {
      const base = createInitialState(defaultLang);
      if (checkLegacy) {
        const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
        if (legacyRaw) {
          try {
            const legacy = JSON.parse(legacyRaw) as Partial<AppDataState>;
            if (legacy.theme === 'dark' || legacy.theme === 'light') base.theme = legacy.theme;
            if (legacy.location) base.location = { ...base.location, ...legacy.location };
          } catch {
            // ignore invalid legacy JSON
          }
          localStorage.removeItem(LEGACY_STORAGE_KEY);
        }
      }
      return base;
    }
    const parsed = JSON.parse(raw) as Partial<AppDataState>;
    const base = createInitialState(defaultLang);
    return {
      ...base,
      ...parsed,
      recovery: { ...base.recovery, ...(parsed.recovery ?? {}) },
      location: { ...base.location, ...(parsed.location ?? {}) },
      tasbih: { ...base.tasbih, ...(parsed.tasbih ?? {}) },
    };
  } catch {
    return createInitialState(defaultLang);
  }
}

export interface StoreAuthOptions {
  uid?: string | null;
  displayName?: string | null;
  authReady?: boolean;
}

export type SyncStatus = 'local' | 'loading' | 'synced' | 'offline';

export function useAppStore(defaultLang: string, authOpts: StoreAuthOptions = {}) {
  const uid = authOpts.uid ?? null;
  const displayName = authOpts.displayName ?? 'User';
  const authReady = authOpts.authReady ?? true;

  const activeStorageKey = uid ? userStorageKey(uid) : GUEST_STORAGE_KEY;
  const [data, setData] = useState<AppDataState>(() =>
    loadLocalState(activeStorageKey, defaultLang, !uid)
  );
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(uid ? 'loading' : 'local');

  const dataRef = useRef(data);
  dataRef.current = data;
  const cloudReadyUidRef = useRef<string | null>(null);
  const profileTimerRef = useRef<number | null>(null);
  const dailyTimersRef = useRef<Record<string, number>>({});

  // Clear pending debounced timers
  const clearTimers = useCallback(() => {
    if (profileTimerRef.current !== null) {
      window.clearTimeout(profileTimerRef.current);
      profileTimerRef.current = null;
    }
    for (const id of Object.values(dailyTimersRef.current)) {
      window.clearTimeout(id);
    }
    dailyTimersRef.current = {};
  }, []);

  // Switch active dataset cleanly whenever the signed-in user changes
  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;
    clearTimers();
    cloudReadyUidRef.current = null;

    if (!uid) {
      setData(loadLocalState(GUEST_STORAGE_KEY, defaultLang, true));
      setSyncStatus('local');
      return;
    }

    // Show user's own cached snapshot immediately (never leaks another user's or guest's numbers)
    setData(loadLocalState(userStorageKey(uid), defaultLang, false));
    setSyncStatus('loading');

    loadOrCreateUserCloudState(uid, displayName, createInitialState(defaultLang))
      .then(({ state }) => {
        if (cancelled) return;
        cloudReadyUidRef.current = uid;
        setData(state);
        try {
          localStorage.setItem(userStorageKey(uid), JSON.stringify(state));
        } catch {
          // ignore quota errors
        }
        setSyncStatus('synced');
      })
      .catch(() => {
        if (cancelled) return;
        // Keep user's cached local state usable offline; allow subsequent edits to retry
        cloudReadyUidRef.current = uid;
        setSyncStatus('offline');
      });

    return () => {
      cancelled = true;
      clearTimers();
    };
  }, [uid, authReady, defaultLang, clearTimers]);

  // Persist current state to the active user's isolated localStorage key
  useEffect(() => {
    if (!authReady) return;
    try {
      localStorage.setItem(activeStorageKey, JSON.stringify(data));
    } catch {
      // ignore quota errors
    }
  }, [data, activeStorageKey, authReady]);

  // Request persistent storage & mirror quitDateISO into IndexedDB so the smoking
  // timer keeps counting continuously even while the app is closed until uninstalled/reset.
  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      navigator.storage.persist().catch(() => {});
    }
  }, []);

  const quitMirrorKey = uid ? `quit_date_${uid}` : 'quit_date_guest';
  useEffect(() => {
    if (!authReady) return;
    let active = true;
    // Restore earlier mirrored quitDateISO only for guest when localStorage was wiped/absent
    if (!uid) {
      let hasLocal = false;
      try {
        hasLocal = localStorage.getItem(GUEST_STORAGE_KEY) !== null;
      } catch {
        hasLocal = false;
      }
      if (!hasLocal) {
        import('../offline/db')
          .then(({ getLibraryValue, setLibraryValue }) =>
            getLibraryValue<string>(quitMirrorKey).then((savedIso) => {
              if (!active) return;
              if (savedIso && !Number.isNaN(new Date(savedIso).getTime())) {
                setData((prev) => ({
                  ...prev,
                  recovery: { ...prev.recovery, quitDateISO: savedIso },
                }));
              } else {
                void setLibraryValue(quitMirrorKey, dataRef.current.recovery.quitDateISO);
              }
            })
          )
          .catch(() => {});
      }
    }
    return () => {
      active = false;
    };
  }, [authReady, uid, quitMirrorKey]);

  useEffect(() => {
    if (!authReady) return;
    import('../offline/db')
      .then(({ setLibraryValue }) => setLibraryValue(quitMirrorKey, data.recovery.quitDateISO))
      .catch(() => {});
  }, [authReady, quitMirrorKey, data.recovery.quitDateISO]);

  useEffect(() => {
    const html = document.documentElement;
    if (data.theme === 'dark') {
      html.classList.add('dark');
    } else {
      html.classList.remove('dark');
    }
  }, [data.theme]);

  // Quota-friendly debounced profile sync
  const scheduleProfileSync = useCallback(
    (nextState?: AppDataState) => {
      if (!uid || cloudReadyUidRef.current !== uid) return;
      if (profileTimerRef.current !== null) {
        window.clearTimeout(profileTimerRef.current);
      }
      profileTimerRef.current = window.setTimeout(() => {
        profileTimerRef.current = null;
        const snapshot = nextState ?? dataRef.current;
        syncProfileToCloud(uid, displayName, snapshot)
          .then(() => setSyncStatus('synced'))
          .catch(() => setSyncStatus('offline'));
      }, 1000);
    },
    [uid, displayName]
  );

  // Quota-friendly debounced daily worship log sync (prayers, tasbih, adhkar)
  const scheduleDailyLogSync = useCallback(
    (dateKey: string, nextState: AppDataState) => {
      if (!uid || cloudReadyUidRef.current !== uid) return;
      if (dailyTimersRef.current[dateKey]) {
        window.clearTimeout(dailyTimersRef.current[dateKey]);
      }
      dailyTimersRef.current[dateKey] = window.setTimeout(() => {
        delete dailyTimersRef.current[dateKey];
        const prayers = nextState.prayerLogs[dateKey] ?? [];
        const tasbihTotal = nextState.tasbih.dailyTotals[dateKey] ?? 0;
        const adhkarCounts = nextState.adhkarProgress[dateKey] ?? {};
        upsertDailyLogCloud(uid, dateKey, prayers, tasbihTotal, adhkarCounts)
          .then(() => setSyncStatus('synced'))
          .catch(() => setSyncStatus('offline'));
      }, 1200);
    },
    [uid]
  );

  const setTheme = useCallback(
    (theme: 'light' | 'dark') => {
      setData((prev) => {
        const next = { ...prev, theme };
        scheduleProfileSync(next);
        return next;
      });
    },
    [scheduleProfileSync]
  );

  const toggleTheme = useCallback(() => {
    setData((prev) => {
      const next: AppDataState = { ...prev, theme: prev.theme === 'dark' ? 'light' : 'dark' };
      scheduleProfileSync(next);
      return next;
    });
  }, [scheduleProfileSync]);

  const updateRecovery = useCallback(
    (patch: Partial<RecoveryProfile>) => {
      setData((prev) => {
        const next = { ...prev, recovery: { ...prev.recovery, ...patch } };
        scheduleProfileSync(next);
        return next;
      });
    },
    [scheduleProfileSync]
  );

  const addCraving = useCallback(
    (entry: Omit<CravingLog, 'id' | 'timestamp'>, resetClock = false) => {
      const newEntry: CravingLog = {
        ...entry,
        id: `cr_${Date.now()}`,
        timestamp: new Date().toISOString(),
      };
      setData((prev) => {
        const next = {
          ...prev,
          cravings: [newEntry, ...prev.cravings].slice(0, 100),
          recovery: resetClock ? { ...prev.recovery, quitDateISO: new Date().toISOString() } : prev.recovery,
        };
        if (uid && cloudReadyUidRef.current === uid) {
          void createCravingCloud(uid, newEntry).catch(() => setSyncStatus('offline'));
          if (resetClock) scheduleProfileSync(next);
        }
        return next;
      });
    },
    [uid, scheduleProfileSync]
  );

  const deleteCraving = useCallback(
    (id: string) => {
      setData((prev) => ({ ...prev, cravings: prev.cravings.filter((c) => c.id !== id) }));
      if (uid && cloudReadyUidRef.current === uid) {
        void deleteCravingCloud(uid, id).catch(() => setSyncStatus('offline'));
      }
    },
    [uid]
  );

  const addHabit = useCallback(
    (title: string, category: HabitCategory, note?: string) => {
      const item: HabitItem = {
        id: `hb_${Date.now()}`,
        title: title.trim(),
        category,
        note: note?.trim() || undefined,
        completedDates: [],
        createdAt: new Date().toISOString(),
      };
      setData((prev) => ({ ...prev, habits: [item, ...prev.habits] }));
      if (uid && cloudReadyUidRef.current === uid) {
        void upsertHabitCloud(uid, item, true).catch(() => setSyncStatus('offline'));
      }
    },
    [uid]
  );

  const toggleHabitDate = useCallback(
    (id: string, dateKey = todayKey()) => {
      setData((prev) => {
        let updatedHabit: HabitItem | null = null;
        const habits = prev.habits.map((h) => {
          if (h.id !== id) return h;
          const exists = h.completedDates.includes(dateKey);
          updatedHabit = {
            ...h,
            completedDates: exists
              ? h.completedDates.filter((d) => d !== dateKey)
              : [...h.completedDates, dateKey],
          };
          return updatedHabit;
        });
        const next = { ...prev, habits };
        if (updatedHabit && uid && cloudReadyUidRef.current === uid) {
          void upsertHabitCloud(uid, updatedHabit, false).catch(() => setSyncStatus('offline'));
          scheduleProfileSync(next);
        }
        return next;
      });
    },
    [uid, scheduleProfileSync]
  );

  const deleteHabit = useCallback(
    (id: string) => {
      setData((prev) => {
        const next = { ...prev, habits: prev.habits.filter((h) => h.id !== id) };
        if (uid && cloudReadyUidRef.current === uid) {
          void deleteHabitCloud(uid, id).catch(() => setSyncStatus('offline'));
          scheduleProfileSync(next);
        }
        return next;
      });
    },
    [uid, scheduleProfileSync]
  );

  const saveJournal = useCallback(
    (text: string, mood: JournalMood, date = todayKey()) => {
      const entry: JournalEntry = { date, mood, text: text.trim(), updatedAt: new Date().toISOString() };
      setData((prev) => {
        const others = prev.journals.filter((j) => j.date !== date);
        return { ...prev, journals: [entry, ...others].slice(0, 120) };
      });
      if (uid && cloudReadyUidRef.current === uid) {
        void upsertJournalCloud(uid, entry).catch(() => setSyncStatus('offline'));
      }
    },
    [uid]
  );

  const addGoal = useCallback(
    (title: string, targetAmount: number, savedAmount = 0) => {
      const goal: SavingsGoal = {
        id: `gl_${Date.now()}`,
        title: title.trim(),
        targetAmount,
        savedAmount,
        createdAt: new Date().toISOString(),
      };
      setData((prev) => ({ ...prev, goals: [goal, ...prev.goals] }));
      if (uid && cloudReadyUidRef.current === uid) {
        void upsertGoalCloud(uid, goal, true).catch(() => setSyncStatus('offline'));
      }
    },
    [uid]
  );

  const contributeGoal = useCallback(
    (id: string, delta: number) => {
      setData((prev) => {
        let updated: SavingsGoal | null = null;
        const goals = prev.goals.map((g) => {
          if (g.id !== id) return g;
          updated = { ...g, savedAmount: Math.max(0, g.savedAmount + delta) };
          return updated;
        });
        if (updated && uid && cloudReadyUidRef.current === uid) {
          void upsertGoalCloud(uid, updated, false).catch(() => setSyncStatus('offline'));
        }
        return { ...prev, goals };
      });
    },
    [uid]
  );

  const deleteGoal = useCallback(
    (id: string) => {
      setData((prev) => ({ ...prev, goals: prev.goals.filter((g) => g.id !== id) }));
      if (uid && cloudReadyUidRef.current === uid) {
        void deleteGoalCloud(uid, id).catch(() => setSyncStatus('offline'));
      }
    },
    [uid]
  );

  const addTransaction = useCallback(
    (tx: Omit<TransactionItem, 'id'>) => {
      const created: TransactionItem = { ...tx, id: `tx_${Date.now()}` };
      setData((prev) => ({
        ...prev,
        transactions: [created, ...prev.transactions],
      }));
      if (uid && cloudReadyUidRef.current === uid) {
        void createTransactionCloud(uid, created).catch(() => setSyncStatus('offline'));
      }
    },
    [uid]
  );

  const deleteTransaction = useCallback(
    (id: string) => {
      setData((prev) => ({ ...prev, transactions: prev.transactions.filter((tx) => tx.id !== id) }));
      if (uid && cloudReadyUidRef.current === uid) {
        void deleteTransactionCloud(uid, id).catch(() => setSyncStatus('offline'));
      }
    },
    [uid]
  );

  const togglePrayerLogged = useCallback(
    (prayer: PrayerName, dateKey = todayKey()) => {
      setData((prev) => {
        const current = prev.prayerLogs[dateKey] ?? [];
        const exists = current.includes(prayer);
        const next: AppDataState = {
          ...prev,
          prayerLogs: {
            ...prev.prayerLogs,
            [dateKey]: exists ? current.filter((p) => p !== prayer) : [...current, prayer],
          },
        };
        scheduleDailyLogSync(dateKey, next);
        scheduleProfileSync(next);
        return next;
      });
    },
    [scheduleDailyLogSync, scheduleProfileSync]
  );

  const updateLocation = useCallback(
    (location: PrayerLocation) => {
      setData((prev) => {
        const next = { ...prev, location };
        scheduleProfileSync(next);
        return next;
      });
    },
    [scheduleProfileSync]
  );

  const setTasbihPreset = useCallback(
    (presetId: string, target: number) => {
      setData((prev) => {
        const next = { ...prev, tasbih: { ...prev.tasbih, presetId, count: 0, target } };
        scheduleProfileSync(next);
        return next;
      });
    },
    [scheduleProfileSync]
  );

  const incrementTasbih = useCallback(() => {
    const key = todayKey();
    setData((prev) => {
      const next: AppDataState = {
        ...prev,
        tasbih: {
          ...prev.tasbih,
          count: prev.tasbih.count + 1,
          dailyTotals: {
            ...prev.tasbih.dailyTotals,
            [key]: (prev.tasbih.dailyTotals[key] ?? 0) + 1,
          },
        },
      };
      scheduleDailyLogSync(key, next);
      scheduleProfileSync(next);
      return next;
    });
  }, [scheduleDailyLogSync, scheduleProfileSync]);

  const resetTasbihCount = useCallback(() => {
    setData((prev) => {
      const next = { ...prev, tasbih: { ...prev.tasbih, count: 0 } };
      scheduleProfileSync(next);
      return next;
    });
  }, [scheduleProfileSync]);

  const setTasbihTarget = useCallback(
    (target: number) => {
      setData((prev) => {
        const next = { ...prev, tasbih: { ...prev.tasbih, target } };
        scheduleProfileSync(next);
        return next;
      });
    },
    [scheduleProfileSync]
  );

  const toggleTasbihSound = useCallback(() => {
    setData((prev) => {
      const next = { ...prev, tasbih: { ...prev.tasbih, soundEnabled: !prev.tasbih.soundEnabled } };
      scheduleProfileSync(next);
      return next;
    });
  }, [scheduleProfileSync]);

  const incrementAdhkar = useCallback(
    (id: string, maxRepeat: number) => {
      const key = todayKey();
      setData((prev) => {
        const dayMap = prev.adhkarProgress[key] ?? {};
        const nextVal = Math.min(maxRepeat, (dayMap[id] ?? 0) + 1);
        const next: AppDataState = {
          ...prev,
          adhkarProgress: {
            ...prev.adhkarProgress,
            [key]: { ...dayMap, [id]: nextVal },
          },
        };
        scheduleDailyLogSync(key, next);
        scheduleProfileSync(next);
        return next;
      });
    },
    [scheduleDailyLogSync, scheduleProfileSync]
  );

  const resetAdhkar = useCallback(
    (id: string) => {
      const key = todayKey();
      setData((prev) => {
        const dayMap = { ...(prev.adhkarProgress[key] ?? {}) };
        delete dayMap[id];
        const next: AppDataState = {
          ...prev,
          adhkarProgress: { ...prev.adhkarProgress, [key]: dayMap },
        };
        scheduleDailyLogSync(key, next);
        scheduleProfileSync(next);
        return next;
      });
    },
    [scheduleDailyLogSync, scheduleProfileSync]
  );

  const toggleBookmarkVerse = useCallback(
    (id: string) => {
      setData((prev) => {
        const exists = prev.bookmarkedVerses.includes(id);
        const next = {
          ...prev,
          bookmarkedVerses: exists
            ? prev.bookmarkedVerses.filter((v) => v !== id)
            : [...prev.bookmarkedVerses, id],
        };
        scheduleProfileSync(next);
        return next;
      });
    },
    [scheduleProfileSync]
  );

  const exportBackup = useCallback(() => {
    return JSON.stringify(data, null, 2);
  }, [data]);

  const importBackup = useCallback(
    (jsonText: string): boolean => {
      try {
        const parsed = JSON.parse(jsonText) as Partial<AppDataState>;
        if (!parsed || typeof parsed !== 'object' || !parsed.recovery) return false;
        const base = createInitialState(defaultLang);
        const merged: AppDataState = {
          ...base,
          ...parsed,
          recovery: { ...base.recovery, ...parsed.recovery },
          location: { ...base.location, ...(parsed.location ?? {}) },
          tasbih: { ...base.tasbih, ...(parsed.tasbih ?? {}) },
        };
        setData(merged);
        if (uid && cloudReadyUidRef.current === uid) {
          scheduleProfileSync(merged);
          for (const h of merged.habits) {
            void upsertHabitCloud(uid, h, true).catch(() => {});
          }
          for (const g of merged.goals) {
            void upsertGoalCloud(uid, g, true).catch(() => {});
          }
          for (const j of merged.journals) {
            void upsertJournalCloud(uid, j).catch(() => {});
          }
        }
        return true;
      } catch {
        return false;
      }
    },
    [defaultLang, uid, scheduleProfileSync]
  );

  const resetAllData = useCallback(() => {
    clearTimers();
    const fresh = createInitialState(defaultLang);
    const current = dataRef.current;
    setData(fresh);
    if (uid && cloudReadyUidRef.current === uid) {
      void resetUserCloudState(uid, displayName, fresh, current)
        .then(() => setSyncStatus('synced'))
        .catch(() => setSyncStatus('offline'));
    }
  }, [defaultLang, uid, displayName, clearTimers]);

  return {
    data,
    syncStatus,
    setTheme,
    toggleTheme,
    updateRecovery,
    addCraving,
    deleteCraving,
    addHabit,
    toggleHabitDate,
    deleteHabit,
    saveJournal,
    addGoal,
    contributeGoal,
    deleteGoal,
    addTransaction,
    deleteTransaction,
    togglePrayerLogged,
    updateLocation,
    setTasbihPreset,
    incrementTasbih,
    resetTasbihCount,
    setTasbihTarget,
    toggleTasbihSound,
    incrementAdhkar,
    resetAdhkar,
    toggleBookmarkVerse,
    exportBackup,
    importBackup,
    resetAllData,
  };
}

export function computeRecoveryStats(profile: RecoveryProfile, nowMs = Date.now()) {
  const quitMs = new Date(profile.quitDateISO).getTime();
  const elapsedMs = Math.max(0, nowMs - quitMs);
  const elapsedSeconds = Math.floor(elapsedMs / 1000);
  const elapsedMinutes = elapsedMs / 60000;
  const elapsedDays = elapsedMs / (1000 * 60 * 60 * 24);

  const days = Math.floor(elapsedSeconds / 86400);
  const hours = Math.floor((elapsedSeconds % 86400) / 3600);
  const minutes = Math.floor((elapsedSeconds % 3600) / 60);
  const seconds = elapsedSeconds % 60;

  const costPerCig = profile.cigarettesPerPack > 0 ? profile.packCost / profile.cigarettesPerPack : 0;
  const cigsAvoided = Math.floor(elapsedDays * profile.cigarettesPerDay);
  const moneySaved = elapsedDays * profile.cigarettesPerDay * costPerCig;
  // Conservative estimate: ~11 minutes of life regained per avoided cigarette
  const minutesRegained = Math.floor(cigsAvoided * 11);

  return {
    elapsedMs,
    elapsedMinutes,
    elapsedDays,
    days,
    hours,
    minutes,
    seconds,
    cigsAvoided,
    moneySaved,
    minutesRegained,
    dailySavings: profile.cigarettesPerDay * costPerCig,
  };
}
