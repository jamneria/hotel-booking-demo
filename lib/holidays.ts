/**
 * Federal + British Columbia statutory holidays, worked out by rule so no yearly list is needed.
 * A fixed-date holiday on a weekend moves to the next free weekday (e.g. Christmas on a
 * Saturday -> Monday, Boxing Day -> Tuesday). Self-check: node lib/holidays.test.ts
 */

const pad = (n: number) => String(n).padStart(2, '0');
const key = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const shift = (d: Date, days: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);
const isWeekend = (d: Date) => d.getDay() === 0 || d.getDay() === 6;

/** The nth Monday of a month (month 0-based). */
function nthMonday(year: number, month: number, n: number) {
  const first = new Date(year, month, 1);
  return new Date(year, month, 1 + ((8 - first.getDay()) % 7) + 7 * (n - 1));
}

/** Easter Sunday (Gregorian, anonymous algorithm). */
function easter(y: number) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, month - 1, day);
}

const FIXED: [number, number, string][] = [
  [0, 1, "New Year's Day"],
  [6, 1, 'Canada Day'],
  [8, 30, 'Truth and Reconciliation Day'],
  [10, 11, 'Remembrance Day'],
  [11, 25, 'Christmas Day'],
  [11, 26, 'Boxing Day'],
];

const cache = new Map<number, Map<string, string>>();

function holidaysOf(year: number) {
  let map = cache.get(year);
  if (map) return map;
  map = new Map<string, string>();
  const e = easter(year);
  const may24 = new Date(year, 4, 24);
  map.set(key(nthMonday(year, 1, 3)), 'Family Day');
  map.set(key(shift(e, -2)), 'Good Friday');
  map.set(key(shift(e, 1)), 'Easter Monday');
  map.set(key(shift(may24, -((may24.getDay() + 6) % 7))), 'Victoria Day'); // Monday on or before 24 May
  map.set(key(nthMonday(year, 7, 1)), 'BC Day');
  map.set(key(nthMonday(year, 8, 1)), 'Labour Day');
  map.set(key(nthMonday(year, 9, 2)), 'Thanksgiving');
  for (const [month, date, name] of FIXED) {
    let d = new Date(year, month, date);
    const moved = isWeekend(d);
    while (isWeekend(d) || map.has(key(d))) d = shift(d, 1);
    map.set(key(d), moved ? `${name} (observed)` : name);
  }
  cache.set(year, map);
  return map;
}

/** The holiday's name for a yyyy-MM-dd date, or null on a normal day. */
export function holidayName(ymd: string): string | null {
  return holidaysOf(Number(ymd.slice(0, 4))).get(ymd) ?? null;
}
