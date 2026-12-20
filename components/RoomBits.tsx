import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Office } from '@/lib/types';
import { RoomAvailability } from '@/lib/availability';
import {
  COLORS, OFFICE_TYPE_COLORS, OFFICE_TYPE_FILLS, OFFICE_TYPE_ICONS, OFFICE_TYPE_LABELS,
} from '@/lib/constants';

export const STATUS_COLOR = {
  free: COLORS.available,
  booked: COLORS.booked,
  mine: COLORS.myBooking,
  full: COLORS.booked,
};

export function statusText(a: RoomAvailability) {
  if (a.status === 'free') return 'Free all day';
  if (a.status === 'full') return 'Fully booked';
  if (a.status === 'mine') return 'You have a booking';
  return a.ranges.length > 2 ? `Booked ${a.ranges.length} times` : `Booked ${a.ranges.join(', ')}`;
}

/** Coloured dot + short availability text. */
export function StatusPill({ availability }: { availability: RoomAvailability }) {
  const color = STATUS_COLOR[availability.status];
  return (
    <View style={styles.status}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={[styles.statusText, { color }]} numberOfLines={1}>{statusText(availability)}</Text>
    </View>
  );
}

/**
 * The "door plaque" that leads every room: hotel offices show their number,
 * boardrooms show how many people they seat. Colours match the floor plan.
 */
export function RoomPlaque({ office, size = 46 }: { office: Office; size?: number }) {
  const isBoardroom = office.type === 'meeting_room';
  const number = office.name.match(/\d+$/)?.[0];
  const big = isBoardroom ? String(office.capacity) : number ?? office.name[0];
  const small = isBoardroom ? 'seats' : undefined;
  return (
    <View
      style={[
        styles.plaque,
        { width: size, height: size, backgroundColor: OFFICE_TYPE_FILLS[office.type] },
      ]}
      accessibilityLabel={isBoardroom ? `Seats ${office.capacity}` : office.name}
    >
      <Text style={[styles.plaqueBig, { color: OFFICE_TYPE_COLORS[office.type], fontSize: size * 0.42 }]}>
        {big}
      </Text>
      {small ? (
        <Text style={[styles.plaqueSmall, { color: OFFICE_TYPE_COLORS[office.type] }]}>{small}</Text>
      ) : null}
    </View>
  );
}

/** Small type tag: briefcase "Hotel office" or people "Boardroom". */
export function TypeTag({ office, onDark }: { office: Office; onDark?: boolean }) {
  const color = onDark ? '#FFF' : OFFICE_TYPE_COLORS[office.type];
  return (
    <View
      style={[
        styles.tag,
        { backgroundColor: onDark ? 'rgba(255,255,255,0.18)' : OFFICE_TYPE_FILLS[office.type] },
      ]}
    >
      <Ionicons name={OFFICE_TYPE_ICONS[office.type] as any} size={12} color={color} />
      <Text style={[styles.tagText, { color }]}>{OFFICE_TYPE_LABELS[office.type]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  status: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  statusText: { fontSize: 13, fontWeight: '600', flexShrink: 1 },
  plaque: { borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  plaqueBig: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  plaqueSmall: { fontSize: 10, fontWeight: '700', marginTop: -3, letterSpacing: 0.4 },
  tag: {
    flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start',
    paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6,
  },
  tagText: { fontSize: 11.5, fontWeight: '700' },
});
