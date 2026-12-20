/**
 * Repeat rules, as Outlook offers them: every week on a weekday, or every month on the
 * "first/second/third/fourth/last <weekday>". Stored on each booking as bookings.series_rule
 * ('week' or 'month:1'..'month:5', 5 = last) so a series can be extended later.
 * Self-check: node lib/recurrence.test.ts
 */

export type Rule = { every: 'week' } | { every: 'month'; nth: number };

const pad = (n: number) => String(n).padStart(2, '0');
const key = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (ymd: string) => new Date(ymd + 'T12:00:00');
const ORDINALS = ['first', 'second', 'third', 'fourth', 'last'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const ruleToText = (r: Rule) => (r.every === 'week' ? 'week' : `month:${r.nth}`);
export function ruleFromText(s: string | null | undefined): Rule | null {
  if (s === 'week') return { every: 'week' };
  const m = (s ?? '').match(/^month:([1-5])$/);
  return m ? { every: 'month', nth: Number(m[1]) } : null;
}

/** The repeat choices for a first date: weekly, monthly by position, and "last" when the date is in the month's last week. */
export function rulesFor(first: string): Rule[] {
  const d = parse(first);
  const nth = Math.ceil(d.getDate() / 7);
  const daysInMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  const rules: Rule[] = [{ every: 'week' }, { every: 'month', nth }];
  if (nth === 4 && d.getDate() + 7 > daysInMonth) rules.push({ every: 'month', nth: 5 });
  return rules;
}

/** e.g. "every week on Thursday", "every month on the first Thursday" */
export function describeRule(r: Rule, first: string) {
  const day = DAYS[parse(first).getDay()];
  return r.every === 'week' ? `every week on ${day}` : `every month on the ${ORDINALS[r.nth - 1]} ${day}`;
}

/** The nth weekday of a month (nth 5 = last); month may run past 11 into the next year. */
function nthWeekday(year: number, month: number, weekday: number, nth: number) {
  if (nth === 5) {
    const last = new Date(year, month + 1, 0, 12);
    return new Date(year, month, last.getDate() - ((last.getDay() - weekday + 7) % 7), 12);
  }
  const first = new Date(year, month, 1, 12);
  return new Date(year, month, 1 + ((weekday - first.getDay() + 7) % 7) + 7 * (nth - 1), 12);
}

/** Every date of the rule from `from` (included, it must fit the rule) to `until` (included). */
export function seriesDates(from: string, rule: Rule, until: string): string[] {
  const d0 = parse(from);
  const out: string[] = [];
  if (rule.every === 'week') {
    for (let i = 0; ; i++) {
      const d = key(new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + 7 * i, 12));
      if (d > until) break;
      out.push(d);
    }
  } else {
    for (let i = 0; ; i++) {
      const d = key(nthWeekday(d0.getFullYear(), d0.getMonth() + i, d0.getDay(), rule.nth));
      if (d > until) break;
      if (d >= from) out.push(d);
    }
  }
  return out;
}
