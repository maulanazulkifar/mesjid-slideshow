import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-server';

export async function GET() {
  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from('media_items')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Filter by optional start_at and end_at schedule window
    const nowMs = Date.now();
    const scheduledItems = (data || []).filter((item) => {
      const afterStart = !item.start_at || new Date(item.start_at).getTime() <= nowMs;
      const beforeEnd = !item.end_at || new Date(item.end_at).getTime() >= nowMs;
      return afterStart && beforeEnd;
    });

    return NextResponse.json({ success: true, items: scheduledItems, serverTime: Date.now() }, {
      headers: {
        'Cache-Control': 'no-store, max-age=0',
      },
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}
