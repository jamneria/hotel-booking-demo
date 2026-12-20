import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Profile } from '@/lib/types';
import { useAuth } from './useAuth';

/**
 * True when the signed-in email is in the database's admins table (see is_admin() in schema.sql).
 * null while still checking.
 */
export function useIsAdmin() {
  const { user } = useAuth();
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);

  useEffect(() => {
    if (!user) { setIsAdmin(false); return; }
    supabase.rpc('is_admin').then(({ data }) => setIsAdmin(data === true));
  }, [user?.id]);

  return isAdmin;
}

export type StaffMember = Pick<Profile, 'id' | 'full_name' | 'email'>;
export const staffName = (p: StaffMember) => p.full_name || p.email || 'Unknown';

/** Everyone with an account, for admins (the "Admins can view all profiles" policy). Empty for others. */
export function useStaff(enabled: boolean) {
  const [staff, setStaff] = useState<StaffMember[]>([]);

  useEffect(() => {
    if (!enabled) return;
    supabase.from('profiles').select('id, full_name, email').order('full_name')
      .then(({ data }) => setStaff(data ?? []));
  }, [enabled]);

  return staff;
}
