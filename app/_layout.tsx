import { useEffect } from 'react';
import { Platform } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { FONT_STACK } from '@/lib/constants';
import AlertHost from '@/components/AlertHost';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded] = useFonts({});

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync();
  }, [loaded]);

  // Web: set all text in Calibri (firm house font). Icons keep their own inline font.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const style = document.createElement('style');
    // :not(#_) adds id weight so this beats RN-web's font classes, and also reaches
    // modals (portalled outside #root). Icons keep their inline font-family.
    // ::first-line is the only way to set the font Chrome uses for autofilled values.
    style.textContent = `div:not(#_), input:not(#_), textarea:not(#_), input::placeholder, input:-webkit-autofill::first-line { font-family: ${FONT_STACK}; }`;
    document.head.appendChild(style);
    return () => style.remove();
  }, []);

  if (!loaded) return null;

  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(app)" />
      </Stack>
      {Platform.OS === 'web' && <AlertHost />}
    </>
  );
}
