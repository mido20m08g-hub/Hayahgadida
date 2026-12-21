import type { CalcMethod } from '../types/app';

export interface CityPreset {
  id: string;
  city: string;
  country: string;
  lat: number;
  lng: number;
  defaultMethod: CalcMethod;
}

export const WORLD_CITIES: CityPreset[] = [
  { id: 'cairo', city: 'Cairo', country: 'Egypt', lat: 30.0444, lng: 31.2357, defaultMethod: 'EGYPT' },
  { id: 'makkah', city: 'Makkah', country: 'Saudi Arabia', lat: 21.4225, lng: 39.8262, defaultMethod: 'UMM_AL_QURA' },
  { id: 'madinah', city: 'Madinah', country: 'Saudi Arabia', lat: 24.4672, lng: 39.6112, defaultMethod: 'UMM_AL_QURA' },
  { id: 'riyadh', city: 'Riyadh', country: 'Saudi Arabia', lat: 24.7136, lng: 46.6753, defaultMethod: 'UMM_AL_QURA' },
  { id: 'dubai', city: 'Dubai', country: 'UAE', lat: 25.2048, lng: 55.2708, defaultMethod: 'UMM_AL_QURA' },
  { id: 'istanbul', city: 'Istanbul', country: 'Türkiye', lat: 41.0082, lng: 28.9784, defaultMethod: 'MWL' },
  { id: 'amman', city: 'Amman', country: 'Jordan', lat: 31.9539, lng: 35.9106, defaultMethod: 'MWL' },
  { id: 'casablanca', city: 'Casablanca', country: 'Morocco', lat: 33.5731, lng: -7.5898, defaultMethod: 'MWL' },
  { id: 'tunis', city: 'Tunis', country: 'Tunisia', lat: 36.8065, lng: 10.1815, defaultMethod: 'MWL' },
  { id: 'karachi', city: 'Karachi', country: 'Pakistan', lat: 24.8607, lng: 67.0011, defaultMethod: 'KARACHI' },
  { id: 'delhi', city: 'New Delhi', country: 'India', lat: 28.6139, lng: 77.209, defaultMethod: 'KARACHI' },
  { id: 'jakarta', city: 'Jakarta', country: 'Indonesia', lat: -6.2088, lng: 106.8456, defaultMethod: 'MWL' },
  { id: 'kualalumpur', city: 'Kuala Lumpur', country: 'Malaysia', lat: 3.139, lng: 101.6869, defaultMethod: 'MWL' },
  { id: 'london', city: 'London', country: 'UK', lat: 51.5072, lng: -0.1276, defaultMethod: 'MWL' },
  { id: 'paris', city: 'Paris', country: 'France', lat: 48.8566, lng: 2.3522, defaultMethod: 'MWL' },
  { id: 'berlin', city: 'Berlin', country: 'Germany', lat: 52.52, lng: 13.405, defaultMethod: 'MWL' },
  { id: 'madrid', city: 'Madrid', country: 'Spain', lat: 40.4168, lng: -3.7038, defaultMethod: 'MWL' },
  { id: 'newyork', city: 'New York', country: 'USA', lat: 40.7128, lng: -74.006, defaultMethod: 'ISNA' },
  { id: 'toronto', city: 'Toronto', country: 'Canada', lat: 43.6532, lng: -79.3832, defaultMethod: 'ISNA' },
  { id: 'tokyo', city: 'Tokyo', country: 'Japan', lat: 35.6762, lng: 139.6503, defaultMethod: 'MWL' },
];

export const CALC_METHOD_PARAMS: Record<
  CalcMethod,
  { label: string; fajrAngle: number; ishaAngle?: number; ishaMinutesAfterMaghrib?: number }
> = {
  EGYPT: { label: 'Egyptian General Authority', fajrAngle: 19.5, ishaAngle: 17.5 },
  MWL: { label: 'Muslim World League', fajrAngle: 18, ishaAngle: 17 },
  ISNA: { label: 'Islamic Society of North America', fajrAngle: 15, ishaAngle: 15 },
  UMM_AL_QURA: { label: 'Umm al-Qura (Makkah)', fajrAngle: 18.5, ishaMinutesAfterMaghrib: 90 },
  KARACHI: { label: 'University of Karachi', fajrAngle: 18, ishaAngle: 18 },
};

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;

function normalize360(x: number): number {
  return ((x % 360) + 360) % 360;
}

function julianDay(date: Date): number {
  let y = date.getFullYear();
  let m = date.getMonth() + 1;
  const d = date.getDate();
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
}

function sunPosition(jd: number): { decl: number; eqt: number } {
  const D = jd - 2451545.0;
  const g = normalize360(357.529 + 0.98560028 * D);
  const q = normalize360(280.459 + 0.98564736 * D);
  const L = normalize360(q + 1.915 * Math.sin(g * DEG) + 0.02 * Math.sin(2 * g * DEG));
  const e = 23.439 - 0.00000036 * D;
  const RA = Math.atan2(Math.cos(e * DEG) * Math.sin(L * DEG), Math.cos(L * DEG)) * RAD / 15;
  const normalizedRA = ((RA % 24) + 24) % 24;
  const decl = Math.asin(Math.sin(e * DEG) * Math.sin(L * DEG)) * RAD;
  let eqt = q / 15 - normalizedRA;
  if (eqt > 12) eqt -= 24;
  if (eqt < -12) eqt += 24;
  return { decl, eqt };
}

function hourAngle(lat: number, decl: number, altitudeDeg: number): number {
  const numerator = Math.sin(altitudeDeg * DEG) - Math.sin(lat * DEG) * Math.sin(decl * DEG);
  const denominator = Math.cos(lat * DEG) * Math.cos(decl * DEG);
  const cosH = Math.max(-1, Math.min(1, numerator / denominator));
  return Math.acos(cosH) * RAD / 15;
}

function toLocalDate(baseDate: Date, solarHours: number, lng: number, tzOffsetHours: number): Date {
  const utcHours = solarHours - lng / 15;
  const localHours = ((utcHours + tzOffsetHours) % 24 + 24) % 24;
  const result = new Date(baseDate);
  const h = Math.floor(localHours);
  const m = Math.floor((localHours - h) * 60);
  result.setHours(h, m, 0, 0);
  return result;
}

export interface CalculatedPrayers {
  fajr: Date;
  sunrise: Date;
  dhuhr: Date;
  asr: Date;
  maghrib: Date;
  isha: Date;
}

/**
 * Computes approximate astronomical prayer times using the solar equation of time.
 * Accurate to within 1–3 minutes for most latitudes between 60°S and 60°N.
 */
export function calculatePrayerTimes(
  date: Date,
  lat: number,
  lng: number,
  method: CalcMethod = 'MWL'
): CalculatedPrayers {
  const jd = julianDay(date) + 0.5 - lng / 360;
  const { decl, eqt } = sunPosition(jd);
  const tzOffsetHours = -date.getTimezoneOffset() / 60;
  const params = CALC_METHOD_PARAMS[method];

  const noon = 12 - eqt;
  const sunriseH = noon - hourAngle(lat, decl, -0.833);
  const sunsetH = noon + hourAngle(lat, decl, -0.833);
  const fajrH = noon - hourAngle(lat, decl, -params.fajrAngle);

  // Shafi'i / Standard Asr shadow factor = 1
  const asrAlt = Math.atan(1 / (1 + Math.tan(Math.abs(lat - decl) * DEG))) * RAD;
  const asrH = noon + hourAngle(lat, decl, asrAlt);

  const ishaH = params.ishaMinutesAfterMaghrib
    ? sunsetH + params.ishaMinutesAfterMaghrib / 60
    : noon + hourAngle(lat, decl, -(params.ishaAngle ?? 17));

  return {
    fajr: toLocalDate(date, fajrH, lng, tzOffsetHours),
    sunrise: toLocalDate(date, sunriseH, lng, tzOffsetHours),
    dhuhr: toLocalDate(date, noon + 2 / 60, lng, tzOffsetHours), // slight safety margin past solar zenith
    asr: toLocalDate(date, asrH, lng, tzOffsetHours),
    maghrib: toLocalDate(date, sunsetH + 1 / 60, lng, tzOffsetHours),
    isha: toLocalDate(date, ishaH, lng, tzOffsetHours),
  };
}

export function getNextPrayer(
  times: CalculatedPrayers,
  now: Date
): { name: keyof CalculatedPrayers; time: Date; msUntil: number } {
  const order: (keyof CalculatedPrayers)[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  for (const name of order) {
    if (times[name].getTime() > now.getTime()) {
      return { name, time: times[name], msUntil: times[name].getTime() - now.getTime() };
    }
  }
  const tomorrowFajr = new Date(times.fajr);
  tomorrowFajr.setDate(tomorrowFajr.getDate() + 1);
  return { name: 'fajr', time: tomorrowFajr, msUntil: tomorrowFajr.getTime() - now.getTime() };
}

const KAABA_LAT = 21.422487;
const KAABA_LNG = 39.826206;

/** Exact great-circle bearing from user location to the Kaaba in Makkah (0°–360° clockwise from North). */
export function calculateQiblaBearing(lat: number, lng: number): number {
  const phi1 = lat * DEG;
  const phi2 = KAABA_LAT * DEG;
  const dLambda = (KAABA_LNG - lng) * DEG;
  const y = Math.sin(dLambda);
  const x = Math.cos(phi1) * Math.tan(phi2) - Math.sin(phi1) * Math.cos(dLambda);
  return normalize360(Math.atan2(y, x) * RAD);
}

/** Haversine distance to Makkah in kilometers. */
export function calculateDistanceToMakkah(lat: number, lng: number): number {
  const R = 6371;
  const dLat = (KAABA_LAT - lat) * DEG;
  const dLng = (KAABA_LNG - lng) * DEG;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat * DEG) * Math.cos(KAABA_LAT * DEG) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
