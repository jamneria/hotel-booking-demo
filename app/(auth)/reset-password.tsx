import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, Platform, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { CARD, COLORS } from '@/lib/constants';
import { showAlert } from '@/lib/alert';
import BrandButton from '@/components/BrandButton';

// The reset email links here with the session in the URL hash (#access_token=…&type=recovery).
// Read it at load, before the router can rewrite the URL.
const initialHash = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.hash : '';

export default function ResetPasswordScreen() {
  const [ready, setReady] = useState(false);
  const [linkError, setLinkError] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const p = new URLSearchParams(initialHash.replace(/^#/, ''));
    const access_token = p.get('access_token');
    const refresh_token = p.get('refresh_token');
    if (p.get('type') === 'recovery' && access_token && refresh_token) {
      supabase.auth.setSession({ access_token, refresh_token }).then(({ error }) => {
        if (error) setLinkError(error.message);
        else setReady(true);
      });
    } else {
      setLinkError(p.get('error_description')?.replace(/\+/g, ' ') || 'This reset link is not valid.');
    }
  }, []);

  async function handleSave() {
    if (password.length < 6) {
      showAlert('Use at least 6 characters for your password');
      return;
    }
    if (password !== confirmPw) {
      showAlert('The two passwords are different');
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) showAlert('Could not change password', error.message);
    else {
      showAlert('Password changed', 'You are now signed in.');
      router.replace('/(app)');
    }
  }

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <View style={styles.wrap}>
        <View style={styles.card}>
          <Text style={styles.title}>Set a new password</Text>
          {linkError ? (
            <Text style={styles.msg}>{linkError.replace(/\.?$/, '.')} Request a new link from the sign-in page.</Text>
          ) : !ready ? (
            <Text style={styles.msg}>Checking your link…</Text>
          ) : (
            <>
              <View style={styles.field}>
                <Text style={styles.label}>New password</Text>
                <TextInput style={styles.input} value={password} onChangeText={setPassword} secureTextEntry
                  autoComplete="new-password" placeholder="At least 6 characters" placeholderTextColor={COLORS.textMuted}
                  accessibilityLabel="New password" />
              </View>
              <View style={styles.field}>
                <Text style={styles.label}>Confirm new password</Text>
                <TextInput style={styles.input} value={confirmPw} onChangeText={setConfirmPw} secureTextEntry
                  autoComplete="new-password" accessibilityLabel="Confirm new password" onSubmitEditing={handleSave} />
              </View>
              <BrandButton label="Save password" onPress={handleSave} loading={loading} />
            </>
          )}
          <Pressable onPress={() => router.replace('/(auth)/login')} accessibilityRole="link" style={styles.back}>
            <Text style={styles.link}>Back to sign in</Text>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.primary },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  wrap: { width: '100%', maxWidth: 380, alignSelf: 'center' },
  card: { ...CARD, borderWidth: 0, padding: 28, gap: 14 },
  title: { fontSize: 20, fontWeight: '700', color: COLORS.primary, textAlign: 'center' },
  msg: { fontSize: 14.5, color: COLORS.textSecondary, textAlign: 'center' },
  field: { gap: 4 },
  label: { fontSize: 13.5, fontWeight: '700', color: COLORS.textSecondary },
  input: {
    fontSize: 15, color: COLORS.textPrimary, backgroundColor: COLORS.entry, borderRadius: 8,
    borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 12, paddingVertical: 10,
  },
  back: { alignSelf: 'center' },
  link: { fontSize: 14, fontWeight: '700', color: COLORS.primary },
});
