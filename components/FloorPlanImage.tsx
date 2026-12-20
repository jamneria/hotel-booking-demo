import React from 'react';
import { View, Image, StyleSheet, Text, useWindowDimensions, Pressable } from 'react-native';
import { Booking, Office } from '@/lib/types';
import { COLORS } from '@/lib/constants';
import { getAvailability } from '@/lib/availability';
import { STATUS_COLOR } from './RoomBits';

// Real aspect ratio of assets/images/floorplan.png (height / width)
const FLOORPLAN_ASPECT = 1480 / 1480;

interface FloorPlanProps {
  offices: Office[];
  bookings: Booking[];
  userId?: string;
  selectedOfficeId?: string | null;
  onSelectOffice: (office: Office) => void;
}

export default function FloorPlanImage({
  offices,
  bookings,
  userId,
  selectedOfficeId,
  onSelectOffice,
}: FloorPlanProps) {
  const { width: screenWidth } = useWindowDimensions();
  const planWidth = Math.min(screenWidth - (screenWidth >= 900 ? 300 : 60), 820);
  const planHeight = planWidth * FLOORPLAN_ASPECT;

  return (
    <View style={styles.container}>
      <View style={[styles.planWrap, { width: planWidth, height: planHeight }]}>
        <Image
          source={require('@/assets/images/floorplan.png')}
          style={{ width: planWidth, height: planHeight }}
          resizeMode="contain"
          accessibilityLabel="9th floor plan"
        />
        {offices.map((office) => {
          const { status } = getAvailability(office.id, bookings, userId);
          const selected = selectedOfficeId === office.id;
          const color = selected ? COLORS.selected : STATUS_COLOR[status];
          return (
            <Pressable
              key={office.id}
              onPress={() => onSelectOffice(office)}
              accessibilityRole="button"
              accessibilityLabel={office.name}
              style={[
                styles.hotspot,
                {
                  left: `${office.x}%`,
                  top: `${office.y}%`,
                  width: `${office.width}%`,
                  height: `${office.height}%`,
                  borderColor: color,
                  backgroundColor: color + '30',
                  borderWidth: selected ? 4 : 2.5,
                },
              ]}
            />
          );
        })}
      </View>

      <View style={styles.legend}>
        <LegendItem color={COLORS.available} label="Free" />
        <LegendItem color={COLORS.booked} label="Booked part or all of the day" />
        <LegendItem color={COLORS.myBooking} label="Your booking" />
      </View>
    </View>
  );
}

function LegendItem({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center' },
  planWrap: {
    position: 'relative',
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  hotspot: { position: 'absolute', borderRadius: 3 },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    columnGap: 16,
    rowGap: 6,
    marginTop: 14,
    paddingHorizontal: 8,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontSize: 12, color: COLORS.textMuted },
});
