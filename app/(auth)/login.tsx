import React, { useState } from 'react';
import {
  View, Text, TextInput, Pressable, StyleSheet, Image, KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/hooks/useAuth';
import { DEMO_ACCOUNTS, supabase } from '@/lib/supabase';
import { ALLOWED_EMAIL_DOMAIN, CARD, COLORS } from '@/lib/constants';
import { showAlert } from '@/lib/alert';
import BrandButton from '@/components/BrandButton';
import Credit from '@/components/Credit';

export default function LoginScreen() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleLogin() {
    if (!email || !password) {
      showAlert('Enter your email and password');
      return;
    }
    setLoading(true);
    const { error } = await signIn(email.trim().toLowerCase(), password);
    setLoading(false);
    if (error) showAlert('Sign in failed', error.message);
    else router.replace('/(app)');
  }

  // Demo only: one click signs in as a sample account (any password works).
  async function signInAs(addr: string) {
    setLoading(true);
    const { error } = await signIn(addr, 'demo');
    setLoading(false);
    if (error) showAlert('Sign in failed', error.message);
    else router.replace('/(app)');
  }

  async function handleForgot() {
    const addr = email.trim().toLowerCase();
    if (!addr) {
      showAlert('Enter your work email first', 'Then press "Forgot password?" again.');
      return;
    }
    const origin = Platform.OS === 'web' ? window.location.origin : 'https://hotel.harbourfinch.example';
    const { error } = await supabase.auth.resetPasswordForEmail(addr, { redirectTo: `${origin}/reset-password` });
    if (error) showAlert('Could not send reset email', error.message);
    else showAlert('Check your email', `If ${addr} has an account, a link to set a new password is on its way.`);
  }

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.wrap}>
          <View style={styles.card}>
            <View style={styles.brand}>
              <Image
                source={require('@/assets/images/hf-logo.png')}
                style={styles.logo}
                resizeMode="contain"
                accessibilityLabel="Harbour & Finch"
              />
              <Text style={styles.brandName}>Hotel</Text>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Work email</Text>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder={`you@${ALLOWED_EMAIL_DOMAIN}`}
                placeholderTextColor={COLORS.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                accessibilityLabel="Work email"
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Password</Text>
              <View style={styles.pwRow}>
                <TextInput
                  style={[styles.input, styles.pwInput]}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPw}
                  autoComplete="password"
                  accessibilityLabel="Password"
                  onSubmitEditing={handleLogin}
                />
                <Pressable
                  onPress={() => setShowPw(!showPw)}
                  style={styles.eye}
                  accessibilityRole="button"
                  accessibilityLabel={showPw ? 'Hide password' : 'Show password'}
                >
                  <Ionicons name={showPw ? 'eye-off-outline' : 'eye-outline'} size={18} color={COLORS.textMuted} />
                </Pressable>
              </View>
              <Pressable onPress={handleForgot} accessibilityRole="link" style={styles.forgot}>
                <Text style={styles.forgotText}>Forgot password?</Text>
              </Pressable>
            </View>

            <BrandButton label="Sign in" onPress={handleLogin} loading={loading} style={styles.submit} />

            <View style={styles.footer}>
              <Text style={styles.footerText}>First time here?</Text>
              <Pressable onPress={() => router.push('/(auth)/register')} accessibilityRole="link">
                <Text style={styles.link}>Create an account</Text>
              </Pressable>
            </View>

            <View style={styles.demo}>
              <Text style={styles.demoTitle}>Demo: sign in as</Text>
              {DEMO_ACCOUNTS.map((a) => (
                <Pressable key={a.email} onPress={() => signInAs(a.email)} accessibilityRole="button" style={styles.demoBtn}>
                  <Text style={styles.demoName}>{a.name}</Text>
                  <Text style={styles.demoRole}>{a.role === 'admin' ? 'admin: also sees the Calendar' : 'staff'}</Text>
                </Pressable>
              ))}
              <Text style={styles.demoNote}>Made-up firm and people. Nothing is saved; reloading starts over.</Text>
            </View>
            <Credit />
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.primary },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  wrap: { width: '100%', maxWidth: 380, alignSelf: 'center' },
  card: { ...CARD, borderWidth: 0, padding: 28, gap: 14, shadowOpacity: 0.2, shadowRadius: 24, shadowOffset: { width: 0, height: 8 } },
  brand: { alignItems: 'center', marginBottom: 10 },
  logo: { width: 150, height: 46 },
  brandName: { fontSize: 22, fontWeight: '400', textTransform: 'uppercase', color: COLORS.primary, letterSpacing: 6, marginTop: 6, marginLeft: 6 },
  field: { gap: 4 },
  label: { fontSize: 13.5, fontWeight: '700', color: COLORS.textSecondary },
  input: {
    fontSize: 15, color: COLORS.textPrimary,
    backgroundColor: COLORS.entry, borderRadius: 8,
    borderWidth: 1, borderColor: COLORS.border,
    paddingHorizontal: 12, paddingVertical: 10,
  },
  pwRow: { flexDirection: 'row', alignItems: 'center' },
  pwInput: { flex: 1, paddingRight: 44 },
  eye: { position: 'absolute', right: 6, padding: 6 },
  forgot: { alignSelf: 'flex-end', marginTop: 2 },
  forgotText: { fontSize: 13, color: COLORS.primary },
  submit: { marginTop: 4 },
  footer: { flexDirection: 'row', justifyContent: 'center', gap: 5, marginTop: 2 },
  footerText: { fontSize: 14, color: COLORS.textMuted },
  link: { fontSize: 14, fontWeight: '700', color: COLORS.primary },
  demo: { borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 14, gap: 8 },
  demoTitle: { fontSize: 12, fontWeight: '700', letterSpacing: 0.7, textTransform: 'uppercase', color: COLORS.textMuted },
  demoBtn: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: COLORS.primaryTint, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 9 },
  demoName: { fontSize: 14, fontWeight: '700', color: COLORS.primary },
  demoRole: { fontSize: 12.5, color: COLORS.textSecondary },
  demoNote: { fontSize: 12, color: COLORS.textMuted, textAlign: 'center' },
});
