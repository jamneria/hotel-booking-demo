/**
 * Builds an .ics calendar file for a booking: shown as Free (it's only a room), with a 30-minute
 * reminder. A repeating booking becomes one repeating event; dates in the pattern that were not
 * booked (stat holidays, already taken) are left out with EXDATE. Self-check: node lib/ics.test.ts
 * Standalone (no imports) so the self-check runs under plain node.
 */
type Rule = { every: 'week' } | { every: 'month'; nth: number }; // as in lib/recurrence.ts

// shortcut: "floating" local times (no time zone), read as the computer's own zone - fine while
// everyone is in BC; add a VTIMEZONE if offices in other zones start booking.
const stamp = (ymd: string, hhmm: string) => `${ymd.replace(/-/g, '')}T${hhmm.replace(':', '')}00`;
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r/g, '').replace(/\n/g, '\\n');
const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

export interface IcsEvent {
  uid: string;
  title: string;
  location: string;
  description: string;
  /** Booked dates, yyyy-MM-dd, in order. More than one needs a rule. */
  dates: string[];
  rule?: Rule | null;
  /** Dates the rule gives between the first and last booked date that were not booked. */
  skipped?: string[];
  start: string; // HH:mm
  end: string;
}

export function buildIcs(e: IcsEvent, now = new Date()): string {
  const first = e.dates[0];
  const last = e.dates[e.dates.length - 1];
  const repeat = e.rule && e.dates.length > 1 ? e.rule : null;
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Harbour & Finch//H&F Hotel Booking//EN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${e.uid}`,
    `DTSTAMP:${now.toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    `DTSTART:${stamp(first, e.start)}`,
    `DTEND:${stamp(first, e.end)}`,
    `SUMMARY:${esc(e.title)}`,
    `LOCATION:${esc(e.location)}`,
    `DESCRIPTION:${esc(e.description)}`,
    'TRANSP:TRANSPARENT',
    'X-MICROSOFT-CDO-BUSYSTATUS:FREE',
  ];
  if (repeat) {
    const day = BYDAY[new Date(first + 'T12:00:00').getDay()];
    const pos = repeat.every === 'month' ? (repeat.nth === 5 ? '-1' : String(repeat.nth)) : '';
    const freq = repeat.every === 'week' ? 'FREQ=WEEKLY' : `FREQ=MONTHLY;BYDAY=${pos}${day}`;
    lines.push(`RRULE:${freq};UNTIL=${stamp(last, '23:59')}`);
    if (e.skipped?.length) lines.push(`EXDATE:${e.skipped.map((d) => stamp(d, e.start)).join(',')}`);
  }
  lines.push(
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Reminder', 'TRIGGER:-PT30M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  );
  return lines.join('\r\n') + '\r\n';
}
