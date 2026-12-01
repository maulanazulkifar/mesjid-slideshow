'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { MediaItem } from '@/types';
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
} from 'lucide-react';
import Link from 'next/link';

export default function AdminDashboardPage() {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const router = useRouter();

  // Form Upload state
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [title, setTitle] = useState('');
  const [duration, setDuration] = useState<number>(10);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadStatus, setUploadStatus] = useState<string>('');
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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
        if (data.authenticated && data.user) {
          setUserEmail(data.user.email || 'Admin');
        }
      } catch (err) {
        console.error('Session check error:', err);
      }
    };
    checkSession();
  }, []);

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
  }, [fetchItems]);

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
    <div className="min-h-screen bg-[#111110] text-[#F4F3EE] font-sans pb-16">
      {/* Header */}
      <header className="border-b border-white/[0.08] bg-[#111110]/90 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#181816] border border-white/[0.08] flex items-center justify-center shrink-0">
              <Tv className="w-4 h-4 text-[#D4A853]" strokeWidth={1.5} />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-medium text-[#F4F3EE] truncate">
                Admin TV Masjid Nur Al Iman
              </h1>
              <p className="text-xs text-[#6E6C65] truncate">
                {userEmail || 'Pengelola banner Smart TV'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/display"
              target="_blank"
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#181816] hover:bg-[#201F1C] text-xs font-medium text-[#F4F3EE] transition-colors duration-150 ease-out border border-white/[0.08]"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#D4A853]" />
              <span>Tampilan TV</span>
            </Link>

            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#181816] hover:bg-[#201F1C] text-xs font-medium text-[#A3A199] hover:text-[#F4F3EE] border border-white/[0.08] transition-colors duration-150 ease-out"
            >
              <LogOut className="w-4 h-4" strokeWidth={1.5} />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6 space-y-6">
        {/* Compact Summary Strip */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-[#181816] border border-white/[0.08] rounded-xl p-4">
            <p className="text-xs text-[#A3A199]">Sedang tayang</p>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-medium text-[#F4F3EE] font-mono tabular-nums">
                {activeItems.length}
              </span>
              <span className="text-xs text-[#6E6C65] font-mono tabular-nums">
                dari {items.length} slide
              </span>
            </div>
          </div>

          <div className="bg-[#181816] border border-white/[0.08] rounded-xl p-4">
            <p className="text-xs text-[#A3A199]">Durasi satu siklus</p>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-medium text-[#F4F3EE] font-mono tabular-nums">
                {totalCycleSeconds}
              </span>
              <span className="text-xs text-[#6E6C65]">detik</span>
            </div>
          </div>

          <div className="bg-[#181816] border border-white/[0.08] rounded-xl p-4">
            <p className="text-xs text-[#A3A199]">Komposisi media</p>
            <div className="flex items-baseline gap-3 mt-1">
              <span className="text-2xl font-medium text-[#F4F3EE] font-mono tabular-nums">
                {imageCount}
              </span>
              <span className="text-xs text-[#6E6C65]">gambar</span>
              <span className="text-[#6E6C65]">•</span>
              <span className="text-2xl font-medium text-[#F4F3EE] font-mono tabular-nums">
                {videoCount}
              </span>
              <span className="text-xs text-[#6E6C65]">video</span>
            </div>
          </div>
        </section>

        {/* Global Status / Error Banner */}
        {errorMsg && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-[#201F1C] border border-[#D97777]/30 flex items-center gap-2 text-[#D97777] text-xs"
          >
            <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
            <span>{errorMsg}</span>
          </div>
        )}

        {uploadSuccess && (
          <div
            role="status"
            className="p-3 rounded-lg bg-[#201F1C] border border-[#6BBF8E]/30 flex items-center gap-2 text-[#6BBF8E] text-xs"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.5} />
            <span>Media berhasil diunggah dan ditambahkan ke slideshow</span>
          </div>
        )}

        {/* 2-Column Broadcast Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Upload Media Form */}
          <section className="lg:col-span-5 lg:sticky lg:top-24 bg-[#181816] border border-white/[0.08] rounded-2xl p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-base font-medium text-[#F4F3EE]">Tambah banner baru</h2>
                <p className="text-xs text-[#6E6C65] mt-1">
                  Unggah gambar atau video untuk antrean TV
                </p>
              </div>
              <Sliders className="w-4 h-4 text-[#6E6C65]" strokeWidth={1.5} />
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
              className={`border border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853]/60 ${
                isDragging
                  ? 'border-[#D4A853] bg-[#201F1C]'
                  : 'border-white/[0.14] hover:border-[#D4A853]/60 bg-[#111110]'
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
                  <div className="w-28 h-16 rounded-lg overflow-hidden bg-[#201F1C] border border-white/[0.08] shrink-0">
                    {file.type.startsWith('video/') ? (
                      <video src={previewUrl} className="w-full h-full object-cover" muted />
                    ) : (
                      <img src={previewUrl} alt={file.name} className="w-full h-full object-cover" />
                    )}
                  </div>
                  <div className="min-w-0 text-center sm:text-left">
                    <p className="text-sm font-medium text-[#F4F3EE] truncate max-w-xs">
                      {file.name}
                    </p>
                    <p className="text-xs text-[#A3A199] mt-1 font-mono tabular-nums">
                      {(file.size / (1024 * 1024)).toFixed(2)} MB • {file.type || 'file'}
                    </p>
                    <p className="text-xs text-[#6E6C65] mt-1">
                      Klik atau seret file lain untuk mengganti
                    </p>
                  </div>
                </div>
              ) : (
                <div>
                  <div className="w-12 h-12 rounded-lg bg-[#181816] border border-white/[0.08] flex items-center justify-center mx-auto mb-3">
                    <UploadCloud className="w-5 h-5 text-[#A3A199]" strokeWidth={1.5} />
                  </div>
                  <p className="text-sm font-medium text-[#F4F3EE]">
                    {isDragging ? 'Lepaskan file di sini' : 'Klik atau seret file gambar atau video ke sini'}
                  </p>
                  <p className="text-xs text-[#6E6C65] mt-1">
                    Mendukung JPG, PNG, WebP, MP4, WebM
                  </p>
                </div>
              )}
            </div>

            {/* Inputs */}
            <div className="space-y-4">
              <div>
                <label htmlFor="banner-title" className="block text-xs font-medium text-[#A3A199] mb-2">
                  Judul banner
                </label>
                <input
                  id="banner-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Misal: Jadwal Kajian Jumat"
                  className="w-full px-3 py-2 rounded-lg bg-[#111110] border border-white/[0.08] text-sm text-[#F4F3EE] placeholder-[#6E6C65] focus-visible:outline-none focus-visible:border-[#D4A853]/60 transition-colors duration-150 ease-out"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label htmlFor="banner-duration" className="block text-xs font-medium text-[#A3A199]">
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
                            ? 'bg-[#201F1C] border-[#D4A853]/60 text-[#F4F3EE]'
                            : 'bg-transparent border-white/[0.08] text-[#6E6C65] hover:text-[#A3A199]'
                        }`}
                      >
                        {preset}d
                      </button>
                    ))}
                  </div>
                </div>
                <div className="relative">
                  <Clock
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6E6C65]"
                    strokeWidth={1.5}
                  />
                  <input
                    id="banner-duration"
                    type="number"
                    min="1"
                    value={duration}
                    onChange={(e) => setDuration(parseInt(e.target.value, 10))}
                    className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#111110] border border-white/[0.08] text-sm text-[#F4F3EE] focus-visible:outline-none focus-visible:border-[#D4A853]/60 transition-colors duration-150 ease-out font-mono tabular-nums"
                  />
                </div>
              </div>
            </div>

            {uploading && (
              <div className="space-y-2 p-4 rounded-lg bg-[#201F1C] border border-white/[0.08]">
                <div className="flex justify-between text-xs text-[#A3A199]">
                  <span>{uploadStatus}</span>
                  <span className="font-mono tabular-nums font-medium text-[#F4F3EE]">
                    {uploadProgress}%
                  </span>
                </div>
                <div className="w-full bg-[#111110] rounded-full h-1.5 overflow-hidden">
                  <div
                    className="bg-[#D4A853] h-1.5 rounded-full transition-[width] duration-200 ease-out"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={uploading || !file}
              className="w-full px-5 py-2.5 rounded-lg bg-[#F4F3EE] hover:bg-[#E5E3DC] active:scale-[0.99] disabled:opacity-40 text-[#111110] font-medium text-sm flex items-center justify-center gap-2 transition-[background-color,transform] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853]/60"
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

        {/* Right Column: Media Management List */}
        <section className="lg:col-span-7 bg-[#181816] border border-white/[0.08] rounded-2xl p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-base font-medium text-[#F4F3EE]">Antrean banner slideshow</h2>
              <p className="text-xs text-[#6E6C65] mt-1">
                Urutan penayangan di Smart TV mengikuti daftar ini
              </p>
            </div>

            <button
              onClick={fetchItems}
              aria-label="Muat ulang daftar banner"
              className="p-2 rounded-lg bg-[#201F1C] hover:bg-[#2A2824] border border-white/[0.08] text-[#A3A199] hover:text-[#F4F3EE] transition-colors duration-150 ease-out"
              title="Muat ulang data"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} strokeWidth={1.5} />
            </button>
          </div>

          {loading ? (
            <div className="py-12 text-center text-[#6E6C65] text-sm">Memuat data media...</div>
          ) : items.length === 0 ? (
            <div className="py-12 text-center text-[#6E6C65] text-sm">
              Belum ada media yang diunggah. Unggah file baru melalui formulir di samping.
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((item, index) => (
                <div
                  key={item.id}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-xl border transition-colors duration-150 ease-out gap-4 ${
                    item.is_active
                      ? 'bg-[#111110] border-white/[0.08]'
                      : 'bg-[#111110]/60 border-white/[0.05] opacity-60'
                  }`}
                >
                  {/* Left: Order Index, Thumbnail & Info */}
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-xs font-mono tabular-nums text-[#6E6C65] w-5 shrink-0">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <div className="relative w-24 h-16 rounded-lg overflow-hidden bg-[#201F1C] border border-white/[0.08] shrink-0">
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
                      <div className="absolute top-1 left-1 bg-[#111110]/85 p-1 rounded border border-white/[0.08]">
                        {item.type === 'image' ? (
                          <FileImage className="w-3.5 h-3.5 text-[#F4F3EE]" strokeWidth={1.5} />
                        ) : (
                          <FileVideo className="w-3.5 h-3.5 text-[#F4F3EE]" strokeWidth={1.5} />
                        )}
                      </div>
                    </div>

                    <div className="min-w-0">
                      <h3 className="text-sm font-medium text-[#F4F3EE] truncate">{item.title}</h3>
                      <div className="flex items-center gap-3 text-xs text-[#A3A199] mt-1">
                        <span>{item.type === 'video' ? 'Video' : 'Gambar'}</span>
                        <span className="text-[#6E6C65]">•</span>
                        <span className="flex items-center gap-1 font-mono tabular-nums">
                          <Clock className="w-3.5 h-3.5 text-[#6E6C65]" strokeWidth={1.5} />
                          {item.duration} dtk
                        </span>
                        <span className="text-[#6E6C65]">•</span>
                        <span
                          className={`inline-flex items-center gap-1.5 ${
                            item.is_active ? 'text-[#F4F3EE]' : 'text-[#6E6C65]'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              item.is_active ? 'bg-[#D4A853]' : 'bg-[#6E6C65]'
                            }`}
                          />
                          {item.is_active ? 'Tayang' : 'Nonaktif'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Controls */}
                  <div className="flex items-center gap-2 border-t sm:border-t-0 border-white/[0.08] pt-3 sm:pt-0 justify-end">
                    {/* Reorder Buttons */}
                    <div className="flex items-center bg-[#201F1C] border border-white/[0.08] rounded-lg overflow-hidden mr-1">
                      <button
                        onClick={() => moveOrder(index, 'up')}
                        disabled={index === 0}
                        aria-label={`Naikkan urutan ${item.title}`}
                        className="p-2 hover:bg-[#2A2824] disabled:opacity-25 text-[#F4F3EE] transition-colors duration-150 ease-out"
                        title="Naikkan urutan"
                      >
                        <ArrowUp className="w-4 h-4" strokeWidth={1.5} />
                      </button>
                      <button
                        onClick={() => moveOrder(index, 'down')}
                        disabled={index === items.length - 1}
                        aria-label={`Turunkan urutan ${item.title}`}
                        className="p-2 hover:bg-[#2A2824] disabled:opacity-25 text-[#F4F3EE] transition-colors duration-150 ease-out border-l border-white/[0.08]"
                        title="Turunkan urutan"
                      >
                        <ArrowDown className="w-4 h-4" strokeWidth={1.5} />
                      </button>
                    </div>

                    {/* Quick Duration Input */}
                    <div className="flex items-center bg-[#201F1C] border border-white/[0.08] rounded-lg px-2 py-1.5">
                      <input
                        type="number"
                        min="1"
                        aria-label={`Durasi tampil ${item.title} dalam detik`}
                        value={item.duration}
                        onChange={(e) => updateDuration(item.id, parseInt(e.target.value, 10))}
                        className="w-10 bg-transparent text-xs text-center font-mono tabular-nums text-[#F4F3EE] focus:outline-none"
                      />
                      <span className="text-xs text-[#6E6C65] pr-1">dtk</span>
                    </div>

                    {/* Active Toggle */}
                    <button
                      onClick={() => toggleActive(item.id, item.is_active)}
                      aria-label={item.is_active ? `Sembunyikan ${item.title}` : `Tampilkan ${item.title}`}
                      className={`p-2 rounded-lg border transition-colors duration-150 ease-out ${
                        item.is_active
                          ? 'bg-[#F4F3EE] text-[#111110] border-[#F4F3EE] hover:bg-[#E5E3DC]'
                          : 'bg-[#201F1C] border-white/[0.08] text-[#A3A199] hover:text-[#F4F3EE]'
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
                          className="px-2.5 py-2 rounded-lg bg-[#D97777] hover:bg-[#C66565] text-[#111110] text-xs font-medium transition-colors duration-150 ease-out"
                        >
                          Hapus
                        </button>
                        <button
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-2 rounded-lg bg-[#201F1C] hover:bg-[#2A2824] border border-white/[0.08] text-[#A3A199] hover:text-[#F4F3EE] text-xs font-medium transition-colors duration-150 ease-out"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setConfirmDeleteId(item.id)}
                        aria-label={`Hapus ${item.title}`}
                        className="p-2 rounded-lg bg-[#201F1C] border border-white/[0.08] text-[#A3A199] hover:text-[#D97777] hover:bg-[#2A2824] transition-colors duration-150 ease-out"
                        title="Hapus media"
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
        </div>
      </main>
    </div>
  );
}
