import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, SafeAreaView } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { format } from 'date-fns';
import { useOffices } from '@/hooks/useOffices';
import { useFloorBookings } from '@/hooks/useBookings';
import { useAuth } from '@/hooks/useAuth';
import FloorPlanImage from '@/components/FloorPlanImage';
import BookingModal from '@/components/BookingModal';
import BrandButton from '@/components/BrandButton';
import { RoomPlaque, StatusPill, TypeTag } from '@/components/RoomBits';
import { CARD, COLORS } from '@/lib/constants';
import { getAvailability } from '@/lib/availability';
import { Office } from '@/lib/types';

export default function FloorPlanScreen() {
  const { floorId, date } = useLocalSearchParams<{ floorId: string; date: string }>();
  const dateStr = date ?? format(new Date(), 'yyyy-MM-dd');
  const { user } = useAuth();
  const { offices, loading } = useOffices(floorId);
  const { bookings, refetch } = useFloorBookings(floorId, dateStr);
  const [selectedOffice, setSelectedOffice] = useState<Office | null>(null);
  const [bookingTarget, setBookingTarget] = useState<Office | null>(null);

  const availability = selectedOffice ? getAvailability(selectedOffice.id, bookings, user?.id) : null;

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backBtn} accessibilityRole="button" accessibilityLabel="Back">
            <Ionicons name="arrow-back" size={18} color={COLORS.primary} />
          </Pressable>
          <View style={styles.headerText}>
            <Text style={styles.headerTitle}>H&F Office Map</Text>
            <Text style={styles.headerSub}>{format(new Date(dateStr + 'T12:00:00'), 'EEEE d MMMM yyyy')}</Text>
          </View>
        </View>

        {/* Selected room, shown above the map so it stays in view */}
        {selectedOffice && availability ? (
          <View style={styles.detailCard}>
            <RoomPlaque office={selectedOffice} size={44} />
            <View style={styles.detailBody}>
              <Text style={styles.detailName}>{selectedOffice.name}</Text>
              <TypeTag office={selectedOffice} />
              <StatusPill availability={availability} />
            </View>
            <View style={styles.detailActions}>
              {availability.canBook ? (
                <BrandButton label="Book" size="sm" onPress={() => setBookingTarget(selectedOffice)} />
              ) : null}
              <BrandButton
                label="Details"
                size="sm"
                variant="secondary"
                onPress={() => router.push(`/(app)/office/${selectedOffice.id}`)}
              />
            </View>
          </View>
        ) : (
          <View style={styles.hint}>
            <Ionicons name="hand-left-outline" size={16} color={COLORS.textMuted} />
            <Text style={styles.hintText}>Tap an outlined room to see it and book it.</Text>
          </View>
        )}

        <View style={styles.planCard}>
          {loading ? (
            <View style={styles.loadingBox}>
              <Text style={styles.loadingText}>Loading floor plan…</Text>
            </View>
          ) : (
            <FloorPlanImage
              offices={offices}
              bookings={bookings}
              userId={user?.id}
              selectedOfficeId={selectedOffice?.id}
              onSelectOffice={(office) =>
                setSelectedOffice((prev) => (prev?.id === office.id ? null : office))
              }
            />
          )}
        </View>
      </ScrollView>

      <BookingModal
        office={bookingTarget}
        visible={!!bookingTarget}
        date={dateStr}
        onClose={() => setBookingTarget(null)}
        onSuccess={() => { refetch(); setSelectedOffice(null); }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 },
  backBtn: {
    width: 34, height: 34, borderRadius: 17, backgroundColor: COLORS.primaryTint,
    alignItems: 'center', justifyContent: 'center',
  },
  headerText: { flex: 1 },
  headerTitle: { fontSize: 22, fontWeight: '700', color: COLORS.textPrimary },
  headerSub: { fontSize: 13, color: COLORS.textMuted },
  content: { padding: 22, gap: 12, paddingBottom: 40, width: '100%', maxWidth: 900, alignSelf: 'center' },
  planCard: { ...CARD, padding: 4, paddingVertical: 16 },
  loadingBox: { height: 200, alignItems: 'center', justifyContent: 'center' },
  loadingText: { color: COLORS.textMuted, fontSize: 13 },
  detailCard: {
    ...CARD, padding: 12,
    flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap',
    borderWidth: 1.5, borderColor: COLORS.selected,
  },
  detailBody: { flex: 1, minWidth: 160, gap: 4 },
  detailName: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary },
  detailActions: { flexDirection: 'row', gap: 8 },
  hint: { ...CARD, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12 },
  hintText: { fontSize: 13, color: COLORS.textMuted },
});
