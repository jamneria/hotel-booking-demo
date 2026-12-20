// Self-check for lib/availability.ts. Run: node lib/availability.test.ts
import assert from 'node:assert/strict';
import { getAvailability, isSlotTaken } from './availability.ts';

const b = (start: string, end: string, user = 'other', office = 'room', status = 'confirmed') =>
  ({ office_id: office, user_id: user, start_time: start + ':00', end_time: end + ':00', status }) as any;

assert.equal(getAvailability('room', [], 'me').status, 'free');
assert.equal(getAvailability('room', [b('09:00', '10:00', 'x', 'other-room')], 'me').status, 'free');
assert.equal(getAvailability('room', [b('09:00', '10:00', 'x', 'room', 'cancelled')], 'me').status, 'free');

const partly = getAvailability('room', [b('13:00', '14:30'), b('09:00', '10:00')], 'me');
assert.equal(partly.status, 'booked');
assert.deepEqual(partly.ranges, ['09:00–10:00', '13:00–14:30']);
assert.equal(partly.canBook, true);

assert.equal(getAvailability('room', [b('09:00', '10:00', 'me')], 'me').status, 'mine');

const full = getAvailability('room', [b('07:00', '12:00'), b('12:00', '19:00', 'me')], 'me');
assert.equal(full.status, 'full');
assert.equal(full.canBook, false);
assert.equal(getAvailability('room', [b('07:00', '12:00'), b('12:30', '19:00')], 'me').canBook, true);

assert.equal(isSlotTaken('09:30', partly.slots), true);
assert.equal(isSlotTaken('10:00', partly.slots), false);
assert.equal(isSlotTaken('08:30', partly.slots), false);

console.log('availability: all checks passed');
