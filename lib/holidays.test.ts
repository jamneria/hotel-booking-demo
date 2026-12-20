// Self-check for lib/holidays.ts. Run: node lib/holidays.test.ts
import assert from 'node:assert/strict';
import { holidayName } from './holidays.ts';

const expect: Record<string, string> = {
  '2026-01-01': "New Year's Day",
  '2026-02-16': 'Family Day',
  '2026-04-03': 'Good Friday',
  '2026-04-06': 'Easter Monday',
  '2026-05-18': 'Victoria Day',
  '2026-07-01': 'Canada Day',
  '2026-08-03': 'BC Day',
  '2026-09-07': 'Labour Day',
  '2026-09-30': 'Truth and Reconciliation Day',
  '2026-10-12': 'Thanksgiving',
  '2026-11-11': 'Remembrance Day',
  '2026-12-25': 'Christmas Day',
  '2026-12-28': 'Boxing Day (observed)', // 26 Dec 2026 is a Saturday
  '2027-02-15': 'Family Day',
  '2027-03-26': 'Good Friday',
  '2027-03-29': 'Easter Monday',
  '2027-05-24': 'Victoria Day', // 24 May itself is a Monday
  '2027-08-02': 'BC Day',
  '2027-10-11': 'Thanksgiving',
  '2027-12-27': 'Christmas Day (observed)', // Saturday -> Monday
  '2027-12-28': 'Boxing Day (observed)', // Sunday -> Tuesday
  '2028-01-03': "New Year's Day (observed)", // Saturday -> Monday
};
for (const [d, name] of Object.entries(expect)) assert.equal(holidayName(d), name, d);

for (const d of ['2026-12-16', '2026-12-24', '2026-12-26', '2027-12-25', '2026-04-05']) assert.equal(holidayName(d), null, d);
console.log('holidays: all checks passed');
