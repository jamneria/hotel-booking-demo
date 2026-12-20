import { useState, useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { format } from 'date-fns';
import { supabase } from '@/lib/supabase';
import { Platform } from 'react-native';
import { holidayName } from '@/lib/holidays';
import { buildIcs } from '@/lib/ics';
import { ruleFromText, seriesDates } from '@/lib/recurrence';
import { Booking, Office } from '@/lib/types';
import { useAuth } from './useAuth';

// Local date, not UTC: toISOString() rolled over to tomorrow after 4 pm Vancouver time.
const today = () => format(new Date(), 'yyyy-MM-dd');

// Tab screens stay mounted, so reload every time the screen comes back into view,
// and live while it is in view whenever anyone books or cancels.
export const useRefetchOnFocus = (fetch: () => unknown) =>
  useFocusEffect(useCallback(() => {
    fetch();
    const channel = supabase
      .channel(`bookings-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () => { fetch(); })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [fetch]));

export function useMyBookings() {
  const { user } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase
      .from('bookings')
      .select('*, office:offices(*, floor:floors(*))')
      .eq('user_id', user.id)
      .neq('status', 'cancelled')
      .gte('date', today())
      .order('date')
      .order('start_time');
    setBookings(data ?? []);
    setLoading(false);
  }, [user]);

  useRefetchOnFocus(fetch);

  return { bookings, loading, refetch: fetch };
}

export function usePastBookings() {
  const { user } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from('bookings')
      .select('*, office:offices(*, floor:floors(*))')
      .eq('user_id', user.id)
      .lt('date', today())
      .order('date', { ascending: false })
      .limit(20);
    setBookings(data ?? []);
    setLoading(false);
  }, [user]);

  useRefetchOnFocus(fetch);

  return { bookings, loading };
}

export function useOfficeBookings(officeId: string, date: string) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from('bookings')
      .select('*')
      .eq('office_id', officeId)
      .eq('date', date)
      .neq('status', 'cancelled');
    setBookings(data ?? []);
    setLoading(false);
  }, [officeId, date]);

  useRefetchOnFocus(fetch);

  return { bookings, loading, refetch: fetch };
}

export function useFloorBookings(floorId: string, date: string) {
  const { user } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from('bookings')
      .select('*, office:offices!inner(floor_id)')
      .eq('office.floor_id', floorId)
      .eq('date', date)
      .neq('status', 'cancelled');
    setBookings(data ?? []);
    setLoading(false);
  }, [floorId, date]);

  useRefetchOnFocus(fetch);

  return { bookings, loading, refetch: fetch, userId: user?.id };
}

export async function createBooking(params: {
  userId: string;
  officeId: string;
  date: string;
  startTime: string;
  endTime: string;
  notes?: string | null;
  subject?: string | null;
  seriesId?: string;
  seriesRule?: string;
}) {
  const { data, error } = await supabase
    .from('bookings')
    .insert({
      user_id: params.userId,
      office_id: params.officeId,
      date: params.date,
      start_time: params.startTime,
      end_time: params.endTime,
      notes: params.notes || null,
      subject: params.subject || null,
      series_id: params.seriesId ?? null,
      series_rule: params.seriesRule ?? null,
      status: 'confirmed',
    })
    .select()
    .single();
  return { data, error };
}

export async function cancelBooking(bookingId: string) {
  const { error } = await supabase
    .from('bookings')
    .update({ status: 'cancelled' })
    .eq('id', bookingId);
  return { error };
}

/** Cancels every booking in a weekly series from today on (past ones stay as history). */
export async function cancelSeries(seriesId: string) {
  const { error } = await supabase
    .from('bookings')
    .update({ status: 'cancelled' })
    .eq('series_id', seriesId)
    .gte('date', today())
    .neq('status', 'cancelled');
  return { error };
}

/**
 * Books each date of a repeating booking on its own, so one clash doesn't stop the rest.
 * Stat holidays are skipped. Used by the booking window and by Extend in My bookings.
 */
export async function bookSeries(p: {
  userId: string; officeId: string; dates: string[]; startTime: string; endTime: string; seriesId: string; seriesRule: string;
  subject?: string | null; notes?: string | null;
}) {
  const booked: string[] = [];
  const taken: string[] = [];
  const holidays: string[] = [];
  let failure = '';
  for (const d of p.dates) {
    const holiday = holidayName(d);
    if (holiday) { holidays.push(`${fmtShort(d)} (${holiday})`); continue; }
    const { error } = await createBooking({ ...p, date: d });
    if (!error) booked.push(d);
    else if (error.code === '23P01') taken.push(d);
    else { failure = error.message; break; }
  }
  const lines = [
    `Booked ${booked.length} date${booked.length === 1 ? '' : 's'}${booked.length ? `: ${booked.map(fmtShort).join(', ')}` : ''}.`,
    holidays.length ? `Stat holidays, not booked: ${holidays.join(', ')}.` : '',
    taken.length ? `Already taken, not booked: ${taken.map(fmtShort).join(', ')}.` : '',
    failure ? `Stopped early: ${failure}` : '',
  ].filter(Boolean);
  return { booked, summary: lines.join('\n\n') };
}

export interface BookingChanges {
  office_id: string; user_id: string; start_time: string; end_time: string; subject: string | null; notes: string | null;
}
const hhmm = (t: string) => t.slice(0, 5);

/**
 * Changes one booking. If its room, person, day or time changes, a date of a repeating booking leaves the
 * series (as in Outlook); a new subject or notes alone keep it in.
 */
export async function updateBooking(b: Booking, date: string, c: BookingChanges) {
  const leaves = !!b.series_id && (date !== b.date || c.office_id !== b.office_id || c.user_id !== b.user_id
    || c.start_time !== hhmm(b.start_time) || c.end_time !== hhmm(b.end_time));
  const { error } = await supabase
    .from('bookings')
    .update({ ...c, date, ...(leaves ? { series_id: null, series_rule: null } : {}) })
    .eq('id', b.id);
  return { error, leftSeries: leaves };
}

/** Applies the same changes to every upcoming date of a series; dates where the room is taken are skipped and listed. */
export async function updateSeries(seriesId: string, c: BookingChanges) {
  const { data, error } = await supabase
    .from('bookings').select('id, date').eq('series_id', seriesId).gte('date', today()).neq('status', 'cancelled').order('date');
  if (error) return { changed: [] as string[], summary: error.message };
  const changed: string[] = [];
  const taken: string[] = [];
  let failure = '';
  for (const row of data ?? []) {
    const { error: e } = await supabase.from('bookings').update(c).eq('id', row.id);
    if (!e) changed.push(row.date);
    else if (e.code === '23P01') taken.push(row.date);
    else { failure = e.message; break; }
  }
  const summary = [
    `Changed ${changed.length} date${changed.length === 1 ? '' : 's'}.`,
    taken.length ? `Room already taken, left as before: ${taken.map(fmtShort).join(', ')}.` : '',
    failure ? `Stopped early: ${failure}` : '',
  ].filter(Boolean).join('\n\n');
  return { changed, summary };
}

/** First web link in the notes (e.g. a Zoom or Teams meeting), for an "Open link" button. */
export const linkIn = (notes?: string | null) => notes?.match(/https?:\/\/[^\s<>"]+/)?.[0].replace(/[.,;)\]]+$/, '') ?? null;

/** Saves a file from the browser (the app is used on the web). */
export function downloadFile(name: string, text: string, type: string) {
  if (Platform.OS !== 'web') return;
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Downloads an .ics file that opens in Outlook: shown as Free, 30-minute reminder; repeating bookings as one series. */
export function addToCalendar(p: {
  office: Pick<Office, 'name' | 'type'>; dates: string[]; startTime: string; endTime: string; uid: string; seriesRule?: string | null;
  subject?: string | null; notes?: string | null;
}) {
  const rule = p.dates.length > 1 ? ruleFromText(p.seriesRule) : null;
  const first = p.dates[0], last = p.dates[p.dates.length - 1];
  const ics = buildIcs({
    uid: `${p.uid}@hotel.harbourfinch.example`,
    title: p.subject ? `${p.subject} (${p.office.name})` : `${p.office.name} (H&F Hotel booking)`,
    location: p.office.type === 'laptop' ? 'Collect from Reception, 9th floor' : `${p.office.name}, 9th floor`,
    description: (p.notes ? `${p.notes}\n\n` : '')
      + 'Room booking made in H&F Hotel. Shown as Free so it does not block your calendar. '
      + 'If you cancel or change the booking, delete or change this event too. https://hotel.harbourfinch.example/bookings',
    dates: rule ? p.dates : [first],
    rule,
    skipped: rule ? seriesDates(first, rule, last).filter((d) => !p.dates.includes(d)) : [],
    start: p.startTime.slice(0, 5),
    end: p.endTime.slice(0, 5),
  });
  downloadFile(`${p.office.name} ${first}.ics`, ics, 'text/calendar');
}

export const fmtShort =(d: string) => format(new Date(d + 'T12:00:00'), 'EEE d MMM');

// Not a security value: only groups one person's weekly bookings together.
export const newSeriesId = () =>
  'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));
