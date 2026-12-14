import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient, requireAdmin } from '@/lib/supabase-server';
import { JamSettings } from '@/types';

const DEFAULT_SETTINGS: JamSettings = {
  id: 'default',
  city: 'Pagedangan (Kab. Tangerang)',
  running_text:
    'Mohon menjaga ketenangan, meluruskan shaf, dan menonaktifkan nada dering ponsel saat berada di dalam masjid.',
  iqomah_fajr: 12,
  iqomah_dhuhr: 10,
  iqomah_asr: 10,
  iqomah_maghrib: 7,
  iqomah_isha: 10,
  offset_fajr: 0,
  offset_sunrise: 0,
  offset_dhuhr: 0,
  offset_asr: 0,
  offset_maghrib: 0,
  offset_isha: 0,
};

function clampMinutes(val: unknown, fallback: number): number {
  const n = typeof val === 'number' ? val : parseInt(String(val), 10);
  if (isNaN(n) || n < 1) return 1;
  if (n > 60) return 60;
  return n;
}

function clampOffset(val: unknown): number {
  const n = typeof val === 'number' ? val : parseInt(String(val), 10);
  if (isNaN(n)) return 0;
  if (n < -30) return -30;
  if (n > 30) return 30;
  return n;
}

export async function GET() {
  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from('jam_settings')
      .select('*')
      .eq('id', 'default')
      .single();

    if (error || !data) {
      return NextResponse.json(
        { success: true, settings: DEFAULT_SETTINGS },
        { headers: { 'Cache-Control': 'no-store, max-age=0' } }
      );
    }

    return NextResponse.json(
      { success: true, settings: data as JamSettings },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch {
    return NextResponse.json(
      { success: true, settings: DEFAULT_SETTINGS },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireAdmin(req);
    if (!auth.authorized) return auth.response;
    const body = await req.json();
    const supabase = auth.supabase;

    const payload: JamSettings = {
      id: 'default',
      city: typeof body.city === 'string' && body.city.trim() ? body.city.trim() : DEFAULT_SETTINGS.city,
      running_text:
        typeof body.running_text === 'string' && body.running_text.trim()
          ? body.running_text.trim()
          : DEFAULT_SETTINGS.running_text,
      iqomah_fajr: clampMinutes(body.iqomah_fajr, DEFAULT_SETTINGS.iqomah_fajr),
      iqomah_dhuhr: clampMinutes(body.iqomah_dhuhr, DEFAULT_SETTINGS.iqomah_dhuhr),
      iqomah_asr: clampMinutes(body.iqomah_asr, DEFAULT_SETTINGS.iqomah_asr),
      iqomah_maghrib: clampMinutes(body.iqomah_maghrib, DEFAULT_SETTINGS.iqomah_maghrib),
      iqomah_isha: clampMinutes(body.iqomah_isha, DEFAULT_SETTINGS.iqomah_isha),
      offset_fajr: clampOffset(body.offset_fajr),
      offset_sunrise: clampOffset(body.offset_sunrise),
      offset_dhuhr: clampOffset(body.offset_dhuhr),
      offset_asr: clampOffset(body.offset_asr),
      offset_maghrib: clampOffset(body.offset_maghrib),
      offset_isha: clampOffset(body.offset_isha),
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from('jam_settings')
      .upsert(payload, { onConflict: 'id' })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, settings: data });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}
