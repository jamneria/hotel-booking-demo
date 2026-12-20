export type OfficeType = 'desk' | 'office' | 'meeting_room' | 'phone_booth' | 'laptop';

export type BookingStatus = 'confirmed' | 'cancelled' | 'completed';

export interface Profile {
  id: string;
  full_name: string | null;
  email: string | null;
  avatar_url: string | null;
  created_at: string;
}

export interface Floor {
  id: string;
  name: string;
  floor_number: number;
  description: string | null;
  created_at: string;
}

export interface Amenity {
  id: string;
  name: string;
  category: AmenityCategory;
  icon: string;
}

export type AmenityCategory =
  | 'display'
  | 'connectivity'
  | 'furniture'
  | 'audio'
  | 'power'
  | 'other';

export interface Office {
  id: string;
  floor_id: string;
  name: string;
  type: OfficeType;
  capacity: number;
  description: string | null;
  x: number;
  y: number;
  width: number;
  height: number;
  is_active: boolean;
  created_at: string;
  floor?: Floor;
  amenities?: OfficAmenityJoin[];
}

export interface OfficAmenityJoin {
  quantity: number;
  amenity: Amenity;
}

export interface Booking {
  id: string;
  user_id: string;
  office_id: string;
  date: string;
  start_time: string;
  end_time: string;
  status: BookingStatus;
  notes: string | null;
  /** Meeting name / subject (required for boardrooms in the app) */
  subject: string | null;
  /** Shared by every booking made by one "repeat weekly" request */
  series_id: string | null;
  /** Repeat rule of the series: 'week' or 'month:1'..'month:5' (see lib/recurrence.ts) */
  series_rule: string | null;
  created_at: string;
  office?: Office;
  profile?: Profile;
}

export interface DayAvailability {
  date: string;
  available: boolean;
  bookedSlots: { start: string; end: string }[];
}
