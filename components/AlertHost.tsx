import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable, Modal } from 'react-native';
import { AlertButton, setAlertListener, WebAlert } from '@/lib/alert';
import { CARD, COLORS } from '@/lib/constants';
import BrandButton from './BrandButton';

// Web-only in-app dialog, so prompts say "H&F HOTEL" instead of the browser's site address.
export default function AlertHost() {
  const [queue, setQueue] = useState<WebAlert[]>([]);

  useEffect(() => {
    setAlertListener((a) => setQueue((q) => [...q, a]));
    return () => setAlertListener(null);
  }, []);

  const current = queue[0];
  if (!current) return null;

  const buttons: AlertButton[] = current.buttons?.length ? current.buttons : [{ text: 'OK' }];
  const cancel = buttons.find((b) => b.style === 'cancel');

  function press(b?: AlertButton) {
    setQueue((q) => q.slice(1));
    b?.onPress?.();
  }

  // Its own Modal, so it opens above the booking modal too.
  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => cancel && press(cancel)}>
    <View style={styles.overlay}>
      <Pressable style={StyleSheet.absoluteFill} onPress={() => cancel && press(cancel)} accessibilityLabel="Close" />
      <View style={styles.box} accessibilityRole="alert">
        <Text style={styles.brand}>H&F HOTEL</Text>
        <Text style={styles.title}>{current.title}</Text>
        {current.message ? <Text style={styles.message}>{current.message}</Text> : null}
        <View style={styles.buttons}>
          {buttons.map((b) => (
            <BrandButton
              key={b.text}
              label={b.text}
              size="sm"
              variant={b.style === 'cancel' ? 'secondary' : b.style === 'destructive' ? 'danger' : 'primary'}
              onPress={() => press(b)}
            />
          ))}
        </View>
      </View>
    </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(27,36,48,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  box: { ...CARD, width: '100%', maxWidth: 380, padding: 20, gap: 8 },
  brand: { fontSize: 11.5, fontWeight: '700', letterSpacing: 2, color: COLORS.primary },
  title: { fontSize: 17, fontWeight: '700', color: COLORS.textPrimary },
  message: { fontSize: 14, color: COLORS.textSecondary, lineHeight: 20 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8, marginTop: 8 },
});
