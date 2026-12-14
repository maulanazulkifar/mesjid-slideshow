import { NextRequest, NextResponse } from 'next/server';
import { getPresignedUploadUrl } from '@/lib/r2';
import { getFivemanagePresignedUrl } from '@/lib/fivemanage';
import { requireAdmin } from '@/lib/supabase-server';

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdmin(req);
    if (!auth.authorized) return auth.response;
    const body = await req.json();
    const { fileName, contentType } = body;

    if (!fileName || !contentType) {
      return NextResponse.json(
        { error: 'fileName and contentType are required' },
        { status: 400 }
      );
    }

    const isVideo = contentType.startsWith('video/');
    const isImage = contentType.startsWith('image/');

    if (!isImage && !isVideo) {
      return NextResponse.json(
        { error: 'Only image or video files are allowed' },
        { status: 400 }
      );
    }

    // Check configured storage provider
    const hasFivemanage = Boolean(process.env.FIVEMANAGE_API_KEY);
    const hasR2 = Boolean(process.env.R2_ACCESS_KEY_ID && process.env.R2_ACCOUNT_ID);

    // If Fivemanage is configured and R2 is not, generate Fivemanage presigned URL
    if (hasFivemanage && !hasR2) {
      const { uploadUrl } = await getFivemanagePresignedUrl(contentType);
      return NextResponse.json({
        provider: 'fivemanage',
        uploadUrl,
      });
    }

    // Default: Cloudflare R2 presigned upload
    const { uploadUrl, key, publicUrl } = await getPresignedUploadUrl(fileName, contentType);

    return NextResponse.json({
      provider: 'r2',
      uploadUrl,
      key,
      publicUrl,
    });
  } catch (error: any) {
    console.error('Presign error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to generate presigned URL' },
      { status: 500 }
    );
  }
}
