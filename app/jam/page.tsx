'use client';

import { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { MediaItem, JamSettings } from '@/types';
import { Maximize, Lock, Monitor, MapPin, Timer, X } from 'lucide-react';

interface PrayerTimings {
  Fajr: string;
  Sunrise: string;
  Dhuhr: string;
  Asr: string;
  Maghrib: string;
  Isha: string;
}

interface HijriInfo {
  day: string;
  month: string;
  year: string;
}

const PRAYER_LIST: {
  key: keyof PrayerTimings;
  label: string;
  iqomahKey?: keyof Pick<
    JamSettings,
    'iqomah_fajr' | 'iqomah_dhuhr' | 'iqomah_asr' | 'iqomah_maghrib' | 'iqomah_isha'
  >;
}[] = [
  { key: 'Fajr', label: 'Subuh', iqomahKey: 'iqomah_fajr' },
  { key: 'Sunrise', label: 'Syuruq' },
  { key: 'Dhuhr', label: 'Dzuhur', iqomahKey: 'iqomah_dhuhr' },
  { key: 'Asr', label: 'Ashar', iqomahKey: 'iqomah_asr' },
  { key: 'Maghrib', label: 'Maghrib', iqomahKey: 'iqomah_maghrib' },
  { key: 'Isha', label: 'Isya', iqomahKey: 'iqomah_isha' },
];

const CITIES = [
  'Pagedangan (Kab. Tangerang)',
  'Tangerang Selatan',
  'Jakarta',
  'Bandung',
  'Surabaya',
  'Semarang',
  'Yogyakarta',
  'Medan',
  'Makassar',
];

const DEFAULT_SETTINGS: JamSettings = {
  city: 'Pagedangan (Kab. Tangerang)',
  running_text:
    'Mohon menjaga ketenangan, meluruskan shaf, dan menonaktifkan nada dering ponsel saat berada di dalam masjid.',
  iqomah_fajr: 12,
  iqomah_dhuhr: 10,
  iqomah_asr: 10,
  iqomah_maghrib: 7,
  iqomah_isha: 10,
};

function parseTimeToSeconds(hhmm: string): number {
  const clean = hhmm.split(' ')[0];
  const [h, m] = clean.split(':').map((v) => parseInt(v, 10));
  if (isNaN(h) || isNaN(m)) return 0;
  return h * 3600 + m * 60;
}

function applyMinuteOffset(hhmm: string, offsetMinutes = 0): string {
  if (!offsetMinutes) return hhmm;
  const clean = hhmm.split(' ')[0];
  const [h, m] = clean.split(':').map((v) => parseInt(v, 10));
  if (isNaN(h) || isNaN(m)) return hhmm;
  const total = ((h * 60 + m + offsetMinutes) % 1440 + 1440) % 1440;
  const nh = Math.floor(total / 60);
  const nm = total % 60;
  return `${String(nh).padStart(2, '0')}:${String(nm).padStart(2, '0')}`;
}

function formatDurationHMS(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatDurationMS(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function JamMasjidPage() {
  const [now, setNow] = useState<Date | null>(null);
  const [city, setCity] = useState<string>('Pagedangan (Kab. Tangerang)');
  const [settings, setSettings] = useState<JamSettings>(DEFAULT_SETTINGS);
  const [timings, setTimings] = useState<PrayerTimings>({
    Fajr: '04:15',
    Sunrise: '05:33',
    Dhuhr: '11:48',
    Asr: '15:10',
    Maghrib: '17:58',
    Isha: '19:11',
  });
  const [hijri, setHijri] = useState<HijriInfo | null>(null);

  // Slideshow state
  const [items, setItems] = useState<MediaItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const itemsRef = useRef<MediaItem[]>([]);
  itemsRef.current = items;

  // Controls & Iqomah simulation
  const [showControls, setShowControls] = useState(false);
  const [simIqomahEndsAt, setSimIqomahEndsAt] = useState<number | null>(null);
  const mouseMoveTimeout = useRef<NodeJS.Timeout | null>(null);

  // Load saved city
  useEffect(() => {
    const savedCity = localStorage.getItem('jam_masjid_city');
    if (savedCity) setCity(savedCity);
    setNow(new Date());
  }, []);

  // Tick every 1 second
  useEffect(() => {
    const interval = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Fetch prayer times (Kemenag RI Kab. Tangerang 1104 for Pagedangan, Aladhan method=20 for others)
  const fetchPrayerTimes = useCallback(async (selectedCity: string) => {
    const todayKey = new Date().toISOString().slice(0, 10);
    const cacheKey = `prayer_cache_${selectedCity}_${todayKey}`;
    try {
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed.timings) setTimings(parsed.timings);
        if (parsed.hijri) setHijri(parsed.hijri);
        return;
      }

      const isPagedangan = selectedCity.toLowerCase().includes('pagedangan');

      // Fetch Aladhan (by exact Pagedangan coords or city) for Hijri date & fallback
      const aladhanUrl = isPagedangan
        ? 'https://api.aladhan.com/v1/timings?latitude=-6.2869&longitude=106.6347&method=20'
        : `https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(selectedCity)}&country=Indonesia&method=20`;

      const aladhanRes = await fetch(aladhanUrl);
      const json = await aladhanRes.json();

      let cleanTimings: PrayerTimings | null = null;
      let hijriData: HijriInfo | null = null;

      if (json?.code === 200 && json?.data?.timings) {
        const t = json.data.timings;
        cleanTimings = {
          Fajr: t.Fajr.split(' ')[0],
          Sunrise: t.Sunrise.split(' ')[0],
          Dhuhr: t.Dhuhr.split(' ')[0],
          Asr: t.Asr.split(' ')[0],
          Maghrib: t.Maghrib.split(' ')[0],
          Isha: t.Isha.split(' ')[0],
        };
        const h = json.data.date?.hijri;
        if (h) {
          hijriData = { day: h.day, month: h.month?.en || '', year: h.year };
        }
      }

      // Override with official Kemenag Kab. Tangerang (1104) schedule for Pagedangan
      if (isPagedangan) {
        try {
          const mqRes = await fetch(`https://api.myquran.com/v2/sholat/jadwal/1104/${todayKey}`);
          const mqJson = await mqRes.json();
          const j = mqJson?.data?.jadwal;
          if (mqJson?.status && j) {
            cleanTimings = {
              Fajr: j.subuh,
              Sunrise: j.terbit,
              Dhuhr: j.dzuhur,
              Asr: j.ashar,
              Maghrib: j.maghrib,
              Isha: j.isya,
            };
          }
        } catch {
          // Keep Aladhan Pagedangan coordinates fallback
        }
      }

      if (cleanTimings) {
        setTimings(cleanTimings);
        if (hijriData) setHijri(hijriData);
        localStorage.setItem(cacheKey, JSON.stringify({ timings: cleanTimings, hijri: hijriData }));
      }
    } catch (err) {
      console.warn('Prayer times fetch fallback:', err);
    }
  }, []);

  useEffect(() => {
    fetchPrayerTimes(city);
  }, [city, fetchPrayerTimes]);

  // Fetch active banner items
  const fetchActiveItems = useCallback(async () => {
    try {
      const res = await fetch('/api/display/media');
      const data = await res.json();
      if (res.ok && data.items) {
        setItems(data.items as MediaItem[]);
      }
    } catch (err) {
      console.error('Fetch media error:', err);
    }
  }, []);

  // Fetch jam settings from admin panel API
  const fetchSettings = useCallback(async () => {
    try {
      const res = await fetch('/api/settings');
      const data = await res.json();
      if (res.ok && data.settings) {
        const s = data.settings as JamSettings;
        setSettings(s);
        if (!localStorage.getItem('jam_masjid_city') && s.city) {
          setCity(s.city);
        }
      }
    } catch (err) {
      console.error('Fetch settings error:', err);
    }
  }, []);

  useEffect(() => {
    fetchActiveItems();
    fetchSettings();
    const syncInterval = setInterval(() => {
      fetchActiveItems();
      fetchSettings();
    }, 15000);
    return () => clearInterval(syncInterval);
  }, [fetchActiveItems, fetchSettings]);

  // Slide advancement
  const nextSlide = useCallback(() => {
    if (itemsRef.current.length <= 1) return;
    setCurrentIndex((prev) => (prev + 1) % itemsRef.current.length);
  }, []);

  useEffect(() => {
    if (items.length <= 1) return;
    if (timerRef.current) clearTimeout(timerRef.current);

    const safeIndex = currentIndex % items.length;
    const currentItem = items[safeIndex];
    if (!currentItem) return;

    const durationMs = Math.max(currentItem.duration || 10, 2) * 1000;
    timerRef.current = setTimeout(
      nextSlide,
      currentItem.type === 'video' ? durationMs + 3000 : durationMs
    );

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [currentIndex, items, nextSlide]);

  useEffect(() => {
    if (items.length === 0) return;
    const safeIndex = currentIndex % items.length;
    const currentItem = items[safeIndex];
    if (currentItem?.type === 'video' && videoRef.current) {
      const vid = videoRef.current;
      vid.muted = true;
      vid.currentTime = 0;
      vid.play().catch(() => {});
    }
  }, [currentIndex, items]);

  // Apply admin minute offsets to base prayer timings
  const adjustedTimings = useMemo<PrayerTimings>(
    () => ({
      Fajr: applyMinuteOffset(timings.Fajr, settings.offset_fajr || 0),
      Sunrise: applyMinuteOffset(timings.Sunrise, settings.offset_sunrise || 0),
      Dhuhr: applyMinuteOffset(timings.Dhuhr, settings.offset_dhuhr || 0),
      Asr: applyMinuteOffset(timings.Asr, settings.offset_asr || 0),
      Maghrib: applyMinuteOffset(timings.Maghrib, settings.offset_maghrib || 0),
      Isha: applyMinuteOffset(timings.Isha, settings.offset_isha || 0),
    }),
    [timings, settings]
  );

  // Compute next prayer & active iqomah countdown
  const prayerState = useMemo(() => {
    if (!now) {
      return {
        nextKey: 'Dhuhr' as keyof PrayerTimings,
        nextLabel: 'Dzuhur',
        secondsToNext: 0,
        activeIqomahLabel: null as string | null,
        iqomahRemaining: 0,
      };
    }

    const currentSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();

    // Check simulated iqomah first
    if (simIqomahEndsAt && simIqomahEndsAt > Date.now()) {
      return {
        nextKey: 'Dhuhr' as keyof PrayerTimings,
        nextLabel: 'Dzuhur',
        secondsToNext: 0,
        activeIqomahLabel: 'Simulasi',
        iqomahRemaining: Math.ceil((simIqomahEndsAt - Date.now()) / 1000),
      };
    }

    // Check real iqomah window using per-prayer configured minutes
    for (const p of PRAYER_LIST) {
      if (!p.iqomahKey) continue;
      const iqomahMinutes = settings[p.iqomahKey] || 10;
      const pSec = parseTimeToSeconds(adjustedTimings[p.key]);
      const elapsed = currentSec - pSec;
      if (elapsed >= 0 && elapsed < iqomahMinutes * 60) {
        return {
          nextKey: p.key,
          nextLabel: p.label,
          secondsToNext: 0,
          activeIqomahLabel: p.label,
          iqomahRemaining: iqomahMinutes * 60 - elapsed,
        };
      }
    }

    // Find next upcoming prayer today
    for (const p of PRAYER_LIST) {
      const pSec = parseTimeToSeconds(adjustedTimings[p.key]);
      if (pSec > currentSec) {
        return {
          nextKey: p.key,
          nextLabel: p.label,
          secondsToNext: pSec - currentSec,
          activeIqomahLabel: null,
          iqomahRemaining: 0,
        };
      }
    }

    // Past Isha -> next is tomorrow's Fajr
    const fajrSec = parseTimeToSeconds(adjustedTimings.Fajr);
    return {
      nextKey: 'Fajr' as keyof PrayerTimings,
      nextLabel: 'Subuh',
      secondsToNext: 86400 - currentSec + fajrSec,
      activeIqomahLabel: null,
      iqomahRemaining: 0,
    };
  }, [now, adjustedTimings, simIqomahEndsAt, settings]);

  const handleMouseMove = () => {
    setShowControls(true);
    if (mouseMoveTimeout.current) clearTimeout(mouseMoveTimeout.current);
    mouseMoveTimeout.current = setTimeout(() => setShowControls(false), 4000);
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  const handleCityChange = (newCity: string) => {
    setCity(newCity);
    localStorage.setItem('jam_masjid_city', newCity);
  };

  const timeString = now
    ? `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`
    : '--:--:--';

  const dateMasehi = now
    ? new Intl.DateTimeFormat('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(now)
    : '';

  const currentMedia = items.length > 0 ? items[currentIndex % items.length] : null;

  return (
    <div
      onMouseMove={handleMouseMove}
      className="relative w-screen h-screen overflow-hidden bg-[#080F1E] text-[#F4F6FA] flex flex-col select-none font-sans"
    >
      {/* Top Broadcast Header */}
      <header className="px-6 lg:px-10 py-4 bg-[#0B1529] border-b border-[#94A8D1]/[0.12] flex items-center justify-between gap-6 shrink-0">
        <div className="flex items-center gap-4 min-w-0">
          <img
            src="/logo.png"
            alt="Logo Masjid Nur Al Iman"
            className="w-12 h-11 object-contain shrink-0"
          />
          <div className="min-w-0">
            <h1 className="text-xl lg:text-2xl font-medium text-[#F4F6FA] tracking-tight truncate">
              Masjid Nur Al Iman
            </h1>
            <p className="text-xs lg:text-sm text-[#9AA8C7] mt-0.5 truncate">
              {dateMasehi}
              {hijri ? ` · ${hijri.day} ${hijri.month} ${hijri.year} H` : ''}
            </p>
          </div>
        </div>

        {/* Right: Countdown + Live Digital Clock */}
        <div className="flex items-center gap-6 shrink-0">
          <div className="hidden md:flex flex-col items-end">
            <span className="text-xs text-[#9AA8C7]">
              Menuju {prayerState.nextLabel} ({city})
            </span>
            <span className="text-lg font-mono tabular-nums font-medium text-[#E5AD24]">
              -{formatDurationHMS(prayerState.secondsToNext)}
            </span>
          </div>

          <div className="px-5 py-2 rounded-xl bg-[#0F1B33] border border-[#94A8D1]/[0.14]">
            <span className="text-3xl lg:text-5xl font-mono tabular-nums font-medium tracking-tight text-[#F4F6FA]">
              {timeString}
            </span>
          </div>
        </div>
      </header>

      {/* Main Content Stage */}
      <main className="relative flex-1 min-h-0 bg-[#050A14] flex items-center justify-center overflow-hidden">
        {currentMedia ? (
          <div className="relative w-full h-full">
            {items.map((item, index) => {
              const isActive = index === currentIndex % items.length;
              return (
                <div
                  key={item.id}
                  className={`absolute inset-0 w-full h-full transition-opacity duration-700 ease-out ${
                    isActive ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
                  }`}
                >
                  {item.type === 'image' ? (
                    <img
                      src={item.url}
                      alt={item.title}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <video
                      ref={isActive ? videoRef : null}
                      src={item.url}
                      autoPlay={isActive}
                      muted
                      playsInline
                      onEnded={() => {
                        if (timerRef.current) clearTimeout(timerRef.current);
                        nextSlide();
                      }}
                      className="w-full h-full object-contain"
                    />
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-center px-6 max-w-xl">
            <p className="text-sm text-[#9AA8C7] mb-2">
              Jadwal sholat wilayah {city}
            </p>
            <h2 className="text-2xl lg:text-3xl font-medium text-[#F4F6FA]">
              Waktu {prayerState.nextLabel} pukul {adjustedTimings[prayerState.nextKey]}
            </h2>
            <p className="text-sm text-[#647496] mt-3">
              Unggah banner atau video melalui panel admin untuk menampilkannya di area ini.
            </p>
          </div>
        )}

        {/* Iqomah Countdown Overlay */}
        {prayerState.activeIqomahLabel && (
          <div className="absolute inset-0 z-30 bg-[#080F1E]/95 backdrop-blur-sm flex flex-col items-center justify-center px-6 text-center">
            <p className="text-sm lg:text-base text-[#E5AD24] font-medium mb-2">
              Menuju Iqomah {prayerState.activeIqomahLabel}
            </p>
            <div className="text-7xl lg:text-9xl font-mono tabular-nums font-medium text-[#F4F6FA] tracking-tight my-4">
              {formatDurationMS(prayerState.iqomahRemaining)}
            </div>
            <p className="text-base lg:text-xl text-[#9AA8C7] max-w-lg mt-2">
              Luruskan dan rapatkan shaf. Harap matikan atau senyapkan ponsel Anda.
            </p>
            {simIqomahEndsAt && (
              <button
                type="button"
                onClick={() => setSimIqomahEndsAt(null)}
                className="mt-8 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#162544] hover:bg-[#1C2F54] border border-[#94A8D1]/[0.16] text-xs text-[#F4F6FA] transition-colors"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
                <span>Tutup simulasi</span>
              </button>
            )}
          </div>
        )}
      </main>

      {/* Bottom Prayer Times Strip + Running Text */}
      <footer className="bg-[#0B1529] border-t border-[#94A8D1]/[0.12] shrink-0">
        <div className="grid grid-cols-3 sm:grid-cols-6 divide-x divide-[#94A8D1]/[0.1]">
          {PRAYER_LIST.map((p) => {
            const isNext = prayerState.nextKey === p.key;
            return (
              <div
                key={p.key}
                className={`px-4 py-3 lg:py-4 flex flex-col items-center justify-center transition-colors ${
                  isNext ? 'bg-[#162544]' : 'bg-transparent'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  {isNext && <span className="w-1.5 h-1.5 rounded-full bg-[#E5AD24]" />}
                  <span
                    className={`text-xs lg:text-sm font-medium ${
                      isNext ? 'text-[#E5AD24]' : 'text-[#9AA8C7]'
                    }`}
                  >
                    {p.label}
                  </span>
                </div>
                <span
                  className={`text-xl lg:text-3xl font-mono tabular-nums font-medium mt-1 ${
                    isNext ? 'text-[#F4F6FA]' : 'text-[#F4F6FA]/90'
                  }`}
                >
                  {adjustedTimings[p.key]}
                </span>
              </div>
            );
          })}
        </div>

        {/* Quiet Running / Info Bar */}
        <div className="px-6 py-2 bg-[#080F1E] border-t border-[#94A8D1]/[0.08] flex items-center justify-between text-xs text-[#9AA8C7]">
          <span className="truncate">
            {settings.running_text}
          </span>
          <span className="hidden sm:inline font-mono tabular-nums text-[#647496] shrink-0 ml-4">
            {city} · Kemenag RI
          </span>
        </div>
      </footer>

      {/* Auto-hide Floating Control Bar */}
      <div
        className={`fixed bottom-28 right-6 z-40 transition-[opacity,transform] duration-200 ease-out ${
          showControls ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2 pointer-events-none'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2 bg-[#0F1B33]/95 border border-[#94A8D1]/[0.16] p-2 rounded-xl">
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#162544] border border-[#94A8D1]/[0.12] text-xs text-[#F4F6FA]">
            <MapPin className="w-3.5 h-3.5 text-[#E5AD24]" strokeWidth={1.5} />
            <select
              aria-label="Pilih kota jadwal sholat"
              value={city}
              onChange={(e) => handleCityChange(e.target.value)}
              className="bg-transparent text-xs text-[#F4F6FA] focus:outline-none cursor-pointer"
            >
              {CITIES.map((c) => (
                <option key={c} value={c} className="bg-[#0F1B33] text-[#F4F6FA]">
                  {c}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setSimIqomahEndsAt(Date.now() + (settings.iqomah_dhuhr || 10) * 60 * 1000)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#162544] hover:bg-[#1C2F54] text-xs font-medium text-[#F4F6FA] border border-[#94A8D1]/[0.12] transition-colors"
          >
            <Timer className="w-3.5 h-3.5 text-[#9AA8C7]" strokeWidth={1.5} />
            <span>Tes Iqomah</span>
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#162544] hover:bg-[#1C2F54] text-xs font-medium text-[#F4F6FA] border border-[#94A8D1]/[0.12] transition-colors"
          >
            <Maximize className="w-3.5 h-3.5 text-[#9AA8C7]" strokeWidth={1.5} />
            <span>Layar penuh</span>
          </button>

          <Link
            href="/display"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#162544] hover:bg-[#1C2F54] text-xs font-medium text-[#F4F6FA] border border-[#94A8D1]/[0.12] transition-colors"
          >
            <Monitor className="w-3.5 h-3.5 text-[#9AA8C7]" strokeWidth={1.5} />
            <span>Banner saja</span>
          </Link>

          <Link
            href="/admin/login"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F4F6FA] hover:bg-[#DCE2F0] text-xs font-medium text-[#080F1E] transition-colors"
          >
            <Lock className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>Panel admin</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
