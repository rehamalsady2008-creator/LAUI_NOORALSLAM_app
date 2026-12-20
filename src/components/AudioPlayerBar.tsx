import { useEffect, useRef, useState } from "react";
import {
  Clock,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
  X,
} from "lucide-react";
import { toArabicIndic } from "../utils/arabic";

export interface AyahQueueEntry {
  surahNumber: number;
  ayahNumber: number;
  globalAyahNumber: number;
  surahName: string;
  page: number;
}

export interface AudioTrackState {
  title: string;
  subtitle: string;
  audioUrl: string;
  reciterId: number;
  surahNumber: number;
  ayahNumber?: number;
  globalAyahNumber?: number;
  page?: number;
  mode: "surah" | "ayah";
  queue?: AyahQueueEntry[];
  queueIndex?: number;
}

interface AudioPlayerBarProps {
  track: AudioTrackState | null;
  onClose: () => void;
  onNextSurah: () => void;
  onPrevSurah: () => void;
  onNextAyah?: () => void;
  onPrevAyah?: () => void;
  onSaveAudioProgress: (currentTime: number) => void;
}

export default function AudioPlayerBar({
  track,
  onClose,
  onNextSurah,
  onPrevSurah,
  onNextAyah,
  onPrevAyah,
  onSaveAudioProgress,
}: AudioPlayerBarProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [repeatMode, setRepeatMode] = useState<"none" | "one" | "3x">("none");
  const [repeatCounter, setRepeatCounter] = useState(0);
  const [sleepMinutes, setSleepMinutes] = useState<number | null>(null);
  const [showOptions, setShowOptions] = useState(false);

  // Load new track
  useEffect(() => {
    if (!track || !audioRef.current) return;
    const audio = audioRef.current;
    let cancelled = false;
    let cachedObjectUrl: string | null = null;
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setRepeatCounter(0);

    const loadAndPlay = async () => {
      try {
        if (typeof caches !== "undefined") {
          const cache = await caches.open("mushaf-alnoor-audio-v1");
          const cachedResponse = await cache.match(track.audioUrl);
          if (cachedResponse) {
            const blob = await cachedResponse.blob();
            if (cancelled) return;
            cachedObjectUrl = URL.createObjectURL(blob);
            audio.src = cachedObjectUrl;
          } else {
            audio.src = track.audioUrl;
          }
        } else {
          audio.src = track.audioUrl;
        }
      } catch {
        audio.src = track.audioUrl;
      }

      if (cancelled) return;
      audio.playbackRate = speed;
      audio.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
    };

    void loadAndPlay();

    // Configure Media Session API for lock-screen & background audio control
    if ("mediaSession" in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: track.subtitle,
        album: "مصحف النور",
      });
      navigator.mediaSession.setActionHandler("play", () => {
        audio.play();
        setIsPlaying(true);
      });
      navigator.mediaSession.setActionHandler("pause", () => {
        audio.pause();
        setIsPlaying(false);
      });
      navigator.mediaSession.setActionHandler(
        "previoustrack",
        track.mode === "ayah" && onPrevAyah ? onPrevAyah : onPrevSurah
      );
      navigator.mediaSession.setActionHandler(
        "nexttrack",
        track.mode === "ayah" && onNextAyah ? onNextAyah : onNextSurah
      );
    }

    return () => {
      cancelled = true;
      audio.pause();
      if (cachedObjectUrl) URL.revokeObjectURL(cachedObjectUrl);
    };
  }, [track]);

  // Speed updates
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
  }, [speed]);

  // Sleep timer
  useEffect(() => {
    if (sleepMinutes === null) return;
    const timer = setTimeout(() => {
      if (audioRef.current) {
        audioRef.current.pause();
        setIsPlaying(false);
      }
      setSleepMinutes(null);
    }, sleepMinutes * 60 * 1000);
    return () => clearTimeout(timer);
  }, [sleepMinutes]);

  if (!track) return null;

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  };

  const seekBy = (delta: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = Math.max(0, Math.min(duration || 0, audio.currentTime + delta));
  };

  const handleEnded = () => {
    if (repeatMode === "one") {
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
        audioRef.current.play().catch(() => {});
      }
      return;
    }
    if (repeatMode === "3x" && repeatCounter < 2) {
      setRepeatCounter((c) => c + 1);
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
        audioRef.current.play().catch(() => {});
      }
      return;
    }
    setIsPlaying(false);
    if (track.mode === "surah") {
      onNextSurah();
    } else if (track.mode === "ayah" && onNextAyah && track.queue?.length) {
      onNextAyah();
    }
  };

  const formatTime = (sec: number) => {
    if (!Number.isFinite(sec) || sec < 0) return "0:00";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, "0")}`;
  };

  const cycleRepeat = () => {
    setRepeatMode((prev) =>
      prev === "none" ? "3x" : prev === "3x" ? "one" : "none"
    );
  };

  const cycleSpeed = () => {
    const speeds = [0.75, 1, 1.25, 1.5];
    const nextIdx = (speeds.indexOf(speed) + 1) % speeds.length;
    setSpeed(speeds[nextIdx]);
  };

  return (
    <div className="fixed bottom-16 lg:bottom-4 left-2 right-2 lg:left-6 lg:right-6 z-40">
      <audio
        ref={audioRef}
        onTimeUpdate={(e) => {
          const t = e.currentTarget.currentTime;
          setCurrentTime(t);
          if (Math.floor(t) % 5 === 0) onSaveAudioProgress(t);
        }}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onEnded={handleEnded}
      />

      {/* Options Popover */}
      {showOptions && (
        <div className="mb-2 mx-auto max-w-3xl p-3 rounded-2xl bg-[#FFFDFF] dark:bg-[#251E2F] border border-[#E8E0F0] dark:border-[#3A3046] shadow-xl flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#6C49A4] dark:text-[#D4AF61]" />
            <span className="font-medium">مؤقت إيقاف التشغيل:</span>
            {[null, 15, 30, 45, 60].map((m) => (
              <button
                key={String(m)}
                type="button"
                onClick={() => setSleepMinutes(m)}
                className={`px-2.5 py-1.5 rounded-lg border transition-colors ${
                  sleepMinutes === m
                    ? "bg-[#6C49A4] text-white border-[#6C49A4]"
                    : "border-[#E2D7EB] dark:border-[#3A3046]"
                }`}
              >
                {m === null ? "إيقاف" : `${toArabicIndic(m)} د`}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <span className="font-medium">سرعة التلاوة:</span>
            <button
              type="button"
              onClick={cycleSpeed}
              className="px-3 py-1.5 rounded-lg bg-[#F7F4FB] dark:bg-[#15111C] border border-[#E2D7EB] dark:border-[#3A3046] tabular-nums"
            >
              {speed}x
            </button>
          </div>
        </div>
      )}

      <div className="mx-auto max-w-4xl rounded-2xl bg-[#FFFDFF]/95 dark:bg-[#1E1927]/95 backdrop-blur-md border border-[#D8C59B] dark:border-[#3B3048] shadow-lg px-3 py-2 flex items-center justify-between gap-2">
        {/* Track Info */}
        <div className="min-w-0 flex-1">
          <p className="text-xs sm:text-sm font-bold text-[#6C49A4] dark:text-[#D4AF61] truncate">
            {track.title}
          </p>
          <p className="text-[11px] text-[#6D6277] dark:text-[#A49B8B] truncate tabular-nums">
            {track.subtitle} · {formatTime(currentTime)} / {formatTime(duration)}
          </p>
          {/* Scrub Progress Bar */}
          <input
            type="range"
            min={0}
            max={duration || 100}
            value={currentTime}
            onChange={(e) => {
              const val = Number(e.target.value);
              if (audioRef.current) audioRef.current.currentTime = val;
              setCurrentTime(val);
            }}
            className="w-full h-1 mt-1 accent-[#6C49A4] dark:accent-[#D4AF61] cursor-pointer"
          />
        </div>

        {/* Transport Controls */}
        <div className="flex items-center gap-1 shrink-0">
          {(track.mode === "surah" || (track.mode === "ayah" && track.queue?.length)) && (
            <button
              type="button"
              onClick={track.mode === "ayah" && onPrevAyah ? onPrevAyah : onPrevSurah}
              aria-label={track.mode === "ayah" ? "الآية السابقة" : "السورة السابقة"}
              className="w-9 h-9 hidden sm:flex items-center justify-center rounded-xl hover:bg-[#F0EAF7] dark:hover:bg-[#30243D]"
            >
              <SkipForward className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => seekBy(-15)}
            aria-label="تأخير ١٥ ثانية"
            className="w-9 h-9 hidden sm:flex items-center justify-center rounded-xl hover:bg-[#F0EAF7] dark:hover:bg-[#30243D]"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? "إيقاف مؤقت" : "تشغيل"}
            className="w-10 h-10 rounded-xl bg-[#6C49A4] text-white flex items-center justify-center hover:bg-[#55377F] transition-colors"
          >
            {isPlaying ? (
              <Pause className="w-4 h-4" />
            ) : (
              <Play className="w-4 h-4 fill-current" />
            )}
          </button>

          <button
            type="button"
            onClick={() => seekBy(15)}
            aria-label="تقديم ١٥ ثانية"
            className="w-9 h-9 hidden sm:flex items-center justify-center rounded-xl hover:bg-[#F0EAF7] dark:hover:bg-[#30243D]"
          >
            <RotateCw className="w-4 h-4" />
          </button>

          {(track.mode === "surah" || (track.mode === "ayah" && track.queue?.length)) && (
            <button
              type="button"
              onClick={track.mode === "ayah" && onNextAyah ? onNextAyah : onNextSurah}
              aria-label={track.mode === "ayah" ? "الآية التالية" : "السورة التالية"}
              className="w-9 h-9 hidden sm:flex items-center justify-center rounded-xl hover:bg-[#F0EAF7] dark:hover:bg-[#30243D]"
            >
              <SkipBack className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={cycleRepeat}
            title="تكرار"
            className={`min-w-[36px] h-9 px-2 rounded-xl flex items-center justify-center gap-1 text-xs font-medium ${
              repeatMode !== "none"
                ? "bg-[#B58B3B]/18 text-[#8C6520] dark:text-[#D4AF61]"
                : "hover:bg-[#F0EAF7] dark:hover:bg-[#30243D]"
            }`}
          >
            <Repeat className="w-3.5 h-3.5" />
            {repeatMode === "3x" && <span>٣×</span>}
            {repeatMode === "one" && <span>∞</span>}
          </button>

          <button
            type="button"
            onClick={() => setShowOptions((s) => !s)}
            aria-label="خيارات المؤقت والسرعة"
            className="w-9 h-9 flex items-center justify-center rounded-xl hover:bg-[#F0EAF7] dark:hover:bg-[#30243D]"
          >
            <Clock className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              if (audioRef.current) audioRef.current.pause();
              setIsPlaying(false);
              onClose();
            }}
            aria-label="إغلاق المشغل"
            className="w-9 h-9 flex items-center justify-center rounded-xl hover:bg-[#F0EAF7] dark:hover:bg-[#30243D]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
