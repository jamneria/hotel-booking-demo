import { AmenityCategory, OfficeType } from './types';

// Firm house colours: blue #0030A8, hover #1A4BC4,
// pressed #002480, disabled #A6B4DB, entry boxes #FFF1F4.
export const COLORS = {
  primary: '#0030A8',
  primaryHover: '#1A4BC4',
  primaryPressed: '#002480',
  primaryDisabled: '#A6B4DB',
  primaryLight: '#1A4BC4',
  primaryTint: '#E8EDF9',
  entry: '#FFF1F4',
  available: '#1E8E3E',
  booked: '#C62828',
  myBooking: '#6B3FA0',
  selected: '#F2C14E',
  background: '#F3F5FA',
  card: '#FFFFFF',
  border: '#E4E8F1',
  textPrimary: '#1B2430',
  textSecondary: '#4B5563',
  textMuted: '#6B7280',
  wall: '#CBD5E1',
  structuralFill: '#F8FAFC',
};

// On the web build the whole app is set in Calibri, like the Team Task Planner (see app/_layout.tsx).
export const FONT_STACK = 'Calibri, "Segoe UI", Arial, sans-serif';

// Shared card + label look (taken from the Team Task Planner web part)
export const CARD = {
  backgroundColor: '#FFFFFF',
  borderRadius: 14,
  borderWidth: 1,
  borderColor: '#E4E8F1',
  shadowColor: '#1B2430',
  shadowOffset: { width: 0, height: 1 },
  shadowOpacity: 0.08,
  shadowRadius: 3,
  elevation: 1,
} as const;

export const LABEL = {
  fontSize: 11,
  fontWeight: '700',
  letterSpacing: 0.7,
  textTransform: 'uppercase',
  color: '#6B7280',
} as const;

export const OFFICE_TYPE_LABELS: Record<OfficeType, string> = {
  desk: 'Hot desk',
  office: 'Hotel office',
  meeting_room: 'Boardroom',
  phone_booth: 'Phone booth',
  laptop: 'Laptop',
};

// Type colours match the room fills on the floor plan (sand = hotel office and laptop, sage = boardroom)
export const OFFICE_TYPE_COLORS: Record<OfficeType, string> = {
  desk: '#4A5878',
  office: '#8A5A14',
  meeting_room: '#2E6B3E',
  phone_booth: '#4A5878',
  laptop: '#8A5A14',
};

export const OFFICE_TYPE_FILLS: Record<OfficeType, string> = {
  desk: '#E8EDF9',
  office: '#F2E6D6',
  meeting_room: '#DDEBDD',
  phone_booth: '#E8EDF9',
  laptop: '#F2E6D6',
};

export const OFFICE_TYPE_ICONS: Record<OfficeType, string> = {
  desk: 'desktop-outline',
  office: 'briefcase-outline',
  meeting_room: 'people-outline',
  phone_booth: 'call-outline',
  laptop: 'laptop-outline',
};

export const AMENITY_CATEGORY_ICONS: Record<AmenityCategory, string> = {
  display: 'desktop-outline',
  connectivity: 'wifi-outline',
  furniture: 'chair-outline',
  audio: 'headset-outline',
  power: 'flash-outline',
  other: 'apps-outline',
};

// Only firm staff may register (also enforced in the database — see supabase/schema.sql)
export const ALLOWED_EMAIL_DOMAIN = 'harbourfinch.example';

export function isAllowedEmail(email: string) {
  return email.trim().toLowerCase().endsWith('@' + ALLOWED_EMAIL_DOMAIN);
}

export const TIME_SLOTS = [
  '07:00', '07:30', '08:00', '08:30', '09:00', '09:30',
  '10:00', '10:30', '11:00', '11:30', '12:00', '12:30',
  '13:00', '13:30', '14:00', '14:30', '15:00', '15:30',
  '16:00', '16:30', '17:00', '17:30', '18:00', '18:30', '19:00',
];
