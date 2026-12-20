import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { format, addDays, isWeekend, parseISO } from 'date-fns';
import { Calendar } from 'react-native-calendars';
import { CARD, COLORS } from '@/lib/constants';
import { holidayName } from '@/lib/holidays';

// Quick buttons for the next five working days, plus a calendar for any other working day.
const today = new Date();
const isClosed = (d: Date) => isWeekend(d) || !!holidayName(format(d, 'yyyy-MM-dd'));
export const WORK_DAYS = Array.from({ length: 14 }, (_, i) => addDays(today, i)).filter((d) => !isClosed(d)).slice(0, 5);
const TODAY = format(today, 'yyyy-MM-dd');
const MAX_DATE = format(addDays(today, 180), 'yyyy-MM-dd'); // same window as the room mailboxes
// disabledDaysIndexes only greys the header, so weekends and stat holidays are disabled date by date.
const WEEKENDS: Record<string, { disabled: true; disableTouchEvent: true }> = Object.fromEntries(
  Array.from({ length: 181 }, (_, i) => addDays(today, i))
    .filter(isClosed)
    .map((d) => [format(d, 'yyyy-MM-dd'), { disabled: true, disableTouchEvent: true }]),
);

interface Props {
  value: Date;
  onChange: (d: Date) => void;
}

export default function DayPicker({ value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const valueStr = format(value, 'yyyy-MM-dd');
  const isQuickDay = WORK_DAYS.some((d) => format(d, 'yyyy-MM-dd') === valueStr);

  return (
    <View style={styles.wrap}>
      <View style={styles.pills}>
        {WORK_DAYS.map((day) => {
          const ds = format(day, 'yyyy-MM-dd');
          const isSelected = ds === valueStr;
          return (
            <Pressable
              key={ds}
              style={(st) => [styles.pill, (st as any).hovered && !isSelected && styles.pillHover, isSelected && styles.pillSelected]}
              onPress={() => onChange(day)}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={format(day, 'EEEE d MMMM')}
            >
              <Text style={[styles.pillText, isSelected && styles.pillTextSelected]}>
                {ds === TODAY ? 'Today' : format(day, 'EEE')} <Text style={styles.pillNum}>{format(day, 'd')}</Text>
              </Text>
            </Pressable>
          );
        })}
        {!isQuickDay && (
          <View style={[styles.pill, styles.pillSelected]} accessibilityLabel={format(value, 'EEEE d MMMM yyyy')}>
            <Text style={[styles.pillText, styles.pillTextSelected]}>
              {format(value, 'EEE')} <Text style={styles.pillNum}>{format(value, 'd MMM')}</Text>
            </Text>
          </View>
        )}
        <Pressable
          style={(st) => [styles.pill, styles.pickPill, (st as any).hovered && styles.pillHover, open && styles.pickPillOpen]}
          onPress={() => setOpen((o) => !o)}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
        >
          <Ionicons name="calendar-outline" size={14} color={COLORS.primary} />
          <Text style={[styles.pillText, { color: COLORS.primary }]}>Pick a date</Text>
        </Pressable>
      </View>

      {open && (
        <View style={styles.calendarCard}>
          <Calendar
            current={valueStr}
            minDate={TODAY}
            maxDate={MAX_DATE}
            firstDay={1}
            disabledDaysIndexes={[5, 6]}
            markedDates={{ ...WEEKENDS, [valueStr]: { selected: true, selectedColor: COLORS.primary } }}
            onDayPress={(d: { dateString: string }) => { onChange(parseISO(d.dateString)); setOpen(false); }}
            theme={{
              todayTextColor: COLORS.primary,
              arrowColor: COLORS.primary,
              monthTextColor: COLORS.textPrimary,
              textMonthFontWeight: '700',
              textDayFontSize: 14,
              textMonthFontSize: 15,
              textDayHeaderFontSize: 12,
              textSectionTitleColor: COLORS.textMuted,
              textDisabledColor: '#C4CAD6',
            }}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: {
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 17,
    backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border,
  },
  pillHover: { borderColor: COLORS.primary + '55' },
  pillSelected: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  pillText: { fontSize: 13, color: COLORS.textSecondary, fontWeight: '600' },
  pillNum: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  pillTextSelected: { color: '#FFF' },
  pickPill: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  pickPillOpen: { backgroundColor: COLORS.primaryTint, borderColor: COLORS.primary + '55' },
  calendarCard: { ...CARD, padding: 8, maxWidth: 360 },
});
