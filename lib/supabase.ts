// Demo backend: stands in for the Supabase client so the app runs with no server.
// It answers the same calls the hooks and screens make (from/select/eq/…, auth, rpc, realtime)
// from made-up data held in memory. Nothing is saved: a reload starts fresh.
import { addDays, format, subDays } from 'date-fns';
import { holidayName } from './holidays';

type Row = Record<string, any>;
type DbError = { message: string; code?: string };
type Result = { data: any; error: DbError | null };

const DOMAIN = 'harbourfinch.example';
const ymd = (d: Date) => format(d, 'yyyy-MM-dd');
const isWorkday = (d: Date) => d.getDay() !== 0 && d.getDay() !== 6 && !holidayName(ymd(d));

// ─── Made-up data ────────────────────────────────────────────────────────────
const FLOOR = 'f9000000-0000-0000-0000-000000000001';
const OFFICE_DESC = 'Private office with laptop dock, sit-stand desk and dual monitors.';
const LAPTOP_DESC = 'Loaner laptop. Pick it up from and return it to Reception.';

const db: Record<string, Row[]> = {
  floors: [{ id: FLOOR, name: '9th Floor', floor_number: 9, description: 'Hotel offices', created_at: '2026-06-01T00:00:00Z' }],
  amenities: [
    { id: 'am1', name: 'Laptop Dock', category: 'connectivity', icon: 'laptop-outline' },
    { id: 'am2', name: 'Sit-Stand Desk', category: 'furniture', icon: 'resize-outline' },
    { id: 'am3', name: 'Monitor', category: 'display', icon: 'desktop-outline' },
    { id: 'am5', name: 'Black & White Printer', category: 'other', icon: 'print-outline' },
    { id: 'am6', name: 'Large Screen Projector', category: 'display', icon: 'easel-outline' },
    { id: 'am7', name: 'Laptop', category: 'other', icon: 'laptop-outline' },
    { id: 'am8', name: 'Meeting Owl Pro', category: 'audio', icon: 'aperture-outline' },
    { id: 'am9', name: 'Smart TV', category: 'display', icon: 'tv-outline' },
  ],
  // x/y/width/height are percentages of assets/images/floorplan.png (room rect ÷ 1480 × 100)
  offices: [
    { id: 'ho1', name: 'Hotel Office 1', type: 'office', capacity: 1, x: 73.99, y: 54.05, width: 7.09, height: 9.46,
      description: 'Private office with laptop dock, sit-stand desk, dual monitors and a printer.' },
    { id: 'ho2', name: 'Hotel Office 2', type: 'office', capacity: 1, x: 67.23, y: 2.36, width: 8.78, height: 11.82, description: OFFICE_DESC },
    { id: 'ho3', name: 'Hotel Office 3', type: 'office', capacity: 1, x: 58.78, y: 2.36, width: 8.31, height: 11.82, description: OFFICE_DESC },
    { id: 'ho4', name: 'Hotel Office 4', type: 'office', capacity: 1, x: 25.0, y: 17.91, width: 4.39, height: 5.74, description: OFFICE_DESC },
    { id: 'ho5', name: 'Hotel Office 5', type: 'office', capacity: 1, x: 19.26, y: 23.78, width: 10.14, height: 5.54, description: OFFICE_DESC },
    { id: 'ho6', name: 'Hotel Office 6', type: 'office', capacity: 1, x: 17.91, y: 70.61, width: 6.76, height: 8.24, description: OFFICE_DESC },
    { id: 'br-cedar', name: 'Cedar', type: 'meeting_room', capacity: 16, x: 67.91, y: 80.74, width: 29.73, height: 12.84,
      description: 'Large boardroom with a large screen projector, a laptop and a Meeting Owl Pro for hybrid meetings.' },
    { id: 'br-maple', name: 'Maple', type: 'meeting_room', capacity: 6, x: 36.82, y: 84.46, width: 13.18, height: 12.5,
      description: 'Boardroom for up to 6 people with a smart TV.' },
    { id: 'br-birch', name: 'Birch', type: 'meeting_room', capacity: 4, x: 36.49, y: 65.88, width: 12.84, height: 11.15,
      description: 'Small boardroom for up to 4 people with a smart TV.' },
    { id: 'lt1', name: 'Laptop 1', type: 'laptop', capacity: 1, x: 58.45, y: 73.65, width: 7.09, height: 3.04, description: LAPTOP_DESC },
    { id: 'lt2', name: 'Laptop 2', type: 'laptop', capacity: 1, x: 58.45, y: 77.03, width: 7.09, height: 3.04, description: LAPTOP_DESC },
  ].map((o) => ({ ...o, floor_id: FLOOR, is_active: true, created_at: '2026-06-01T00:00:00Z' })),
  office_amenities: [],
  profiles: [
    ['u-casey', 'Casey Lin'], ['u-morgan', 'Morgan Price'], ['u-priya', 'Priya Sandhu'], ['u-owen', 'Owen Park'],
    ['u-rosa', 'Rosa Delgado'], ['u-theo', 'Theo Brandt'], ['u-nora', 'Nora Ellison'], ['u-peter', 'Peter Quinn'],
    ['u-grace', 'Grace Liu'], ['u-felix', 'Felix Moreau'],
  ].map(([id, full_name]) => ({
    id, full_name, email: `${full_name.toLowerCase().replace(' ', '.')}@${DOMAIN}`, avatar_url: null, created_at: '2026-06-01T00:00:00Z',
  })),
  admins: [{ email: `morgan.price@${DOMAIN}` }],
  bookings: [],
};

const equip = (office: string, list: [string, number][]) =>
  list.forEach(([amenity_id, quantity]) => db.office_amenities.push({ office_id: office, amenity_id, quantity }));
equip('ho1', [['am1', 1], ['am2', 1], ['am3', 2], ['am5', 1]]);
['ho2', 'ho3', 'ho4', 'ho5', 'ho6'].forEach((o) => equip(o, [['am1', 1], ['am2', 1], ['am3', 2]]));
equip('br-cedar', [['am6', 1], ['am7', 1], ['am8', 1]]);
equip('br-maple', [['am9', 1]]);
equip('br-birch', [['am9', 1]]);

// Bookings are placed on the coming workdays (weekends and BC/federal holidays skipped), so the demo is never stale.
let nextId = 1;
const newId = () => `b${nextId++}`;
function seed() {
  const days: string[] = [];
  for (let d = new Date(); days.length < 25; d = addDays(d, 1)) if (isWorkday(d)) days.push(ymd(d));
  const past: string[] = [];
  for (let d = subDays(new Date(), 1); past.length < 6; d = subDays(d, 1)) if (isWorkday(d)) past.push(ymd(d));

  const add = (user: string, office: string, date: string, start: string, end: string, extra: Row = {}) =>
    db.bookings.push({
      id: newId(), user_id: user, office_id: office, date, start_time: `${start}:00`, end_time: `${end}:00`,
      status: 'confirmed', notes: null, subject: null, series_id: null, series_rule: null, created_at: new Date().toISOString(), ...extra,
    });

  // Casey (the staff demo account)
  add('u-casey', 'ho2', days[0], '09:00', '12:30');
  add('u-casey', 'lt1', days[2], '08:30', '17:00', { notes: 'For the examination for discovery off-site.' });
  add('u-casey', 'ho1', days[4], '09:00', '17:00');
  past.slice(0, 3).forEach((d, i) => add('u-casey', ['ho3', 'ho5', 'br-birch'][i], d, '09:00', '12:00'));
  // Casey's weekly team meeting: a repeating booking with a subject and a meeting link
  const weekday = new Date(days[1] + 'T12:00:00').getDay();
  days.filter((d) => new Date(d + 'T12:00:00').getDay() === weekday).slice(0, 4).forEach((d) => add('u-casey', 'br-maple', d, '10:00', '11:00', {
    subject: 'Litigation team check-in', notes: 'Join online: https://meet.example.com/lit-team',
    series_id: 'series-lit-team', series_rule: 'week',
  }));

  // Everyone else, so the map and the admin calendar have something on them
  add('u-priya', 'ho1', days[0], '08:30', '17:00');
  add('u-owen', 'ho3', days[0], '13:00', '17:00');
  add('u-rosa', 'ho6', days[0], '09:00', '15:00');
  add('u-morgan', 'br-cedar', days[0], '14:00', '16:00', { subject: 'Partners meeting' });
  add('u-theo', 'lt2', days[0], '09:00', '17:00');
  add('u-nora', 'br-birch', days[1], '09:30', '10:30', { subject: 'Client call prep' });
  add('u-peter', 'ho4', days[1], '09:00', '17:00');
  add('u-grace', 'ho2', days[1], '12:00', '17:00');
  add('u-felix', 'ho5', days[2], '09:00', '12:00');
  add('u-priya', 'br-cedar', days[3], '09:00', '12:00', { subject: 'Mediation' });
  add('u-owen', 'ho6', days[3], '09:00', '17:00');
  add('u-rosa', 'lt1', days[5], '09:00', '17:00');
  add('u-theo', 'ho2', days[6], '08:00', '12:00');
  add('u-grace', 'br-maple', days[7], '13:00', '14:30', { subject: 'Articling student interviews' });
  // Last few workdays too, so the admin Calendar's current week is not empty on a weekend
  add('u-priya', 'ho1', past[0], '09:00', '17:00');
  add('u-morgan', 'br-cedar', past[0], '13:00', '15:00', { subject: 'Partners meeting' });
  add('u-owen', 'lt1', past[1], '09:00', '17:00');
  add('u-nora', 'br-maple', past[2], '10:00', '11:30', { subject: 'Settlement conference prep' });
  add('u-felix', 'ho4', past[3], '09:00', '13:00');
}
seed();

// ─── Queries ─────────────────────────────────────────────────────────────────
const byId = (table: string, id: string) => db[table].find((r) => r.id === id);
const hm = (t: string) => String(t).slice(0, 5);

// Joins every select string in the app asks for (bookings → office → floor; offices → floor + amenities).
function expand(table: string, row: Row): Row {
  if (table === 'offices') {
    return {
      ...row,
      floor: byId('floors', row.floor_id) ?? null,
      amenities: db.office_amenities
        .filter((oa) => oa.office_id === row.id)
        .map((oa) => ({ quantity: oa.quantity, amenity: byId('amenities', oa.amenity_id) })),
    };
  }
  if (table === 'bookings') {
    const office = byId('offices', row.office_id);
    return { ...row, office: office ? expand('offices', office) : null };
  }
  return { ...row };
}

const pick = (row: Row, path: string) => path.split('.').reduce((v: any, k) => (v == null ? v : v[k]), row);

// The real database blocks two live bookings of one room that overlap (exclusion constraint, error 23P01).
function clash(b: Row, ignoreId?: string) {
  if (b.status === 'cancelled') return false;
  return db.bookings.some((o) => o.id !== ignoreId && o.status !== 'cancelled' && o.office_id === b.office_id
    && o.date === b.date && hm(o.start_time) < hm(b.end_time) && hm(b.start_time) < hm(o.end_time));
}
const CLASH: DbError = { message: 'conflicting key value violates exclusion constraint "no_overlapping_bookings"', code: '23P01' };

class Query implements PromiseLike<Result> {
  private filters: ((r: Row) => boolean)[] = [];
  private orders: { col: string; asc: boolean }[] = [];
  private max = Infinity;
  private one = false;
  private op: 'select' | 'insert' | 'update' | 'delete' | 'upsert' = 'select';
  private payload: any;

  constructor(private table: string) {}

  select(_cols?: string) { return this; }
  insert(v: Row | Row[]) { this.op = 'insert'; this.payload = v; return this; }
  upsert(v: Row | Row[]) { this.op = 'upsert'; this.payload = v; return this; }
  update(v: Row) { this.op = 'update'; this.payload = v; return this; }
  delete() { this.op = 'delete'; return this; }
  eq(c: string, v: any) { this.filters.push((r) => pick(r, c) === v); return this; }
  neq(c: string, v: any) { this.filters.push((r) => pick(r, c) !== v); return this; }
  gte(c: string, v: any) { this.filters.push((r) => pick(r, c) >= v); return this; }
  lte(c: string, v: any) { this.filters.push((r) => pick(r, c) <= v); return this; }
  lt(c: string, v: any) { this.filters.push((r) => pick(r, c) < v); return this; }
  in(c: string, v: any[]) { this.filters.push((r) => v.includes(pick(r, c))); return this; }
  order(col: string, o?: { ascending?: boolean }) { this.orders.push({ col, asc: o?.ascending !== false }); return this; }
  limit(n: number) { this.max = n; return this; }
  single() { this.one = true; return this; }

  private matches(rows: Row[]) {
    return rows.filter((r) => this.filters.every((f) => f(expand(this.table, r))));
  }

  private run(): Result {
    const rows = db[this.table];
    if (!rows) return { data: null, error: { message: `relation "${this.table}" does not exist` } };
    let out: Row[];

    if (this.op === 'insert' || this.op === 'upsert') {
      out = [];
      for (const v of ([] as Row[]).concat(this.payload)) {
        const existing = this.op === 'upsert' && v.id ? byId(this.table, v.id) : undefined;
        const row = existing ? Object.assign(existing, v) : { id: v.id ?? newId(), created_at: new Date().toISOString(), ...v };
        if (this.table === 'bookings' && clash(row, row.id)) return { data: null, error: CLASH };
        if (this.table === 'admins' && !existing && rows.some((a) => a.email === row.email)) {
          return { data: null, error: { message: 'duplicate key value violates unique constraint "admins_pkey"', code: '23505' } };
        }
        if (!existing) rows.push(row);
        out.push(row);
      }
    } else if (this.op === 'update') {
      out = this.matches(rows);
      if (this.table === 'bookings' && out.some((r) => clash({ ...r, ...this.payload }, r.id))) return { data: null, error: CLASH };
      out.forEach((r) => Object.assign(r, this.payload));
    } else if (this.op === 'delete') {
      out = this.matches(rows);
      db[this.table] = rows.filter((r) => !out.includes(r));
    } else {
      out = this.matches(rows).map((r) => expand(this.table, r));
      for (const { col, asc } of [...this.orders].reverse()) {
        out = [...out].sort((a, b) => (pick(a, col) > pick(b, col) ? 1 : pick(a, col) < pick(b, col) ? -1 : 0) * (asc ? 1 : -1));
      }
      out = out.slice(0, this.max);
    }

    if (this.op !== 'select' && this.table === 'bookings') notifyBookings();
    const data = JSON.parse(JSON.stringify(out));
    if (this.one) return data.length ? { data: data[0], error: null } : { data: null, error: { message: 'No rows found', code: 'PGRST116' } };
    return { data, error: null };
  }

  then<A = Result, B = never>(ok?: ((v: Result) => A | PromiseLike<A>) | null, fail?: ((e: any) => B | PromiseLike<B>) | null) {
    // A short pause, so loading states show as they would against a real server.
    return new Promise<Result>((resolve) => setTimeout(() => resolve(this.run()), 120)).then(ok, fail);
  }
}

// ─── Realtime: open screens refresh when anyone books or cancels ────────────
type Channel = { cb?: () => void; on: (e: string, f: unknown, cb: () => void) => Channel; subscribe: () => Channel };
const channels = new Set<Channel>();
function notifyBookings() { setTimeout(() => channels.forEach((c) => c.cb?.()), 0); }

// ─── Auth ────────────────────────────────────────────────────────────────────
type AuthCb = (event: string, session: any) => void;
let session: any = null;
const authListeners = new Set<AuthCb>();
const emit = (event: string) => authListeners.forEach((cb) => cb(event, session));
const sessionFor = (p: Row) => ({
  access_token: 'demo', user: { id: p.id, email: p.email, user_metadata: { full_name: p.full_name } },
});
const ok = <T>(data: T) => Promise.resolve({ data, error: null as DbError | null });
const fail = (message: string) => Promise.resolve({ data: { user: null, session: null } as any, error: { message } as DbError | null });

export const DEMO_ACCOUNTS = [
  { email: `casey.lin@${DOMAIN}`, name: 'Casey Lin', role: 'staff' },
  { email: `morgan.price@${DOMAIN}`, name: 'Morgan Price', role: 'admin' },
];

export const supabase = {
  from: (table: string) => new Query(table),

  rpc: (fn: string) => ok(fn === 'is_admin' && !!session && db.admins.some((a) => a.email === session.user.email)),

  channel: (_name: string) => {
    const c: Channel = {
      on: (_e, _f, cb) => { c.cb = cb; return c; },
      subscribe: () => { channels.add(c); return c; },
    };
    return c;
  },
  removeChannel: (c: Channel) => { channels.delete(c); return ok('ok'); },

  auth: {
    getSession: () => ok({ session }),
    onAuthStateChange: (cb: AuthCb) => {
      authListeners.add(cb);
      return { data: { subscription: { unsubscribe: () => { authListeners.delete(cb); } } } };
    },
    // Any password works for the made-up accounts.
    signInWithPassword: ({ email }: { email: string; password: string }) => {
      const p = db.profiles.find((x) => x.email === email.trim().toLowerCase());
      if (!p) return fail('Invalid login credentials. In the demo, use one of the sample accounts below the Sign in button.');
      session = sessionFor(p);
      emit('SIGNED_IN');
      return ok({ user: session.user, session });
    },
    // The new account is signed in only after "Sign in", like the real app (useAuth then adds the profile row).
    signUp: ({ email, options }: { email: string; password: string; options?: { data?: { full_name?: string } } }) => {
      if (!email.endsWith('@' + DOMAIN)) return fail('Database error saving new user');
      if (db.profiles.some((p) => p.email === email)) return fail('User already registered');
      return ok({ user: { id: `u-${nextId++}`, email, user_metadata: { full_name: options?.data?.full_name ?? '' } }, session: null });
    },
    signOut: () => { session = null; emit('SIGNED_OUT'); return Promise.resolve({ error: null }); },
    resetPasswordForEmail: (_email: string, _o?: unknown) => Promise.resolve({ data: {}, error: null as DbError | null }),
    setSession: (_t: unknown) => fail('Password reset links are not sent in the demo.'),
    updateUser: (_u: unknown) => fail('Passwords cannot be changed in the demo.'),
  },
};
