-- RoomBook MVP: Schema, Exclusion Constraint & RLS
-- Target: Supabase Cloud Postgres

CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE IF NOT EXISTS public.rooms (
  id text PRIMARY KEY,
  name text NOT NULL,
  capacity integer NOT NULL CHECK (capacity > 0),
  location text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id text NOT NULL REFERENCES public.rooms(id) ON DELETE RESTRICT,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  user_email text NOT NULL,
  title text NOT NULL CHECK (char_length(btrim(title)) > 0),
  start_at timestamptz NOT NULL,
  end_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  cancelled_at timestamptz,
  CONSTRAINT bookings_valid_range CHECK (end_at > start_at),
  CONSTRAINT bookings_no_overlap EXCLUDE USING gist (
    room_id WITH =,
    tstzrange(start_at, end_at, '[)') WITH &&
  ) WHERE (status = 'confirmed')
);

CREATE INDEX IF NOT EXISTS idx_bookings_room_start
  ON public.bookings (room_id, start_at)
  WHERE status = 'confirmed';

CREATE INDEX IF NOT EXISTS idx_bookings_user_start
  ON public.bookings (user_id, start_at DESC);

ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "rooms_select_all" ON public.rooms;
CREATE POLICY "rooms_select_all"
  ON public.rooms
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "bookings_select_confirmed_or_own" ON public.bookings;
CREATE POLICY "bookings_select_confirmed_or_own"
  ON public.bookings
  FOR SELECT
  USING (status = 'confirmed' OR auth.uid() = user_id);
