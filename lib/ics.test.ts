// Self-check for lib/ics.ts. Run: node lib/ics.test.ts
import assert from 'node:assert/strict';
import { buildIcs } from './ics.ts';

const base = {
  uid: 'abc@hfhotel', title: 'Cedar, 9th floor', location: 'Harbour & Finch, 9th floor', description: 'Room booking; shown as Free',
  start: '09:00', end: '10:30',
};
const now = new Date('2026-12-16T20:00:00Z');

// One-off: Free, 30-minute reminder, no repeat
const one = buildIcs({ ...base, dates: ['2027-01-07'] }, now);
for (const line of ['DTSTART:20270107T090000', 'DTEND:20270107T103000', 'TRANSP:TRANSPARENT',
  'X-MICROSOFT-CDO-BUSYSTATUS:FREE', 'TRIGGER:-PT30M', 'DTSTAMP:20261216T200000Z', 'DESCRIPTION:Room booking\\; shown as Free']) {
  assert.ok(one.includes(line + '\r\n'), line);
}
assert.ok(!one.includes('RRULE'));

// Monthly first Thursday; 4 Feb skipped (say, taken) -> EXDATE
const monthly = buildIcs({ ...base, dates: ['2027-01-07', '2027-03-04'], rule: { every: 'month', nth: 1 }, skipped: ['2027-02-04'] }, now);
assert.ok(monthly.includes('RRULE:FREQ=MONTHLY;BYDAY=1TH;UNTIL=20270304T235900\r\n'));
assert.ok(monthly.includes('EXDATE:20270204T090000\r\n'));

// Last Thursday, weekly
assert.ok(buildIcs({ ...base, dates: ['2026-12-31', '2027-01-28'], rule: { every: 'month', nth: 5 } }, now).includes('BYDAY=-1TH'));
const weekly = buildIcs({ ...base, dates: ['2026-12-16', '2026-12-23', '2026-12-30'], rule: { every: 'week' } }, now);
assert.ok(weekly.includes('RRULE:FREQ=WEEKLY;UNTIL=20261230T235900\r\n'));
assert.ok(!weekly.includes('EXDATE'));

// Notes typed on Windows (\r\n) with a Teams link stay on one escaped DESCRIPTION line
const notes = buildIcs({ ...base, dates: ['2027-01-07'], description: 'Join:\r\nhttps://teams.microsoft.com/l/x' }, now);
assert.ok(notes.includes('DESCRIPTION:Join:\\nhttps://teams.microsoft.com/l/x\r\n'));

console.log('ics: all checks passed');
