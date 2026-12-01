'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { MediaItem } from '@/types';
import { Monitor, RefreshCw, Maximize, Lock } from 'lucide-react';
import Link from 'next/link';

export default function DisplayPage() {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showControls, setShowControls] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const mouseMoveTimeout = useRef<NodeJS.Timeout | null>(null);

  // Preload image assets in background to ensure smooth TV transition
  const preloadImages = (mediaList: MediaItem[]) => {
    mediaList.forEach((item) => {
      if (item.type === 'image' && item.url) {
        const img = new Image();
        img.src = item.url;
      }
    });
  };

  // Fetch active media items via secure Server Endpoint
  const fetchActiveItems = useCallback(async () => {
    try {
      const res = await fetch('/api/display/media');
      const data = await res.json();
      if (res.ok && data.items) {
        const fetchedItems = data.items as MediaItem[];
        setItems((prevItems) => {
          const isIdentical =
            prevItems.length === fetchedItems.length &&
            prevItems.every(
              (item, idx) =>
                item.id === fetchedItems[idx]?.id &&
                item.duration === fetchedItems[idx]?.duration &&
                item.url === fetchedItems[idx]?.url &&
                item.is_active === fetchedItems[idx]?.is_active &&
                item.sort_order === fetchedItems[idx]?.sort_order
            );

          if (isIdentical) {
            return prevItems;
          }

          preloadImages(fetchedItems);
          return fetchedItems;
        });
      }
    } catch (err) {
      console.error('Fetch media exception:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial fetch + Fast polling every 10s + Supabase Realtime WebSocket listener
  useEffect(() => {
    fetchActiveItems();
    
    const syncInterval = setInterval(fetchActiveItems, 10000);

    const channel = supabase
      .channel('tv_realtime_media')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'media_items' },
        () => {
          fetchActiveItems();
        }
      )
      .subscribe();

    return () => {
      clearInterval(syncInterval);
      supabase.removeChannel(channel);
    };
  }, [fetchActiveItems]);

  const itemsRef = useRef<MediaItem[]>([]);
  itemsRef.current = items;

  // Transition to next slide
  const nextSlide = useCallback(() => {
    if (itemsRef.current.length <= 1) return;
    setCurrentIndex((prevIndex) => (prevIndex + 1) % itemsRef.current.length);
  }, []);

  // Slide timer logic
  useEffect(() => {
    if (items.length <= 1) return;

    if (timerRef.current) clearTimeout(timerRef.current);

    const safeIndex = currentIndex % items.length;
    const currentItem = items[safeIndex];
    if (!currentItem) return;

    const durationMs = Math.max(currentItem.duration || 10, 2) * 1000;

    if (currentItem.type === 'image') {
      timerRef.current = setTimeout(() => {
        nextSlide();
      }, durationMs);
    } else if (currentItem.type === 'video') {
      timerRef.current = setTimeout(() => {
        nextSlide();
      }, durationMs + 3000);
    }

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [currentIndex, items, nextSlide]);

  // Imperatively ensure video autoplay whenever currentIndex lands on a video slide
  useEffect(() => {
    if (items.length === 0) return;
    const safeIndex = currentIndex % items.length;
    const currentItem = items[safeIndex];

    if (currentItem?.type === 'video' && videoRef.current) {
      const vid = videoRef.current;
      vid.muted = true;
      vid.currentTime = 0;
      const playPromise = vid.play();
      if (playPromise !== undefined) {
        playPromise.catch((err) => {
          console.warn('Smart TV Autoplay notice:', err);
        });
      }
    }
  }, [currentIndex, items]);

  // When video ends, move to next slide immediately
  const handleVideoEnded = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    nextSlide();
  };

  // Mouse activity auto-hide controls
  const handleMouseMove = () => {
    setShowControls(true);
    if (mouseMoveTimeout.current) clearTimeout(mouseMoveTimeout.current);
    mouseMoveTimeout.current = setTimeout(() => {
      setShowControls(false);
    }, 4000);
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch((err) => console.error(err));
    } else {
      document.exitFullscreen().catch((err) => console.error(err));
    }
  };

  const currentMedia = items[currentIndex];

  return (
    <div
      onMouseMove={handleMouseMove}
      className="relative w-screen h-screen overflow-hidden bg-black text-white select-none font-sans"
    >
      {/* Loading state */}
      {loading && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#111110] z-40">
          <RefreshCw className="w-6 h-6 text-[#D4A853] animate-spin mb-4" strokeWidth={1.5} />
          <p className="text-sm text-[#A3A199]">Memuat slideshow TV...</p>
        </div>
      )}

      {/* Empty State */}
      {!loading && items.length === 0 && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#111110] z-20 px-6 text-center">
          <div className="w-16 h-16 rounded-2xl bg-[#181816] border border-white/[0.08] flex items-center justify-center mb-6">
            <Monitor className="w-6 h-6 text-[#D4A853]" strokeWidth={1.5} />
          </div>
          <h1 className="text-xl font-medium text-[#F4F3EE] mb-2">
            Belum ada banner slideshow
          </h1>
          <p className="text-[#A3A199] max-w-md mb-6 leading-relaxed text-sm">
            Belum ada media gambar atau video aktif yang diunggah. Silakan masuk ke panel admin untuk mengunggah banner baru.
          </p>
          <Link
            href="/admin/login"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#F4F3EE] hover:bg-[#E5E3DC] text-[#111110] font-medium text-sm transition-colors duration-150 ease-out"
          >
            <Lock className="w-4 h-4" strokeWidth={1.5} />
            <span>Buka panel admin</span>
          </Link>
        </div>
      )}

      {/* Slideshow Pure Full Screen Media Display Layer */}
      {!loading && items.length > 0 && currentMedia && (
        <div className="absolute inset-0 w-full h-full bg-black">
          {items.map((item, index) => {
            const isActive = index === currentIndex;
            return (
              <div
                key={item.id}
                className={`absolute inset-0 w-full h-full transition-opacity duration-1000 ease-in-out ${
                  isActive ? 'opacity-100 z-10 pointer-events-auto' : 'opacity-0 z-0 pointer-events-none'
                }`}
              >
                {item.type === 'image' ? (
                  <img
                    src={item.url}
                    alt={item.title}
                    className="w-full h-full object-contain bg-black"
                  />
                ) : (
                  <video
                    ref={isActive ? videoRef : null}
                    src={item.url}
                    autoPlay={isActive}
                    muted
                    playsInline
                    onEnded={handleVideoEnded}
                    className="w-full h-full object-contain bg-black"
                  />
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Bottom Floating Control Bar */}
      <div
        className={`absolute bottom-6 right-6 z-30 transition-[opacity,transform] duration-200 ease-out ${
          showControls ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2 pointer-events-none'
        }`}
      >
        <div className="flex items-center gap-2 bg-[#181816]/95 border border-white/[0.1] p-2 rounded-xl">
          <button
            onClick={toggleFullscreen}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#201F1C] hover:bg-[#2A2824] text-xs font-medium text-[#F4F3EE] transition-colors duration-150 ease-out border border-white/[0.08]"
          >
            <Maximize className="w-4 h-4 text-[#A3A199]" strokeWidth={1.5} />
            <span>Layar penuh</span>
          </button>
          <Link
            href="/admin/login"
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#F4F3EE] hover:bg-[#E5E3DC] text-xs font-medium text-[#111110] transition-colors duration-150 ease-out"
          >
            <Lock className="w-4 h-4" strokeWidth={1.5} />
            <span>Panel admin</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
