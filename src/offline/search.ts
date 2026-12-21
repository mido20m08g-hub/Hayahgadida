/**
 * Normalize Arabic and Latin text for fast, diacritic-insensitive local search.
 * Strips Arabic tashkeel/harakat, Quranic pause marks, tatweel, and normalizes
 * Alef/Ta-Marbuta/Ya variants so users can find verses without typing marks.
 */
export function normalizeSearchText(input: string): string {
  if (!input) return '';
  return input
    .toLowerCase()
    // Strip tashkeel, dagger alef, Quranic annotation marks
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF]/g, '')
    // Remove tatweel
    .replace(/\u0640/g, '')
    // Normalize Alef variants (أ إ آ ٱ -> ا)
    .replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627')
    // Normalize Alef Maqsura (ى -> ي)
    .replace(/\u0649/g, '\u064A')
    // Normalize Ta Marbuta (ة -> ه)
    .replace(/\u0629/g, '\u0647')
    // Collapse whitespace
    .replace(/\s+/g, ' ')
    .trim();
}
