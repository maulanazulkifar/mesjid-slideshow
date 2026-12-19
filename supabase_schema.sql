-- =========================================================
-- SQL Schema Setup for Smart TV Banner Slideshow System
-- Run this script in your Supabase SQL Editor
-- =========================================================

-- 1. Create media_items table
CREATE TABLE IF NOT EXISTS public.media_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(255) NOT NULL,
    type VARCHAR(20) NOT NULL CHECK (type IN ('image', 'video')),
    url TEXT NOT NULL,
    r2_key TEXT NOT NULL,
    duration INTEGER NOT NULL DEFAULT 10, -- duration in seconds (for images or max duration for videos)
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT true,
    start_at TIMESTAMPTZ,
    end_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- If media_items already exists, run these safely:
ALTER TABLE public.media_items ADD COLUMN IF NOT EXISTS start_at TIMESTAMPTZ;
ALTER TABLE public.media_items ADD COLUMN IF NOT EXISTS end_at TIMESTAMPTZ;

-- 2. Create index for faster querying by display order
CREATE INDEX IF NOT EXISTS idx_media_items_sort ON public.media_items (sort_order ASC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_media_items_active ON public.media_items (is_active);

-- 3. Enable Row Level Security (RLS)
ALTER TABLE public.media_items ENABLE ROW LEVEL SECURITY;

-- 4. RLS Policies:
-- Allow anyone (public/TV browser) to read active media items
CREATE POLICY "Public media items are viewable by everyone" 
ON public.media_items 
FOR SELECT 
USING (true);

-- Allow authenticated users (Admin) to insert, update, delete media items
CREATE POLICY "Authenticated users can insert media items" 
ON public.media_items 
FOR INSERT 
TO authenticated 
WITH CHECK (true);

CREATE POLICY "Authenticated users can update media items" 
ON public.media_items 
FOR UPDATE 
TO authenticated 
USING (true);

CREATE POLICY "Authenticated users can delete media items" 
ON public.media_items 
FOR DELETE 
TO authenticated 
USING (true);

-- 5. Enable Realtime on media_items (Optional, for instant TV update)
ALTER PUBLICATION supabase_realtime ADD TABLE public.media_items;

-- 6. Create jam_settings table for Mosque Clock & Iqomah configuration
CREATE TABLE IF NOT EXISTS public.jam_settings (
    id TEXT PRIMARY KEY DEFAULT 'default',
    city VARCHAR(100) NOT NULL DEFAULT 'Pagedangan (Kab. Tangerang)',
    running_text TEXT NOT NULL DEFAULT 'Mohon menjaga ketenangan, meluruskan shaf, dan menonaktifkan nada dering ponsel saat berada di dalam masjid.',
    iqomah_fajr INTEGER NOT NULL DEFAULT 12,
    iqomah_dhuhr INTEGER NOT NULL DEFAULT 10,
    iqomah_asr INTEGER NOT NULL DEFAULT 10,
    iqomah_maghrib INTEGER NOT NULL DEFAULT 7,
    iqomah_isha INTEGER NOT NULL DEFAULT 10,
    offset_fajr INTEGER NOT NULL DEFAULT 0,
    offset_sunrise INTEGER NOT NULL DEFAULT 0,
    offset_dhuhr INTEGER NOT NULL DEFAULT 0,
    offset_asr INTEGER NOT NULL DEFAULT 0,
    offset_maghrib INTEGER NOT NULL DEFAULT 0,
    offset_isha INTEGER NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- If jam_settings already exists, run these safely:
ALTER TABLE public.jam_settings ADD COLUMN IF NOT EXISTS offset_fajr INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.jam_settings ADD COLUMN IF NOT EXISTS offset_sunrise INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.jam_settings ADD COLUMN IF NOT EXISTS offset_dhuhr INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.jam_settings ADD COLUMN IF NOT EXISTS offset_asr INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.jam_settings ADD COLUMN IF NOT EXISTS offset_maghrib INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.jam_settings ADD COLUMN IF NOT EXISTS offset_isha INTEGER NOT NULL DEFAULT 0;

-- 7. Create invitation_guests table for Nikah Massal digital invitations
CREATE TABLE IF NOT EXISTS public.invitation_guests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    phone VARCHAR(30) NOT NULL DEFAULT '',
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent')),
    sent_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_invitation_guests_created ON public.invitation_guests (created_at DESC);

ALTER TABLE public.invitation_guests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can manage invitation_guests"
ON public.invitation_guests
FOR ALL
TO authenticated
USING (true);

INSERT INTO public.jam_settings (id) VALUES ('default') ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.jam_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public jam_settings are viewable by everyone"
ON public.jam_settings
FOR SELECT
USING (true);

CREATE POLICY "Authenticated users can manage jam_settings"
ON public.jam_settings
FOR ALL
TO authenticated
USING (true);
