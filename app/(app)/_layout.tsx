import { Redirect, Tabs } from 'expo-router';
import { useWindowDimensions } from 'react-native';
import { COLORS } from '@/lib/constants';
import NavBar from '@/components/NavBar';
import { useAuth } from '@/hooks/useAuth';

// Sidebar at this width and above, bottom tabs below
const WIDE = 900;

export default function AppLayout() {
  const wide = useWindowDimensions().width >= WIDE;
  const { session, loading } = useAuth();
  // Demo: the sign-in is not kept across a reload, so a page link opened directly goes to sign-in first.
  if (!loading && !session) return <Redirect href="/(auth)/login" />;
  return (
    <Tabs
      tabBar={(props) => <NavBar {...props} wide={wide} />}
      screenOptions={{
        headerShown: false,
        tabBarPosition: wide ? 'left' : 'bottom',
        sceneStyle: { backgroundColor: COLORS.background },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Rooms' }} />
      <Tabs.Screen name="floor-plan/[floorId]" options={{ title: 'H&F Office Map', href: null }} />
      <Tabs.Screen name="office/[id]" options={{ title: 'Room', href: null }} />
      <Tabs.Screen name="bookings" options={{ title: 'My bookings' }} />
      <Tabs.Screen name="admin" options={{ title: 'Calendar' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}
