import React from 'react';
import { View, Text, Image, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useAuth } from '@/hooks/useAuth';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { COLORS, LABEL } from '@/lib/constants';
import Credit from './Credit';

const ITEMS = [
  { route: 'index', label: 'Rooms', icon: 'business-outline' },
  { route: 'bookings', label: 'My bookings', icon: 'calendar-outline' },
  { route: 'admin', label: 'Calendar', icon: 'calendar-number-outline', adminOnly: true },
  { route: 'profile', label: 'Profile', icon: 'person-outline' },
];

/**
 * Navigation: a firm-blue sidebar on wide screens (like the Team Task Planner),
 * a plain bottom bar on phones. Room details and the map count as "Rooms".
 */
export default function NavBar({ state, navigation, wide }: BottomTabBarProps & { wide: boolean }) {
  const { profile, user } = useAuth();
  const isAdmin = useIsAdmin();
  const items = ITEMS.filter((i) => !i.adminOnly || isAdmin);
  const current = state.routes[state.index].name;
  const activeRoute = items.some((i) => i.route === current) ? current : 'index';
  const go = (route: string) => navigation.navigate(route as never);

  if (!wide) {
    return (
      <View style={styles.bottom}>
        {items.map((item) => {
          const active = item.route === activeRoute;
          const color = active ? COLORS.primary : COLORS.textMuted;
          return (
            <Pressable
              key={item.route}
              onPress={() => go(item.route)}
              style={styles.bottomItem}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
            >
              <Ionicons name={item.icon as any} size={21} color={color} />
              <Text style={[styles.bottomLabel, { color }]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>
    );
  }

  const name = profile?.full_name ?? user?.email ?? '';
  const initials = name.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase();

  return (
    <View style={styles.side}>
      <View style={styles.brand}>
        <View style={styles.logoTile}>
          <Image source={require('@/assets/images/hf-logo.png')} style={styles.logo} resizeMode="contain" accessibilityLabel="Harbour & Finch" />
        </View>
        <Text style={styles.brandText}>Hotel</Text>
      </View>

      <Text style={styles.section}>Booking</Text>
      {items.map((item) => {
        const active = item.route === activeRoute;
        return (
          <Pressable
            key={item.route}
            onPress={() => go(item.route)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={(s) => [
              styles.sideItem,
              (s as any).hovered && !active && styles.sideItemHover,
              active && styles.sideItemActive,
            ]}
          >
            <Ionicons name={item.icon as any} size={17} color={active ? COLORS.primary : '#FFF'} />
            <Text style={[styles.sideLabel, active && styles.sideLabelActive]}>{item.label}</Text>
          </Pressable>
        );
      })}

      <View style={styles.spacer} />
      {name ? (
        <View style={styles.user}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <Text style={styles.userName} numberOfLines={1}>{name}</Text>
        </View>
      ) : null}
      <Credit color="rgba(255,255,255,0.75)" style={{ marginTop: 12, textAlign: 'left' }} />
    </View>
  );
}

const styles = StyleSheet.create({
  bottom: {
    flexDirection: 'row', backgroundColor: COLORS.card,
    borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 6, paddingBottom: 8,
  },
  bottomItem: { flex: 1, alignItems: 'center', gap: 2 },
  bottomLabel: { fontSize: 11.5, fontWeight: '700' },
  side: {
    width: 220, backgroundColor: COLORS.primary,
    margin: 12, marginRight: 0, borderRadius: 14, padding: 14,
  },
  brand: { alignItems: 'flex-start', gap: 6, marginBottom: 22 },
  logoTile: { backgroundColor: '#FFF', borderRadius: 10, paddingVertical: 8, paddingHorizontal: 12 },
  logo: { width: 92, height: 28 },
  brandText: { color: '#FFF', fontSize: 20, fontWeight: '700', letterSpacing: 0.3 },
  section: { ...LABEL, color: 'rgba(255,255,255,0.7)', marginBottom: 6, marginLeft: 4 },
  sideItem: {
    flexDirection: 'row', alignItems: 'center', gap: 9,
    paddingVertical: 9, paddingHorizontal: 10, borderRadius: 10, marginBottom: 2,
  },
  sideItemHover: { backgroundColor: 'rgba(255,255,255,0.12)' },
  sideItemActive: { backgroundColor: COLORS.entry },
  sideLabel: { color: '#FFF', fontSize: 14, fontWeight: '600' },
  sideLabelActive: { color: COLORS.primary, fontWeight: '700' },
  spacer: { flex: 1 },
  user: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  avatar: {
    width: 32, height: 32, borderRadius: 16, backgroundColor: COLORS.entry,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { color: COLORS.primary, fontSize: 12.5, fontWeight: '700' },
  userName: { flex: 1, color: '#FFF', fontSize: 13.5, fontWeight: '700' },
});
