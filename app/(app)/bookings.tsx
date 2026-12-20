import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable, SafeAreaView, RefreshControl, Linking,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { addDays, format, isToday, isTomorrow } from 'date-fns';
import {
  useMyBookings, usePastBookings, cancelBooking, cancelSeries, bookSeries, fmtShort, addToCalendar, linkIn,
} from '@/hooks/useBookings';
import BookingModal from '@/components/BookingModal';
import { describeRule, ruleFromText, seriesDates } from '@/lib/recurrence';
import { CARD, COLORS } from '@/lib/constants';
import { Booking } from '@/lib/types';
import { showAlert } from '@/lib/alert';
import BrandButton from '@/components/BrandButton';
import { RoomPlaque, TypeTag } from '@/components/RoomBits';

type Tab = 'upcoming' | 'past';
const ymd = (d: Date) => format(d, 'yyyy-MM-dd');

function formatDate(dateStr: string) {
  const d = new Date(dateStr + 'T12:00:00');
  if (isToday(d)) return `Today, ${format(d, 'd MMMM')}`;
  if (isTomorrow(d)) return `Tomorrow, ${format(d, 'd MMMM')}`;
  return format(d, 'EEEE d MMMM');
}

export default function BookingsScreen() {
  const [tab, setTab] = useState<Tab>('upcoming');
  const { bookings: upcoming, loading: upcomingLoading, refetch } = useMyBookings();
  const { bookings: past, loading: pastLoading } = usePastBookings();
  const [refreshing, setRefreshing] = useState(false);
  const [editing, setEditing] = useState<Booking | null>(null);

  async function onRefresh() {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }

  function handleCancel(booking: Booking) {
    const done = ({ error }: { error: { message: string } | null }) => {
      if (error) showAlert('Booking not cancelled', error.message);
      else refetch();
    };
    const seriesId = booking.series_id;
    const seriesLeft = seriesId ? upcoming.filter((b) => b.series_id === seriesId).length : 0;
    showAlert(
      'Cancel booking',
      `Cancel ${booking.office?.name} on ${format(new Date(booking.date + 'T12:00:00'), 'EEE d MMM')}, ${booking.start_time.slice(0, 5)} to ${booking.end_time.slice(0, 5)}?` +
        (seriesLeft > 1 ? `\n\nThis is part of a repeating booking with ${seriesLeft} upcoming dates.` : ''),
      [
        { text: 'Keep booking', style: 'cancel' },
        { text: seriesLeft > 1 ? 'Cancel this date' : 'Cancel booking', style: 'destructive', onPress: async () => done(await cancelBooking(booking.id)) },
        ...(seriesLeft > 1 && seriesId
          ? [{ text: `Cancel all ${seriesLeft}`, style: 'destructive' as const, onPress: async () => done(await cancelSeries(seriesId)) }]
          : []),
      ],
    );
  }

  // Extend: on the last upcoming date of a series ending within 30 days, add dates up to 6 months ahead.
  const lastOfSeries = new Map(upcoming.filter((b) => b.series_id).map((b) => [b.series_id!, b])); // list is in date order
  const extendDates = (b: Booking) => {
    const rule = ruleFromText(b.series_rule);
    if (!rule || lastOfSeries.get(b.series_id!)?.id !== b.id || b.date > ymd(addDays(new Date(), 30))) return [];
    return seriesDates(b.date, rule, ymd(addDays(new Date(), 180))).slice(1);
  };

  function handleExtend(b: Booking) {
    const dates = extendDates(b);
    const rule = ruleFromText(b.series_rule);
    if (!dates.length || !rule || !b.series_id) return;
    showAlert(
      'Extend repeating booking',
      `Keep booking ${b.office?.name} ${describeRule(rule, b.date)}, ${b.start_time.slice(0, 5)} to ${b.end_time.slice(0, 5)}, ` +
        `until ${fmtShort(dates[dates.length - 1])}? That adds up to ${dates.length} date${dates.length === 1 ? '' : 's'}.`,
      [
        { text: 'Not now', style: 'cancel' },
        {
          text: 'Extend',
          onPress: async () => {
            const { booked, summary } = await bookSeries({
              userId: b.user_id, officeId: b.office_id, dates, startTime: b.start_time.slice(0, 5), endTime: b.end_time.slice(0, 5),
              seriesId: b.series_id!, seriesRule: b.series_rule!, subject: b.subject, notes: b.notes,
            });
            const all = [...upcoming.filter((x) => x.series_id === b.series_id).map((x) => x.date), ...booked];
            showAlert(booked.length ? 'Extended' : 'Not extended', summary, [
              { text: 'Done' },
              ...(booked.length && b.office
                ? [{ text: 'Update Outlook calendar', onPress: () => addToCalendar({
                    office: b.office!, dates: all, startTime: b.start_time, endTime: b.end_time, uid: b.series_id!, seriesRule: b.series_rule,
                    subject: b.subject, notes: b.notes,
                  }) }]
                : []),
            ]);
            refetch();
          },
        },
      ],
    );
  }

  // A repeating booking goes into Outlook as one series (its upcoming dates); a one-off as one event.
  function handleCalendar(b: Booking) {
    if (!b.office) return;
    const dates = b.series_id ? upcoming.filter((x) => x.series_id === b.series_id).map((x) => x.date) : [b.date];
    addToCalendar({
      office: b.office, dates, startTime: b.start_time, endTime: b.end_time,
      uid: b.series_id ?? b.id, seriesRule: b.series_rule, subject: b.subject, notes: b.notes,
    });
  }

  const bookings = tab === 'upcoming' ? upcoming : past;
  const loading = tab === 'upcoming' ? upcomingLoading : pastLoading;

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.band}>
        <View style={styles.inner}>
          <Text style={styles.title}>My bookings</Text>
          <View style={styles.tabs} accessibilityRole="tablist">
            {(['upcoming', 'past'] as Tab[]).map((t) => (
              <Pressable
                key={t}
                style={[styles.tab, tab === t && styles.tabActive]}
                onPress={() => setTab(t)}
                accessibilityRole="tab"
                accessibilityState={{ selected: tab === t }}
              >
                <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
                  {t === 'upcoming' ? `Upcoming${upcoming.length ? ` (${upcoming.length})` : ''}` : 'Past'}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.inner, styles.content]}
        refreshControl={
          tab === 'upcoming' ? (
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />
          ) : undefined
        }
      >
        {loading ? (
          <Text style={styles.emptyText}>Loading…</Text>
        ) : bookings.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="calendar-outline" size={32} color={COLORS.textMuted} />
            <Text style={styles.emptyTitle}>
              {tab === 'upcoming' ? 'No upcoming bookings' : 'No past bookings'}
            </Text>
            {tab === 'upcoming' && (
              <>
                <Text style={styles.emptyText}>Book a hotel office or a boardroom for any weekday.</Text>
                <BrandButton label="Find a room" onPress={() => router.push('/(app)')} />
              </>
            )}
          </View>
        ) : (
          bookings.map((booking) => (
            <View key={booking.id} style={styles.card}>
              {booking.office ? <RoomPlaque office={booking.office} size={44} /> : null}
              <View style={styles.cardBody}>
                <Pressable onPress={() => router.push(`/(app)/office/${booking.office_id}`)} accessibilityRole="link">
                  <Text style={styles.cardName}>{booking.office?.name ?? 'Room'}</Text>
                </Pressable>
                {booking.office ? <TypeTag office={booking.office} /> : null}
                {booking.subject ? <Text style={styles.subject}>{booking.subject}</Text> : null}
                <View style={styles.when}>
                  <Ionicons name="calendar-outline" size={13} color={COLORS.textMuted} />
                  <Text style={styles.whenText}>{formatDate(booking.date)}</Text>
                  <Ionicons name="time-outline" size={13} color={COLORS.textMuted} />
                  <Text style={styles.whenText}>
                    {booking.start_time.slice(0, 5)} to {booking.end_time.slice(0, 5)}
                  </Text>
                  {booking.series_id ? (
                    <>
                      <Ionicons name="repeat-outline" size={13} color={COLORS.textMuted} />
                      <Text style={styles.whenText}>Repeats</Text>
                    </>
                  ) : null}
                </View>
                {booking.notes ? <Text style={styles.notes} selectable>{booking.notes}</Text> : null}
                {linkIn(booking.notes) ? (
                  <Pressable onPress={() => Linking.openURL(linkIn(booking.notes)!)} accessibilityRole="link" style={styles.link}>
                    <Ionicons name="videocam-outline" size={14} color={COLORS.primary} />
                    <Text style={styles.linkText}>Open link</Text>
                  </Pressable>
                ) : null}
              </View>
              {tab === 'upcoming' ? (
                <View style={styles.actions}>
                  <BrandButton label="Change" icon="create-outline" size="sm" variant="secondary" onPress={() => setEditing(booking)} />
                  <BrandButton
                    label={booking.series_id ? 'Add series to Outlook' : 'Add to Outlook'}
                    icon="calendar-outline" size="sm" variant="secondary"
                    onPress={() => handleCalendar(booking)}
                  />
                  {extendDates(booking).length ? (
                    <BrandButton label="Extend" icon="repeat-outline" size="sm" variant="secondary" onPress={() => handleExtend(booking)} />
                  ) : null}
                  <BrandButton label="Cancel" size="sm" variant="danger" onPress={() => handleCancel(booking)} />
                </View>
              ) : null}
            </View>
          ))
        )}
      </ScrollView>
      <BookingModal
        office={editing?.office ?? null}
        visible={!!editing}
        editing={editing}
        onClose={() => setEditing(null)}
        onSuccess={refetch}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  inner: { width: '100%', maxWidth: 820, alignSelf: 'center', paddingHorizontal: 22 },
  band: { paddingTop: 22 },
  title: { fontSize: 26, fontWeight: '400', color: COLORS.textPrimary, marginBottom: 12 },
  tabs: {
    flexDirection: 'row', alignSelf: 'flex-start', padding: 3, gap: 3,
    backgroundColor: COLORS.card, borderRadius: 10, borderWidth: 1, borderColor: COLORS.border,
  },
  tab: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8 },
  tabActive: { backgroundColor: COLORS.primary },
  tabText: { fontSize: 13.5, fontWeight: '700', color: COLORS.textMuted },
  tabTextActive: { color: '#FFF' },
  scroll: { flex: 1 },
  content: { paddingTop: 14, paddingBottom: 40, gap: 10 },
  emptyState: { ...CARD, alignItems: 'center', paddingVertical: 36, paddingHorizontal: 20, gap: 8 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary },
  emptyText: { fontSize: 13, color: COLORS.textMuted, textAlign: 'center' },
  card: { ...CARD, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  cardBody: { flex: 1, gap: 4 },
  actions: { gap: 6, alignItems: 'stretch' },
  cardName: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary },
  subject: { fontSize: 14, fontWeight: '700', color: COLORS.primary },
  notes: { fontSize: 12.5, color: COLORS.textSecondary },
  link: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' },
  linkText: { fontSize: 13, fontWeight: '700', color: COLORS.primary, textDecorationLine: 'underline' },
  when: { flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap' },
  whenText: { fontSize: 12.5, color: COLORS.textMuted, marginRight: 8, fontVariant: ['tabular-nums'] },
});
