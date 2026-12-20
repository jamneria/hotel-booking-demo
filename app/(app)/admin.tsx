import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable, SafeAreaView, TextInput, Platform, useWindowDimensions, Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  addDays, addMonths, addWeeks, endOfMonth, format, isSameMonth, isToday, startOfMonth, startOfWeek,
} from 'date-fns';
import { supabase } from '@/lib/supabase';
import { cancelBooking, cancelSeries, downloadFile, linkIn, useRefetchOnFocus } from '@/hooks/useBookings';
import BookingModal from '@/components/BookingModal';
import { staffName, useIsAdmin, useStaff } from '@/hooks/useIsAdmin';
import { showAlert } from '@/lib/alert';
import { useAuth } from '@/hooks/useAuth';
import { ALLOWED_EMAIL_DOMAIN } from '@/lib/constants';
import BrandButton from '@/components/BrandButton';
import {
  CARD, COLORS, LABEL, OFFICE_TYPE_COLORS, OFFICE_TYPE_FILLS, OFFICE_TYPE_ICONS, OFFICE_TYPE_LABELS,
} from '@/lib/constants';
import { Booking, OfficeType } from '@/lib/types';

/**
 * Admin calendar: everyone's bookings by week or month, with who booked.
 * Admins are the emails in the database's admins table; names come from the
 * "Admins can view all profiles" policy (supabase/2026-12-16_laptops_recurring_admins.sql).
 */

type Mode = 'week' | 'month';
type Row = Booking & { who: string };

const TYPES: { type: OfficeType; label: string }[] = [
  { type: 'meeting_room', label: 'Boardrooms' },
  { type: 'laptop', label: 'Laptops' },
  { type: 'office', label: 'Hotel offices' },
];
const ymd = (d: Date) => format(d, 'yyyy-MM-dd');
const mondayOf = (d: Date) => startOfWeek(d, { weekStartsOn: 1 });
const weekdays = (monday: Date) => Array.from({ length: 5 }, (_, i) => addDays(monday, i));
const MONTH_PREVIEW = 3;

export default function AdminCalendarScreen() {
  const isAdmin = useIsAdmin();
  const narrow = useWindowDimensions().width < 700;
  const [mode, setMode] = useState<Mode>('week');
  const [anchor, setAnchor] = useState(new Date());
  const [types, setTypes] = useState<OfficeType[]>(['meeting_room', 'laptop']);
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Row | null>(null);

  // Mondays shown: one in week view; every week touching the month in month view
  const weeks = useMemo(() => {
    if (mode === 'week') return [mondayOf(anchor)];
    const out: Date[] = [];
    for (let m = mondayOf(startOfMonth(anchor)); m <= endOfMonth(anchor); m = addWeeks(m, 1)) out.push(m);
    return out;
  }, [mode, anchor]);
  const from = ymd(weeks[0]);
  const to = ymd(addDays(weeks[weeks.length - 1], 4));

  const fetch = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    const { data } = await supabase
      .from('bookings')
      .select('*, office:offices(*)')
      .gte('date', from)
      .lte('date', to)
      .neq('status', 'cancelled')
      .order('date')
      .order('start_time');
    const bookings = (data ?? []) as Booking[];
    const ids = [...new Set(bookings.map((b) => b.user_id))];
    const { data: people } = await supabase.from('profiles').select('id, full_name, email').in('id', ids);
    const nameOf = new Map<string, string>((people ?? []).map((p: any) => [p.id, p.full_name || p.email || 'Unknown']));
    setRows(bookings.map((b) => ({ ...b, who: nameOf.get(b.user_id) ?? 'Unknown' })));
    setLoading(false);
  }, [isAdmin, from, to]);
  useRefetchOnFocus(fetch);

  const byDay = useMemo(() => {
    const map = new Map<string, Row[]>();
    for (const r of rows) {
      if (!r.office || !types.includes(r.office.type)) continue;
      map.set(r.date, [...(map.get(r.date) ?? []), r]);
    }
    return map;
  }, [rows, types]);

  // Admins may cancel anyone's booking (policy "Admins can update any booking").
  function handleCancel(r: Row) {
    const done = ({ error }: { error: { message: string } | null }) => {
      if (error) showAlert('Booking not cancelled', error.message);
      else fetch();
    };
    const link = linkIn(r.notes);
    showAlert(
      'Change or cancel booking',
      (r.subject ? `${r.subject}\n` : '') +
        `${r.office?.name} for ${r.who} on ${format(new Date(r.date + 'T12:00:00'), 'EEE d MMM')}, ` +
        `${r.start_time.slice(0, 5)} to ${r.end_time.slice(0, 5)}.` +
        (r.series_id ? '\n\nThis is part of a repeating booking.' : '') +
        (r.notes ? `\n\nNotes: ${r.notes}` : ''),
      [
        { text: 'Keep booking', style: 'cancel' },
        ...(link ? [{ text: 'Open link', onPress: () => { Linking.openURL(link); } }] : []),
        { text: 'Change', onPress: () => setEditing(r) },
        { text: r.series_id ? 'Cancel this date' : 'Cancel booking', style: 'destructive', onPress: async () => done(await cancelBooking(r.id)) },
        ...(r.series_id
          ? [{ text: 'Cancel all upcoming', style: 'destructive' as const, onPress: async () => done(await cancelSeries(r.series_id!)) }]
          : []),
      ],
    );
  }

  // Usage report for the month on screen: one row per room/laptop, all types, ready for Excel.
  async function downloadReport() {
    const first = ymd(startOfMonth(anchor));
    const last = ymd(endOfMonth(anchor));
    const { data, error } = await supabase
      .from('bookings')
      .select('user_id, start_time, end_time, office:offices(name, type)')
      .gte('date', first)
      .lte('date', last)
      .neq('status', 'cancelled');
    if (error) { showAlert('Report not made', error.message); return; }
    const hours = (t: string) => Number(t.slice(0, 2)) + Number(t.slice(3, 5)) / 60;
    const byRoom = new Map<string, { type: OfficeType; bookings: number; hours: number; people: Set<string> }>();
    for (const b of (data ?? []) as any[]) {
      if (!b.office) continue;
      const row = byRoom.get(b.office.name) ?? { type: b.office.type, bookings: 0, hours: 0, people: new Set<string>() };
      row.bookings += 1;
      row.hours += hours(b.end_time) - hours(b.start_time);
      row.people.add(b.user_id);
      byRoom.set(b.office.name, row);
    }
    const month = format(anchor, 'MMMM yyyy');
    const csv = [
      'Month,Room,Type,Bookings,Hours booked,Different people',
      ...[...byRoom.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([name, r]) => [month, `"${name.replace(/"/g, '""')}"`, OFFICE_TYPE_LABELS[r.type], r.bookings, r.hours.toFixed(1), r.people.size].join(',')),
    ].join('\r\n');
    // The BOM makes Excel read the file as UTF-8
    downloadFile(`H&F Hotel usage ${format(anchor, 'yyyy-MM')}.csv`, '﻿' + csv + '\r\n', 'text/csv');
    if (!byRoom.size) showAlert('Usage report', `There were no bookings in ${month}. The report has headings only.`);
  }

  const step = (n: number) => setAnchor(mode === 'week' ? addWeeks(anchor, n) : addMonths(anchor, n));
  const toggleType = (t: OfficeType) =>
    setTypes((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]));
  const title = mode === 'week'
    ? `${format(weeks[0], 'd MMM')} to ${format(addDays(weeks[0], 4), 'd MMM yyyy')}`
    : format(anchor, 'MMMM yyyy');

  if (isAdmin !== true) {
    return (
      <SafeAreaView style={styles.root}>
        <View style={styles.center}>
          <Text style={styles.muted}>{isAdmin === null ? 'Loading…' : 'The bookings calendar is for admins only.'}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.page}>
        <Text style={styles.title}>Bookings calendar</Text>
        <Text style={styles.sub}>Everyone's bookings, with who booked them. Updates live.</Text>

        <View style={styles.toolbar}>
          <View style={styles.segment} accessibilityRole="tablist">
            {(['week', 'month'] as Mode[]).map((m) => (
              <Pressable
                key={m}
                style={[styles.segBtn, mode === m && styles.segBtnActive]}
                onPress={() => setMode(m)}
                accessibilityRole="tab"
                accessibilityState={{ selected: mode === m }}
              >
                <Text style={[styles.segText, mode === m && styles.segTextActive]}>{m === 'week' ? 'Week' : 'Month'}</Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.nav}>
            <Pressable style={styles.iconBtn} onPress={() => step(-1)} accessibilityRole="button" accessibilityLabel={`Previous ${mode}`}>
              <Ionicons name="chevron-back" size={16} color={COLORS.primary} />
            </Pressable>
            <Pressable style={styles.todayBtn} onPress={() => setAnchor(new Date())} accessibilityRole="button">
              <Text style={styles.todayText}>Today</Text>
            </Pressable>
            <Pressable style={styles.iconBtn} onPress={() => step(1)} accessibilityRole="button" accessibilityLabel={`Next ${mode}`}>
              <Ionicons name="chevron-forward" size={16} color={COLORS.primary} />
            </Pressable>
            <Text style={styles.period}>{title}</Text>
          </View>
          <BrandButton
            label={`${format(anchor, 'MMMM')} usage report`}
            icon="download-outline" size="sm" variant="secondary"
            onPress={downloadReport}
          />
        </View>

        <View style={styles.filters}>
          {TYPES.map(({ type, label }) => {
            const on = types.includes(type);
            return (
              <Pressable
                key={type}
                onPress={() => toggleType(type)}
                style={[styles.filter, on && { backgroundColor: OFFICE_TYPE_FILLS[type], borderColor: OFFICE_TYPE_COLORS[type] + '55' }]}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
              >
                <Ionicons name={OFFICE_TYPE_ICONS[type] as any} size={14} color={on ? OFFICE_TYPE_COLORS[type] : COLORS.textMuted} />
                <Text style={[styles.filterText, on && { color: OFFICE_TYPE_COLORS[type] }]}>{label}</Text>
              </Pressable>
            );
          })}
          {loading ? <Text style={styles.muted}>Loading…</Text> : null}
        </View>

        {mode === 'week' ? (
          <View style={[styles.week, narrow && styles.stack]}>
            {weekdays(weeks[0]).map((d) => {
              const list = byDay.get(ymd(d)) ?? [];
              return (
                <View key={ymd(d)} style={[styles.dayCol, narrow && styles.dayColNarrow]}>
                  <Text style={[styles.dayHead, isToday(d) && styles.today]}>{format(d, 'EEE d MMM')}</Text>
                  {list.length
                    ? list.map((r) => <Entry key={r.id} r={r} onPress={r.date >= ymd(new Date()) ? () => handleCancel(r) : undefined} />)
                    : <Text style={styles.none}>No bookings</Text>}
                </View>
              );
            })}
          </View>
        ) : (
          <View style={styles.month}>
            <View style={styles.monthRow}>
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map((d) => (
                <Text key={d} style={styles.monthHead}>{d}</Text>
              ))}
            </View>
            {weeks.map((monday) => (
              <View key={ymd(monday)} style={styles.monthRow}>
                {weekdays(monday).map((d) => {
                  const list = byDay.get(ymd(d)) ?? [];
                  return (
                    <Pressable
                      key={ymd(d)}
                      style={[styles.cell, narrow && styles.cellNarrow, !isSameMonth(d, anchor) && styles.outside]}
                      onPress={() => { setAnchor(d); setMode('week'); }}
                      accessibilityRole="button"
                      accessibilityLabel={`${format(d, 'EEEE d MMMM')}, ${list.length} bookings. Open the week.`}
                    >
                      <Text style={[styles.cellNum, isToday(d) && styles.today]}>{format(d, 'd')}</Text>
                      {narrow ? (
                        list.length ? <Text style={styles.count}>{list.length}</Text> : null
                      ) : (
                        <>
                          {list.slice(0, MONTH_PREVIEW).map((r) => <Entry key={r.id} r={r} compact />)}
                          {list.length > MONTH_PREVIEW ? (
                            <Text style={styles.more}>+{list.length - MONTH_PREVIEW} more</Text>
                          ) : null}
                        </>
                      )}
                    </Pressable>
                  );
                })}
              </View>
            ))}
            <Text style={styles.muted}>Click a day to see its week.</Text>
          </View>
        )}
        {mode === 'week' ? (
          <Text style={styles.muted}>
            Click a booking to change or cancel it. To book for someone else, open a room and use "Book for".
          </Text>
        ) : null}

        <StaffPanel />
        <AdminsPanel />
      </ScrollView>
      <BookingModal
        office={editing?.office ?? null}
        visible={!!editing}
        editing={editing}
        onClose={() => setEditing(null)}
        onSuccess={fetch}
      />
    </SafeAreaView>
  );
}

/** Staff with an account; an admin can email any of them a password reset link. */
function StaffPanel() {
  const staff = useStaff(true);
  const [search, setSearch] = useState('');
  const q = search.trim().toLowerCase();
  const matches = q
    ? staff.filter((p) => staffName(p).toLowerCase().includes(q) || (p.email ?? '').toLowerCase().includes(q)).slice(0, 10)
    : [];

  function sendReset(email: string, name: string) {
    showAlert('Send reset link', `Email ${name} (${email}) a link to set a new password?`, [
      { text: 'Not now', style: 'cancel' },
      {
        text: 'Send link',
        onPress: async () => {
          // Same call and landing page as "Forgot password?" on the sign-in screen.
          const origin = Platform.OS === 'web' ? window.location.origin : 'https://hotel.harbourfinch.example';
          const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/reset-password` });
          if (error) showAlert('Could not send reset email', error.message);
          else showAlert('Reset link sent', `${name} will get an email with a link to set a new password.`);
        },
      },
    ]);
  }

  return (
    <View style={styles.staff}>
      <Text style={styles.staffTitle}>Staff accounts</Text>
      <Text style={styles.muted}>
        Find someone to send them a password reset link. They choose the new password. The app can send only 2 emails an hour.
      </Text>
      <TextInput
        style={styles.search}
        value={search}
        onChangeText={setSearch}
        placeholder={`Search ${staff.length} staff by name or email`}
        placeholderTextColor={COLORS.textMuted}
        accessibilityLabel="Search staff by name or email"
      />
      {matches.map((p) => (
        <View key={p.id} style={styles.staffRow}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.entryRoom} numberOfLines={1}>{staffName(p)}</Text>
            <Text style={styles.entryWho} numberOfLines={1}>{p.email}</Text>
          </View>
          {p.email ? (
            <BrandButton label="Send reset link" size="sm" variant="secondary" onPress={() => sendReset(p.email!, staffName(p))} />
          ) : null}
        </View>
      ))}
      {q && !matches.length ? <Text style={styles.none}>No one with an account matches "{search.trim()}".</Text> : null}
    </View>
  );
}

/** Who is an admin. Admins add and remove admins here; nobody can remove themselves, so one always remains. */
function AdminsPanel() {
  const { user } = useAuth();
  const [emails, setEmails] = useState<string[]>([]);
  const [newEmail, setNewEmail] = useState('');
  const me = user?.email?.toLowerCase();

  const load = useCallback(async () => {
    const { data } = await supabase.from('admins').select('email').order('email');
    setEmails((data ?? []).map((r: { email: string }) => r.email));
  }, []);
  useEffect(() => { load(); }, [load]);

  async function add() {
    const email = newEmail.trim().toLowerCase();
    if (!email.endsWith('@' + ALLOWED_EMAIL_DOMAIN)) {
      showAlert('Not added', `Admins must have an @${ALLOWED_EMAIL_DOMAIN} email address.`);
      return;
    }
    const { error } = await supabase.from('admins').insert({ email });
    if (error) showAlert('Not added', error.code === '23505' ? `${email} is already an admin.` : error.message);
    else { setNewEmail(''); load(); }
  }

  function remove(email: string) {
    showAlert('Remove admin', `${email} will no longer see the Calendar or the admin tools.`, [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Remove', style: 'destructive',
        onPress: async () => {
          const { error } = await supabase.from('admins').delete().eq('email', email);
          if (error) showAlert('Not removed', error.message);
          load();
        },
      },
    ]);
  }

  return (
    <View style={styles.staff}>
      <Text style={styles.staffTitle}>Admins</Text>
      <Text style={styles.muted}>
        Admins see this Calendar and can book for others, change or cancel any booking and send reset links. They get
        access when they sign in with the email below, so add people by their @{ALLOWED_EMAIL_DOMAIN} address.
      </Text>
      {emails.map((email) => (
        <View key={email} style={styles.staffRow}>
          <Text style={[styles.entryWho, { flex: 1 }]} numberOfLines={1}>{email}{email === me ? ' (you)' : ''}</Text>
          {email !== me ? <BrandButton label="Remove" size="sm" variant="danger" onPress={() => remove(email)} /> : null}
        </View>
      ))}
      <View style={styles.staffRow}>
        <TextInput
          style={[styles.search, { flex: 1 }]}
          value={newEmail}
          onChangeText={setNewEmail}
          onSubmitEditing={add}
          placeholder={`name@${ALLOWED_EMAIL_DOMAIN}`}
          placeholderTextColor={COLORS.textMuted}
          autoCapitalize="none"
          keyboardType="email-address"
          accessibilityLabel="Email of the new admin"
        />
        <BrandButton label="Add admin" size="sm" variant="secondary" onPress={add} disabled={!newEmail.trim()} />
      </View>
    </View>
  );
}

function Entry({ r, compact, onPress }: { r: Row; compact?: boolean; onPress?: () => void }) {
  const type = r.office!.type;
  const color = OFFICE_TYPE_COLORS[type];
  const box = [styles.entry, { backgroundColor: OFFICE_TYPE_FILLS[type], borderLeftColor: color }];
  if (compact) {
    return (
      <View style={box}>
        <Text style={styles.entryCompact} numberOfLines={1}>
          {r.start_time.slice(0, 5)} <Text style={{ color, fontWeight: '700' }}>{r.office!.name}</Text> · {r.who}
        </Text>
      </View>
    );
  }
  return (
    <Pressable
      style={box}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={onPress ? `${r.office!.name}, ${r.who}, ${r.start_time.slice(0, 5)}. Cancel booking.` : undefined}
    >
      <Text style={styles.entryTime}>
        {r.start_time.slice(0, 5)} to {r.end_time.slice(0, 5)}
        {r.series_id ? '  ↻' : ''}
      </Text>
      <Text style={[styles.entryRoom, { color }]} numberOfLines={1}>{r.office!.name}</Text>
      {r.subject ? <Text style={styles.entrySubject} numberOfLines={2}>{r.subject}</Text> : null}
      <Text style={styles.entryWho} numberOfLines={1}>{r.who}{r.notes ? '  ✎' : ''}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  scroll: { flex: 1 },
  page: { width: '100%', maxWidth: 1180, alignSelf: 'center', padding: 22, paddingBottom: 40, gap: 12 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  title: { fontSize: 26, fontWeight: '400', color: COLORS.textPrimary },
  sub: { fontSize: 13.5, color: COLORS.textMuted, marginTop: -8 },
  muted: { fontSize: 12.5, color: COLORS.textMuted },
  toolbar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  segment: {
    flexDirection: 'row', padding: 3, gap: 3,
    backgroundColor: COLORS.card, borderRadius: 10, borderWidth: 1, borderColor: COLORS.border,
  },
  segBtn: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8 },
  segBtnActive: { backgroundColor: COLORS.primary },
  segText: { fontSize: 13.5, fontWeight: '700', color: COLORS.textMuted },
  segTextActive: { color: '#FFF' },
  nav: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  iconBtn: {
    width: 32, height: 32, borderRadius: 16, backgroundColor: COLORS.primaryTint,
    alignItems: 'center', justifyContent: 'center',
  },
  todayBtn: {
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16,
    backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border,
  },
  todayText: { fontSize: 13, fontWeight: '700', color: COLORS.primary },
  period: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary, marginLeft: 6 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  filter: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 17,
    backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border,
  },
  filterText: { fontSize: 13, fontWeight: '700', color: COLORS.textMuted },
  week: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  stack: { flexDirection: 'column', alignItems: 'stretch' },
  dayCol: { ...CARD, flex: 1, minWidth: 0, padding: 8, gap: 6 },
  dayColNarrow: { flex: 0 },
  dayHead: { ...LABEL, marginBottom: 2 },
  today: { color: COLORS.primary },
  none: { fontSize: 12.5, color: COLORS.textMuted },
  entry: { borderLeftWidth: 3, borderRadius: 6, paddingVertical: 5, paddingHorizontal: 7 },
  entryTime: { fontSize: 12, fontWeight: '700', color: COLORS.textPrimary, fontVariant: ['tabular-nums'] },
  entryRoom: { fontSize: 13, fontWeight: '700' },
  entryWho: { fontSize: 12.5, color: COLORS.textSecondary },
  entrySubject: { fontSize: 12.5, fontWeight: '700', color: COLORS.textPrimary },
  entryCompact: { fontSize: 11.5, color: COLORS.textSecondary },
  month: { gap: 6 },
  monthRow: { flexDirection: 'row', gap: 6 },
  monthHead: { ...LABEL, flex: 1, textAlign: 'center' },
  cell: { ...CARD, flex: 1, minWidth: 0, minHeight: 104, padding: 6, gap: 3 },
  cellNarrow: { minHeight: 56, alignItems: 'center' },
  outside: { opacity: 0.45 },
  cellNum: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary, fontVariant: ['tabular-nums'] },
  count: {
    fontSize: 12, fontWeight: '700', color: '#FFF', backgroundColor: COLORS.primary,
    borderRadius: 9, minWidth: 18, textAlign: 'center', paddingHorizontal: 5, overflow: 'hidden',
  },
  more: { fontSize: 11.5, fontWeight: '700', color: COLORS.primary },
  staff: { ...CARD, padding: 14, gap: 8, marginTop: 10, maxWidth: 560 },
  staffTitle: { fontSize: 17, fontWeight: '700', color: COLORS.textPrimary },
  search: {
    fontSize: 14, color: COLORS.textPrimary, paddingHorizontal: 10, paddingVertical: 8,
    backgroundColor: COLORS.card, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border,
  },
  staffRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingVertical: 6, borderTopWidth: 1, borderTopColor: COLORS.border,
  },
});
