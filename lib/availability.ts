import type { Booking } from './types';

// Bookable day (matches TIME_SLOTS in constants.ts)
const DAY_START = '07:00';
const DAY_END = '19:00';

export type RoomStatus = 'free' | 'booked' | 'mine' | 'full';

export interface RoomAvailability {
  status: RoomStatus;
  /** Booked ranges for the day, sorted, e.g. ["09:00–10:00", "13:00–14:30"] */
  ranges: string[];
  /** Raw ranges, for disabling time slots */
  slots: { start: string; end: string }[];
  /** False only when the whole day is booked */
  canBook: boolean;
}

const hhmm = (t: string) => t.slice(0, 5);

/** Availability of one room on one day, from that day's non-cancelled bookings. */
export function getAvailability(officeId: string, bookings: Booking[], userId?: string): RoomAvailability {
  const mine = bookings.filter((b) => b.office_id === officeId && b.status !== 'cancelled');
  const slots = mine
    .map((b) => ({ start: hhmm(b.start_time), end: hhmm(b.end_time) }))
    .sort((a, b) => a.start.localeCompare(b.start));
  const ranges = slots.map((s) => `${s.start}–${s.end}`);

  // Is 07:00–19:00 fully covered?
  let reach = DAY_START;
  for (const s of slots) if (s.start <= reach && s.end > reach) reach = s.end;
  const full = reach >= DAY_END;

  const status: RoomStatus = full
    ? 'full'
    : mine.some((b) => b.user_id === userId)
    ? 'mine'
    : slots.length
    ? 'booked'
    : 'free';

  return { status, ranges, slots, canBook: !full };
}

/** True if a booking starting at `start` would begin inside an existing booking. */
export function isSlotTaken(start: string, slots: { start: string; end: string }[]) {
  return slots.some((s) => start >= s.start && start < s.end);
}
