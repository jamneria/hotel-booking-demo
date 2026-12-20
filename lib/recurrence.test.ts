// Self-check for lib/recurrence.ts. Run: node lib/recurrence.test.ts
import assert from 'node:assert/strict';
import { describeRule, ruleFromText, rulesFor, ruleToText, seriesDates } from './recurrence.ts';

const week = { every: 'week' } as const;
const month = (nth: number) => ({ every: 'month', nth }) as const;

// Weekly, up to and including the end date
assert.deepEqual(seriesDates('2026-12-16', week, '2026-12-30'), ['2026-12-16', '2026-12-23', '2026-12-30']);
assert.deepEqual(seriesDates('2026-12-16', week, '2026-12-29'), ['2026-12-16', '2026-12-23']);

// First Thursday: 5 weeks to Feb, 4 weeks to Mar - the gap varies, the position does not
assert.deepEqual(rulesFor('2027-01-07'), [week, month(1)]);
assert.equal(describeRule(month(1), '2027-01-07'), 'every month on the first Thursday');
assert.deepEqual(seriesDates('2027-01-07', month(1), '2027-03-31'), ['2027-01-07', '2027-02-04', '2027-03-04']);

// Third Wednesday across the year end
assert.deepEqual(seriesDates('2026-12-16', month(3), '2027-02-17'), ['2026-12-16', '2027-01-20', '2027-02-17']);

// 31 Dec 2026 is the 5th Thursday -> only "last Thursday" makes sense
assert.deepEqual(rulesFor('2026-12-31'), [week, month(5)]);
assert.deepEqual(seriesDates('2026-12-31', month(5), '2027-02-28'), ['2026-12-31', '2027-01-28', '2027-02-25']);

// 28 Jan 2027 is both the fourth and the last Thursday: both offered, and they differ in April (5 Thursdays)
assert.deepEqual(rulesFor('2027-01-28'), [week, month(4), month(5)]);
assert.deepEqual(seriesDates('2027-01-28', month(4), '2027-04-30').at(-1), '2027-04-22');
assert.deepEqual(seriesDates('2027-01-28', month(5), '2027-04-30').at(-1), '2027-04-29');

// Extending: start from the last booked date, drop it
assert.deepEqual(seriesDates('2027-02-04', month(1), '2027-04-30').slice(1), ['2027-03-04', '2027-04-01']);

// Stored form round-trips; junk is ignored
for (const r of [week, month(1), month(5)]) assert.deepEqual(ruleFromText(ruleToText(r)), r);
assert.equal(ruleFromText(null), null);
assert.equal(ruleFromText('month:9'), null);

console.log('recurrence: all checks passed');
