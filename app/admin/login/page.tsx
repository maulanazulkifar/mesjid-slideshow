'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock, Mail, Tv, AlertCircle, ArrowRight, Eye, EyeOff, Radio, Layers, Clock } from 'lucide-react';
import Link from 'next/link';

export default function AdminLoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok || data.error) {
        setErrorMsg(data.error || 'Gagal masuk. Periksa kembali email dan password Anda.');
      } else {
        router.push('/admin/dashboard');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Terjadi kesalahan sistem.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#111110] text-[#F4F3EE] flex items-center justify-center p-4 sm:p-8 font-sans">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 bg-[#181816] border border-white/[0.08] rounded-2xl overflow-hidden">
        {/* Left Panel: Brand & Context */}
        <div className="lg:col-span-6 p-6 sm:p-10 bg-[#151513] border-b lg:border-b-0 lg:border-r border-white/[0.08] flex flex-col justify-between gap-8">
          <div>
            <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-[#201F1C] border border-white/[0.08] mb-6">
              <Tv className="w-4 h-4 text-[#D4A853]" strokeWidth={1.5} />
              <span className="text-xs font-medium text-[#F4F3EE]">
                Masjid Nur Al Iman
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl font-medium tracking-tight text-[#F4F3EE] leading-snug">
              Konsol penayangan layar informasi masjid
            </h1>
            <p className="text-sm text-[#A3A199] mt-3 leading-relaxed">
              Kelola jadwal banner kajian, pengumuman jamaah, dan video informasi yang tampil di Smart TV masjid secara terpusat.
            </p>
          </div>

          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#201F1C] border border-white/[0.08] flex items-center justify-center shrink-0">
                <Radio className="w-4 h-4 text-[#D4A853]" strokeWidth={1.5} />
              </div>
              <div>
                <p className="text-xs font-medium text-[#F4F3EE]">Sinkronisasi langsung ke TV</p>
                <p className="text-xs text-[#6E6C65] mt-0.5">
                  Perubahan urutan atau status tayang langsung diperbarui di layar
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#201F1C] border border-white/[0.08] flex items-center justify-center shrink-0">
                <Layers className="w-4 h-4 text-[#A3A199]" strokeWidth={1.5} />
              </div>
              <div>
                <p className="text-xs font-medium text-[#F4F3EE]">Dukungan gambar dan video HD</p>
                <p className="text-xs text-[#6E6C65] mt-0.5">
                  Mendukung poster JPG/PNG/WebP serta video MP4 dan WebM
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#201F1C] border border-white/[0.08] flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4 text-[#A3A199]" strokeWidth={1.5} />
              </div>
              <div>
                <p className="text-xs font-medium text-[#F4F3EE]">Kontrol durasi tiap slide</p>
                <p className="text-xs text-[#6E6C65] mt-0.5">
                  Atur lama tampil per banner sesuai kebutuhan informasi
                </p>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-white/[0.08]">
            <Link
              href="/display"
              className="inline-flex items-center gap-2 text-xs font-medium text-[#A3A199] hover:text-[#F4F3EE] transition-colors duration-150 ease-out"
            >
              <Tv className="w-4 h-4" strokeWidth={1.5} />
              <span>Buka tampilan Smart TV</span>
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
            </Link>
          </div>
        </div>

        {/* Right Panel: Sign-in Form */}
        <div className="lg:col-span-6 p-6 sm:p-10 flex flex-col justify-center">
          <div className="mb-6">
            <h2 className="text-lg font-medium text-[#F4F3EE]">Masuk ke panel admin</h2>
            <p className="text-xs text-[#A3A199] mt-1">
              Gunakan akun takmir yang terdaftar untuk melanjutkan
            </p>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mb-6 p-3 rounded-lg bg-[#201F1C] border border-[#D97777]/30 flex items-start gap-2 text-[#D97777] text-xs leading-relaxed"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="admin-email" className="block text-xs font-medium text-[#A3A199] mb-2">
                Email admin
              </label>
              <div className="relative">
                <Mail
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6E6C65]"
                  strokeWidth={1.5}
                />
                <input
                  id="admin-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@masjid.id"
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-[#111110] border border-white/[0.08] text-sm text-[#F4F3EE] placeholder-[#6E6C65] focus-visible:outline-none focus-visible:border-[#D4A853]/60 transition-colors duration-150 ease-out"
                />
              </div>
            </div>

            <div>
              <label htmlFor="admin-password" className="block text-xs font-medium text-[#A3A199] mb-2">
                Password
              </label>
              <div className="relative">
                <Lock
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6E6C65]"
                  strokeWidth={1.5}
                />
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password"
                  className="w-full pl-9 pr-10 py-2.5 rounded-lg bg-[#111110] border border-white/[0.08] text-sm text-[#F4F3EE] placeholder-[#6E6C65] focus-visible:outline-none focus-visible:border-[#D4A853]/60 transition-colors duration-150 ease-out"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#6E6C65] hover:text-[#F4F3EE] transition-colors duration-150 ease-out"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" strokeWidth={1.5} />
                  ) : (
                    <Eye className="w-4 h-4" strokeWidth={1.5} />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-2.5 px-4 rounded-lg bg-[#F4F3EE] hover:bg-[#E5E3DC] active:scale-[0.99] disabled:opacity-50 text-[#111110] font-medium text-sm flex items-center justify-center gap-2 transition-[background-color,transform] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853]/60"
            >
              {loading ? (
                <span>Memproses...</span>
              ) : (
                <>
                  <span>Masuk</span>
                  <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
