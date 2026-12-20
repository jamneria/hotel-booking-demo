import React from 'react';
import { View, Text, StyleSheet, Pressable, StyleProp, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Booking, Office } from '@/lib/types';
import { CARD, COLORS } from '@/lib/constants';
import { getAvailability } from '@/lib/availability';
import AmenityBadge from './AmenityBadge';
import BrandButton from './BrandButton';
import { RoomPlaque, StatusPill } from './RoomBits';

interface OfficeCardProps {
  office: Office;
  bookings?: Booking[];
  userId?: string;
  onBook?: () => void;
  style?: StyleProp<ViewStyle>;
}

export default function OfficeCard({ office, bookings = [], userId, onBook, style }: OfficeCardProps) {
  const availability = getAvailability(office.id, bookings, userId);
  const isBoardroom = office.type === 'meeting_room';

  return (
    <Pressable
      style={(state) => [styles.card, style, (state as any).hovered && styles.cardHover]}
      onPress={() => router.push(`/(app)/office/${office.id}`)}
      accessibilityRole="button"
      accessibilityLabel={`${office.name} details`}
    >
      <RoomPlaque office={office} />

      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text style={styles.name}>{office.name}</Text>
          {isBoardroom ? (
            <View style={styles.seats}>
              <Ionicons name="people-outline" size={13} color={COLORS.textMuted} />
              <Text style={styles.seatsText}>Up to {office.capacity}</Text>
            </View>
          ) : null}
        </View>

        <StatusPill availability={availability} />

        {office.amenities && office.amenities.length > 0 && (
          <View style={styles.amenities}>
            {office.amenities.map((item) => (
              <AmenityBadge key={item.amenity.id} item={item} size="sm" />
            ))}
          </View>
        )}
      </View>

      {availability.canBook && onBook ? (
        <BrandButton label="Book" size="sm" onPress={onBook} style={styles.bookBtn} />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    ...CARD,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 14,
    flexGrow: 1,
    flexBasis: 340,
  },
  cardHover: { borderColor: COLORS.primary + '55' },
  body: { flex: 1, gap: 5 },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' },
  name: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary },
  seats: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  seatsText: { fontSize: 12.5, color: COLORS.textMuted },
  amenities: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 3 },
  bookBtn: { alignSelf: 'flex-start' },
});
