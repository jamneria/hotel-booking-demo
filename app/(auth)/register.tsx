import React, { useState } from 'react';
import {
  View, Text, TextInput, Pressable, StyleSheet, Image, KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/hooks/useAuth';
import { CARD, COLORS, ALLOWED_EMAIL_DOMAIN, isAllowedEmail } from '@/lib/constants';
import { showAlert } from '@/lib/alert';
import BrandButton from '@/components/BrandButton';

export default function RegisterScreen() {
  const { signUp } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleRegister() {
    if (!fullName || !email || !password) {
      showAlert('Fill in every field');
      return;
    }
    if (!isAllowedEmail(email)) {
      showAlert('Work email required', `Register with your @${ALLOWED_EMAIL_DOMAIN} work email.`);
      return;
    }
    if (password !== confirmPw) {
      showAlert('The two passwords are different');
      return;
    }
    if (password.length < 6) {
      showAlert('Use at least 6 characters for your password');
      return;
    }
    setLoading(true);
    const { error } = await signUp(email.trim().toLowerCase(), password, fullName.trim());
    setLoading(false);
    if (error) {
      // The database rejects non-firm emails with a generic "Database error saving new user"
      const msg = /database error/i.test(error.message)
        ? `Only @${ALLOWED_EMAIL_DOMAIN} email addresses can register.`
        : error.message;
      showAlert('Account not created', msg);
    } else {
      showAlert('Account created', 'You can now sign in.');
      router.replace('/(auth)/login');
    }
  }

  const field = (
    label: string, value: string, onChange: (v: string) => void,
    opts: Partial<React.ComponentProps<typeof TextInput>> = {},
  ) => (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChange}
        placeholderTextColor={COLORS.textMuted}
        accessibilityLabel={label}
        {...opts}
      />
    </View>
  );

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.wrap}>
          <View style={styles.card}>
            <View style={styles.brand}>
              <Image source={require('@/assets/images/hf-logo.png')} style={styles.logo} resizeMode="contain" accessibilityLabel="Harbour & Finch" />
              <Text style={styles.brandName}>Hotel</Text>
            </View>
            <Text style={styles.heading}>Create your account</Text>
            <Text style={styles.sub}>For Harbour & Finch staff with a firm email (@{ALLOWED_EMAIL_DOMAIN}).</Text>
            {field('Full name', fullName, setFullName, { autoComplete: 'name' })}
            {field('Work email', email, setEmail, {
              placeholder: `you@${ALLOWED_EMAIL_DOMAIN}`, keyboardType: 'email-address',
              autoCapitalize: 'none', autoComplete: 'email',
            })}
            {field('Password', password, setPassword, { secureTextEntry: !showPw, placeholder: 'At least 6 characters' })}
            {field('Confirm password', confirmPw, setConfirmPw, { secureTextEntry: !showPw })}

            <Pressable onPress={() => setShowPw(!showPw)} style={styles.showPw} accessibilityRole="button">
              <Ionicons name={showPw ? 'eye-off-outline' : 'eye-outline'} size={16} color={COLORS.textMuted} />
              <Text style={styles.showPwText}>{showPw ? 'Hide passwords' : 'Show passwords'}</Text>
            </Pressable>

            <BrandButton label="Create account" onPress={handleRegister} loading={loading} />

            <View style={styles.footer}>
              <Text style={styles.footerText}>Already registered?</Text>
              <Pressable onPress={() => router.back()} accessibilityRole="link">
                <Text style={styles.link}>Sign in</Text>
              </Pressable>
            </View>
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
  card: { ...CARD, borderWidth: 0, padding: 28, gap: 12, shadowOpacity: 0.2, shadowRadius: 24, shadowOffset: { width: 0, height: 8 } },
  brand: { alignItems: 'center', marginBottom: 6 },
  logo: { width: 120, height: 37 },
  brandName: { fontSize: 18, fontWeight: '400', textTransform: 'uppercase', color: COLORS.primary, letterSpacing: 5, marginTop: 4, marginLeft: 5 },
  heading: { fontSize: 19, fontWeight: '700', color: COLORS.textPrimary },
  sub: { fontSize: 14, color: COLORS.textMuted, marginTop: -8 },
  field: { gap: 4 },
  label: { fontSize: 13.5, fontWeight: '700', color: COLORS.textSecondary },
  input: {
    fontSize: 15, color: COLORS.textPrimary,
    backgroundColor: COLORS.entry, borderRadius: 8,
    borderWidth: 1, borderColor: COLORS.border,
    paddingHorizontal: 12, paddingVertical: 10,
  },
  showPw: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  showPwText: { fontSize: 14, color: COLORS.textMuted },
  footer: { flexDirection: 'row', justifyContent: 'center', gap: 5 },
  footerText: { fontSize: 14, color: COLORS.textMuted },
  link: { fontSize: 14, fontWeight: '700', color: COLORS.primary },
});
