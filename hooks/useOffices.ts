import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Floor, Office } from '@/lib/types';

export function useFloors() {
  const [floors, setFloors] = useState<Floor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase
      .from('floors')
      .select('*')
      .order('floor_number')
      .then(({ data, error }) => {
        if (error) setError(error.message);
        else setFloors(data ?? []);
        setLoading(false);
      });
  }, []);

  return { floors, loading, error };
}

export function useOffices(floorId?: string) {
  const [offices, setOffices] = useState<Office[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let query = supabase
      .from('offices')
      .select(`
        *,
        floor:floors(*),
        amenities:office_amenities(
          quantity,
          amenity:amenities(*)
        )
      `)
      .eq('is_active', true);

    if (floorId) query = query.eq('floor_id', floorId);

    query.order('name').then(({ data, error }) => {
      if (error) setError(error.message);
      else setOffices(data ?? []);
      setLoading(false);
    });
  }, [floorId]);

  return { offices, loading, error };
}

export function useOffice(officeId: string) {
  const [office, setOffice] = useState<Office | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase
      .from('offices')
      .select(`
        *,
        floor:floors(*),
        amenities:office_amenities(
          quantity,
          amenity:amenities(*)
        )
      `)
      .eq('id', officeId)
      .single()
      .then(({ data, error }) => {
        if (error) setError(error.message);
        else setOffice(data);
        setLoading(false);
      });
  }, [officeId]);

  return { office, loading, error };
}
