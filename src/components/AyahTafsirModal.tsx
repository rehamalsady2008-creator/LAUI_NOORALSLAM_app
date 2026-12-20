import { useEffect, useState } from "react";
import {
  BookmarkCheck,
  BookmarkPlus,
  Check,
  Copy,
  Mic,
  Share2,
  Volume2,
  X,
} from "lucide-react";
import { AyahItem, BookmarkAyah, TafsirResponse } from "../types/quran";
import { fetchAyahTafsir } from "../utils/quranApi";
import { toArabicIndic } from "../utils/arabic";

interface AyahTafsirModalProps {
  ayah: AyahItem | null;
  defaultTafsir: "saadi" | "ibnKathir";
  isBookmarked: boolean;
  existingNote?: string;
  onClose: () => void;
  onListenAyah: (ayah: AyahItem) => void;
  onToggleBookmark: (ayah: AyahItem, note?: string) => void;
  onStartTasmeeAyah: (ayah: AyahItem) => void;
}

export default function AyahTafsirModal({
  ayah,
  defaultTafsir,
  isBookmarked,
  existingNote = "",
  onClose,
  onListenAyah,
  onToggleBookmark,
  onStartTasmeeAyah,
}: AyahTafsirModalProps) {
  const [activeTafsir, setActiveTafsir] = useState<"saadi" | "ibnKathir">(
    defaultTafsir
  );
  const [tafsir, setTafsir] = useState<TafsirResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [note, setNote] = useState(existingNote);
  const [noteSaved, setNoteSaved] = useState(false);

  useEffect(() => {
    setActiveTafsir(defaultTafsir);
  }, [defaultTafsir]);

  useEffect(() => {
    setNote(existingNote);
    setNoteSaved(false);
  }, [ayah?.number, existingNote]);

  useEffect(() => {
    if (!ayah) return;
    let cancelled = false;
    setLoading(true);
    setError("");
    fetchAyahTafsir(ayah.surah.number, ayah.numberInSurah)
      .then((res) => {
        if (!cancelled) setTafsir(res);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "تعذر تحميل التفسير");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [ayah]);

  if (!ayah) return null;

  const formattedShareText = `﴿${ayah.text}﴾\n[${ayah.surah.name} : آية ${toArabicIndic(
    ayah.numberInSurah
  )}]`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formattedShareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `مصحف النور - ${ayah.surah.name}`,
          text: formattedShareText,
        });
        return;
      } catch {
        // User cancelled or unsupported
      }
    }
    handleCopy();
  };

  const handleSaveBookmarkWithNote = () => {
    onToggleBookmark(ayah, note.trim() || undefined);
    setNoteSaved(true);
    setTimeout(() => setNoteSaved(false), 1800);
  };

  const tafsirBody =
    activeTafsir === "saadi" ? tafsir?.saadi : tafsir?.ibnKathir;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/50 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full md:max-w-2xl max-h-[90vh] bg-[#FFFDFF] dark:bg-[#1E1927] text-[#30253D] dark:text-[#F4EEF8] rounded-t-3xl md:rounded-2xl border border-[#E8E0F0] dark:border-[#3A3046] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag affordance on mobile */}
        <div className="md:hidden pt-2.5 pb-1 flex justify-center">
          <span className="w-10 h-1.5 rounded-full bg-[#D8CBB3] dark:bg-[#3B3048]" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-[#EBE3F1] dark:border-[#332A3F]">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-[#6C49A4] dark:text-[#D4AF61] truncate">
              {ayah.surah.name} · الآية {toArabicIndic(ayah.numberInSurah)}
            </h3>
            <p className="text-xs text-[#6D6277] dark:text-[#A49B8B] tabular-nums">
              صفحة {toArabicIndic(ayah.page)} · الجزء {toArabicIndic(ayah.juz)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#6D6277] dark:text-[#A49B8B] hover:bg-[#F0EAF7] dark:hover:bg-[#30243D] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto px-5 py-4 space-y-5">
          {/* 1. Ayah Text */}
          <div className="p-4 rounded-xl bg-[#F7F4FB] dark:bg-[#15111C] border border-[#EAE0CC] dark:border-[#332A3F]">
            <p className="font-quran text-2xl md:text-[26px] leading-[2.1] text-center text-[#30253D] dark:text-[#F5F0E6]">
              {ayah.text}
              <span className="inline-block mx-2 text-lg text-[#B58B3B] dark:text-[#D4AF61]">
                ﴿{toArabicIndic(ayah.numberInSurah)}﴾
              </span>
            </p>
            {ayah.translation && (
              <p
                dir="ltr"
                className="mt-3 pt-3 border-t border-[#EAE0CC] dark:border-[#332A3F] text-sm text-[#655A70] dark:text-[#B9B0A0] leading-relaxed text-left"
              >
                {ayah.translation}
              </p>
            )}
          </div>

          {/* 4, 5, 6, 7. Action Buttons */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            <button
              type="button"
              onClick={() => onListenAyah(ayah)}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-[#6C49A4] text-white hover:bg-[#55377F] text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Volume2 className="w-4 h-4 shrink-0" />
              <span>استماع</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onStartTasmeeAyah(ayah);
              }}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-[#B58B3B]/15 text-[#8C6520] dark:text-[#D4AF61] hover:bg-[#B58B3B]/25 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Mic className="w-4 h-4 shrink-0" />
              <span>تسميع الآية</span>
            </button>

            <button
              type="button"
              onClick={handleCopy}
              className="min-h-[44px] px-3 py-2 rounded-xl border border-[#E2D7EB] dark:border-[#3A3046] hover:bg-[#F0EAF7] dark:hover:bg-[#30243D] text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              {copied ? (
                <Check className="w-4 h-4 text-[#6C49A4] dark:text-[#4EA885]" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
              <span>{copied ? "تم النسخ" : "نسخ"}</span>
            </button>

            <button
              type="button"
              onClick={handleShare}
              className="min-h-[44px] px-3 py-2 rounded-xl border border-[#E2D7EB] dark:border-[#3A3046] hover:bg-[#F0EAF7] dark:hover:bg-[#30243D] text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Share2 className="w-4 h-4" />
              <span>مشاركة</span>
            </button>

            <button
              type="button"
              onClick={handleSaveBookmarkWithNote}
              className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap col-span-2 sm:col-span-1 ${
                isBookmarked
                  ? "bg-[#6C49A4]/10 border-[#6C49A4]/40 text-[#6C49A4] dark:text-[#6CC4A1]"
                  : "border-[#E2D7EB] dark:border-[#3A3046] hover:bg-[#F0EAF7] dark:hover:bg-[#30243D]"
              }`}
            >
              {isBookmarked ? (
                <BookmarkCheck className="w-4 h-4" />
              ) : (
                <BookmarkPlus className="w-4 h-4" />
              )}
              <span>{isBookmarked ? "محفوظة" : "المفضلة"}</span>
            </button>
          </div>

          {/* 2 & 3. Tafsir Switcher (Sa'di & Ibn Kathir) */}
          <div className="space-y-3">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F0EAF7] dark:bg-[#30243D]">
              <button
                type="button"
                onClick={() => setActiveTafsir("saadi")}
                className={`flex-1 min-h-[40px] px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  activeTafsir === "saadi"
                    ? "bg-[#FFFDFF] dark:bg-[#1E1927] text-[#6C49A4] dark:text-[#D4AF61] shadow-xs"
                    : "text-[#6D6277] dark:text-[#A49B8B] hover:text-[#30253D] dark:hover:text-[#F4EEF8]"
                }`}
              >
                تفسير السعدي
              </button>
              <button
                type="button"
                onClick={() => setActiveTafsir("ibnKathir")}
                className={`flex-1 min-h-[40px] px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  activeTafsir === "ibnKathir"
                    ? "bg-[#FFFDFF] dark:bg-[#1E1927] text-[#6C49A4] dark:text-[#D4AF61] shadow-xs"
                    : "text-[#6D6277] dark:text-[#A49B8B] hover:text-[#30253D] dark:hover:text-[#F4EEF8]"
                }`}
              >
                تفسير ابن كثير
              </button>
            </div>

            <div className="p-4 rounded-xl bg-[#F7F4FB] dark:bg-[#15111C] border border-[#EAE0CC] dark:border-[#332A3F] min-h-[160px]">
              {loading ? (
                <div className="space-y-2.5 animate-pulse">
                  <div className="h-4 bg-[#E8E0F0] dark:bg-[#332A3F] rounded w-3/4" />
                  <div className="h-4 bg-[#E8E0F0] dark:bg-[#332A3F] rounded w-full" />
                  <div className="h-4 bg-[#E8E0F0] dark:bg-[#332A3F] rounded w-5/6" />
                </div>
              ) : error ? (
                <p className="text-sm text-red-700 dark:text-red-400">{error}</p>
              ) : (
                <div className="text-[15px] leading-[1.95] text-[#2D2821] dark:text-[#DFD9CE] whitespace-pre-line">
                  {tafsirBody}
                </div>
              )}
            </div>
          </div>

          {/* Personal Note */}
          <div className="space-y-2 pt-2 border-t border-[#EBE3F1] dark:border-[#332A3F]">
            <label className="block text-xs font-medium text-[#6D6277] dark:text-[#A49B8B]">
              ملاحظة وتدبر شخصي على الآية
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="أضف فائدة أو ملاحظة للحفظ والمراجعة..."
                className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[#F7F4FB] dark:bg-[#15111C] border border-[#E2D7EB] dark:border-[#3A3046] text-sm focus:outline-none focus:border-[#6C49A4] dark:focus:border-[#D4AF61]"
              />
              <button
                type="button"
                onClick={() => {
                  onToggleBookmark(ayah, note.trim());
                  setNoteSaved(true);
                  setTimeout(() => setNoteSaved(false), 1800);
                }}
                className="min-h-[44px] px-4 rounded-xl bg-[#6C49A4] text-white text-xs font-medium hover:bg-[#55377F] transition-colors whitespace-nowrap"
              >
                {noteSaved ? "تم الحفظ" : "حفظ الملاحظة"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
