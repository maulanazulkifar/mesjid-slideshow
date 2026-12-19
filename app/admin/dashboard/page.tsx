'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { MediaItem, JamSettings } from '@/types';
import {
  UploadCloud,
  Tv,
  LogOut,
  Trash2,
  Eye,
  EyeOff,
  Clock,
  ArrowUp,
  ArrowDown,
  CheckCircle2,
  AlertCircle,
  FileImage,
  FileVideo,
  Plus,
  RefreshCw,
  Sliders,
  Sun,
  Moon,
  Send,
  Calendar,
} from 'lucide-react';
import Link from 'next/link';
import { useAdminTheme } from '@/lib/use-admin-theme';

function toLocalInputValue(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatScheduleLabel(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

function getScheduleStatus(item: MediaItem): 'inactive' | 'scheduled' | 'expired' | 'active' {
  if (!item.is_active) return 'inactive';
  const now = Date.now();
  if (item.start_at && new Date(item.start_at).getTime() > now) return 'scheduled';
  if (item.end_at && new Date(item.end_at).getTime() < now) return 'expired';
  return 'active';
}

export default function AdminDashboardPage() {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const router = useRouter();
  const { theme, toggleTheme } = useAdminTheme();

  // Form Upload state
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [title, setTitle] = useState('');
  const [duration, setDuration] = useState<number>(10);
  const [startAt, setStartAt] = useState('');
  const [endAt, setEndAt] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadStatus, setUploadStatus] = useState<string>('');
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editingScheduleId, setEditingScheduleId] = useState<string | null>(null);
  const [editStartAt, setEditStartAt] = useState('');
  const [editEndAt, setEditEndAt] = useState('');
  const [savingSchedule, setSavingSchedule] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Jam & Iqomah settings state
  const [jamSettings, setJamSettings] = useState<JamSettings>({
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
  });
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSaved, setSettingsSaved] = useState(false);

  // Create and clean up object URL for selected file preview
  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // Check Auth & Session via Server Endpoint
  useEffect(() => {
    const checkSession = async () => {
      try {
        const res = await fetch('/api/auth/session');
        const data = await res.json();
        if (!res.ok || !data.authenticated) {
          router.replace('/admin/login');
          return;
        }
        if (data.user) {
          setUserEmail(data.user.email || 'Admin');
        }
      } catch {
        router.replace('/admin/login');
      }
    };
    checkSession();
  }, [router]);

  // Fetch all media items via Server Endpoint
  const fetchItems = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/media');
      const data = await res.json();
      if (res.ok && data.items) {
        setItems(data.items as MediaItem[]);
      }
    } catch (err) {
      console.error('Fetch items error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchItems();
    const loadSettings = async () => {
      try {
        const res = await fetch('/api/settings');
        const data = await res.json();
        if (res.ok && data.settings) {
          setJamSettings(data.settings as JamSettings);
        }
      } catch (err) {
        console.error('Fetch jam settings error:', err);
      }
    };
    loadSettings();
  }, [fetchItems]);

  // Save Jam & Iqomah settings
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsSaved(false);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(jamSettings),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Gagal menyimpan pengaturan jam');
      }
      if (data.settings) setJamSettings(data.settings as JamSettings);
      setSettingsSaved(true);
      setTimeout(() => setSettingsSaved(false), 3000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Gagal menyimpan pengaturan jam');
    } finally {
      setSavingSettings(false);
    }
  };

  // Handle Logout via Server Endpoint
  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch (err) {
      console.error('Logout error:', err);
    } finally {
      router.push('/admin/login');
    }
  };

  // Validate & set selected file (used by input and drag-and-drop)
  const applySelectedFile = (selected: File) => {
    const isValid = selected.type.startsWith('image/') || selected.type.startsWith('video/');
    if (!isValid) {
      setErrorMsg('Hanya file gambar atau video yang diperbolehkan');
      return;
    }
    setErrorMsg(null);
    setFile(selected);
    if (!title) {
      const nameWithoutExt = selected.name.replace(/\.[^/.]+$/, '');
      setTitle(nameWithoutExt);
    }
  };

  // Handle File selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      applySelectedFile(e.target.files[0]);
    }
  };

  // Handle Drag & Drop
  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      applySelectedFile(e.dataTransfer.files[0]);
    }
  };

  // Handle Upload Submission via Direct R2 Presigned URL
  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setErrorMsg('Pilih file gambar atau video terlebih dahulu');
      return;
    }

    setUploading(true);
    setErrorMsg(null);
    setUploadSuccess(false);
    setUploadProgress(0);
    setUploadStatus('Mempersiapkan upload...');

    try {
      const mimeType = file.type || 'application/octet-stream';
      const isVideo = mimeType.startsWith('video/');

      // 1. Cek provider storage dan minta URL upload
      setUploadStatus('Menghubungkan ke storage...');
      const presignRes = await fetch('/api/upload/presign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: file.name,
          contentType: mimeType,
        }),
      });

      const presignData = await presignRes.json();
      if (!presignRes.ok) {
        throw new Error(presignData.error || 'Gagal menyiapkan upload');
      }

      if (!presignData.uploadUrl) {
        throw new Error('URL upload tidak ditemukan');
      }

      let finalUrl = presignData.publicUrl as string;
      let finalKey = presignData.key as string;

      // 2. Upload langsung dari browser (Bypass Vercel 4.5MB limit)
      if (presignData.provider === 'fivemanage') {
        setUploadStatus('Mengunggah file ke Fivemanage...');
        const fmFormData = new FormData();
        fmFormData.append('file', file);

        const fmResult = await new Promise<{ id: string; url: string }>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open('POST', presignData.uploadUrl, true);

          xhr.upload.onprogress = (event) => {
            if (event.lengthComputable) {
              setUploadProgress(Math.round((event.loaded / event.total) * 100));
            }
          };

          xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
              try {
                const parsed = JSON.parse(xhr.responseText);
                const uploadedUrl = parsed.data?.url || parsed.url;
                const uploadedId = parsed.data?.id || parsed.id || '';
                if (!uploadedUrl) {
                  reject(new Error('Respons Fivemanage tidak valid'));
                  return;
                }
                resolve({ id: uploadedId, url: uploadedUrl });
              } catch {
                reject(new Error('Gagal membaca respons Fivemanage'));
              }
            } else {
              reject(new Error(`Gagal upload ke Fivemanage (Status: ${xhr.status})`));
            }
          };

          xhr.onerror = () => {
            reject(new Error('Gagal menghubungi server Fivemanage'));
          };

          xhr.send(fmFormData);
        });

        finalUrl = fmResult.url;
        finalKey = fmResult.id;
      } else {
        setUploadStatus('Mengunggah file ke Cloudflare R2...');
        await new Promise<void>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open('PUT', presignData.uploadUrl, true);
          xhr.setRequestHeader('Content-Type', mimeType);

          xhr.upload.onprogress = (event) => {
            if (event.lengthComputable) {
              setUploadProgress(Math.round((event.loaded / event.total) * 100));
            }
          };

          xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
              resolve();
            } else {
              reject(new Error(`Gagal upload ke R2 (Status: ${xhr.status})`));
            }
          };

          xhr.onerror = () => {
            reject(new Error('Gagal upload ke R2: Periksa konfigurasi CORS pada bucket Cloudflare R2 Anda'));
          };

          xhr.send(file);
        });
      }

      // 3. Simpan data metadata media ke Supabase
      setUploadStatus('Menyimpan data banner...');
      const saveRes = await fetch('/api/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title || file.name,
          type: isVideo ? 'video' : 'image',
          url: finalUrl,
          r2_key: finalKey,
          duration: duration,
          start_at: startAt ? new Date(startAt).toISOString() : null,
          end_at: endAt ? new Date(endAt).toISOString() : null,
        }),
      });

      const saveData = await saveRes.json();
      if (!saveRes.ok || saveData.error) {
        throw new Error(saveData.error || 'Gagal menyimpan data ke database');
      }

      setUploadSuccess(true);
      setFile(null);
      setTitle('');
      setDuration(10);
      setStartAt('');
      setEndAt('');
      setUploadProgress(0);
      setUploadStatus('');
      if (fileInputRef.current) fileInputRef.current.value = '';

      fetchItems();
    } catch (err: any) {
      setErrorMsg(err.message || 'Terjadi kesalahan saat upload');
    } finally {
      setUploading(false);
    }
  };

  // Start editing schedule for a banner item
  const startEditSchedule = (item: MediaItem) => {
    setConfirmDeleteId(null);
    setEditingScheduleId(item.id);
    setEditStartAt(toLocalInputValue(item.start_at));
    setEditEndAt(toLocalInputValue(item.end_at));
  };

  // Save schedule via Server Endpoint
  const handleSaveSchedule = async (id: string) => {
    setSavingSchedule(true);
    setErrorMsg(null);
    try {
      const startIso = editStartAt ? new Date(editStartAt).toISOString() : null;
      const endIso = editEndAt ? new Date(editEndAt).toISOString() : null;

      if (startIso && endIso && new Date(endIso).getTime() <= new Date(startIso).getTime()) {
        throw new Error('Waktu selesai (takedown) harus setelah waktu mulai tayang');
      }

      const res = await fetch(`/api/media/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ start_at: startIso, end_at: endIso }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Gagal menyimpan jadwal banner');
      }
      setItems((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, start_at: startIso, end_at: endIso } : item
        )
      );
      setEditingScheduleId(null);
    } catch (err: any) {
      setErrorMsg(err.message || 'Gagal menyimpan jadwal banner');
    } finally {
      setSavingSchedule(false);
    }
  };

  // Toggle Active/Inactive status via Server Endpoint
  const toggleActive = async (id: string, currentStatus: boolean) => {
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/media/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: !currentStatus }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Gagal mengubah status tayang');
      }
      setItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, is_active: !currentStatus } : item))
      );
    } catch (err: any) {
      setErrorMsg(err.message || 'Gagal mengubah status tayang');
    }
  };

  // Update Duration via Server Endpoint
  const updateDuration = async (id: string, newDuration: number) => {
    if (isNaN(newDuration) || newDuration < 1) return;
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/media/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ duration: newDuration }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Gagal memperbarui durasi');
      }
      setItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, duration: newDuration } : item))
      );
    } catch (err: any) {
      setErrorMsg(err.message || 'Gagal memperbarui durasi');
    }
  };

  // Move item position up/down via Server Endpoint
  const moveOrder = async (index: number, direction: 'up' | 'down') => {
    if (
      (direction === 'up' && index === 0) ||
      (direction === 'down' && index === items.length - 1)
    ) {
      return;
    }

    setErrorMsg(null);
    const previousItems = items;
    const newIndex = direction === 'up' ? index - 1 : index + 1;
    const newItems = [...items];

    const temp = newItems[index];
    newItems[index] = newItems[newIndex];
    newItems[newIndex] = temp;

    const updatedWithOrder = newItems.map((item, idx) => ({
      ...item,
      sort_order: idx + 1,
    }));

    setItems(updatedWithOrder);

    try {
      const res = await fetch('/api/media/reorder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: updatedWithOrder.map((it) => ({ id: it.id, sort_order: it.sort_order })),
        }),
      });
      if (!res.ok) {
        throw new Error('Gagal menyimpan urutan banner');
      }
    } catch (err: any) {
      setItems(previousItems);
      setErrorMsg(err.message || 'Gagal menyimpan urutan banner');
    }
  };

  // Delete media item via Server Endpoint (after inline confirmation)
  const handleDelete = async (id: string) => {
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/media/${id}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Gagal menghapus media');
      }
      setItems((prev) => prev.filter((item) => item.id !== id));
      setConfirmDeleteId(null);
    } catch (err: any) {
      setErrorMsg(err.message || 'Gagal menghapus media');
    }
  };

  const activeItems = items.filter((item) => item.is_active);
  const totalCycleSeconds = activeItems.reduce((acc, item) => acc + (item.duration || 0), 0);
  const videoCount = items.filter((item) => item.type === 'video').length;
  const imageCount = items.length - videoCount;

  return (
    <div className="min-h-screen bg-[#F7F8FA] dark:bg-[#0B0E14] text-[#0F172A] dark:text-[#F3F5F8] font-sans pb-16">
      {/* Header */}
      <header className="border-b border-[#0F172A]/[0.08] dark:border-white/[0.08] bg-white/90 dark:bg-[#0B0E14]/90 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/logo.png"
              alt="Logo Masjid Nur Al Iman"
              className="w-9 h-8 object-contain shrink-0"
            />
            <div className="min-w-0">
              <h1 className="text-sm font-medium text-[#0F172A] dark:text-[#F3F5F8] truncate">
                Admin TV Masjid Nur Al Iman
              </h1>
              <p className="text-xs text-[#64748B] dark:text-[#5F6778] truncate">
                {userEmail || 'Pengelola banner Smart TV'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
              title={theme === 'dark' ? 'Mode terang' : 'Mode gelap'}
              className="p-2 rounded-lg bg-white dark:bg-[#11151E] hover:bg-[#F1F3F7] dark:hover:bg-[#181D29] text-[#475569] dark:text-[#949CAD] hover:text-[#0F172A] dark:hover:text-[#F3F5F8] border border-[#0F172A]/[0.08] dark:border-white/[0.08] transition-colors duration-150 ease-out"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" strokeWidth={1.5} />
              ) : (
                <Moon className="w-4 h-4" strokeWidth={1.5} />
              )}
            </button>

            <Link
              href="/admin/undangan"
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-white dark:bg-[#11151E] shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none hover:bg-[#F1F3F7] dark:hover:bg-[#181D29] text-xs font-medium text-[#0F172A] dark:text-[#F3F5F8] transition-colors duration-150 ease-out border border-[#0F172A]/[0.08] dark:border-white/[0.08]"
            >
              <Send className="w-4 h-4 text-[#E5AD24]" strokeWidth={1.5} />
              <span className="hidden sm:inline">Undangan</span>
            </Link>

            <Link
              href="/jam"
              target="_blank"
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-white dark:bg-[#11151E] shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none hover:bg-[#F1F3F7] dark:hover:bg-[#181D29] text-xs font-medium text-[#0F172A] dark:text-[#F3F5F8] transition-colors duration-150 ease-out border border-[#0F172A]/[0.08] dark:border-white/[0.08]"
            >
              <Clock className="w-4 h-4 text-[#E5AD24]" strokeWidth={1.5} />
              <span className="hidden sm:inline">Jam TV</span>
            </Link>

            <Link
              href="/display"
              target="_blank"
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-white dark:bg-[#11151E] shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none hover:bg-[#F1F3F7] dark:hover:bg-[#181D29] text-xs font-medium text-[#0F172A] dark:text-[#F3F5F8] transition-colors duration-150 ease-out border border-[#0F172A]/[0.08] dark:border-white/[0.08]"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#E5AD24]" />
              <span>Tampilan TV</span>
            </Link>

            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-white dark:bg-[#11151E] shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none hover:bg-[#F1F3F7] dark:hover:bg-[#181D29] text-xs font-medium text-[#475569] dark:text-[#949CAD] hover:text-[#0F172A] dark:hover:text-[#F3F5F8] border border-[#0F172A]/[0.08] dark:border-white/[0.08] transition-colors duration-150 ease-out"
            >
              <LogOut className="w-4 h-4" strokeWidth={1.5} />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 space-y-6">

        {/* Global Status / Error Banner */}
        {errorMsg && (
          <div
            role="alert"
            className="p-3 rounded-lg border border-[#B91C1C]/20 dark:border-[#E07A7A]/30 flex items-center gap-2 text-[#B91C1C] dark:text-[#E07A7A] bg-[#FEF2F2] dark:bg-[#181D29] text-xs"
          >
            <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
            <span>{errorMsg}</span>
          </div>
        )}

        {uploadSuccess && (
          <div
            role="status"
            className="p-3 rounded-lg border border-[#15803D]/20 dark:border-[#6BBF8E]/30 flex items-center gap-2 text-[#15803D] dark:text-[#6BBF8E] bg-[#F0FDF4] dark:bg-[#181D29] text-xs"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.5} />
            <span>Media berhasil diunggah dan ditambahkan ke slideshow</span>
          </div>
        )}

        {/* 2-Column Broadcast Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Upload & Jam Settings */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-6">
          <section className="bg-white dark:bg-[#11151E] shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none border border-[#0F172A]/[0.08] dark:border-white/[0.08] rounded-2xl p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-base font-medium text-[#0F172A] dark:text-[#F3F5F8]">Tambah banner baru</h2>
                <p className="text-xs text-[#64748B] dark:text-[#5F6778] mt-1">
                  Unggah gambar atau video untuk antrean TV
                </p>
              </div>
              <Sliders className="w-4 h-4 text-[#64748B] dark:text-[#5F6778]" strokeWidth={1.5} />
            </div>

            <form onSubmit={handleUploadSubmit} className="space-y-4">
            {/* File Upload Drop Zone */}
            <div
              role="button"
              tabIndex={0}
              aria-label="Pilih atau seret file gambar atau video"
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`border border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5AD24]/60 ${
                isDragging
                  ? 'border-[#E5AD24] bg-[#F1F3F7] dark:bg-[#181D29]'
                  : 'border-[#0F172A]/[0.15] dark:border-white/[0.14] hover:border-[#E5AD24]/60 bg-[#F7F8FA] dark:bg-[#0B0E14]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,video/*"
                onChange={handleFileChange}
                className="hidden"
              />

              {file && previewUrl ? (
                <div className="flex flex-col sm:flex-row items-center justify-center gap-4 text-left">
                  <div className="w-28 h-16 rounded-lg overflow-hidden bg-[#F1F3F7] dark:bg-[#181D29] border border-[#0F172A]/[0.08] dark:border-white/[0.08] shrink-0">
                    {file.type.startsWith('video/') ? (
                      <video src={previewUrl} className="w-full h-full object-cover" muted />
                    ) : (
                      <img src={previewUrl} alt={file.name} className="w-full h-full object-cover" />
                    )}
                  </div>
                  <div className="min-w-0 text-center sm:text-left">
                    <p className="text-sm font-medium text-[#0F172A] dark:text-[#F3F5F8] truncate max-w-xs">
                      {file.name}
                    </p>
                    <p className="text-xs text-[#475569] dark:text-[#949CAD] mt-1 font-mono tabular-nums">
                      {(file.size / (1024 * 1024)).toFixed(2)} MB • {file.type || 'file'}
                    </p>
                    <p className="text-xs text-[#64748B] dark:text-[#5F6778] mt-1">
                      Klik atau seret file lain untuk mengganti
                    </p>
                  </div>
                </div>
              ) : (
                <div>
                  <div className="w-12 h-12 rounded-lg bg-white dark:bg-[#11151E] shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none border border-[#0F172A]/[0.08] dark:border-white/[0.08] flex items-center justify-center mx-auto mb-3">
                    <UploadCloud className="w-5 h-5 text-[#475569] dark:text-[#949CAD]" strokeWidth={1.5} />
                  </div>
                  <p className="text-sm font-medium text-[#0F172A] dark:text-[#F3F5F8]">
                    {isDragging ? 'Lepaskan file di sini' : 'Klik atau seret file gambar atau video ke sini'}
                  </p>
                  <p className="text-xs text-[#64748B] dark:text-[#5F6778] mt-1">
                    Mendukung JPG, PNG, WebP, MP4, WebM
                  </p>
                </div>
              )}
            </div>

            {/* Inputs */}
            <div className="space-y-4">
              <div>
                <label htmlFor="banner-title" className="block text-xs font-medium text-[#475569] dark:text-[#949CAD] mb-2">
                  Judul banner
                </label>
                <input
                  id="banner-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Misal: Jadwal Kajian Jumat"
                  className="w-full px-3 py-2 rounded-lg bg-[#F7F8FA] dark:bg-[#0B0E14] border border-[#0F172A]/[0.08] dark:border-white/[0.08] text-sm text-[#0F172A] dark:text-[#F3F5F8] placeholder-[#94A3B8] dark:placeholder-[#5F6778] focus-visible:outline-none focus-visible:border-[#E5AD24]/60 transition-colors duration-150 ease-out"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label htmlFor="banner-duration" className="block text-xs font-medium text-[#475569] dark:text-[#949CAD]">
                    Durasi tampil (detik)
                  </label>
                  <div className="flex items-center gap-1">
                    {[10, 15, 30].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setDuration(preset)}
                        className={`px-2 py-0.5 rounded text-xs font-mono tabular-nums border transition-colors duration-150 ease-out ${
                          duration === preset
                            ? 'bg-[#F1F3F7] dark:bg-[#181D29] border-[#E5AD24]/60 text-[#0F172A] dark:text-[#F3F5F8]'
                            : 'bg-transparent border-[#0F172A]/[0.08] dark:border-white/[0.08] text-[#64748B] dark:text-[#5F6778] hover:text-[#475569] dark:text-[#949CAD]'
                        }`}
                      >
                        {preset}d
                      </button>
                    ))}
                  </div>
                </div>
                <div className="relative">
                  <Clock
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B] dark:text-[#5F6778]"
                    strokeWidth={1.5}
                  />
                  <input
                    id="banner-duration"
                    type="number"
                    min="1"
                    value={duration}
                    onChange={(e) => setDuration(parseInt(e.target.value, 10))}
                    className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#F7F8FA] dark:bg-[#0B0E14] border border-[#0F172A]/[0.08] dark:border-white/[0.08] text-sm text-[#0F172A] dark:text-[#F3F5F8] focus-visible:outline-none focus-visible:border-[#E5AD24]/60 transition-colors duration-150 ease-out font-mono tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="banner-start-at" className="block text-xs font-medium text-[#475569] dark:text-[#949CAD] mb-1.5">
                    Mulai tayang (opsional)
                  </label>
                  <input
                    id="banner-start-at"
                    type="datetime-local"
                    value={startAt}
                    onChange={(e) => setStartAt(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#F7F8FA] dark:bg-[#0B0E14] border border-[#0F172A]/[0.08] dark:border-white/[0.08] text-xs font-mono tabular-nums text-[#0F172A] dark:text-[#F3F5F8] focus-visible:outline-none focus-visible:border-[#E5AD24]/60"
                  />
                </div>
                <div>
                  <label htmlFor="banner-end-at" className="block text-xs font-medium text-[#475569] dark:text-[#949CAD] mb-1.5">
                    Takedown otomatis (opsional)
                  </label>
                  <input
                    id="banner-end-at"
                    type="datetime-local"
                    value={endAt}
                    onChange={(e) => setEndAt(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#F7F8FA] dark:bg-[#0B0E14] border border-[#0F172A]/[0.08] dark:border-white/[0.08] text-xs font-mono tabular-nums text-[#0F172A] dark:text-[#F3F5F8] focus-visible:outline-none focus-visible:border-[#E5AD24]/60"
                  />
                </div>
              </div>
            </div>

            {uploading && (
              <div className="space-y-2 p-4 rounded-lg bg-[#F1F3F7] dark:bg-[#181D29] border border-[#0F172A]/[0.08] dark:border-white/[0.08]">
                <div className="flex justify-between text-xs text-[#475569] dark:text-[#949CAD]">
                  <span>{uploadStatus}</span>
                  <span className="font-mono tabular-nums font-medium text-[#0F172A] dark:text-[#F3F5F8]">
                    {uploadProgress}%
                  </span>
                </div>
                <div className="w-full bg-[#F7F8FA] dark:bg-[#0B0E14] rounded-full h-1.5 overflow-hidden">
                  <div
                    className="bg-[#E5AD24] h-1.5 rounded-full transition-[width] duration-200 ease-out"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={uploading || !file}
              className="w-full px-5 py-2.5 rounded-lg bg-[#1B2468] hover:bg-[#151C52] dark:bg-[#F3F5F8] dark:hover:bg-[#E2E6EE] active:scale-[0.99] disabled:opacity-40 text-white dark:text-[#0B0E14] font-medium text-sm flex items-center justify-center gap-2 transition-[background-color,transform] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5AD24]/60"
            >
              {uploading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" strokeWidth={1.5} />
                  <span className="tabular-nums">
                    {uploadProgress > 0 ? `Mengunggah (${uploadProgress}%)...` : 'Memproses...'}
                  </span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" strokeWidth={1.5} />
                  <span>Unggah dan tambahkan slide</span>
                </>
              )}
            </button>
          </form>
        </section>

          {/* Pengaturan Jam & Iqomah */}
          <section className="bg-white dark:bg-[#11151E] shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none border border-[#0F172A]/[0.08] dark:border-white/[0.08] rounded-2xl p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-base font-medium text-[#0F172A] dark:text-[#F3F5F8]">
                  Pengaturan jam & iqomah
                </h2>
                <p className="text-xs text-[#64748B] dark:text-[#5F6778] mt-1">
                  Berlaku untuk halaman tampilan TV /jam
                </p>
              </div>
              <Clock className="w-4 h-4 text-[#64748B] dark:text-[#5F6778]" strokeWidth={1.5} />
            </div>

            <form onSubmit={handleSaveSettings} className="space-y-4">
              <div>
                <label
                  htmlFor="jam-city"
                  className="block text-xs font-medium text-[#475569] dark:text-[#949CAD] mb-2"
                >
                  Kota jadwal sholat
                </label>
                <select
                  id="jam-city"
                  value={jamSettings.city}
                  onChange={(e) => setJamSettings({ ...jamSettings, city: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F7F8FA] dark:bg-[#0B0E14] border border-[#0F172A]/[0.08] dark:border-white/[0.08] text-sm text-[#0F172A] dark:text-[#F3F5F8] focus-visible:outline-none focus-visible:border-[#E5AD24]/60 transition-colors duration-150 ease-out"
                >
                  {[
                    'Pagedangan (Kab. Tangerang)',
                    'Tangerang Selatan',
                    'Jakarta',
                    'Bandung',
                    'Surabaya',
                    'Semarang',
                    'Yogyakarta',
                    'Medan',
                    'Makassar',
                  ].map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    )
                  )}
                </select>
              </div>

              <div>
                <span className="block text-xs font-medium text-[#475569] dark:text-[#949CAD] mb-2">
                  Durasi iqomah (menit)
                </span>
                <div className="grid grid-cols-5 gap-2">
                  {(
                    [
                      { key: 'iqomah_fajr', label: 'Subuh' },
                      { key: 'iqomah_dhuhr', label: 'Dzuhur' },
                      { key: 'iqomah_asr', label: 'Ashar' },
                      { key: 'iqomah_maghrib', label: 'Maghrib' },
                      { key: 'iqomah_isha', label: 'Isya' },
                    ] as const
                  ).map((item) => (
                    <div key={item.key}>
                      <label
                        htmlFor={item.key}
                        className="block text-[11px] text-[#64748B] dark:text-[#5F6778] mb-1 text-center"
                      >
                        {item.label}
                      </label>
                      <input
                        id={item.key}
                        type="number"
                        min="1"
                        max="60"
                        value={jamSettings[item.key]}
                        onChange={(e) =>
                          setJamSettings({
                            ...jamSettings,
                            [item.key]: Math.max(1, parseInt(e.target.value, 10) || 1),
                          })
                        }
                        className="w-full px-1 py-1.5 rounded-lg bg-[#F7F8FA] dark:bg-[#0B0E14] border border-[#0F172A]/[0.08] dark:border-white/[0.08] text-xs text-center font-mono tabular-nums text-[#0F172A] dark:text-[#F3F5F8] focus-visible:outline-none focus-visible:border-[#E5AD24]/60"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-[#475569] dark:text-[#949CAD] mb-2">
                  Koreksi jadwal sholat (± menit)
                </span>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {(
                    [
                      { key: 'offset_fajr', label: 'Subuh' },
                      { key: 'offset_sunrise', label: 'Syuruq' },
                      { key: 'offset_dhuhr', label: 'Dzuhur' },
                      { key: 'offset_asr', label: 'Ashar' },
                      { key: 'offset_maghrib', label: 'Maghrib' },
                      { key: 'offset_isha', label: 'Isya' },
                    ] as const
                  ).map((item) => (
                    <div key={item.key}>
                      <label
                        htmlFor={item.key}
                        className="block text-[11px] text-[#64748B] dark:text-[#5F6778] mb-1 text-center"
                      >
                        {item.label}
                      </label>
                      <input
                        id={item.key}
                        type="number"
                        min="-30"
                        max="30"
                        value={jamSettings[item.key] ?? 0}
                        onChange={(e) => {
                          const parsed = parseInt(e.target.value, 10);
                          setJamSettings({
                            ...jamSettings,
                            [item.key]: isNaN(parsed) ? 0 : Math.max(-30, Math.min(30, parsed)),
                          });
                        }}
                        className="w-full px-1 py-1.5 rounded-lg bg-[#F7F8FA] dark:bg-[#0B0E14] border border-[#0F172A]/[0.08] dark:border-white/[0.08] text-xs text-center font-mono tabular-nums text-[#0F172A] dark:text-[#F3F5F8] focus-visible:outline-none focus-visible:border-[#E5AD24]/60"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="jam-running-text"
                  className="block text-xs font-medium text-[#475569] dark:text-[#949CAD] mb-2"
                >
                  Teks info bawah
                </label>
                <textarea
                  id="jam-running-text"
                  rows={2}
                  value={jamSettings.running_text}
                  onChange={(e) => setJamSettings({ ...jamSettings, running_text: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#F7F8FA] dark:bg-[#0B0E14] border border-[#0F172A]/[0.08] dark:border-white/[0.08] text-xs text-[#0F172A] dark:text-[#F3F5F8] placeholder-[#94A3B8] dark:placeholder-[#5F6778] focus-visible:outline-none focus-visible:border-[#E5AD24]/60 transition-colors duration-150 ease-out resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={savingSettings}
                className="w-full px-4 py-2 rounded-lg bg-[#F1F3F7] dark:bg-[#181D29] hover:bg-[#E2E6EE] dark:hover:bg-[#202737] border border-[#0F172A]/[0.08] dark:border-white/[0.08] text-xs font-medium text-[#0F172A] dark:text-[#F3F5F8] transition-colors duration-150 ease-out disabled:opacity-50"
              >
                {savingSettings
                  ? 'Menyimpan...'
                  : settingsSaved
                  ? 'Pengaturan tersimpan'
                  : 'Simpan pengaturan jam'}
              </button>
            </form>
          </section>
          </div>

        {/* Right Column: Media Management List */}
        <section className="lg:col-span-7 bg-white dark:bg-[#11151E] shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none border border-[#0F172A]/[0.08] dark:border-white/[0.08] rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-6 py-5 border-b border-[#0F172A]/[0.08] dark:border-white/[0.08]">
            <div>
              <h2 className="text-base font-medium text-[#0F172A] dark:text-[#F3F5F8]">Antrean banner slideshow</h2>
              <p className="text-xs text-[#475569] dark:text-[#949CAD] mt-1 font-mono tabular-nums">
                {activeItems.length} tayang dari {items.length} slide · {totalCycleSeconds} dtk per siklus
              </p>
            </div>

            <button
              onClick={fetchItems}
              aria-label="Muat ulang daftar banner"
              className="p-2 rounded-lg bg-[#F1F3F7] dark:bg-[#181D29] hover:bg-[#E2E6EE] dark:hover:bg-[#202737] border border-[#0F172A]/[0.08] dark:border-white/[0.08] text-[#475569] dark:text-[#949CAD] hover:text-[#0F172A] dark:hover:text-[#F3F5F8] transition-colors duration-150 ease-out"
              title="Muat ulang data"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} strokeWidth={1.5} />
            </button>
          </div>

          {loading ? (
            <div className="py-12 text-center text-[#64748B] dark:text-[#5F6778] text-sm">Memuat data media...</div>
          ) : items.length === 0 ? (
            <div className="py-12 text-center text-[#64748B] dark:text-[#5F6778] text-sm">
              Belum ada media yang diunggah. Unggah file baru melalui formulir di samping.
            </div>
          ) : (
            <div className="divide-y divide-[#0F172A]/[0.08] dark:divide-white/[0.08]">
              {items.map((item, index) => {
                const schedState = getScheduleStatus(item);
                const statusLabel =
                  schedState === 'inactive'
                    ? 'Nonaktif'
                    : schedState === 'scheduled'
                    ? 'Terjadwal'
                    : schedState === 'expired'
                    ? 'Berakhir'
                    : 'Tayang';
                const statusDotColor =
                  schedState === 'active'
                    ? 'bg-[#E5AD24]'
                    : schedState === 'scheduled'
                    ? 'bg-[#3B82F6]'
                    : schedState === 'expired'
                    ? 'bg-[#DC2626] dark:bg-[#E07A7A]'
                    : 'bg-[#5F6778]';

                return (
                <div
                  key={item.id}
                  className={`px-6 py-4 transition-colors duration-150 ease-out space-y-3 ${
                    item.is_active
                      ? 'hover:bg-[#F7F8FA] dark:hover:bg-white/[0.02]'
                      : 'opacity-50 hover:bg-[#F7F8FA] dark:hover:bg-white/[0.02]/60 dark:hover:bg-white/[0.01] dark:bg-[#0B0E14]/60'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  {/* Left: Order Index, Thumbnail & Info */}
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-xs font-mono tabular-nums text-[#64748B] dark:text-[#5F6778] w-5 shrink-0">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <div className="relative w-24 h-16 rounded-lg overflow-hidden bg-[#F1F3F7] dark:bg-[#181D29] border border-[#0F172A]/[0.08] dark:border-white/[0.08] shrink-0">
                      {item.type === 'image' ? (
                        <img
                          src={item.url}
                          alt={item.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <video
                          src={item.url}
                          className="w-full h-full object-cover"
                          muted
                        />
                      )}
                      <div className="absolute top-1 left-1 bg-[#F7F8FA] dark:bg-[#0B0E14]/85 p-1 rounded border border-[#0F172A]/[0.08] dark:border-white/[0.08]">
                        {item.type === 'image' ? (
                          <FileImage className="w-3.5 h-3.5 text-[#0F172A] dark:text-[#F3F5F8]" strokeWidth={1.5} />
                        ) : (
                          <FileVideo className="w-3.5 h-3.5 text-[#0F172A] dark:text-[#F3F5F8]" strokeWidth={1.5} />
                        )}
                      </div>
                    </div>

                    <div className="min-w-0">
                      <h3 className="text-sm font-medium text-[#0F172A] dark:text-[#F3F5F8] truncate">{item.title}</h3>
                      <div className="flex items-center gap-3 text-xs text-[#475569] dark:text-[#949CAD] mt-1 flex-wrap">
                        <span>{item.type === 'video' ? 'Video' : 'Gambar'}</span>
                        <span className="text-[#64748B] dark:text-[#5F6778]">•</span>
                        <span className="flex items-center gap-1 font-mono tabular-nums">
                          <Clock className="w-3.5 h-3.5 text-[#64748B] dark:text-[#5F6778]" strokeWidth={1.5} />
                          {item.duration} dtk
                        </span>
                        <span className="text-[#64748B] dark:text-[#5F6778]">•</span>
                        <span
                          className={`inline-flex items-center gap-1.5 ${
                            schedState === 'active'
                              ? 'text-[#0F172A] dark:text-[#F3F5F8]'
                              : schedState === 'expired'
                              ? 'text-[#DC2626] dark:text-[#E07A7A]'
                              : 'text-[#64748B] dark:text-[#949CAD]'
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${statusDotColor}`} />
                          {statusLabel}
                        </span>
                      </div>
                      {(item.start_at || item.end_at) && (
                        <p className="text-[11px] font-mono text-[#64748B] dark:text-[#5F6778] mt-1">
                          {item.start_at ? `Naik: ${formatScheduleLabel(item.start_at)}` : 'Langsung naik'}
                          {' · '}
                          {item.end_at ? `Turun: ${formatScheduleLabel(item.end_at)}` : 'Tanpa batas'}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Right: Controls */}
                  <div className="flex items-center gap-2 border-t sm:border-t-0 border-[#0F172A]/[0.08] dark:border-white/[0.08] pt-3 sm:pt-0 justify-end">
                    {/* Reorder Buttons */}
                    <div className="flex items-center bg-[#F1F3F7] dark:bg-[#181D29] border border-[#0F172A]/[0.08] dark:border-white/[0.08] rounded-lg overflow-hidden mr-1">
                      <button
                        onClick={() => moveOrder(index, 'up')}
                        disabled={index === 0}
                        aria-label={`Naikkan urutan ${item.title}`}
                        className="p-2 hover:bg-[#E2E6EE] dark:hover:bg-[#202737] disabled:opacity-25 text-[#0F172A] dark:text-[#F3F5F8] transition-colors duration-150 ease-out"
                        title="Naikkan urutan"
                      >
                        <ArrowUp className="w-4 h-4" strokeWidth={1.5} />
                      </button>
                      <button
                        onClick={() => moveOrder(index, 'down')}
                        disabled={index === items.length - 1}
                        aria-label={`Turunkan urutan ${item.title}`}
                        className="p-2 hover:bg-[#E2E6EE] dark:hover:bg-[#202737] disabled:opacity-25 text-[#0F172A] dark:text-[#F3F5F8] transition-colors duration-150 ease-out border-l border-[#0F172A]/[0.08] dark:border-white/[0.08]"
                        title="Turunkan urutan"
                      >
                        <ArrowDown className="w-4 h-4" strokeWidth={1.5} />
                      </button>
                    </div>

                    {/* Quick Duration Input */}
                    <div className="flex items-center bg-[#F1F3F7] dark:bg-[#181D29] border border-[#0F172A]/[0.08] dark:border-white/[0.08] rounded-lg px-2 py-1.5">
                      <input
                        type="number"
                        min="1"
                        aria-label={`Durasi tampil ${item.title} dalam detik`}
                        value={item.duration}
                        onChange={(e) => updateDuration(item.id, parseInt(e.target.value, 10))}
                        className="w-10 bg-transparent text-xs text-center font-mono tabular-nums text-[#0F172A] dark:text-[#F3F5F8] focus:outline-none"
                      />
                      <span className="text-xs text-[#64748B] dark:text-[#5F6778] pr-1">dtk</span>
                    </div>

                    {/* Schedule Button */}
                    <button
                      onClick={() =>
                        editingScheduleId === item.id
                          ? setEditingScheduleId(null)
                          : startEditSchedule(item)
                      }
                      aria-label={`Atur jadwal ${item.title}`}
                      className={`p-2 rounded-lg border transition-colors duration-150 ease-out ${
                        item.start_at || item.end_at
                          ? 'bg-[#F1F3F7] dark:bg-[#181D29] border-[#E5AD24]/60 text-[#0F172A] dark:text-[#F3F5F8]'
                          : 'bg-[#F1F3F7] dark:bg-[#181D29] border-[#0F172A]/[0.08] dark:border-white/[0.08] text-[#475569] dark:text-[#949CAD] hover:text-[#0F172A] dark:hover:text-[#F3F5F8]'
                      }`}
                      title="Atur jadwal naik & takedown"
                    >
                      <Calendar className="w-4 h-4" strokeWidth={1.5} />
                    </button>

                    {/* Active Toggle */}
                    <button
                      onClick={() => toggleActive(item.id, item.is_active)}
                      aria-label={item.is_active ? `Sembunyikan ${item.title}` : `Tampilkan ${item.title}`}
                      className={`p-2 rounded-lg border transition-colors duration-150 ease-out ${
                        item.is_active
                          ? 'bg-[#1B2468] text-white border-[#1B2468] hover:bg-[#151C52] dark:bg-[#F3F5F8] dark:text-[#0B0E14] dark:border-[#F3F5F8] dark:hover:bg-[#E2E6EE]'
                          : 'bg-[#F1F3F7] dark:bg-[#181D29] border-[#0F172A]/[0.08] dark:border-white/[0.08] text-[#475569] dark:text-[#949CAD] hover:text-[#0F172A] dark:hover:text-[#F3F5F8]'
                      }`}
                      title={item.is_active ? 'Sembunyikan' : 'Tampilkan'}
                    >
                      {item.is_active ? (
                        <Eye className="w-4 h-4" strokeWidth={1.5} />
                      ) : (
                        <EyeOff className="w-4 h-4" strokeWidth={1.5} />
                      )}
                    </button>

                    {/* Delete Button / Inline Confirmation */}
                    {confirmDeleteId === item.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleDelete(item.id)}
                          className="px-2.5 py-2 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-medium transition-colors duration-150 ease-out"
                        >
                          Hapus
                        </button>
                        <button
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-2 rounded-lg bg-[#F1F3F7] dark:bg-[#181D29] hover:bg-[#E2E6EE] dark:hover:bg-[#202737] border border-[#0F172A]/[0.08] dark:border-white/[0.08] text-[#475569] dark:text-[#949CAD] hover:text-[#0F172A] dark:hover:text-[#F3F5F8] text-xs font-medium transition-colors duration-150 ease-out"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setConfirmDeleteId(item.id)}
                        aria-label={`Hapus ${item.title}`}
                        className="p-2 rounded-lg bg-[#F1F3F7] dark:bg-[#181D29] border border-[#0F172A]/[0.08] dark:border-white/[0.08] text-[#475569] dark:text-[#949CAD] hover:text-[#DC2626] dark:hover:text-[#D97777] hover:bg-[#E2E6EE] dark:hover:bg-[#202737] transition-colors duration-150 ease-out"
                        title="Hapus media"
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                      </button>
                    )}
                  </div>
                  </div>

                  {/* Inline Schedule Editor */}
                  {editingScheduleId === item.id && (
                    <div className="p-3 rounded-xl bg-[#F7F8FA] dark:bg-[#0B0E14] border border-[#0F172A]/[0.08] dark:border-white/[0.08] grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                      <div className="sm:col-span-4">
                        <label className="block text-[11px] text-[#64748B] dark:text-[#949CAD] mb-1">
                          Mulai tayang
                        </label>
                        <input
                          type="datetime-local"
                          value={editStartAt}
                          onChange={(e) => setEditStartAt(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#11151E] border border-[#0F172A]/[0.12] dark:border-white/[0.12] text-xs font-mono tabular-nums text-[#0F172A] dark:text-[#F3F5F8]"
                        />
                      </div>
                      <div className="sm:col-span-4">
                        <label className="block text-[11px] text-[#64748B] dark:text-[#949CAD] mb-1">
                          Takedown otomatis
                        </label>
                        <input
                          type="datetime-local"
                          value={editEndAt}
                          onChange={(e) => setEditEndAt(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#11151E] border border-[#0F172A]/[0.12] dark:border-white/[0.12] text-xs font-mono tabular-nums text-[#0F172A] dark:text-[#F3F5F8]"
                        />
                      </div>
                      <div className="sm:col-span-4 flex items-center justify-end gap-1.5">
                        {(editStartAt || editEndAt) && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditStartAt('');
                              setEditEndAt('');
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-[#F1F3F7] dark:bg-[#181D29] border border-[#0F172A]/[0.08] dark:border-white/[0.08] text-xs text-[#475569] dark:text-[#949CAD]"
                          >
                            Reset
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setEditingScheduleId(null)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#F1F3F7] dark:bg-[#181D29] border border-[#0F172A]/[0.08] dark:border-white/[0.08] text-xs text-[#475569] dark:text-[#949CAD]"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          disabled={savingSchedule}
                          onClick={() => handleSaveSchedule(item.id)}
                          className="px-3 py-1.5 rounded-lg bg-[#1B2468] hover:bg-[#151C52] dark:bg-[#F3F5F8] dark:hover:bg-[#E2E6EE] disabled:opacity-40 text-white dark:text-[#0B0E14] text-xs font-medium"
                        >
                          {savingSchedule ? 'Menyimpan...' : 'Simpan'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
                );
              })}
            </div>
          )}
        </section>
        </div>
      </main>
    </div>
  );
}
