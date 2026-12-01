'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock, Mail, Tv, AlertCircle, ArrowRight, Eye, EyeOff, Sun, Moon } from 'lucide-react';
import Link from 'next/link';
import { useAdminTheme } from '@/lib/use-admin-theme';

export default function AdminLoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const router = useRouter();
  const { theme, toggleTheme } = useAdminTheme();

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
    <div className="min-h-screen w-full bg-[#F7F8FA] dark:bg-[#0B0E14] text-[#0F172A] dark:text-[#F3F5F8] flex flex-col justify-center items-center p-6 font-sans relative transition-colors duration-150 ease-out">
      {/* Theme Switch */}
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={theme === 'dark' ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
        title={theme === 'dark' ? 'Mode terang' : 'Mode gelap'}
        className="fixed top-4 right-4 p-2 rounded-lg bg-white dark:bg-[#11151E] hover:bg-[#F1F3F7] dark:hover:bg-[#181D29] border border-[#0F172A]/[0.08] dark:border-white/[0.08] text-[#475569] dark:text-[#949CAD] hover:text-[#0F172A] dark:hover:text-[#F3F5F8] transition-colors duration-150 ease-out"
      >
        {theme === 'dark' ? (
          <Sun className="w-4 h-4" strokeWidth={1.5} />
        ) : (
          <Moon className="w-4 h-4" strokeWidth={1.5} />
        )}
      </button>

      <div className="w-full max-w-sm">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center mb-8">
          <img
            src="/logo.png"
            alt="Logo Masjid Nur Al Iman"
            className="w-12 h-11 object-contain mb-4"
          />
          <h1 className="text-lg font-medium tracking-tight text-[#0F172A] dark:text-[#F3F5F8]">
            Masjid Nur Al Iman
          </h1>
          <p className="text-xs text-[#64748B] dark:text-[#949CAD] mt-1">
            Konsol penayangan Smart TV
          </p>
        </div>

        {/* Form Surface */}
        <div className="bg-white dark:bg-[#11151E] border border-[#0F172A]/[0.08] dark:border-white/[0.08] rounded-xl p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none">
          {errorMsg && (
            <div
              role="alert"
              className="mb-4 p-3 rounded-lg bg-[#FEF2F2] dark:bg-[#181D29] border border-[#B91C1C]/20 dark:border-[#E07A7A]/30 flex items-start gap-2 text-[#B91C1C] dark:text-[#E07A7A] text-xs leading-relaxed"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="admin-email"
                className="block text-xs font-medium text-[#475569] dark:text-[#949CAD] mb-2"
              >
                Email admin
              </label>
              <div className="relative">
                <Mail
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94A3B8] dark:text-[#5F6778]"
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
                  className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#F7F8FA] dark:bg-[#0B0E14] border border-[#0F172A]/[0.12] dark:border-white/[0.08] text-sm text-[#0F172A] dark:text-[#F3F5F8] placeholder-[#94A3B8] dark:placeholder-[#5F6778] focus-visible:outline-none focus-visible:border-[#1B2468] dark:focus-visible:border-[#E5AD24]/70 focus-visible:bg-white dark:focus-visible:bg-[#0B0E14] transition-colors duration-150 ease-out"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs font-medium text-[#475569] dark:text-[#949CAD] mb-2"
              >
                Password
              </label>
              <div className="relative">
                <Lock
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94A3B8] dark:text-[#5F6778]"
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
                  className="w-full pl-9 pr-10 py-2 rounded-lg bg-[#F7F8FA] dark:bg-[#0B0E14] border border-[#0F172A]/[0.12] dark:border-white/[0.08] text-sm text-[#0F172A] dark:text-[#F3F5F8] placeholder-[#94A3B8] dark:placeholder-[#5F6778] focus-visible:outline-none focus-visible:border-[#1B2468] dark:focus-visible:border-[#E5AD24]/70 focus-visible:bg-white dark:focus-visible:bg-[#0B0E14] transition-colors duration-150 ease-out"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#94A3B8] dark:text-[#5F6778] hover:text-[#0F172A] dark:hover:text-[#F3F5F8] transition-colors duration-150 ease-out"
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
              className="w-full mt-2 py-2.5 px-4 rounded-lg bg-[#1B2468] hover:bg-[#151C52] dark:bg-[#F3F5F8] dark:hover:bg-[#E2E6EE] active:scale-[0.99] disabled:opacity-50 text-white dark:text-[#0B0E14] font-medium text-sm flex items-center justify-center gap-2 transition-[background-color,transform] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2468]/40 dark:focus-visible:ring-[#E5AD24]/70"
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

        <div className="mt-6 text-center">
          <Link
            href="/display"
            className="inline-flex items-center gap-2 text-xs text-[#64748B] dark:text-[#949CAD] hover:text-[#0F172A] dark:hover:text-[#F3F5F8] transition-colors duration-150 ease-out"
          >
            <Tv className="w-4 h-4" strokeWidth={1.5} />
            <span>Buka tampilan Smart TV</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
