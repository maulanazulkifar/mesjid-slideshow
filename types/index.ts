export type MediaType = 'image' | 'video';

export interface MediaItem {
  id: string;
  title: string;
  type: MediaType;
  url: string;
  r2_key: string;
  duration: number; // in seconds
  sort_order: number;
  is_active: boolean;
  start_at?: string | null;
  end_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface UploadMediaRequest {
  title: string;
  type: MediaType;
  duration?: number;
}

export interface JamSettings {
  id?: string;
  city: string;
  running_text: string;
  iqomah_fajr: number;
  iqomah_dhuhr: number;
  iqomah_asr: number;
  iqomah_maghrib: number;
  iqomah_isha: number;
  offset_fajr?: number;
  offset_sunrise?: number;
  offset_dhuhr?: number;
  offset_asr?: number;
  offset_maghrib?: number;
  offset_isha?: number;
  updated_at?: string;
}

export interface InvitationGuest {
  id: string;
  name: string;
  phone: string;
  status: 'pending' | 'sent';
  sent_at: string | null;
  created_at: string;
}
