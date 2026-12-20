import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable, SafeAreaView, ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { format } from 'date-fns';
import { useOffice } from '@/hooks/useOffices';
import { useOfficeBookings } from '@/hooks/useBookings';
import { useAuth } from '@/hooks/useAuth';
import { CARD, COLORS, LABEL } from '@/lib/constants';
import { getAvailability } from '@/lib/availability';
import { AmenityList } from '@/components/AmenityBadge';
import BookingModal from '@/components/BookingModal';
import BrandButton from '@/components/BrandButton';
import { RoomPlaque, StatusPill, TypeTag } from '@/components/RoomBits';
import DayPicker, { WORK_DAYS } from '@/components/DayPicker';

export default function OfficeDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { office, loading } = useOffice(id);
  const [selectedDate, setSelectedDate] = useState(WORK_DAYS[0]);
  const dateStr = format(selectedDate, 'yyyy-MM-dd');
  const { bookings, refetch } = useOfficeBookings(id, dateStr);
  const [showBooking, setShowBooking] = useState(false);

  if (loading) {
    return (
      <SafeAreaView style={styles.root}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!office) {
    return (
      <SafeAreaView style={styles.root}>
        <View style={styles.center}>
          <Text style={styles.errorText}>This room no longer exists.</Text>
          <BrandButton label="Back to rooms" onPress={() => router.replace('/(app)')} />
        </View>
      </SafeAreaView>
    );
  }

  const availability = getAvailability(office.id, bookings, user?.id);
  const isBoardroom = office.type === 'meeting_room';

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <View style={styles.inner}>
          <View style={styles.headerTop}>
            <Pressable onPress={() => router.back()} style={styles.iconBtn} accessibilityRole="button" accessibilityLabel="Back">
              <Ionicons name="arrow-back" size={18} color={COLORS.primary} />
            </Pressable>
            <BrandButton
              label="Show on map"
              icon="map-outline"
              size="sm"
              variant="secondary"
              onPress={() =>
                router.push({ pathname: '/(app)/floor-plan/[floorId]', params: { floorId: office.floor_id, date: dateStr } })
              }
            />
          </View>
          <View style={styles.headerMain}>
            <RoomPlaque office={office} size={58} />
            <View style={styles.headerText}>
              <TypeTag office={office} />
              <Text style={styles.headerTitle}>{office.name}</Text>
              <Text style={styles.headerSub}>
                {isBoardroom ? `Seats up to ${office.capacity}` : office.type === 'laptop' ? 'Collect from Reception' : 'For one person'}, {office.floor?.name ?? '9th Floor'}
              </Text>
            </View>
          </View>
        </View>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={[styles.inner, styles.content]}>
        {office.description ? <Text style={styles.description}>{office.description}</Text> : null}

        {office.amenities && office.amenities.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Equipment in the room</Text>
            <AmenityList amenities={office.amenities} />
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Availability</Text>
          <DayPicker value={selectedDate} onChange={setSelectedDate} />
          <StatusPill availability={availability} />
          {availability.ranges.length > 0 ? (
            <Text style={styles.ranges}>Booked {availability.ranges.join(', ')}</Text>
          ) : null}
        </View>
      </ScrollView>

      {availability.canBook && (
        <View style={styles.footer}>
          <View style={styles.inner}>
            <BrandButton label={`Book ${office.name}`} icon="calendar-outline" onPress={() => setShowBooking(true)} />
          </View>
        </View>
      )}

      <BookingModal
        office={office}
        visible={showBooking}
        date={dateStr}
        onClose={() => setShowBooking(false)}
        onSuccess={refetch}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 16 },
  errorText: { fontSize: 17, color: COLORS.textSecondary },
  inner: { width: '100%', maxWidth: 820, alignSelf: 'center', paddingHorizontal: 22 },
  header: { paddingTop: 22, paddingBottom: 6 },
  headerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  iconBtn: {
    width: 34, height: 34, borderRadius: 17, backgroundColor: COLORS.primaryTint,
    alignItems: 'center', justifyContent: 'center',
  },
  headerMain: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  headerText: { flex: 1, gap: 3 },
  headerTitle: { fontSize: 26, fontWeight: '700', color: COLORS.textPrimary, lineHeight: 30 },
  headerSub: { fontSize: 13, color: COLORS.textMuted },
  scroll: { flex: 1 },
  content: { paddingTop: 12, paddingBottom: 32, gap: 12 },
  description: { fontSize: 14, color: COLORS.textSecondary, lineHeight: 20, maxWidth: 620 },
  section: { ...CARD, padding: 16, gap: 10 },
  sectionTitle: { ...LABEL },
  ranges: { fontSize: 12.5, color: COLORS.textMuted },
  footer: {
    paddingVertical: 12, paddingBottom: 18,
    backgroundColor: COLORS.card, borderTopWidth: 1, borderTopColor: COLORS.border,
  },
});
