import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { OfficAmenityJoin } from '@/lib/types';
import { AMENITY_CATEGORY_ICONS, COLORS } from '@/lib/constants';

interface AmenityBadgeProps {
  item: OfficAmenityJoin;
  size?: 'sm' | 'md';
}

export default function AmenityBadge({ item, size = 'md' }: AmenityBadgeProps) {
  const { amenity, quantity } = item;
  const iconName = (amenity.icon || AMENITY_CATEGORY_ICONS[amenity.category]) as any;
  const isSmall = size === 'sm';

  return (
    <View style={[styles.badge, isSmall && styles.badgeSm]}>
      <Ionicons name={iconName} size={isSmall ? 12 : 14} color={COLORS.primary} />
      <Text style={[styles.label, isSmall && styles.labelSm]}>
        {quantity > 1 ? `${quantity} × ` : ''}{amenity.name}
      </Text>
    </View>
  );
}

/** Full equipment list, one item per row (used on the room details screen). */
export function AmenityList({ amenities }: { amenities: OfficAmenityJoin[] }) {
  if (!amenities || amenities.length === 0) return null;
  return (
    <View style={styles.list}>
      {amenities.map(({ amenity, quantity }) => (
        <View key={amenity.id} style={styles.row}>
          <View style={styles.rowIcon}>
            <Ionicons
              name={(amenity.icon || AMENITY_CATEGORY_ICONS[amenity.category]) as any}
              size={16}
              color={COLORS.primary}
            />
          </View>
          <Text style={styles.rowText}>{amenity.name}</Text>
          {quantity > 1 ? <Text style={styles.rowQty}>× {quantity}</Text> : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: COLORS.primaryTint,
  },
  badgeSm: { paddingHorizontal: 6, paddingVertical: 2 },
  label: { fontSize: 13, color: COLORS.textPrimary },
  labelSm: { fontSize: 12 },
  list: { gap: 0 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7,
    borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  rowIcon: {
    width: 30, height: 30, borderRadius: 8,
    backgroundColor: COLORS.primaryTint,
    alignItems: 'center', justifyContent: 'center',
  },
  rowText: { flex: 1, fontSize: 14, color: COLORS.textPrimary },
  rowQty: { fontSize: 13, color: COLORS.textSecondary, fontWeight: '700' },
});
