import React, { useState, useMemo } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable, RefreshControl, SafeAreaView,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { format } from 'date-fns';
import { useAuth } from '@/hooks/useAuth';
import { useFloors, useOffices } from '@/hooks/useOffices';
import { useFloorBookings } from '@/hooks/useBookings';
import { COLORS, LABEL, OFFICE_TYPE_COLORS, OFFICE_TYPE_FILLS, OFFICE_TYPE_ICONS } from '@/lib/constants';
import { getAvailability } from '@/lib/availability';
import OfficeCard from '@/components/OfficeCard';
import BookingModal from '@/components/BookingModal';
import BrandButton from '@/components/BrandButton';
import DayPicker, { WORK_DAYS } from '@/components/DayPicker';
import { Office, OfficeType } from '@/lib/types';

const GAP = 12;
const MIN_CARD = 300;

const SECTIONS: { type: OfficeType; label: string; one: string; many: string }[] = [
  { type: 'office', label: 'Hotel offices', one: 'hotel office', many: 'hotel offices' },
  { type: 'meeting_room', label: 'Boardrooms', one: 'boardroom', many: 'boardrooms' },
  { type: 'laptop', label: 'Laptops', one: 'laptop', many: 'laptops' },
];

export default function HomeScreen() {
  const { profile, user } = useAuth();
  const { floors } = useFloors();
  const [selectedFloorIdx, setSelectedFloorIdx] = useState(0);
  const [selectedDate, setSelectedDate] = useState(WORK_DAYS[0]);
  const [section, setSection] = useState<OfficeType>('office');
  const [bookingTarget, setBookingTarget] = useState<Office | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const selectedFloor = floors[selectedFloorIdx];
  const { offices, loading: officesLoading } = useOffices(selectedFloor?.id);
  const dateStr = format(selectedDate, 'yyyy-MM-dd');
  const { bookings, refetch } = useFloorBookings(selectedFloor?.id ?? '', dateStr);

  async function onRefresh() {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }

  // Boardrooms smallest first (Birch, Maple, Cedar); hotel offices keep name order.
  const shown = useMemo(() => {
    const list = offices.filter((o) => o.type === section);
    return section === 'meeting_room' ? [...list].sort((a, b) => a.capacity - b.capacity) : list;
  }, [offices, section]);
  // Equal-width columns: cards no longer stretch to fill a half-empty last row.
  const [gridWidth, setGridWidth] = useState(0);
  const cols = Math.max(1, Math.floor((gridWidth + GAP) / (MIN_CARD + GAP)));
  const cardWidth = gridWidth ? (gridWidth - GAP * (cols - 1)) / cols : undefined;
  const countOf = (type: OfficeType) => offices.filter((o) => o.type === type).length;
  const freeCount = shown.filter((o) => getAvailability(o.id, bookings, user?.id).status === 'free').length;
  const current = SECTIONS.find((s) => s.type === section)!;

  const greeting = useMemo(() => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  }, []);
  const firstName = profile?.full_name?.split(' ')[0];

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.page}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />}
      >
        <View style={styles.header}>
          <Text style={styles.greeting}>
            {greeting}{firstName ? ', ' : ''}
            {firstName ? <Text style={styles.greetingName}>{firstName}</Text> : null}
          </Text>
          <Text style={styles.sub}>Book a hotel office, a boardroom or a laptop on the 9th floor.</Text>
        </View>

        <View style={styles.toolbar}>
          <View style={styles.group}>
            <Text style={styles.label}>Day</Text>
            <DayPicker value={selectedDate} onChange={setSelectedDate} />
          </View>

          {floors.length > 1 && (
            <View style={styles.group}>
              <Text style={styles.label}>Floor</Text>
              <View style={styles.pills}>
                {floors.map((floor, idx) => (
                  <Pressable
                    key={floor.id}
                    style={[styles.pill, idx === selectedFloorIdx && styles.pillSelected]}
                    onPress={() => setSelectedFloorIdx(idx)}
                    accessibilityRole="button"
                  >
                    <Text style={[styles.pillText, idx === selectedFloorIdx && styles.pillTextSelected]}>{floor.name}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}
        </View>

        <View style={styles.switchRow}>
          <View style={styles.switch} accessibilityRole="tablist">
            {SECTIONS.map((s) => {
              const active = s.type === section;
              return (
                <Pressable
                  key={s.type}
                  onPress={() => setSection(s.type)}
                  style={[styles.switchBtn, active && { backgroundColor: OFFICE_TYPE_FILLS[s.type] }]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                >
                  <Ionicons
                    name={OFFICE_TYPE_ICONS[s.type] as any}
                    size={15}
                    color={active ? OFFICE_TYPE_COLORS[s.type] : COLORS.textMuted}
                  />
                  <Text style={[styles.switchText, active && { color: OFFICE_TYPE_COLORS[s.type] }]}>{s.label}</Text>
                  <Text style={[styles.switchCount, active && { color: OFFICE_TYPE_COLORS[s.type] }]}>{countOf(s.type)}</Text>
                </Pressable>
              );
            })}
          </View>
          <BrandButton
            label="Office map"
            icon="map-outline"
            size="sm"
            variant="secondary"
            onPress={() =>
              selectedFloor &&
              router.push({ pathname: '/(app)/floor-plan/[floorId]', params: { floorId: selectedFloor.id, date: dateStr } })
            }
          />
        </View>

        <Text style={styles.summary}>
          {officesLoading
            ? 'Loading rooms…'
            : `${freeCount} of ${shown.length} ${shown.length === 1 ? current.one : current.many} free all day on ${format(selectedDate, 'EEEE d MMMM')}`}
        </Text>

        {!officesLoading && shown.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="business-outline" size={34} color={COLORS.textMuted} />
            <Text style={styles.emptyText}>No {current.many} on this floor.</Text>
          </View>
        ) : (
          <View style={styles.grid} onLayout={(e) => setGridWidth(e.nativeEvent.layout.width)}>
            {shown.map((office) => (
              <OfficeCard
                key={office.id}
                style={cardWidth ? { width: cardWidth, flexGrow: 0, flexBasis: 'auto' } : undefined}
                office={office}
                bookings={bookings}
                userId={user?.id}
                onBook={() => setBookingTarget(office)}
              />
            ))}
          </View>
        )}
      </ScrollView>

      <BookingModal
        office={bookingTarget}
        visible={!!bookingTarget}
        date={dateStr}
        onClose={() => setBookingTarget(null)}
        onSuccess={refetch}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  scroll: { flex: 1 },
  page: { width: '100%', maxWidth: 1080, alignSelf: 'center', padding: 22, paddingBottom: 40 },
  header: { marginBottom: 16 },
  greeting: { fontSize: 26, fontWeight: '400', color: COLORS.textPrimary },
  greetingName: { fontWeight: '700', color: COLORS.primary },
  sub: { fontSize: 13.5, color: COLORS.textMuted, marginTop: 2 },
  toolbar: { flexDirection: 'row', flexWrap: 'wrap', gap: 18, marginBottom: 16 },
  group: { gap: 6, flexShrink: 1 }, // shrink so the day buttons wrap on phones instead of running off-screen
  label: { ...LABEL },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: {
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 17,
    backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border,
  },
  pillSelected: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  pillText: { fontSize: 13, color: COLORS.textSecondary, fontWeight: '600' },
  pillTextSelected: { color: '#FFF' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10, flexWrap: 'wrap' },
  switch: {
    flexDirection: 'row', padding: 3, gap: 3,
    backgroundColor: COLORS.card, borderRadius: 10, borderWidth: 1, borderColor: COLORS.border,
  },
  switchBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingVertical: 6, paddingHorizontal: 14, borderRadius: 8,
  },
  switchText: { fontSize: 13.5, fontWeight: '700', color: COLORS.textMuted },
  switchCount: { fontSize: 12.5, color: COLORS.textMuted, fontVariant: ['tabular-nums'] },
  summary: { fontSize: 12.5, color: COLORS.textMuted, marginBottom: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  emptyState: { alignItems: 'center', paddingVertical: 48, gap: 8 },
  emptyText: { fontSize: 14, color: COLORS.textMuted },
});
