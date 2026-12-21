export type NavRoute =
  | 'today'
  | 'recovery'
  | 'habits'
  | 'finance'
  | 'spirituality'
  | 'guidance'
  | 'languages';

export type CravingTrigger =
  | 'stress'
  | 'coffee'
  | 'social'
  | 'afterMeal'
  | 'boredom'
  | 'driving'
  | 'other';

export interface CravingLog {
  id: string;
  timestamp: string;
  intensity: number;
  trigger: CravingTrigger;
  outcome: 'resisted' | 'slipped';
}

export interface RecoveryProfile {
  quitDateISO: string;
  cigarettesPerDay: number;
  packCost: number;
  cigarettesPerPack: number;
  currency: string;
  motivation: string;
}

export type HabitCategory = 'health' | 'spiritual' | 'learning' | 'finance' | 'personal';

export interface HabitItem {
  id: string;
  title: string;
  category: HabitCategory;
  note?: string;
  completedDates: string[]; // YYYY-MM-DD
  createdAt: string;
}

export type JournalMood = 'peaceful' | 'grateful' | 'energized' | 'challenged' | 'anxious';

export interface JournalEntry {
  date: string; // YYYY-MM-DD
  mood: JournalMood;
  text: string;
  updatedAt: string;
}

export interface SavingsGoal {
  id: string;
  title: string;
  targetAmount: number;
  savedAmount: number;
  createdAt: string;
}

export type TransactionType = 'income' | 'expense';
export type TransactionCategory =
  | 'food'
  | 'transport'
  | 'charity'
  | 'health'
  | 'bills'
  | 'family'
  | 'salary'
  | 'savings'
  | 'other';

export interface TransactionItem {
  id: string;
  type: TransactionType;
  category: TransactionCategory;
  description: string;
  amount: number;
  date: string; // YYYY-MM-DD
}

export type PrayerName = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
export type CalcMethod = 'MWL' | 'ISNA' | 'EGYPT' | 'UMM_AL_QURA' | 'KARACHI';

export interface PrayerLocation {
  city: string;
  country: string;
  lat: number;
  lng: number;
  method: CalcMethod;
  source?: 'gps' | 'preset';
  accuracy?: number;
  updatedAt?: string;
}

export interface TasbihState {
  presetId: string;
  count: number;
  target: number; // 0 = free
  dailyTotals: Record<string, number>; // YYYY-MM-DD -> total taps
  soundEnabled: boolean;
}

export interface AppDataState {
  version: number;
  recovery: RecoveryProfile;
  cravings: CravingLog[];
  habits: HabitItem[];
  journals: JournalEntry[];
  goals: SavingsGoal[];
  transactions: TransactionItem[];
  prayerLogs: Record<string, PrayerName[]>; // YYYY-MM-DD -> prayers prayed
  location: PrayerLocation;
  tasbih: TasbihState;
  adhkarProgress: Record<string, Record<string, number>>; // YYYY-MM-DD -> { dhikrId: count }
  bookmarkedVerses: string[];
  theme: 'light' | 'dark';
}
