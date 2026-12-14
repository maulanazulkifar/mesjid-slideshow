import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/supabase-server';

export function normalizeWaPhone(raw: string): string {
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAdmin(req);
    if (!auth.authorized) return auth.response;
    const supabase = auth.supabase;
    const { data, error } = await supabase
      .from('invitation_guests')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(
      { success: true, guests: data || [] },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdmin(req);
    if (!auth.authorized) return auth.response;
    const body = await req.json();
    const supabase = auth.supabase;

    // Batch insert support
    if (Array.isArray(body.guests)) {
      const rows = body.guests
        .map((g: { name?: string; phone?: string }) => ({
          name: (g.name || '').trim(),
          phone: normalizeWaPhone(g.phone || ''),
          status: 'pending' as const,
        }))
        .filter((g: { name: string }) => g.name.length > 0);

      if (rows.length === 0) {
        return NextResponse.json({ error: 'Minimal satu nama tamu harus diisi' }, { status: 400 });
      }

      const { data, error } = await supabase
        .from('invitation_guests')
        .insert(rows)
        .select();

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }

      return NextResponse.json({ success: true, guests: data });
    }

    // Single insert
    const name = (body.name || '').trim();
    const phone = normalizeWaPhone(body.phone || '');

    if (!name) {
      return NextResponse.json({ error: 'Nama tamu wajib diisi' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('invitation_guests')
      .insert([{ name, phone, status: 'pending' }])
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, guest: data });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireAdmin(req);
    if (!auth.authorized) return auth.response;
    const body = await req.json();
    const { id, name, phone, status } = body;

    if (!id) {
      return NextResponse.json({ error: 'ID tamu wajib diisi' }, { status: 400 });
    }

    const updates: Record<string, any> = {};
    if (typeof name === 'string' && name.trim()) updates.name = name.trim();
    if (typeof phone === 'string') updates.phone = normalizeWaPhone(phone);
    if (status === 'sent' || status === 'pending') {
      updates.status = status;
      updates.sent_at = status === 'sent' ? new Date().toISOString() : null;
    }

    const supabase = auth.supabase;
    const { data, error } = await supabase
      .from('invitation_guests')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, guest: data });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await requireAdmin(req);
    if (!auth.authorized) return auth.response;
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'ID tamu wajib diisi' }, { status: 400 });
    }

    const supabase = auth.supabase;
    const { error } = await supabase
      .from('invitation_guests')
      .delete()
      .eq('id', id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}
