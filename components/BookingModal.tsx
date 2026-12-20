import React, { useEffect, useMemo, useState } from 'react';
import { Modal, View, Text, StyleSheet, Pressable, ScrollView, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { format, addDays, addMonths } from 'date-fns';
import { Calendar } from 'react-native-calendars';
import { Booking, Office } from '@/lib/types';
import { COLORS, LABEL, TIME_SLOTS } from '@/lib/constants';
import {
  addToCalendar, BookingChanges, bookSeries, createBooking, fmtShort, newSeriesId, updateBooking, updateSeries, useOfficeBookings,
} from '@/hooks/useBookings';
import { useOffices } from '@/hooks/useOffices';
import { describeRule, ruleToText, rulesFor, seriesDates } from '@/lib/recurrence';
import { useAuth } from '@/hooks/useAuth';
import { StaffMember, staffName, useIsAdmin, useStaff } from '@/hooks/useIsAdmin';
import { holidayName } from '@/lib/holidays';
import { showAlert } from '@/lib/alert';
import { getAvailability, isSlotTaken } from '@/lib/availability';
import BrandButton from './BrandButton';
import { TypeTag } from './RoomBits';

interface BookingModalProps {
  office: Office | null;
  visible: boolean;
  onClose: () => void;
  onSuccess: () => void;
  /** Day to start on, yyyy-MM-dd (defaults to today) */
  date?: string;
  /** Change this booking instead of making a new one */
  editing?: Booking | null;
}

const today = new Date();
const DAYS = Array.from({ length: 14 }, (_, i) => addDays(today, i));
// Bookings go up to 180 days ahead (same window as DayPicker); a series can be extended later from My bookings.
const MAX_DATE = format(addDays(today, 180), 'yyyy-MM-dd');
const END_MONTHS = [1, 3, 6];

export default function BookingModal({ office: startOffice, visible, onClose, onSuccess, date, editing }: BookingModalProps) {
  const { user } = useAuth();
  // When changing a booking, the room can change too
  const { offices } = useOffices();
  const [roomId, setRoomId] = useState('');
  const office = (editing && offices.find((o) => o.id === roomId)) || startOffice;
  const isBoardroom = office?.type === 'meeting_room';
  const [subject, setSubject] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedDate, setSelectedDate] = useState(today);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('17:00');
  // 0 = does not repeat, else 1-based index into rulesFor(day): weekly, monthly, (monthly last)
  const [repeat, setRepeat] = useState(0);
  // Ends: in N months, or 'date' = picked on the calendar
  const [endChoice, setEndChoice] = useState<number | 'date'>(6);
  const [endDate, setEndDate] = useState(MAX_DATE);
  const [loading, setLoading] = useState(false);
  // Admins only: book on someone else's behalf (null = yourself)
  const isAdmin = useIsAdmin() === true;
  const staff = useStaff(isAdmin && visible);
  // Who the booking is for: null = yourself
  const [forId, setForId] = useState<string | null>(null);
  const bookFor: StaffMember | null = forId ? staff.find((p) => p.id === forId) ?? null : null;
  const setBookFor = (p: StaffMember | null) => setForId(p?.id ?? null);
  const [search, setSearch] = useState('');

  // Fresh defaults each time the sheet opens (boardrooms 1 hour, hotel offices the working day), or the booking being changed
  useEffect(() => {
    if (!visible || !startOffice) return;
    const start = editing?.date ?? date;
    setSelectedDate(start ? new Date(start + 'T12:00:00') : today);
    setRepeat(0);
    setEndChoice(6);
    setRoomId(startOffice.id);
    setForId(editing && editing.user_id !== user?.id ? editing.user_id : null);
    setSubject(editing?.subject ?? '');
    setNotes(editing?.notes ?? '');
    setSearch('');
    setStartTime(editing ? editing.start_time.slice(0, 5) : '09:00');
    setEndTime(editing ? editing.end_time.slice(0, 5) : startOffice.type === 'meeting_room' ? '10:00' : '17:00');
  }, [visible, startOffice?.id, date, editing?.id]);

  const dateStr = format(selectedDate, 'yyyy-MM-dd');
  const { bookings, refetch } = useOfficeBookings(office?.id ?? '', dateStr);
  // When changing a booking, its own time doesn't count as taken
  const availability = getAvailability(office?.id ?? '', bookings.filter((b) => b.id !== editing?.id), user?.id);
  // The day buttons cover two weeks; a booking being changed may be further out
  const dayChips = DAYS.some((d) => format(d, 'yyyy-MM-dd') === dateStr) ? DAYS : [...DAYS, selectedDate];

  // Finish times run up to the next booking after the chosen start
  const endOptions = useMemo(() => {
    const next = availability.slots.find((s) => s.start > startTime)?.start ?? '19:00';
    return TIME_SLOTS.filter((t) => t > startTime && t <= next);
  }, [startTime, availability.slots]);

  // Keep the finish time valid when the start or the day changes
  useEffect(() => {
    if (endOptions.length && !endOptions.includes(endTime)) {
      setEndTime(endOptions[Math.min(isBoardroom ? 1 : endOptions.length - 1, endOptions.length - 1)]);
    }
  }, [endOptions]);

  const startTaken = isSlotTaken(startTime, availability.slots);
  const needSubject = isBoardroom && !subject.trim();

  // Up to 8 name matches; the chosen person stays listed after the search is cleared
  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    const found = q
      ? staff.filter((p) => p.id !== user?.id && (staffName(p).toLowerCase().includes(q) || (p.email ?? '').toLowerCase().includes(q))).slice(0, 8)
      : [];
    return bookFor && !found.some((p) => p.id === bookFor.id) ? [bookFor, ...found] : found;
  }, [search, staff, bookFor, user?.id]);
  const forWhom = bookFor ? ` for ${staffName(bookFor)}` : '';

  const rules = rulesFor(dateStr);
  const rule = repeat ? rules[Math.min(repeat, rules.length) - 1] : null; // the day may change to one with fewer choices
  const once = !rule;
  const monthsOut = (n: number) => {
    const d = format(addMonths(selectedDate, n), 'yyyy-MM-dd');
    return d < MAX_DATE ? d : MAX_DATE;
  };
  const until = endChoice === 'date' ? (endDate < dateStr ? dateStr : endDate) : monthsOut(endChoice);
  const dates = rule ? seriesDates(dateStr, rule, until) : [dateStr];
  const pattern = rule ? describeRule(rule, dateStr) : '';

  // "Add to Outlook calendar" is offered only for your own bookings: the file goes into the calendar of whoever opens it
  const cleanSubject = subject.trim() || null;
  const cleanNotes = notes.trim() || null;
  const calendarButton = (bookedDates: string[], uid: string, seriesRule?: string | null) =>
    forId || !office ? [] : [{
      text: 'Add to Outlook calendar',
      onPress: () => addToCalendar({
        office, dates: bookedDates, startTime, endTime, uid, seriesRule, subject: cleanSubject, notes: cleanNotes,
      }),
    }];
  const outlookNote = forId ? '' : '\n\nIf it is in your Outlook calendar, add it again to update the event.';

  // A date of a repeating booking: change this date only, or every upcoming date (as Outlook asks)
  function handleSave(b: Booking, changes: BookingChanges) {
    const sameDay = dateStr === b.date;
    if (!b.series_id || !sameDay) { saveOne(b, changes); return; }
    showAlert('Change repeating booking', 'Change only this date, or every upcoming date of this repeating booking?', [
      { text: 'Back', style: 'cancel' },
      { text: 'This date only', onPress: () => saveOne(b, changes) },
      { text: 'All upcoming dates', onPress: () => saveAll(b.series_id!, b.series_rule, changes) },
    ]);
  }

  async function saveOne(b: Booking, changes: BookingChanges) {
    if (!office) return;
    setLoading(true);
    const { error, leftSeries } = await updateBooking(b, dateStr, changes);
    setLoading(false);
    if (error) {
      showAlert('Booking not changed', error.code === '23P01'
        ? `${office.name} is already booked for part of that time. Choose another time or room.` : error.message);
      refetch();
      return;
    }
    showAlert(
      'Booking changed',
      `Now ${office.name}, ${format(selectedDate, 'EEEE d MMMM')}, ${startTime} to ${endTime}${forWhom}.` +
        (leftSeries ? '\n\nThis date is now separate from the repeating booking.' : '') + outlookNote,
      [{ text: 'Done' }, ...calendarButton([dateStr], b.id)],
    );
    onSuccess();
    onClose();
  }

  async function saveAll(seriesId: string, seriesRule: string | null, changes: BookingChanges) {
    setLoading(true);
    const { changed, summary } = await updateSeries(seriesId, changes);
    setLoading(false);
    showAlert(changed.length ? 'Repeating booking changed' : 'Booking not changed', summary + (changed.length ? outlookNote : ''), [
      { text: 'Done' }, ...(changed.length ? calendarButton(changed, seriesId, seriesRule) : []),
    ]);
    refetch();
    if (changed.length) { onSuccess(); onClose(); }
  }

  async function handleBook() {
    if (!user || !office) return;
    const userId = forId ?? user.id;
    if (editing) {
      handleSave(editing, {
        office_id: office.id, user_id: userId, start_time: startTime, end_time: endTime, subject: cleanSubject, notes: cleanNotes,
      });
      return;
    }
    const when = `${office.name}, ${format(selectedDate, 'EEEE d MMMM')}, ${startTime} to ${endTime}`;
    setLoading(true);
    if (once) {
      const { data, error } = await createBooking({
        userId, officeId: office.id, date: dateStr, startTime, endTime, subject: cleanSubject, notes: cleanNotes,
      });
      setLoading(false);
      if (error) {
        const message = error.code === '23P01'
          ? `${office.name} is already booked for part of that time. Choose another time.`
          : error.message;
        showAlert('Booking not made', message);
        refetch();
      } else {
        showAlert('Booked', `${when}${forWhom}.`, [{ text: 'Done' }, ...(data ? calendarButton([dateStr], data.id) : [])]);
        onSuccess();
        onClose();
      }
      return;
    }

    const seriesId = newSeriesId();
    const seriesRule = ruleToText(rule);
    const { booked, summary } = await bookSeries({
      userId, officeId: office.id, dates, startTime, endTime, seriesId, seriesRule, subject: cleanSubject, notes: cleanNotes,
    });
    setLoading(false);
    showAlert(
      booked.length ? 'Booked' : 'Booking not made',
      `${office.name}, ${pattern}, ${startTime} to ${endTime}${forWhom}, until ${fmtShort(until)}.\n\n${summary}`,
      [{ text: 'Done' }, ...(booked.length ? calendarButton(booked, seriesId, seriesRule) : [])],
    );
    refetch();
    if (booked.length) { onSuccess(); onClose(); }
  }

  if (!office) return null;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <TypeTag office={office} />
            <Text style={styles.title}>{editing ? 'Change' : 'Book'} {office.name}</Text>
            <Text style={styles.subtitle}>
              {isBoardroom ? `Seats up to ${office.capacity}, ` : ''}{office.floor?.name ?? '9th Floor'}
            </Text>
          </View>
          <Pressable onPress={onClose} style={styles.closeBtn} accessibilityRole="button" accessibilityLabel="Close">
            <Ionicons name="close" size={18} color={COLORS.primary} />
          </Pressable>
        </View>

        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
          <Text style={styles.sectionLabel}>Subject{isBoardroom ? '' : ' (optional)'}</Text>
          <TextInput
            style={styles.search}
            value={subject}
            onChangeText={setSubject}
            maxLength={120}
            placeholder={isBoardroom ? 'Meeting name, e.g. JHSC meeting' : "What it's for"}
            placeholderTextColor={COLORS.textMuted}
            accessibilityLabel={isBoardroom ? 'Subject, required' : 'Subject, optional'}
          />

          {isAdmin ? (
            <>
              <Text style={styles.sectionLabel}>Book for</Text>
              <TextInput
                style={styles.search}
                value={search}
                onChangeText={setSearch}
                placeholder="Type a name to book for someone else"
                placeholderTextColor={COLORS.textMuted}
                accessibilityLabel="Search staff by name or email"
              />
              <View style={styles.timeGrid}>
                {[null, ...matches].map((p) => {
                  const isSelected = (bookFor?.id ?? null) === (p?.id ?? null);
                  const label = p ? staffName(p) : 'Me';
                  return (
                    <Pressable
                      key={p?.id ?? 'me'}
                      style={[styles.timeChip, isSelected && styles.chipSelected]}
                      onPress={() => setBookFor(p)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      accessibilityLabel={`Book for ${label}`}
                    >
                      <Text style={[styles.timeText, isSelected && styles.onBlue]}>{label}</Text>
                    </Pressable>
                  );
                })}
              </View>
              {search.trim() && matches.length === (bookFor ? 1 : 0) ? (
                <Text style={styles.repeatNote}>No one with an account matches "{search.trim()}".</Text>
              ) : null}
            </>
          ) : null}

          {editing ? (
            <>
              <Text style={styles.sectionLabel}>Room</Text>
              <View style={styles.timeGrid}>
                {offices.map((o) => {
                  const isSelected = o.id === office.id;
                  return (
                    <Pressable
                      key={o.id}
                      style={[styles.timeChip, isSelected && styles.chipSelected]}
                      onPress={() => setRoomId(o.id)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      accessibilityLabel={`Room ${o.name}`}
                    >
                      <Text style={[styles.timeText, isSelected && styles.onBlue]}>{o.name}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          ) : null}

          <Text style={styles.sectionLabel}>Day</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {dayChips.map((day) => {
              const isSelected = format(day, 'yyyy-MM-dd') === dateStr;
              const holiday = holidayName(format(day, 'yyyy-MM-dd'));
              const closed = [0, 6].includes(day.getDay()) || !!holiday;
              return (
                <Pressable
                  key={day.toISOString()}
                  style={[styles.dayChip, isSelected && styles.chipSelected, closed && styles.chipDisabled]}
                  onPress={() => setSelectedDate(day)}
                  disabled={closed}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected, disabled: closed }}
                  accessibilityLabel={`${format(day, 'EEEE d MMMM')}${holiday ? `, ${holiday}` : ''}`}
                >
                  <Text style={[styles.dayName, isSelected && styles.onBlue]}>{format(day, 'EEE')}</Text>
                  <Text style={[styles.dayNum, isSelected && styles.onBlue]}>{format(day, 'd')}</Text>
                  <Text style={[styles.dayMonth, isSelected && styles.onBlue]}>{format(day, 'MMM')}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {availability.ranges.length > 0 ? (
            <View style={styles.takenNote}>
              <Ionicons name="time-outline" size={16} color={COLORS.booked} />
              <Text style={styles.takenText}>
                Already booked {format(selectedDate, 'EEE d MMM')}: {availability.ranges.join(', ')}
              </Text>
            </View>
          ) : null}

          <Text style={styles.sectionLabel}>Start</Text>
          <View style={styles.timeGrid}>
            {TIME_SLOTS.slice(0, -1).map((slot) => {
              const taken = isSlotTaken(slot, availability.slots);
              const isSelected = startTime === slot;
              return (
                <Pressable
                  key={slot}
                  style={[styles.timeChip, isSelected && styles.chipSelected, taken && styles.timeTaken]}
                  onPress={() => setStartTime(slot)}
                  disabled={taken}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected, disabled: taken }}
                  accessibilityLabel={`Start ${slot}${taken ? ', already booked' : ''}`}
                >
                  <Text style={[styles.timeText, isSelected && styles.onBlue, taken && styles.timeTakenText]}>{slot}</Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.sectionLabel}>Finish</Text>
          <View style={styles.timeGrid}>
            {endOptions.map((slot) => {
              const isSelected = endTime === slot;
              return (
                <Pressable
                  key={slot}
                  style={[styles.timeChip, isSelected && styles.chipSelected]}
                  onPress={() => setEndTime(slot)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={`Finish ${slot}`}
                >
                  <Text style={[styles.timeText, isSelected && styles.onBlue]}>{slot}</Text>
                </Pressable>
              );
            })}
          </View>

          {editing ? null : <Text style={styles.sectionLabel}>Repeat</Text>}
          <View style={styles.timeGrid}>
            {(editing ? [] : ['Does not repeat', ...rules.map((r) => describeRule(r, dateStr))]).map((text, i) => {
              const label = text[0].toUpperCase() + text.slice(1);
              const isSelected = i === Math.min(repeat, rules.length);
              return (
                <Pressable
                  key={i}
                  style={[styles.timeChip, isSelected && styles.chipSelected]}
                  onPress={() => setRepeat(i)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={label}
                >
                  <Text style={[styles.timeText, isSelected && styles.onBlue]}>{label}</Text>
                </Pressable>
              );
            })}
          </View>

          {!once ? (
            <>
              <Text style={styles.sectionLabel}>Ends</Text>
              <View style={styles.timeGrid}>
                {[...END_MONTHS, 'date' as const].map((c) => {
                  const isSelected = endChoice === c;
                  const label = c === 'date' ? 'Pick a date' : `In ${c} month${c === 1 ? '' : 's'}`;
                  return (
                    <Pressable
                      key={label}
                      style={[styles.timeChip, isSelected && styles.chipSelected]}
                      onPress={() => setEndChoice(c)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      accessibilityLabel={label}
                    >
                      <Text style={[styles.timeText, isSelected && styles.onBlue]}>{label}</Text>
                    </Pressable>
                  );
                })}
              </View>
              {endChoice === 'date' ? (
                <View style={styles.endCalendar}>
                  <Calendar
                    current={until}
                    minDate={dateStr}
                    maxDate={MAX_DATE}
                    firstDay={1}
                    markedDates={{ [until]: { selected: true, selectedColor: COLORS.primary } }}
                    onDayPress={(d: { dateString: string }) => setEndDate(d.dateString)}
                    theme={{ todayTextColor: COLORS.primary, arrowColor: COLORS.primary, textDisabledColor: '#C4CAD6' }}
                  />
                </View>
              ) : null}
              <Text style={styles.repeatNote}>
                {dates.length} date{dates.length === 1 ? '' : 's'}, {fmtShort(dates[0])} to {fmtShort(dates[dates.length - 1])}.
                {' '}Stat holidays and dates already taken are skipped, and you will be told which. Bookings go up to
                {' '}6 months ahead: to keep it going after that, use Extend in My bookings.
              </Text>
            </>
          ) : null}

          <Text style={styles.sectionLabel}>Notes (optional)</Text>
          <TextInput
            style={[styles.search, styles.notes]}
            value={notes}
            onChangeText={setNotes}
            multiline
            maxLength={1000}
            placeholder="e.g. a Zoom or Teams meeting link"
            placeholderTextColor={COLORS.textMuted}
            accessibilityLabel="Notes, optional"
          />
          <Text style={styles.repeatNote}>
            Everyone at the firm who uses the app can see the subject and notes. Do not include client or matter details.
          </Text>
        </ScrollView>

        <View style={styles.footer}>
          <Text style={styles.summary}>
            {startTaken
              ? 'That start time is already booked. Pick another.'
              : needSubject
              ? 'Add a subject (meeting name) for a boardroom booking.'
              : `${format(selectedDate, 'EEEE d MMMM')}, ${startTime} to ${endTime}${once ? '' : `, ${pattern} until ${fmtShort(until)}`}${forWhom}`}
          </Text>
          <BrandButton
            label={editing ? 'Save changes' : 'Confirm booking'}
            icon="checkmark"
            onPress={handleBook}
            loading={loading}
            disabled={startTaken || needSubject}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    padding: 22,
    paddingBottom: 14,
    backgroundColor: COLORS.card,
    borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  headerText: { flex: 1, gap: 4 },
  title: { fontSize: 22, fontWeight: '700', color: COLORS.textPrimary },
  subtitle: { fontSize: 13, color: COLORS.textMuted },
  closeBtn: {
    width: 34, height: 34, borderRadius: 17,
    backgroundColor: COLORS.primaryTint,
    alignItems: 'center', justifyContent: 'center',
  },
  scroll: { flex: 1 },
  scrollContent: { padding: 20, gap: 8, maxWidth: 720, width: '100%', alignSelf: 'center' },
  sectionLabel: { ...LABEL, marginTop: 12, marginBottom: 2 },
  chipRow: { gap: 8, paddingBottom: 2 },
  dayChip: {
    alignItems: 'center',
    paddingHorizontal: 10, paddingVertical: 6,
    backgroundColor: COLORS.card, borderRadius: 10,
    borderWidth: 1, borderColor: COLORS.border,
    minWidth: 52,
  },
  chipSelected: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipDisabled: { opacity: 0.35 },
  onBlue: { color: '#FFF' },
  dayName: { fontSize: 11.5, color: COLORS.textMuted, fontWeight: '600' },
  dayNum: { fontSize: 16, fontWeight: '700', color: COLORS.textPrimary, fontVariant: ['tabular-nums'] },
  dayMonth: { fontSize: 11, color: COLORS.textMuted },
  takenNote: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#FDECEC', borderRadius: 10, padding: 10, marginTop: 6,
  },
  takenText: { flex: 1, fontSize: 13, color: COLORS.textPrimary },
  timeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  timeChip: {
    paddingHorizontal: 8, paddingVertical: 5, minWidth: 56, alignItems: 'center',
    backgroundColor: COLORS.card, borderRadius: 8,
    borderWidth: 1, borderColor: COLORS.border,
  },
  timeTaken: { backgroundColor: '#F1F1F4', borderColor: '#F1F1F4' },
  timeText: { fontSize: 13, color: COLORS.textPrimary, fontVariant: ['tabular-nums'] },
  timeTakenText: { color: COLORS.textMuted, textDecorationLine: 'line-through' },
  repeatNote: { fontSize: 12.5, color: COLORS.textMuted, marginTop: 4 },
  endCalendar: { backgroundColor: COLORS.card, borderRadius: 10, borderWidth: 1, borderColor: COLORS.border, padding: 6, maxWidth: 360 },
  search: {
    fontSize: 14, color: COLORS.textPrimary, paddingHorizontal: 10, paddingVertical: 8,
    backgroundColor: COLORS.card, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border,
  },
  notes: { minHeight: 72, textAlignVertical: 'top' },
  footer: {
    padding: 18,
    paddingBottom: 22,
    gap: 8,
    backgroundColor: COLORS.card,
    borderTopWidth: 1, borderTopColor: COLORS.border,
  },
  summary: { fontSize: 13.5, color: COLORS.textSecondary, textAlign: 'center' },
});
