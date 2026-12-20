import React from 'react';
import { Pressable, Text, StyleSheet, ActivityIndicator, View, StyleProp, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '@/lib/constants';

interface BrandButtonProps {
  label: string;
  onPress: () => void;
  icon?: string;
  variant?: 'primary' | 'secondary' | 'danger';
  size?: 'md' | 'sm';
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Flat button: bold white on the firm blue, with matching hover / pressed / disabled shades. */
export default function BrandButton({
  label, onPress, icon, variant = 'primary', size = 'md', loading, disabled, style,
}: BrandButtonProps) {
  const isDisabled = disabled || loading;
  const fg = variant === 'primary' ? '#FFF' : variant === 'danger' ? COLORS.booked : COLORS.primary;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={(state) => {
        const { pressed, hovered } = state as { pressed: boolean; hovered?: boolean };
        return [
          styles.base,
          size === 'sm' && styles.sm,
          variant === 'primary' && {
            backgroundColor: isDisabled
              ? COLORS.primaryDisabled
              : pressed ? COLORS.primaryPressed : hovered ? COLORS.primaryHover : COLORS.primary,
          },
          variant === 'secondary' && [
            styles.outline,
            { backgroundColor: pressed ? '#D6DFF4' : hovered ? COLORS.primaryTint : COLORS.card },
          ],
          variant === 'danger' && [
            styles.outline,
            { borderColor: COLORS.booked + '55', backgroundColor: pressed || hovered ? '#FDECEC' : COLORS.card },
          ],
          style,
        ];
      }}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={styles.row}>
          {icon ? <Ionicons name={icon as any} size={size === 'sm' ? 14 : 16} color={fg} /> : null}
          <Text style={[styles.label, size === 'sm' && styles.labelSm, { color: fg }]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sm: { paddingVertical: 6, paddingHorizontal: 12 },
  outline: { borderWidth: 1, borderColor: COLORS.primary + '40' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  label: { fontSize: 14, fontWeight: '700' },
  labelSm: { fontSize: 13 },
});
