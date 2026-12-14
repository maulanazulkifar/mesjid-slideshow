'use client';

import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import * as XLSX from 'xlsx';
import { InvitationGuest } from '@/types';
import { useAdminTheme } from '@/lib/use-admin-theme';
import {
  Sun,
  Moon,
  LogOut,
  Plus,
  Send,
  Copy,
  Check,
  Trash2,
  Search,
  AlertCircle,
  CheckCircle2,
  MessageSquare,
  Users,
  ArrowLeft,
  RefreshCw,
  Pencil,
  FileSpreadsheet,
  Download,
  X,
} from 'lucide-react';

const DEFAULT_BASE_URL = 'https://nikahmassal2026.vercel.app/';

const DEFAULT_TEMPLATE = `Assalamu'alaikum Wr. Wb.

Yth. Bapak/Ibu/Saudara/i *{nama}*,

Dengan memohon rahmat dan ridho Allah SWT, kami mengundang Anda untuk menghadiri acara *Nikah Massal Masjid Nur Al Iman Pagedangan 2026*.

Informasi lengkap acara dapat diakses melalui tautan undangan berikut:
{link}

Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu.

Wassalamu'alaikum Wr. Wb.
Panitia Nikah Massal Masjid Nur Al Iman`;

function buildInvitationLink(baseUrl: string, guestName: string): string {
  const cleanBase = (baseUrl || DEFAULT_BASE_URL).trim();
  try {
    const url = new URL(cleanBase.startsWith('http') ? cleanBase : `https://${cleanBase}`);
    url.searchParams.set('to', guestName.trim());
    return url.toString();
  } catch {
    const separator = cleanBase.includes('?') ? '&' : '?';
    const params = new URLSearchParams({ to: guestName.trim() }).toString();
    return `${cleanBase}${separator}${params}`;
  }
}

function buildMessage(template: string, guestName: string, link: string): string {
  return template
    .replace(/\{nama\}/gi, guestName.trim())
    .replace(/\{link\}/gi, link);
}

export default function UndanganPage() {
  const router = useRouter();
  const { theme, toggleTheme } = useAdminTheme();

  const [guests, setGuests] = useState<InvitationGuest[]>([]);
  const [loading, setLoading] = useState(true);

  // Add guest state
  const [inputMode, setInputMode] = useState<'single' | 'bulk' | 'excel'>('single');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [excelFileName, setExcelFileName] = useState('');
  const [excelRows, setExcelRows] = useState<{ name: string; phone: string }[]>([]);
  const excelInputRef = useRef<HTMLInputElement | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Message & URL template state (persisted in localStorage)
  const [baseUrl, setBaseUrl] = useState(DEFAULT_BASE_URL);
  const [template, setTemplate] = useState(DEFAULT_TEMPLATE);

  // List UI state
  const [activePanel, setActivePanel] = useState<'none' | 'add' | 'template'>('none');
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'pending' | 'sent'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [templateSaved, setTemplateSaved] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editStatus, setEditStatus] = useState<'pending' | 'sent'>('pending');
  const [savingEdit, setSavingEdit] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    const savedBase = localStorage.getItem('undangan_base_url');
    const savedTpl = localStorage.getItem('undangan_template');
    if (savedBase) setBaseUrl(savedBase);
    if (savedTpl) setTemplate(savedTpl);
  }, []);

  const handleBaseUrlChange = (val: string) => {
    setBaseUrl(val);
    localStorage.setItem('undangan_base_url', val);
  };

  const handleTemplateChange = (val: string) => {
    setTemplate(val);
    localStorage.setItem('undangan_template', val);
  };

  const handleSaveTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    localStorage.setItem('undangan_base_url', baseUrl.trim() || DEFAULT_BASE_URL);
    localStorage.setItem('undangan_template', template);
    setTemplateSaved(true);
    setSuccessMsg('Pengaturan pesan WhatsApp tersimpan');
    setTimeout(() => setTemplateSaved(false), 2500);
  };

  const handleResetTemplate = () => {
    setBaseUrl(DEFAULT_BASE_URL);
    setTemplate(DEFAULT_TEMPLATE);
    localStorage.setItem('undangan_base_url', DEFAULT_BASE_URL);
    localStorage.setItem('undangan_template', DEFAULT_TEMPLATE);
    setSuccessMsg('Pesan WhatsApp dikembalikan ke bawaan');
  };

  const fetchGuests = useCallback(async () => {
    setLoading(true);
    try {
      const guestsRes = await fetch('/api/invitations');
      const guestsData = await guestsRes.json();
      if (guestsRes.ok && guestsData.guests) {
        setGuests(guestsData.guests as InvitationGuest[]);
      } else if (guestsData.error) {
        setErrorMsg(guestsData.error);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Gagal memuat daftar tamu');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const checkSessionAndLoad = async () => {
      try {
        const res = await fetch('/api/auth/session');
        const data = await res.json();
        if (!res.ok || !data.authenticated) {
          router.replace('/admin/login');
          return;
        }
        fetchGuests();
      } catch {
        router.replace('/admin/login');
      }
    };
    checkSessionAndLoad();
  }, [fetchGuests, router]);

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      router.push('/admin/login');
    }
  };

  const handleAddSingle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const res = await fetch('/api/invitations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), phone: phone.trim() }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Gagal menambahkan tamu');
      }
      setGuests((prev) => [data.guest as InvitationGuest, ...prev]);
      setName('');
      setPhone('');
      setSuccessMsg(`Tamu "${data.guest.name}" berhasil ditambahkan`);
    } catch (err: any) {
      setErrorMsg(err.message || 'Gagal menambahkan tamu');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadTemplate = () => {
    const sampleData = [
      { Nama: 'Nadia Aridga', 'No WA': '081234567890' },
      { Nama: 'Ahmad Fauzi', 'No WA': '081398765432' },
    ];
    const ws = XLSX.utils.json_to_sheet(sampleData);
    ws['!cols'] = [{ wch: 28 }, { wch: 18 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Daftar Tamu');
    XLSX.writeFile(wb, 'template-tamu-nikah-massal.xlsx');
  };

  const handleExcelFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const buffer = await selected.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) {
        throw new Error('File Excel kosong');
      }
      const sheet = workbook.Sheets[firstSheetName];
      const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

      if (rawRows.length === 0) {
        throw new Error('Tidak ada baris data di dalam file Excel');
      }

      const headers = Object.keys(rawRows[0]);
      const nameKey =
        headers.find((h) => /nama|name|tamu/i.test(h)) || headers[0];
      const phoneKey =
        headers.find((h) => /wa|whatsapp|hp|phone|telp|telepon|nomor/i.test(h)) || headers[1];

      const parsed = rawRows
        .map((row) => ({
          name: String(row[nameKey] ?? '').trim(),
          phone: phoneKey ? String(row[phoneKey] ?? '').trim() : '',
        }))
        .filter((r) => r.name.length > 0);

      if (parsed.length === 0) {
        throw new Error('Kolom nama tamu tidak ditemukan atau semua baris kosong');
      }

      setExcelFileName(selected.name);
      setExcelRows(parsed);
    } catch (err: any) {
      setExcelFileName('');
      setExcelRows([]);
      setErrorMsg(err.message || 'Gagal membaca file Excel');
    }
  };

  const handleImportExcel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (excelRows.length === 0) return;

    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const res = await fetch('/api/invitations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ guests: excelRows }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Gagal mengimpor data tamu');
      }
      setGuests((prev) => [...(data.guests as InvitationGuest[]), ...prev]);
      setExcelFileName('');
      setExcelRows([]);
      if (excelInputRef.current) excelInputRef.current.value = '';
      setSuccessMsg(`${(data.guests || []).length} tamu dari Excel berhasil diimpor`);
    } catch (err: any) {
      setErrorMsg(err.message || 'Gagal mengimpor data tamu');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddBulk = async (e: React.FormEvent) => {
    e.preventDefault();
    const lines = bulkText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) return;

    const parsedGuests = lines.map((line) => {
      const [guestName, guestPhone = ''] = line.split(/[,;\t|]/).map((s) => s.trim());
      return { name: guestName, phone: guestPhone };
    });

    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const res = await fetch('/api/invitations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ guests: parsedGuests }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Gagal menambahkan daftar tamu');
      }
      setGuests((prev) => [...(data.guests as InvitationGuest[]), ...prev]);
      setBulkText('');
      setSuccessMsg(`${(data.guests || []).length} tamu berhasil ditambahkan`);
    } catch (err: any) {
      setErrorMsg(err.message || 'Gagal menambahkan daftar tamu');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyLink = async (guest: InvitationGuest) => {
    const link = buildInvitationLink(baseUrl, guest.name);
    await navigator.clipboard.writeText(link);
    setCopiedId(guest.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const markAsSent = async (id: string) => {
    const res = await fetch('/api/invitations', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status: 'sent' }),
    });
    if (res.ok) {
      setGuests((prev) =>
        prev.map((g) =>
          g.id === id ? { ...g, status: 'sent', sent_at: new Date().toISOString() } : g
        )
      );
    }
  };

  const toggleGuestStatus = async (guest: InvitationGuest) => {
    const nextStatus = guest.status === 'sent' ? 'pending' : 'sent';
    setErrorMsg(null);
    try {
      const res = await fetch('/api/invitations', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: guest.id, status: nextStatus }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Gagal mengubah status tamu');
      }
      setGuests((prev) =>
        prev.map((g) =>
          g.id === guest.id
            ? { ...g, status: nextStatus, sent_at: nextStatus === 'sent' ? new Date().toISOString() : null }
            : g
        )
      );
    } catch (err: any) {
      setErrorMsg(err.message || 'Gagal mengubah status tamu');
    }
  };

  const handleSendWa = async (guest: InvitationGuest) => {
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!guest.phone) {
      setErrorMsg(`Nomor WhatsApp untuk "${guest.name}" belum diisi`);
      return;
    }

    const link = buildInvitationLink(baseUrl, guest.name);
    const message = buildMessage(template, guest.name, link);
    const waUrl = `https://wa.me/${guest.phone}?text=${encodeURIComponent(message)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
    await markAsSent(guest.id);
  };

  const startEdit = (guest: InvitationGuest) => {
    setConfirmDeleteId(null);
    setEditingId(guest.id);
    setEditName(guest.name);
    setEditPhone(guest.phone);
    setEditStatus(guest.status);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId || !editName.trim()) return;
    setSavingEdit(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch('/api/invitations', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingId,
          name: editName.trim(),
          phone: editPhone.trim(),
          status: editStatus,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Gagal memperbarui data tamu');
      }
      setGuests((prev) =>
        prev.map((g) => (g.id === editingId ? (data.guest as InvitationGuest) : g))
      );
      setEditingId(null);
      setSuccessMsg('Data tamu berhasil diperbarui');
    } catch (err: any) {
      setErrorMsg(err.message || 'Gagal memperbarui data tamu');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (id: string) => {
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/invitations?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Gagal menghapus tamu');
      }
      setGuests((prev) => prev.filter((g) => g.id !== id));
      setConfirmDeleteId(null);
    } catch (err: any) {
      setErrorMsg(err.message || 'Gagal menghapus tamu');
    }
  };

  const filteredGuests = useMemo(() => {
    return guests.filter((g) => {
      const matchesQuery =
        g.name.toLowerCase().includes(search.toLowerCase()) ||
        g.phone.includes(search);
      const matchesStatus = filterStatus === 'all' || g.status === filterStatus;
      return matchesQuery && matchesStatus;
    });
  }, [guests, search, filterStatus]);

  const sentCount = guests.filter((g) => g.status === 'sent').length;
  const previewLink = buildInvitationLink(baseUrl, name || 'Nadia Aridga');
  const previewMessage = buildMessage(template, name || 'Nadia Aridga', previewLink);

  return (
    <div className="min-h-screen bg-[#F7F8FA] dark:bg-[#0B0E14] text-[#0F172A] dark:text-[#F3F5F8] font-sans pb-16 transition-colors duration-150 ease-out">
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
                Undangan Nikah Massal
              </h1>
              <p className="text-xs text-[#64748B] dark:text-[#5F6778] truncate">
                Masjid Nur Al Iman Pagedangan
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
              href="/admin/dashboard"
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-white dark:bg-[#11151E] shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none hover:bg-[#F1F3F7] dark:hover:bg-[#181D29] text-xs font-medium text-[#0F172A] dark:text-[#F3F5F8] transition-colors duration-150 ease-out border border-[#0F172A]/[0.08] dark:border-white/[0.08]"
            >
              <ArrowLeft className="w-4 h-4 text-[#64748B] dark:text-[#949CAD]" strokeWidth={1.5} />
              <span>Dashboard TV</span>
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

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 space-y-6">
        {errorMsg && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-[#FEF2F2] dark:bg-[#181D29] border border-[#B91C1C]/20 dark:border-[#E07A7A]/30 flex items-center gap-2 text-[#B91C1C] dark:text-[#E07A7A] text-xs"
          >
            <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div
            role="status"
            className="p-3 rounded-lg bg-[#F0FDF4] dark:bg-[#181D29] border border-[#15803D]/20 dark:border-[#6BBF8E]/30 flex items-center gap-2 text-[#15803D] dark:text-[#6BBF8E] text-xs"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.5} />
            <span>{successMsg}</span>
          </div>
        )}

        <div className="space-y-6">
          {/* Collapsible Panel: Tambah Tamu */}
          {activePanel === 'add' && (
            <section className="bg-white dark:bg-[#11151E] shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none border border-[#0F172A]/[0.08] dark:border-white/[0.08] rounded-2xl p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-medium text-[#0F172A] dark:text-[#F3F5F8]">
                    Tambah data tamu
                  </h2>
                  <p className="text-xs text-[#64748B] dark:text-[#5F6778] mt-0.5">
                    Link undangan otomatis dibuat dari nama tamu
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActivePanel('none')}
                  aria-label="Tutup panel tambah tamu"
                  className="p-1.5 rounded-lg text-[#64748B] dark:text-[#949CAD] hover:bg-[#F1F3F7] dark:hover:bg-[#181D29]"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>

              {/* Mode Switch */}
              <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#F1F3F7] dark:bg-[#0B0E14] border border-[#0F172A]/[0.08] dark:border-white/[0.08] mb-4">
                <button
                  type="button"
                  onClick={() => setInputMode('single')}
                  className={`py-1.5 rounded-md text-xs font-medium transition-colors ${
                    inputMode === 'single'
                      ? 'bg-white dark:bg-[#181D29] text-[#0F172A] dark:text-[#F3F5F8] shadow-xs'
                      : 'text-[#64748B] dark:text-[#949CAD]'
                  }`}
                >
                  Satu per satu
                </button>
                <button
                  type="button"
                  onClick={() => setInputMode('bulk')}
                  className={`py-1.5 rounded-md text-xs font-medium transition-colors ${
                    inputMode === 'bulk'
                      ? 'bg-white dark:bg-[#181D29] text-[#0F172A] dark:text-[#F3F5F8] shadow-xs'
                      : 'text-[#64748B] dark:text-[#949CAD]'
                  }`}
                >
                  Massal
                </button>
                <button
                  type="button"
                  onClick={() => setInputMode('excel')}
                  className={`py-1.5 rounded-md text-xs font-medium transition-colors ${
                    inputMode === 'excel'
                      ? 'bg-white dark:bg-[#181D29] text-[#0F172A] dark:text-[#F3F5F8] shadow-xs'
                      : 'text-[#64748B] dark:text-[#949CAD]'
                  }`}
                >
                  Import Excel
                </button>
              </div>

              {inputMode === 'single' ? (
                <form onSubmit={handleAddSingle} className="space-y-4">
                  <div>
                    <label
                      htmlFor="guest-name"
                      className="block text-xs font-medium text-[#475569] dark:text-[#949CAD] mb-2"
                    >
                      Nama tamu
                    </label>
                    <input
                      id="guest-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Contoh: Nadia Aridga"
                      className="w-full px-3 py-2 rounded-lg bg-[#F7F8FA] dark:bg-[#0B0E14] border border-[#0F172A]/[0.08] dark:border-white/[0.08] text-sm text-[#0F172A] dark:text-[#F3F5F8] placeholder-[#94A3B8] dark:placeholder-[#5F6778] focus-visible:outline-none focus-visible:border-[#E5AD24]/60"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="guest-phone"
                      className="block text-xs font-medium text-[#475569] dark:text-[#949CAD] mb-2"
                    >
                      Nomor WhatsApp
                    </label>
                    <input
                      id="guest-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Contoh: 081234567890"
                      className="w-full px-3 py-2 rounded-lg bg-[#F7F8FA] dark:bg-[#0B0E14] border border-[#0F172A]/[0.08] dark:border-white/[0.08] text-sm font-mono tabular-nums text-[#0F172A] dark:text-[#F3F5F8] placeholder-[#94A3B8] dark:placeholder-[#5F6778] focus-visible:outline-none focus-visible:border-[#E5AD24]/60"
                    />
                  </div>

                  {name.trim() && (
                    <div className="p-3 rounded-lg bg-[#F7F8FA] dark:bg-[#0B0E14] border border-[#0F172A]/[0.08] dark:border-white/[0.08]">
                      <p className="text-[11px] text-[#64748B] dark:text-[#5F6778] mb-1">
                        Preview link otomatis
                      </p>
                      <p className="text-xs font-mono text-[#0F172A] dark:text-[#F3F5F8] break-all">
                        {buildInvitationLink(baseUrl, name)}
                      </p>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting || !name.trim()}
                    className="w-full px-5 py-2.5 rounded-lg bg-[#1B2468] hover:bg-[#151C52] dark:bg-[#F3F5F8] dark:hover:bg-[#E2E6EE] disabled:opacity-40 text-white dark:text-[#0B0E14] font-medium text-sm flex items-center justify-center gap-2 transition-colors"
                  >
                    <Plus className="w-4 h-4" strokeWidth={1.5} />
                    <span>{submitting ? 'Menyimpan...' : 'Tambahkan tamu'}</span>
                  </button>
                </form>
              ) : inputMode === 'bulk' ? (
                <form onSubmit={handleAddBulk} className="space-y-4">
                  <div>
                    <label
                      htmlFor="bulk-guests"
                      className="block text-xs font-medium text-[#475569] dark:text-[#949CAD] mb-2"
                    >
                      Daftar tamu (1 baris = Nama, Nomor WA)
                    </label>
                    <textarea
                      id="bulk-guests"
                      rows={5}
                      value={bulkText}
                      onChange={(e) => setBulkText(e.target.value)}
                      placeholder={`Nadia Aridga, 081234567890\nAhmad Fauzi, 081398765432`}
                      className="w-full px-3 py-2 rounded-lg bg-[#F7F8FA] dark:bg-[#0B0E14] border border-[#0F172A]/[0.08] dark:border-white/[0.08] text-xs font-mono text-[#0F172A] dark:text-[#F3F5F8] placeholder-[#94A3B8] dark:placeholder-[#5F6778] focus-visible:outline-none focus-visible:border-[#E5AD24]/60"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting || !bulkText.trim()}
                    className="w-full px-5 py-2.5 rounded-lg bg-[#1B2468] hover:bg-[#151C52] dark:bg-[#F3F5F8] dark:hover:bg-[#E2E6EE] disabled:opacity-40 text-white dark:text-[#0B0E14] font-medium text-sm flex items-center justify-center gap-2 transition-colors"
                  >
                    <Plus className="w-4 h-4" strokeWidth={1.5} />
                    <span>{submitting ? 'Menyimpan...' : 'Tambahkan semua tamu'}</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleImportExcel} className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-[#64748B] dark:text-[#949CAD]">
                      Kolom: <strong className="text-[#0F172A] dark:text-[#F3F5F8]">Nama</strong> &{' '}
                      <strong className="text-[#0F172A] dark:text-[#F3F5F8]">No WA</strong>
                    </span>
                    <button
                      type="button"
                      onClick={handleDownloadTemplate}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F1F3F7] dark:bg-[#181D29] hover:bg-[#E2E6EE] dark:hover:bg-[#202737] border border-[#0F172A]/[0.08] dark:border-white/[0.08] text-xs font-medium text-[#0F172A] dark:text-[#F3F5F8] transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" strokeWidth={1.5} />
                      <span>Template .xlsx</span>
                    </button>
                  </div>

                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => excelInputRef.current?.click()}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        excelInputRef.current?.click();
                      }
                    }}
                    className="border border-dashed border-[#0F172A]/[0.15] dark:border-white/[0.14] hover:border-[#E5AD24]/60 bg-[#F7F8FA] dark:bg-[#0B0E14] rounded-xl p-5 text-center cursor-pointer transition-colors"
                  >
                    <input
                      ref={excelInputRef}
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      onChange={handleExcelFileChange}
                      className="hidden"
                    />
                    <FileSpreadsheet
                      className="w-6 h-6 text-[#64748B] dark:text-[#949CAD] mx-auto mb-2"
                      strokeWidth={1.5}
                    />
                    {excelFileName ? (
                      <div>
                        <p className="text-xs font-medium text-[#0F172A] dark:text-[#F3F5F8] truncate">
                          {excelFileName}
                        </p>
                        <p className="text-xs text-[#15803D] dark:text-[#6BBF8E] mt-1 font-mono tabular-nums">
                          {excelRows.length} tamu siap diimpor
                        </p>
                      </div>
                    ) : (
                      <div>
                        <p className="text-xs font-medium text-[#0F172A] dark:text-[#F3F5F8]">
                          Pilih file Excel (.xlsx, .xls, .csv)
                        </p>
                        <p className="text-[11px] text-[#64748B] dark:text-[#5F6778] mt-1">
                          Klik di sini untuk memilih file dari perangkat
                        </p>
                      </div>
                    )}
                  </div>

                  {excelRows.length > 0 && (
                    <div className="p-3 rounded-lg bg-[#F7F8FA] dark:bg-[#0B0E14] border border-[#0F172A]/[0.08] dark:border-white/[0.08] space-y-1">
                      <p className="text-[11px] text-[#64748B] dark:text-[#5F6778]">
                        Contoh data terbaca:
                      </p>
                      {excelRows.slice(0, 3).map((r, i) => (
                        <p key={i} className="text-xs font-mono text-[#0F172A] dark:text-[#F3F5F8] truncate">
                          {i + 1}. {r.name} {r.phone ? `(${r.phone})` : ''}
                        </p>
                      ))}
                      {excelRows.length > 3 && (
                        <p className="text-[11px] text-[#64748B] dark:text-[#5F6778]">
                          ...dan {excelRows.length - 3} tamu lainnya
                        </p>
                      )}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting || excelRows.length === 0}
                    className="w-full px-5 py-2.5 rounded-lg bg-[#1B2468] hover:bg-[#151C52] dark:bg-[#F3F5F8] dark:hover:bg-[#E2E6EE] disabled:opacity-40 text-white dark:text-[#0B0E14] font-medium text-sm flex items-center justify-center gap-2 transition-colors"
                  >
                    <Plus className="w-4 h-4" strokeWidth={1.5} />
                    <span>
                      {submitting
                        ? 'Mengimpor...'
                        : excelRows.length > 0
                        ? `Import ${excelRows.length} tamu`
                        : 'Import dari Excel'}
                    </span>
                  </button>
                </form>
              )}
            </section>
          )}

          {/* Collapsible Panel: Template Pesan & Link */}
          {activePanel === 'template' && (
            <section className="bg-white dark:bg-[#11151E] shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none border border-[#0F172A]/[0.08] dark:border-white/[0.08] rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-medium text-[#0F172A] dark:text-[#F3F5F8]">
                    Pengaturan pesan WhatsApp
                  </h2>
                  <p className="text-xs text-[#64748B] dark:text-[#5F6778] mt-0.5">
                    Gunakan {'{nama}'} dan {'{link}'} di dalam teks
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActivePanel('none')}
                  aria-label="Tutup panel pengaturan pesan"
                  className="p-1.5 rounded-lg text-[#64748B] dark:text-[#949CAD] hover:bg-[#F1F3F7] dark:hover:bg-[#181D29]"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>

              <form onSubmit={handleSaveTemplate} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="base-url"
                      className="block text-xs font-medium text-[#475569] dark:text-[#949CAD] mb-2"
                    >
                      URL undangan dasar
                    </label>
                    <input
                      id="base-url"
                      type="url"
                      value={baseUrl}
                      onChange={(e) => handleBaseUrlChange(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#F7F8FA] dark:bg-[#0B0E14] border border-[#0F172A]/[0.08] dark:border-white/[0.08] text-xs font-mono text-[#0F172A] dark:text-[#F3F5F8] focus-visible:outline-none focus-visible:border-[#E5AD24]/60"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="wa-template"
                      className="block text-xs font-medium text-[#475569] dark:text-[#949CAD] mb-2"
                    >
                      Kata-kata undangan
                    </label>
                    <textarea
                      id="wa-template"
                      rows={8}
                      value={template}
                      onChange={(e) => handleTemplateChange(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#F7F8FA] dark:bg-[#0B0E14] border border-[#0F172A]/[0.08] dark:border-white/[0.08] text-xs leading-relaxed text-[#0F172A] dark:text-[#F3F5F8] focus-visible:outline-none focus-visible:border-[#E5AD24]/60"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-lg bg-[#1B2468] hover:bg-[#151C52] dark:bg-[#F3F5F8] dark:hover:bg-[#E2E6EE] text-white dark:text-[#0B0E14] text-xs font-medium transition-colors"
                    >
                      {templateSaved ? 'Tersimpan' : 'Simpan pesan'}
                    </button>
                    <button
                      type="button"
                      onClick={handleResetTemplate}
                      className="px-3 py-2 rounded-lg bg-[#F1F3F7] dark:bg-[#181D29] hover:bg-[#E2E6EE] dark:hover:bg-[#202737] border border-[#0F172A]/[0.08] dark:border-white/[0.08] text-xs text-[#475569] dark:text-[#949CAD] transition-colors"
                    >
                      Reset default
                    </button>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#F7F8FA] dark:bg-[#0B0E14] border border-[#0F172A]/[0.08] dark:border-white/[0.08]">
                  <p className="text-[11px] font-medium text-[#475569] dark:text-[#949CAD] mb-2">
                    Pratinjau pesan ({name || 'Nadia Aridga'})
                  </p>
                  <pre className="text-xs text-[#475569] dark:text-[#949CAD] whitespace-pre-wrap font-sans leading-relaxed">
                    {previewMessage}
                  </pre>
                </div>
              </form>
            </section>
          )}

          {/* Main Full-Width Guest List */}
          <section className="bg-white dark:bg-[#11151E] shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none border border-[#0F172A]/[0.08] dark:border-white/[0.08] rounded-xl overflow-hidden">
            <div className="px-6 py-5 border-b border-[#0F172A]/[0.08] dark:border-white/[0.08] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-medium text-[#0F172A] dark:text-[#F3F5F8]">
                    Daftar tamu undangan
                  </h2>
                  <p className="text-xs text-[#475569] dark:text-[#949CAD] mt-1 font-mono tabular-nums">
                    {sentCount} terkirim dari {guests.length} tamu
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setActivePanel((prev) => (prev === 'template' ? 'none' : 'template'))
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium transition-colors ${
                      activePanel === 'template'
                        ? 'bg-[#1B2468] text-white border-[#1B2468] dark:bg-[#F3F5F8] dark:text-[#0B0E14] dark:border-[#F3F5F8]'
                        : 'bg-[#F1F3F7] dark:bg-[#181D29] hover:bg-[#E2E6EE] dark:hover:bg-[#202737] border-[#0F172A]/[0.08] dark:border-white/[0.08] text-[#0F172A] dark:text-[#F3F5F8]'
                    }`}
                  >
                    <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.5} />
                    <span>Atur pesan WA</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActivePanel((prev) => (prev === 'add' ? 'none' : 'add'))}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1B2468] hover:bg-[#151C52] dark:bg-[#F3F5F8] dark:hover:bg-[#E2E6EE] text-white dark:text-[#0B0E14] text-xs font-medium transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
                    <span>Tambah / Import tamu</span>
                  </button>

                  <button
                    type="button"
                    onClick={fetchGuests}
                    aria-label="Muat ulang daftar tamu"
                    className="p-2 rounded-lg bg-[#F1F3F7] dark:bg-[#181D29] hover:bg-[#E2E6EE] dark:hover:bg-[#202737] border border-[#0F172A]/[0.08] dark:border-white/[0.08] text-[#475569] dark:text-[#949CAD]"
                  >
                    <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} strokeWidth={1.5} />
                  </button>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94A3B8] dark:text-[#5F6778]"
                    strokeWidth={1.5}
                  />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari nama atau nomor WhatsApp"
                    className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-[#F7F8FA] dark:bg-[#0B0E14] border border-[#0F172A]/[0.08] dark:border-white/[0.08] text-xs text-[#0F172A] dark:text-[#F3F5F8] placeholder-[#94A3B8] dark:placeholder-[#5F6778] focus-visible:outline-none focus-visible:border-[#E5AD24]/60"
                  />
                </div>

                <div className="flex items-center gap-1">
                  {(
                    [
                      { id: 'all', label: 'Semua' },
                      { id: 'pending', label: 'Belum' },
                      { id: 'sent', label: 'Terkirim' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFilterStatus(f.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                        filterStatus === f.id
                          ? 'bg-[#1B2468] text-white border-[#1B2468] dark:bg-[#F3F5F8] dark:text-[#0B0E14] dark:border-[#F3F5F8]'
                          : 'bg-[#F1F3F7] dark:bg-[#181D29] text-[#475569] dark:text-[#949CAD] border-[#0F172A]/[0.08] dark:border-white/[0.08]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {loading ? (
              <div className="py-12 text-center text-[#64748B] dark:text-[#5F6778] text-sm">
                Memuat data tamu...
              </div>
            ) : filteredGuests.length === 0 ? (
              <div className="py-12 text-center text-[#64748B] dark:text-[#5F6778] text-sm">
                Belum ada data tamu yang cocok.
              </div>
            ) : (
              <>
                {/* Desktop Table View */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#0F172A]/[0.08] dark:border-white/[0.08] bg-[#F7F8FA] dark:bg-[#0B0E14]/50 text-xs font-medium text-[#64748B] dark:text-[#949CAD]">
                        <th className="py-3 pl-6 pr-3 w-12">No</th>
                        <th className="py-3 px-3">Nama tamu</th>
                        <th className="py-3 px-3">No. WhatsApp</th>
                        <th className="py-3 px-3">Status</th>
                        <th className="py-3 pl-3 pr-6 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#0F172A]/[0.08] dark:divide-white/[0.08]">
                      {filteredGuests.map((guest, index) => {
                        const isEditing = editingId === guest.id;
                        if (isEditing) {
                          return (
                            <tr key={guest.id} className="bg-[#F7F8FA] dark:bg-[#0B0E14]/60">
                              <td className="py-3 pl-6 pr-3 text-xs font-mono tabular-nums text-[#64748B] dark:text-[#5F6778]">
                                {String(index + 1).padStart(2, '0')}
                              </td>
                              <td className="py-3 px-3">
                                <input
                                  type="text"
                                  required
                                  value={editName}
                                  onChange={(e) => setEditName(e.target.value)}
                                  aria-label="Edit nama tamu"
                                  className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#11151E] border border-[#0F172A]/[0.12] dark:border-white/[0.12] text-xs text-[#0F172A] dark:text-[#F3F5F8] focus-visible:outline-none focus-visible:border-[#E5AD24]/60"
                                />
                              </td>
                              <td className="py-3 px-3">
                                <input
                                  type="tel"
                                  value={editPhone}
                                  onChange={(e) => setEditPhone(e.target.value)}
                                  placeholder="081234567890"
                                  aria-label="Edit nomor WhatsApp"
                                  className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#11151E] border border-[#0F172A]/[0.12] dark:border-white/[0.12] text-xs font-mono tabular-nums text-[#0F172A] dark:text-[#F3F5F8] focus-visible:outline-none focus-visible:border-[#E5AD24]/60"
                                />
                              </td>
                              <td className="py-3 px-3">
                                <select
                                  value={editStatus}
                                  onChange={(e) => setEditStatus(e.target.value as 'pending' | 'sent')}
                                  aria-label="Edit status tamu"
                                  className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#11151E] border border-[#0F172A]/[0.12] dark:border-white/[0.12] text-xs text-[#0F172A] dark:text-[#F3F5F8] focus-visible:outline-none focus-visible:border-[#E5AD24]/60"
                                >
                                  <option value="pending">Belum dikirim</option>
                                  <option value="sent">Terkirim</option>
                                </select>
                              </td>
                              <td className="py-3 pl-3 pr-6 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={(e) => handleSaveEdit(e as unknown as React.FormEvent)}
                                    disabled={savingEdit || !editName.trim()}
                                    className="px-3 py-1.5 rounded-lg bg-[#1B2468] hover:bg-[#151C52] dark:bg-[#F3F5F8] dark:hover:bg-[#E2E6EE] disabled:opacity-40 text-white dark:text-[#0B0E14] text-xs font-medium"
                                  >
                                    {savingEdit ? 'Menyimpan...' : 'Simpan'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingId(null)}
                                    className="px-2.5 py-1.5 rounded-lg bg-[#F1F3F7] dark:bg-[#181D29] border border-[#0F172A]/[0.08] dark:border-white/[0.08] text-xs text-[#475569] dark:text-[#949CAD]"
                                  >
                                    Batal
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        }

                        return (
                          <tr
                            key={guest.id}
                            className="hover:bg-[#F7F8FA] dark:hover:bg-white/[0.02] transition-colors"
                          >
                            <td className="py-3.5 pl-6 pr-3 text-xs font-mono tabular-nums text-[#64748B] dark:text-[#5F6778]">
                              {String(index + 1).padStart(2, '0')}
                            </td>
                            <td className="py-3.5 px-3">
                              <p className="text-sm font-medium text-[#0F172A] dark:text-[#F3F5F8]">
                                {guest.name}
                              </p>
                              <p className="text-[11px] font-mono text-[#64748B] dark:text-[#5F6778]">
                                ?to={encodeURIComponent(guest.name).replace(/%20/g, '+')}
                              </p>
                            </td>
                            <td className="py-3.5 px-3 text-xs font-mono tabular-nums text-[#475569] dark:text-[#949CAD]">
                              {guest.phone ? `+${guest.phone}` : '—'}
                            </td>
                            <td className="py-3.5 px-3">
                              <button
                                type="button"
                                onClick={() => toggleGuestStatus(guest)}
                                title={
                                  guest.status === 'sent'
                                    ? 'Klik untuk tandai Belum dikirim'
                                    : 'Klik untuk tandai Terkirim'
                                }
                                aria-label={`Ubah status ${guest.name}`}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs transition-colors cursor-pointer ${
                                  guest.status === 'sent'
                                    ? 'bg-[#F0FDF4] dark:bg-[#181D29] border-[#15803D]/20 dark:border-[#6BBF8E]/30 text-[#15803D] dark:text-[#6BBF8E] hover:opacity-80'
                                    : 'bg-[#F1F3F7] dark:bg-[#181D29] border-[#0F172A]/[0.08] dark:border-white/[0.08] text-[#64748B] dark:text-[#949CAD] hover:text-[#0F172A] dark:hover:text-[#F3F5F8]'
                                }`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    guest.status === 'sent'
                                      ? 'bg-[#15803D] dark:bg-[#6BBF8E]'
                                      : 'bg-[#E5AD24]'
                                  }`}
                                />
                                <span>{guest.status === 'sent' ? 'Terkirim' : 'Belum dikirim'}</span>
                              </button>
                            </td>
                            <td className="py-3.5 pl-3 pr-6 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleCopyLink(guest)}
                                  title="Salin link undangan"
                                  aria-label={`Salin link ${guest.name}`}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F1F3F7] dark:bg-[#181D29] hover:bg-[#E2E6EE] dark:hover:bg-[#202737] border border-[#0F172A]/[0.08] dark:border-white/[0.08] text-xs font-medium text-[#0F172A] dark:text-[#F3F5F8] transition-colors"
                                >
                                  {copiedId === guest.id ? (
                                    <Check className="w-3.5 h-3.5 text-[#15803D] dark:text-[#6BBF8E]" strokeWidth={1.5} />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />
                                  )}
                                  <span>{copiedId === guest.id ? 'Tersalin' : 'Salin'}</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleSendWa(guest)}
                                  disabled={!guest.phone}
                                  title="Kirim undangan via WhatsApp (wa.me)"
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1B2468] hover:bg-[#151C52] dark:bg-[#F3F5F8] dark:hover:bg-[#E2E6EE] disabled:opacity-40 text-white dark:text-[#0B0E14] text-xs font-medium transition-colors"
                                >
                                  <Send className="w-3.5 h-3.5" strokeWidth={1.5} />
                                  <span>Kirim WA</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => startEdit(guest)}
                                  aria-label={`Edit ${guest.name}`}
                                  title="Edit tamu"
                                  className="p-1.5 rounded-lg bg-[#F1F3F7] dark:bg-[#181D29] hover:bg-[#E2E6EE] dark:hover:bg-[#202737] border border-[#0F172A]/[0.08] dark:border-white/[0.08] text-[#475569] dark:text-[#949CAD] hover:text-[#0F172A] dark:hover:text-[#F3F5F8] transition-colors"
                                >
                                  <Pencil className="w-4 h-4" strokeWidth={1.5} />
                                </button>

                                {confirmDeleteId === guest.id ? (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => handleDelete(guest.id)}
                                      className="px-2 py-1.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-medium"
                                    >
                                      Hapus
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="px-2 py-1.5 rounded-lg bg-[#F1F3F7] dark:bg-[#181D29] border border-[#0F172A]/[0.08] dark:border-white/[0.08] text-xs text-[#475569] dark:text-[#949CAD]"
                                    >
                                      Batal
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(guest.id)}
                                    aria-label={`Hapus ${guest.name}`}
                                    title="Hapus tamu"
                                    className="p-1.5 rounded-lg bg-[#F1F3F7] dark:bg-[#181D29] hover:bg-[#E2E6EE] dark:hover:bg-[#202737] border border-[#0F172A]/[0.08] dark:border-white/[0.08] text-[#475569] dark:text-[#949CAD] hover:text-[#DC2626] dark:hover:text-[#D97777] transition-colors"
                                  >
                                    <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Card List View */}
                <div className="md:hidden divide-y divide-[#0F172A]/[0.08] dark:divide-white/[0.08]">
                {filteredGuests.map((guest, index) => {
                  const isEditing = editingId === guest.id;

                  if (isEditing) {
                    return (
                      <form
                        key={guest.id}
                        onSubmit={handleSaveEdit}
                        className="px-6 py-4 bg-[#F7F8FA] dark:bg-[#0B0E14]/60 space-y-3"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                          <div className="sm:col-span-5">
                            <label className="block text-[11px] text-[#64748B] dark:text-[#949CAD] mb-1">
                              Nama tamu
                            </label>
                            <input
                              type="text"
                              required
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-[#11151E] border border-[#0F172A]/[0.12] dark:border-white/[0.12] text-xs text-[#0F172A] dark:text-[#F3F5F8] focus-visible:outline-none focus-visible:border-[#E5AD24]/60"
                            />
                          </div>
                          <div className="sm:col-span-4">
                            <label className="block text-[11px] text-[#64748B] dark:text-[#949CAD] mb-1">
                              Nomor WhatsApp
                            </label>
                            <input
                              type="tel"
                              value={editPhone}
                              onChange={(e) => setEditPhone(e.target.value)}
                              placeholder="081234567890"
                              className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-[#11151E] border border-[#0F172A]/[0.12] dark:border-white/[0.12] text-xs font-mono tabular-nums text-[#0F172A] dark:text-[#F3F5F8] focus-visible:outline-none focus-visible:border-[#E5AD24]/60"
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <label className="block text-[11px] text-[#64748B] dark:text-[#949CAD] mb-1">
                              Status
                            </label>
                            <select
                              value={editStatus}
                              onChange={(e) => setEditStatus(e.target.value as 'pending' | 'sent')}
                              className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#11151E] border border-[#0F172A]/[0.12] dark:border-white/[0.12] text-xs text-[#0F172A] dark:text-[#F3F5F8] focus-visible:outline-none focus-visible:border-[#E5AD24]/60"
                            >
                              <option value="pending">Belum dikirim</option>
                              <option value="sent">Terkirim</option>
                            </select>
                          </div>
                        </div>
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="px-3 py-1.5 rounded-lg bg-[#F1F3F7] dark:bg-[#181D29] border border-[#0F172A]/[0.08] dark:border-white/[0.08] text-xs text-[#475569] dark:text-[#949CAD]"
                          >
                            Batal
                          </button>
                          <button
                            type="submit"
                            disabled={savingEdit || !editName.trim()}
                            className="px-3 py-1.5 rounded-lg bg-[#1B2468] hover:bg-[#151C52] dark:bg-[#F3F5F8] dark:hover:bg-[#E2E6EE] disabled:opacity-40 text-white dark:text-[#0B0E14] text-xs font-medium"
                          >
                            {savingEdit ? 'Menyimpan...' : 'Simpan'}
                          </button>
                        </div>
                      </form>
                    );
                  }

                  return (
                    <div
                      key={guest.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between px-6 py-4 gap-3 hover:bg-[#F7F8FA] dark:hover:bg-white/[0.02] transition-colors"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <span className="text-xs font-mono tabular-nums text-[#64748B] dark:text-[#5F6778] w-5 pt-0.5 shrink-0">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-sm font-medium text-[#0F172A] dark:text-[#F3F5F8] truncate">
                              {guest.name}
                            </h3>
                            <button
                              type="button"
                              onClick={() => toggleGuestStatus(guest)}
                              title={
                                guest.status === 'sent'
                                  ? 'Klik untuk tandai Belum dikirim'
                                  : 'Klik untuk tandai Terkirim'
                              }
                              aria-label={`Ubah status ${guest.name}`}
                              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-xs transition-colors cursor-pointer ${
                                guest.status === 'sent'
                                  ? 'bg-[#F0FDF4] dark:bg-[#181D29] border-[#15803D]/20 dark:border-[#6BBF8E]/30 text-[#15803D] dark:text-[#6BBF8E] hover:opacity-80'
                                  : 'bg-[#F1F3F7] dark:bg-[#181D29] border-[#0F172A]/[0.08] dark:border-white/[0.08] text-[#64748B] dark:text-[#949CAD] hover:text-[#0F172A] dark:hover:text-[#F3F5F8]'
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  guest.status === 'sent'
                                    ? 'bg-[#15803D] dark:bg-[#6BBF8E]'
                                    : 'bg-[#E5AD24]'
                                }`}
                              />
                              <span>{guest.status === 'sent' ? 'Terkirim' : 'Belum dikirim'}</span>
                            </button>
                          </div>
                          <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-[#475569] dark:text-[#949CAD] mt-1 flex-wrap">
                            <span>{guest.phone ? `+${guest.phone}` : 'Nomor WA belum diisi'}</span>
                            <span className="text-[#94A3B8] dark:text-[#5F6778]">•</span>
                            <span className="text-[11px] text-[#64748B] dark:text-[#5F6778] truncate max-w-xs">
                              ?to={new URLSearchParams({ to: guest.name }).get('to') ? encodeURIComponent(guest.name).replace(/%20/g, '+') : ''}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 justify-end">
                        <button
                          type="button"
                          onClick={() => handleCopyLink(guest)}
                          title="Salin link undangan"
                          aria-label={`Salin link ${guest.name}`}
                          className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#F1F3F7] dark:bg-[#181D29] hover:bg-[#E2E6EE] dark:hover:bg-[#202737] border border-[#0F172A]/[0.08] dark:border-white/[0.08] text-xs font-medium text-[#0F172A] dark:text-[#F3F5F8] transition-colors"
                        >
                          {copiedId === guest.id ? (
                            <Check className="w-3.5 h-3.5 text-[#15803D] dark:text-[#6BBF8E]" strokeWidth={1.5} />
                          ) : (
                            <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />
                          )}
                          <span>{copiedId === guest.id ? 'Tersalin' : 'Salin'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleSendWa(guest)}
                          disabled={!guest.phone}
                          title="Kirim undangan via WhatsApp (wa.me)"
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1B2468] hover:bg-[#151C52] dark:bg-[#F3F5F8] dark:hover:bg-[#E2E6EE] disabled:opacity-40 text-white dark:text-[#0B0E14] text-xs font-medium transition-colors"
                        >
                          <Send className="w-3.5 h-3.5" strokeWidth={1.5} />
                          <span>Kirim WA</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => startEdit(guest)}
                          aria-label={`Edit ${guest.name}`}
                          title="Edit tamu"
                          className="p-2 rounded-lg bg-[#F1F3F7] dark:bg-[#181D29] hover:bg-[#E2E6EE] dark:hover:bg-[#202737] border border-[#0F172A]/[0.08] dark:border-white/[0.08] text-[#475569] dark:text-[#949CAD] hover:text-[#0F172A] dark:hover:text-[#F3F5F8] transition-colors"
                        >
                          <Pencil className="w-4 h-4" strokeWidth={1.5} />
                        </button>

                        {confirmDeleteId === guest.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDelete(guest.id)}
                              className="px-2 py-2 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-medium"
                            >
                              Hapus
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-2 rounded-lg bg-[#F1F3F7] dark:bg-[#181D29] border border-[#0F172A]/[0.08] dark:border-white/[0.08] text-xs text-[#475569] dark:text-[#949CAD]"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(guest.id)}
                            aria-label={`Hapus ${guest.name}`}
                            title="Hapus tamu"
                            className="p-2 rounded-lg bg-[#F1F3F7] dark:bg-[#181D29] hover:bg-[#E2E6EE] dark:hover:bg-[#202737] border border-[#0F172A]/[0.08] dark:border-white/[0.08] text-[#475569] dark:text-[#949CAD] hover:text-[#DC2626] dark:hover:text-[#D97777] transition-colors"
                          >
                            <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
                </div>
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
