import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import type {
  AppDataState,
  CravingLog,
  CravingTrigger,
  HabitItem,
  JournalEntry,
  JournalMood,
  PrayerName,
  SavingsGoal,
  TransactionCategory,
  TransactionItem,
  TransactionType,
} from '../types/app';
import { db, handleFirestoreError, OperationType } from './config';

const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const DATE_KEY_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const VALID_PRAYERS: readonly PrayerName[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

function clampStr(val: string | undefined | null, maxLen: number): string {
  return (val ?? '').slice(0, maxLen);
}

function clampNum(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

export interface ProgressStatsSummary {
  level: number;
  totalHabitsCompleted: number;
  totalPrayersLogged: number;
  totalTasbihCount: number;
  totalAdhkarCompleted: number;
}

export function computeUserTotals(data: AppDataState): ProgressStatsSummary {
  const totalHabitsCompleted = data.habits.reduce((acc, h) => acc + h.completedDates.length, 0);
  const totalPrayersLogged = Object.values(data.prayerLogs).reduce((acc, list) => acc + list.length, 0);
  const totalTasbihCount = Object.values(data.tasbih.dailyTotals).reduce((acc, n) => acc + n, 0);
  const totalAdhkarCompleted = Object.values(data.adhkarProgress).reduce(
    (acc, dayMap) => acc + Object.values(dayMap).reduce((s, n) => s + n, 0),
    0
  );

  const quitMs = new Date(data.recovery.quitDateISO).getTime();
  const elapsedDays = Number.isNaN(quitMs) ? 0 : Math.max(0, (Date.now() - quitMs) / 86400000);
  const xp =
    Math.floor(elapsedDays) * 40 +
    totalHabitsCompleted * 15 +
    totalPrayersLogged * 10 +
    Math.floor(totalTasbihCount / 10) * 5 +
    totalAdhkarCompleted * 2;
  const level = clampNum(1 + Math.floor(xp / 100), 1, 100);

  return {
    level,
    totalHabitsCompleted: clampNum(totalHabitsCompleted, 0, 1000000),
    totalPrayersLogged: clampNum(totalPrayersLogged, 0, 1000000),
    totalTasbihCount: clampNum(totalTasbihCount, 0, 100000000),
    totalAdhkarCompleted: clampNum(totalAdhkarCompleted, 0, 10000000),
  };
}

function buildProfilePayload(uid: string, displayName: string, data: AppDataState) {
  const totals = computeUserTotals(data);
  return {
    uid,
    displayName: clampStr(displayName || 'User', 100),
    quitDateISO: clampStr(data.recovery.quitDateISO, 40),
    cigarettesPerDay: clampNum(data.recovery.cigarettesPerDay, 0, 200),
    packCost: clampNum(data.recovery.packCost, 0, 100000),
    cigarettesPerPack: clampNum(data.recovery.cigarettesPerPack, 1, 200),
    currency: clampStr(data.recovery.currency || 'USD', 10),
    motivation: clampStr(data.recovery.motivation, 500),
    level: totals.level,
    totalHabitsCompleted: totals.totalHabitsCompleted,
    totalPrayersLogged: totals.totalPrayersLogged,
    totalTasbihCount: totals.totalTasbihCount,
    totalAdhkarCompleted: totals.totalAdhkarCompleted,
    tasbihPresetId: clampStr(data.tasbih.presetId || 'subhanallah', 64),
    tasbihCount: clampNum(data.tasbih.count, 0, 10000000),
    tasbihTarget: clampNum(data.tasbih.target, 0, 1000000),
    tasbihSoundEnabled: Boolean(data.tasbih.soundEnabled),
    theme: data.theme === 'dark' ? 'dark' : 'light',
    locationCity: clampStr(data.location.city || 'Cairo', 100),
    locationCountry: clampStr(data.location.country || 'Egypt', 100),
    locationLat: clampNum(data.location.lat, -90, 90),
    locationLng: clampNum(data.location.lng, -180, 180),
    locationMethod: clampStr(data.location.method || 'EGYPT', 32),
    bookmarkedVerses: data.bookmarkedVerses.slice(0, 500).map((s) => clampStr(s, 64)),
  };
}

interface FirestoreUserProfile {
  uid: string;
  displayName: string;
  quitDateISO: string;
  cigarettesPerDay: number;
  packCost: number;
  cigarettesPerPack: number;
  currency: string;
  motivation: string;
  level: number;
  totalHabitsCompleted: number;
  totalPrayersLogged: number;
  totalTasbihCount: number;
  totalAdhkarCompleted: number;
  tasbihPresetId: string;
  tasbihCount: number;
  tasbihTarget: number;
  tasbihSoundEnabled: boolean;
  theme: 'light' | 'dark';
  locationCity: string;
  locationCountry: string;
  locationLat: number;
  locationLng: number;
  locationMethod: string;
  bookmarkedVerses: string[];
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export async function loadOrCreateUserCloudState(
  uid: string,
  displayName: string,
  zeroBaseState: AppDataState
): Promise<{ state: AppDataState; isNewUser: boolean }> {
  const userRef = doc(db, 'users', uid);
  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${uid}`);
  }

  if (!snap.exists()) {
    // Brand new user: initialize cleanly from ZERO in a single atomic batch.
    const batch = writeBatch(db);
    batch.set(userRef, {
      ...buildProfilePayload(uid, displayName, zeroBaseState),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (const h of zeroBaseState.habits) {
      if (!SAFE_ID_RE.test(h.id)) continue;
      batch.set(doc(db, 'users', uid, 'habits', h.id), {
        ownerId: uid,
        id: h.id,
        title: clampStr(h.title, 120),
        category: h.category,
        note: clampStr(h.note, 300),
        completedDates: [],
        createdAtISO: clampStr(h.createdAt, 40),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const g of zeroBaseState.goals) {
      if (!SAFE_ID_RE.test(g.id)) continue;
      batch.set(doc(db, 'users', uid, 'goals', g.id), {
        ownerId: uid,
        id: g.id,
        title: clampStr(g.title, 120),
        targetAmount: clampNum(g.targetAmount, 0, 1000000000),
        savedAmount: 0,
        createdAtISO: clampStr(g.createdAt, 40),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
    }
    return { state: zeroBaseState, isNewUser: true };
  }

  const profile = snap.data() as FirestoreUserProfile;

  // Bounded one-time reads per subcollection (quota-efficient)
  const loadCol = async (sub: string, maxDocs = 150) => {
    const path = `users/${uid}/${sub}`;
    try {
      const q = query(collection(db, path), where('ownerId', '==', uid), limit(maxDocs));
      return await getDocs(q);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  };

  const [habitsSnap, cravingsSnap, journalsSnap, goalsSnap, txSnap, dailySnap] = await Promise.all([
    loadCol('habits', 100),
    loadCol('cravings', 100),
    loadCol('journals', 120),
    loadCol('goals', 50),
    loadCol('transactions', 200),
    loadCol('dailyLogs', 120),
  ]);

  const habits: HabitItem[] = habitsSnap.docs.map((d) => {
    const row = d.data();
    return {
      id: String(row.id),
      title: String(row.title),
      category: row.category,
      note: row.note ? String(row.note) : undefined,
      completedDates: Array.isArray(row.completedDates) ? row.completedDates.map(String) : [],
      createdAt: String(row.createdAtISO || new Date().toISOString()),
    };
  });

  const cravings: CravingLog[] = cravingsSnap.docs
    .map((d): CravingLog => {
      const row = d.data();
      return {
        id: String(row.id),
        intensity: Number(row.intensity) || 3,
        trigger: (row.trigger || 'other') as CravingTrigger,
        outcome: row.resisted ? 'resisted' : 'slipped',
        timestamp: String(row.timestamp || ''),
      };
    })
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  const journals: JournalEntry[] = journalsSnap.docs
    .map((d) => {
      const row = d.data();
      return {
        date: String(row.date),
        mood: row.mood as JournalMood,
        text: String(row.text || ''),
        updatedAt: String(row.date),
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  const goals: SavingsGoal[] = goalsSnap.docs.map((d) => {
    const row = d.data();
    return {
      id: String(row.id),
      title: String(row.title),
      targetAmount: Number(row.targetAmount) || 0,
      savedAmount: Number(row.savedAmount) || 0,
      createdAt: String(row.createdAtISO || new Date().toISOString()),
    };
  });

  const transactions: TransactionItem[] = txSnap.docs
    .map((d): TransactionItem => {
      const row = d.data();
      const txType: TransactionType = row.type === 'income' ? 'income' : 'expense';
      return {
        id: String(row.id),
        type: txType,
        category: (row.category || 'other') as TransactionCategory,
        description: String(row.description || ''),
        amount: Number(row.amount) || 0,
        date: String(row.date || ''),
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  const prayerLogs: Record<string, PrayerName[]> = {};
  const dailyTotals: Record<string, number> = {};
  const adhkarProgress: Record<string, Record<string, number>> = {};

  for (const d of dailySnap.docs) {
    const row = d.data();
    const dateKey = String(row.date);
    if (Array.isArray(row.prayers) && row.prayers.length > 0) {
      prayerLogs[dateKey] = row.prayers.filter((p): p is PrayerName =>
        VALID_PRAYERS.includes(p as PrayerName)
      );
    }
    if (typeof row.tasbihTotal === 'number' && row.tasbihTotal > 0) {
      dailyTotals[dateKey] = row.tasbihTotal;
    }
    if (row.adhkarCounts && typeof row.adhkarCounts === 'object') {
      adhkarProgress[dateKey] = row.adhkarCounts as Record<string, number>;
    }
  }

  return {
    isNewUser: false,
    state: {
      version: 2,
      recovery: {
        quitDateISO: profile.quitDateISO,
        cigarettesPerDay: profile.cigarettesPerDay,
        packCost: profile.packCost,
        cigarettesPerPack: profile.cigarettesPerPack,
        currency: profile.currency,
        motivation: profile.motivation,
      },
      cravings,
      habits,
      journals,
      goals,
      transactions,
      prayerLogs,
      location: {
        city: profile.locationCity,
        country: profile.locationCountry,
        lat: profile.locationLat,
        lng: profile.locationLng,
        method: profile.locationMethod as AppDataState['location']['method'],
      },
      tasbih: {
        presetId: profile.tasbihPresetId,
        count: profile.tasbihCount,
        target: profile.tasbihTarget,
        dailyTotals,
        soundEnabled: profile.tasbihSoundEnabled,
      },
      adhkarProgress,
      bookmarkedVerses: Array.isArray(profile.bookmarkedVerses) ? profile.bookmarkedVerses : [],
      theme: profile.theme === 'dark' ? 'dark' : 'light',
    },
  };
}

export async function syncProfileToCloud(
  uid: string,
  displayName: string,
  data: AppDataState
): Promise<void> {
  const path = `users/${uid}`;
  const payload = buildProfilePayload(uid, displayName, data);
  const { uid: _uid, ...updatable } = payload;
  try {
    await updateDoc(doc(db, path), {
      ...updatable,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function upsertHabitCloud(uid: string, habit: HabitItem, isNew: boolean): Promise<void> {
  if (!SAFE_ID_RE.test(habit.id)) return;
  const path = `users/${uid}/habits/${habit.id}`;
  const ref = doc(db, path);
  try {
    if (isNew) {
      await setDoc(ref, {
        ownerId: uid,
        id: habit.id,
        title: clampStr(habit.title, 120),
        category: habit.category,
        note: clampStr(habit.note, 300),
        completedDates: habit.completedDates.slice(0, 400),
        createdAtISO: clampStr(habit.createdAt, 40),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        title: clampStr(habit.title, 120),
        category: habit.category,
        note: clampStr(habit.note, 300),
        completedDates: habit.completedDates.slice(0, 400),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteHabitCloud(uid: string, habitId: string): Promise<void> {
  if (!SAFE_ID_RE.test(habitId)) return;
  const path = `users/${uid}/habits/${habitId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createCravingCloud(uid: string, entry: CravingLog): Promise<void> {
  if (!SAFE_ID_RE.test(entry.id)) return;
  const path = `users/${uid}/cravings/${entry.id}`;
  try {
    await setDoc(doc(db, path), {
      ownerId: uid,
      id: entry.id,
      intensity: clampNum(entry.intensity, 1, 5),
      trigger: clampStr(entry.trigger, 100),
      note: '',
      resisted: entry.outcome === 'resisted',
      timestamp: clampStr(entry.timestamp, 40),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteCravingCloud(uid: string, id: string): Promise<void> {
  if (!SAFE_ID_RE.test(id)) return;
  const path = `users/${uid}/cravings/${id}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function upsertJournalCloud(uid: string, entry: JournalEntry): Promise<void> {
  if (!DATE_KEY_RE.test(entry.date)) return;
  const path = `users/${uid}/journals/${entry.date}`;
  const ref = doc(db, path);
  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        date: entry.date,
        mood: entry.mood,
        text: clampStr(entry.text, 4000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        mood: entry.mood,
        text: clampStr(entry.text, 4000),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function upsertGoalCloud(uid: string, goal: SavingsGoal, isNew: boolean): Promise<void> {
  if (!SAFE_ID_RE.test(goal.id)) return;
  const path = `users/${uid}/goals/${goal.id}`;
  const ref = doc(db, path);
  try {
    if (isNew) {
      await setDoc(ref, {
        ownerId: uid,
        id: goal.id,
        title: clampStr(goal.title, 120),
        targetAmount: clampNum(goal.targetAmount, 0, 1000000000),
        savedAmount: clampNum(goal.savedAmount, 0, 1000000000),
        createdAtISO: clampStr(goal.createdAt, 40),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        title: clampStr(goal.title, 120),
        targetAmount: clampNum(goal.targetAmount, 0, 1000000000),
        savedAmount: clampNum(goal.savedAmount, 0, 1000000000),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteGoalCloud(uid: string, goalId: string): Promise<void> {
  if (!SAFE_ID_RE.test(goalId)) return;
  const path = `users/${uid}/goals/${goalId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createTransactionCloud(uid: string, tx: TransactionItem): Promise<void> {
  if (!SAFE_ID_RE.test(tx.id) || !DATE_KEY_RE.test(tx.date)) return;
  const path = `users/${uid}/transactions/${tx.id}`;
  try {
    await setDoc(doc(db, path), {
      ownerId: uid,
      id: tx.id,
      type: tx.type === 'income' ? 'income' : 'expense',
      category: clampStr(tx.category, 32),
      description: clampStr(tx.description, 200),
      amount: clampNum(tx.amount, 0, 1000000000),
      date: tx.date,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteTransactionCloud(uid: string, txId: string): Promise<void> {
  if (!SAFE_ID_RE.test(txId)) return;
  const path = `users/${uid}/transactions/${txId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function upsertDailyLogCloud(
  uid: string,
  dateKey: string,
  prayers: PrayerName[],
  tasbihTotal: number,
  adhkarCounts: Record<string, number>
): Promise<void> {
  if (!DATE_KEY_RE.test(dateKey)) return;
  const path = `users/${uid}/dailyLogs/${dateKey}`;
  const ref = doc(db, path);
  const safePrayers = Array.from(new Set(prayers.filter((p) => VALID_PRAYERS.includes(p)))).slice(0, 5);
  const safeCounts: Record<string, number> = {};
  for (const [k, v] of Object.entries(adhkarCounts).slice(0, 300)) {
    safeCounts[clampStr(k, 80)] = clampNum(Number(v) || 0, 0, 10000);
  }
  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        date: dateKey,
        prayers: safePrayers,
        tasbihTotal: clampNum(tasbihTotal, 0, 10000000),
        adhkarCounts: safeCounts,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        prayers: safePrayers,
        tasbihTotal: clampNum(tasbihTotal, 0, 10000000),
        adhkarCounts: safeCounts,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function resetUserCloudState(
  uid: string,
  displayName: string,
  zeroBaseState: AppDataState,
  currentState: AppDataState
): Promise<void> {
  // Delete existing subcollection docs in bounded batches and re-initialize zero profile
  const batch = writeBatch(db);
  for (const h of currentState.habits) {
    if (SAFE_ID_RE.test(h.id)) batch.delete(doc(db, 'users', uid, 'habits', h.id));
  }
  for (const c of currentState.cravings) {
    if (SAFE_ID_RE.test(c.id)) batch.delete(doc(db, 'users', uid, 'cravings', c.id));
  }
  for (const j of currentState.journals) {
    if (DATE_KEY_RE.test(j.date)) batch.delete(doc(db, 'users', uid, 'journals', j.date));
  }
  for (const g of currentState.goals) {
    if (SAFE_ID_RE.test(g.id)) batch.delete(doc(db, 'users', uid, 'goals', g.id));
  }
  for (const tx of currentState.transactions) {
    if (SAFE_ID_RE.test(tx.id)) batch.delete(doc(db, 'users', uid, 'transactions', tx.id));
  }
  const allDates = new Set([
    ...Object.keys(currentState.prayerLogs),
    ...Object.keys(currentState.tasbih.dailyTotals),
    ...Object.keys(currentState.adhkarProgress),
  ]);
  for (const dk of allDates) {
    if (DATE_KEY_RE.test(dk)) batch.delete(doc(db, 'users', uid, 'dailyLogs', dk));
  }

  // Re-create clean zero profile (keeping createdAt via updateDoc separately, or setDoc delete+recreate)
  batch.delete(doc(db, 'users', uid));
  await batch.commit();

  // Recreate fresh zero document & defaults
  await loadOrCreateUserCloudState(uid, displayName, zeroBaseState);
}
