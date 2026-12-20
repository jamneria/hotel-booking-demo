import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, SafeAreaView, TextInput } from 'react-native';
import { useAuth } from '@/hooks/useAuth';
import { useMyBookings } from '@/hooks/useBookings';
import { CARD, COLORS, LABEL } from '@/lib/constants';
import { showAlert } from '@/lib/alert';
import BrandButton from '@/components/BrandButton';
import Credit from '@/components/Credit';

export default function ProfileScreen() {
  const { profile, signOut, updateProfile, user } = useAuth();
  const { bookings } = useMyBookings();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(profile?.full_name ?? '');
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    setSaving(true);
    const { error } = await updateProfile({ full_name: name.trim() });
    setSaving(false);
    if (error) showAlert('Name not saved', error.message);
    else setEditing(false);
  }

  function handleSignOut() {
    showAlert('Sign out', 'Sign out of H&F Hotel?', [
      { text: 'Stay signed in', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: signOut },
    ]);
  }

  const initials = (profile?.full_name ?? user?.email ?? 'J')
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView>
        <View style={styles.band}>
          <View style={[styles.inner, styles.bandRow]}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials}</Text>
            </View>
            <View style={styles.bandText}>
              <Text style={styles.name}>{profile?.full_name ?? 'Add your name'}</Text>
              <Text style={styles.email}>{profile?.email ?? user?.email}</Text>
            </View>
          </View>
        </View>

        <View style={[styles.inner, styles.content]}>
          <Text style={styles.upcoming}>
            {bookings.length === 0
              ? 'You have no upcoming bookings.'
              : `You have ${bookings.length} upcoming booking${bookings.length === 1 ? '' : 's'}.`}
          </Text>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Your name</Text>
            <Text style={styles.help}>Shown to colleagues on bookings.</Text>
            {editing ? (
              <>
                <TextInput
                  style={styles.input}
                  value={name}
                  onChangeText={setName}
                  autoFocus
                  placeholder="First and last name"
                  placeholderTextColor={COLORS.textMuted}
                  accessibilityLabel="Your name"
                />
                <View style={styles.row}>
                  <BrandButton label="Save name" size="sm" onPress={handleSave} loading={saving} />
                  <BrandButton label="Cancel" size="sm" variant="secondary" onPress={() => setEditing(false)} />
                </View>
              </>
            ) : (
              <View style={styles.row}>
                <Text style={styles.value}>{profile?.full_name ?? 'Not set'}</Text>
                <BrandButton
                  label="Change"
                  size="sm"
                  variant="secondary"
                  onPress={() => { setName(profile?.full_name ?? ''); setEditing(true); }}
                />
              </View>
            )}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Email</Text>
            <Text style={styles.value}>{profile?.email ?? user?.email ?? 'Not set'}</Text>
          </View>

          <BrandButton label="Sign out" icon="log-out-outline" variant="danger" onPress={handleSignOut} />
          <Text style={styles.version}>H&F Hotel 1.1</Text>
          <Credit />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  inner: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 22 },
  band: { paddingTop: 26, paddingBottom: 4 },
  bandRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: {
    width: 54, height: 54, borderRadius: 27, backgroundColor: COLORS.entry,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { fontSize: 19, fontWeight: '700', color: COLORS.primary },
  bandText: { flex: 1 },
  name: { fontSize: 22, fontWeight: '700', color: COLORS.textPrimary },
  email: { fontSize: 13, color: COLORS.textMuted },
  content: { paddingTop: 14, paddingBottom: 40, gap: 12 },
  upcoming: { fontSize: 13, color: COLORS.textMuted },
  section: { ...CARD, padding: 16, gap: 8 },
  sectionTitle: { ...LABEL },
  help: { fontSize: 12.5, color: COLORS.textMuted, marginTop: -4 },
  value: { flex: 1, fontSize: 14, color: COLORS.textPrimary },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: {
    fontSize: 14, color: COLORS.textPrimary,
    backgroundColor: COLORS.entry, borderRadius: 8,
    borderWidth: 1, borderColor: COLORS.border,
    paddingHorizontal: 12, paddingVertical: 9,
  },
  version: { textAlign: 'center', color: COLORS.textMuted, fontSize: 12, marginTop: 6 },
});
