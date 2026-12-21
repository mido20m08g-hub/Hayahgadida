import { normalizeSearchText } from '../offline/search';

/**
 * Additional Uthmani-to-standard Arabic orthography normalization so spoken words
 * returned by Web Speech API (standard Imla'i spelling) match Uthmani Quran words accurately.
 */
const UTHMANI_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\u0670/g, ''], // dagger alef
  [/\u0671/g, 'ا'], // hamzat wasl
  [/\u0621/g, ''], // standalone hamza (ءامنوا -> امنوا)
  [/\u0624/g, 'و'], // ؤ -> و
  [/\u0626/g, 'ي'], // ئ -> ي
  [/الصلوه/g, 'الصلاه'],
  [/صلوه/g, 'صلاه'],
  [/الزكوه/g, 'الزكاه'],
  [/زكوه/g, 'زكاه'],
  [/الحيوه/g, 'الحياه'],
  [/حيوه/g, 'حياه'],
  [/الغدوه/g, 'الغداه'],
  [/مشكوه/g, 'مشكاه'],
  [/الربوا/g, 'الربا'],
  [/ربوا/g, 'ربا'],
  [/السموت/g, 'السماوات'],
  [/سموت/g, 'سماوات'],
  [/اوليك/g, 'اولائك'],
  [/اولئك/g, 'اولائك'],
  [/اولئك/g, 'اوليك'],
  [/يايها/g, 'ياايها'],
  [/يبني/g, 'يابني'],
  [/يابني/g, 'يابني'],
  [/هولا/g, 'هؤلاء'],
  [/هؤلاء/g, 'هولا'],
  [/الرحمن/g, 'الرحمن'],
  [/الرحمان/g, 'الرحمن'],
  [/العلـمين/g, 'العالمين'],
  [/العلمين/g, 'العالمين'],
  [/العالمين/g, 'العالمين'],
  [/ملـك/g, 'مالك'],
  [/ملك/g, 'مالك'],
  [/القيـمه/g, 'القيامه'],
  [/القيمه/g, 'القيامه'],
  [/القيامه/g, 'القيامه'],
];

/** Remove standalone Quranic pause/rub/sajdah symbols and punctuation. */
export function tokenizeArabicWords(text: string): string[] {
  if (!text) return [];
  const cleaned = text
    .replace(/[\u06D6-\u06ED\u06DE\u06E9\u06E5\u06E6]/g, ' ')
    .replace(/[.,;:!?؟،؛()[\]{}«»"'ـ\-–—]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return [];
  return cleaned
    .split(' ')
    .map((w) => w.trim())
    .filter((w) => normalizeQuranWord(w).length > 0);
}

/**
 * Normalize a single Arabic Quran word for lenient spoken-vs-written comparison.
 * Keeps consonantal skeleton while neutralizing Uthmani diacritics/hamza variations.
 */
export function normalizeQuranWord(word: string): string {
  let out = normalizeSearchText(word);
  // Strip any remaining non-Arabic letters
  out = out.replace(/[^\u0621-\u064A]/g, '');
  // Apply Uthmani equivalences
  for (const [re, rep] of UTHMANI_REPLACEMENTS) {
    out = out.replace(re, rep);
  }
  return out;
}

/**
 * Collapse long vowel letters (ا و ي) to compare minor Uthmani script differences
 * (e.g. "السماوات" vs "السموت", "العالمين" vs "العلمين", "إبراهيم" vs "إبرهيم").
 */
export function skeletonizeArabic(norm: string): string {
  return norm.replace(/[اوي]/g, '');
}

/** Bounded Levenshtein distance between two short Arabic words. */
export function editDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[] = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n];
}

/**
 * Compare a spoken Arabic word against the expected Quran word.
 * Returns true if it is an exact normalized match, matching consonantal skeleton
 * (with same leading/trailing character safety), or within a tight edit distance.
 */
export function doesSpokenMatchQuranWord(spokenRaw: string, expectedRaw: string): boolean {
  const s = normalizeQuranWord(spokenRaw);
  const e = normalizeQuranWord(expectedRaw);
  if (!s || !e) return false;
  if (s === e) return true;

  // Match Uthmani dropped-alif forms (e.g., مالك / ملك, العالمين / العلمين, ابراهيم / ابرهيم)
  if (
    s.length >= 3 &&
    e.length >= 3 &&
    s[0] === e[0] &&
    s[s.length - 1] === e[e.length - 1] &&
    skeletonizeArabic(s) === skeletonizeArabic(e)
  ) {
    return true;
  }

  // Tight fuzzy match for speech-to-text transcription quirks (never match short words loosely)
  const dist = editDistance(s, e);
  const maxLen = Math.max(s.length, e.length);
  if (maxLen <= 2) return dist === 0;
  if (maxLen <= 4) return dist <= 1 && s[0] === e[0];
  if (maxLen <= 6) return dist <= 1;
  return dist <= 2;
}

/**
 * Remove leading Basmalah from non-Fatihah Surahs when reading Uthmani ayah 1 text
 * returned by some APIs (e.g., api.alquran.cloud prefixes ayah 1 with Basmalah).
 */
export function stripLeadingBasmalahIfNeeded(
  surahNumber: number,
  ayahNumber: number,
  text: string
): string {
  if (surahNumber === 1 || surahNumber === 9 || ayahNumber !== 1) return text;
  const words = text.trim().split(/\s+/);
  if (words.length <= 4) return text;
  const firstFourNorm = words.slice(0, 4).map(normalizeQuranWord).join(' ');
  if (firstFourNorm.startsWith('بسم الله') && firstFourNorm.includes('الرحيم')) {
    return words.slice(4).join(' ');
  }
  return text;
}

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume();
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

/**
 * Play a clear, gentle two-tone descending alert sound when the reciter makes a mistake.
 */
export function playMistakeAlertSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const tones = [
      { freq: 440, start: 0, dur: 0.14 },
      { freq: 311, start: 0.16, dur: 0.22 },
    ];
    for (const t of tones) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(t.freq, now + t.start);
      gain.gain.setValueAtTime(0.001, now + t.start);
      gain.gain.linearRampToValueAtTime(0.18, now + t.start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + t.start + t.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + t.start);
      osc.stop(now + t.start + t.dur + 0.02);
    }
  } catch {
    // ignore audio block
  }
  try {
    navigator.vibrate?.([120, 60, 120]);
  } catch {
    // ignore unsupported vibration
  }
}

/**
 * Play a soft ascending chime when the user completes reciting the selected verse range.
 */
export function playSuccessChimeSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const tones = [
      { freq: 523.25, start: 0, dur: 0.14 },
      { freq: 659.25, start: 0.12, dur: 0.14 },
      { freq: 783.99, start: 0.24, dur: 0.28 },
    ];
    for (const t of tones) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(t.freq, now + t.start);
      gain.gain.setValueAtTime(0.001, now + t.start);
      gain.gain.linearRampToValueAtTime(0.12, now + t.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + t.start + t.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + t.start);
      osc.stop(now + t.start + t.dur + 0.02);
    }
  } catch {
    // ignore audio block
  }
}
