import { useEffect, useMemo, useState } from "react";
import { BookOpenCheck, ChevronLeft, Volume2 } from "lucide-react";
import { QuranMeta } from "../types/quran";
import {
  fetchFullSurah,
  fetchSurahTafsir,
  SurahFullData,
} from "../utils/quranApi";
import { splitAyahBasmalah, toArabicIndic } from "../utils/arabic";

interface TafsirViewProps {
  meta: QuranMeta | null;
  defaultTafsir: "saadi" | "ibnKathir";
  onPlayAyah: (surahNumber: number, ayahNumber: number, globalAyahNumber: number, surahName: string) => void;
  onJumpToMushafPage: (page: number) => void;
}

export default function TafsirView({
  meta,
  defaultTafsir,
  onPlayAyah,
  onJumpToMushafPage,
}: TafsirViewProps) {
  const [selectedSurah, setSelectedSurah] = useState(1);
  const [activeTafsir, setActiveTafsir] = useState<"saadi" | "ibnKathir" | "both">(
    defaultTafsir
  );
  const [surahData, setSurahData] = useState<SurahFullData | null>(null);
  const [tafsirData, setTafsirData] = useState<{
    saadi: Array<{ ayah: number; text: string }>;
    ibnKathir: Array<{ ayah: number; text: string }>;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [ayahFilter, setAyahFilter] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    Promise.all([
      fetchFullSurah(selectedSurah, false),
      fetchSurahTafsir(selectedSurah),
    ])
      .then(([sData, tData]) => {
        if (!cancelled) {
          setSurahData(sData);
          setTafsirData({ saadi: tData.saadi, ibnKathir: tData.ibnKathir });
        }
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
  }, [selectedSurah]);

  const saadiMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const item of tafsirData?.saadi || []) {
      map.set(Number(item.ayah), item.text);
    }
    return map;
  }, [tafsirData]);

  const ibnKathirMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const item of tafsirData?.ibnKathir || []) {
      map.set(Number(item.ayah), item.text);
    }
    return map;
  }, [tafsirData]);

  const getTafsirText = (map: Map<number, string>, ayahNumber: number) => {
    if (map.has(ayahNumber)) return map.get(ayahNumber) || "";
    const keys = Array.from(map.keys())
      .filter((k) => k < ayahNumber)
      .sort((a, b) => b - a);
    if (keys.length > 0) {
      return `تفسير الآية مدمج مع الآية (${toArabicIndic(keys[0])}):\n\n${
        map.get(keys[0]) || ""
      }`;
    }
    return "التفسير غير متوفر لهذه الآية.";
  };

  const filteredAyahs = useMemo(() => {
    if (!surahData?.ayahs) return [];
    const q = ayahFilter.trim();
    if (!q) return surahData.ayahs;
    return surahData.ayahs.filter(
      (a) =>
        String(a.numberInSurah) === q ||
        a.text.includes(q) ||
        saadiMap.get(a.numberInSurah)?.includes(q)
    );
  }, [surahData, ayahFilter, saadiMap]);

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="p-5 rounded-2xl bg-[#FFFDFF] dark:bg-[#1E1927] border border-[#E8E0F0] dark:border-[#332A3F] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#6C49A4] dark:text-[#D4AF61]">
              التفسير الموثوق للقرآن الكريم
            </h1>
            <p className="text-sm text-[#6D6277] dark:text-[#A49B8B]">
              تفسير السعدي وتفسير ابن كثير كاملًا لجميع سور وآيات القرآن الكريم
            </p>
          </div>

          {/* Tafsir Source Selector */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F0EAF7] dark:bg-[#30243D]">
            {[
              { id: "saadi", label: "تفسير السعدي" },
              { id: "ibnKathir", label: "تفسير ابن كثير" },
              { id: "both", label: "المقارنة معًا" },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() =>
                  setActiveTafsir(item.id as "saadi" | "ibnKathir" | "both")
                }
                className={`min-h-[40px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  activeTafsir === item.id
                    ? "bg-[#FFFDFF] dark:bg-[#1E1927] text-[#6C49A4] dark:text-[#D4AF61] shadow-xs"
                    : "text-[#6D6277] dark:text-[#A49B8B]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#6D6277] dark:text-[#A49B8B] mb-1.5">
              اختر السورة
            </label>
            <select
              value={selectedSurah}
              onChange={(e) => setSelectedSurah(Number(e.target.value))}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F7F4FB] dark:bg-[#15111C] border border-[#E2D7EB] dark:border-[#3A3046] text-sm"
            >
              {(meta?.surahs?.references || []).map((s) => (
                <option key={s.number} value={s.number}>
                  {toArabicIndic(s.number)}. {s.name} ({toArabicIndic(s.numberOfAyahs)} آية)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#6D6277] dark:text-[#A49B8B] mb-1.5">
              تصفية برقم الآية أو كلمة
            </label>
            <input
              type="text"
              value={ayahFilter}
              onChange={(e) => setAyahFilter(e.target.value)}
              placeholder="مثال: 255 أو كلمة من الآية..."
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F7F4FB] dark:bg-[#15111C] border border-[#E2D7EB] dark:border-[#3A3046] text-sm"
            />
          </div>
        </div>
      </div>

      {/* Ayah + Tafsir List */}
      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="p-6 rounded-2xl bg-[#FFFDFF] dark:bg-[#1E1927] border border-[#E8E0F0] dark:border-[#332A3F] animate-pulse space-y-3"
            >
              <div className="h-6 bg-[#EBE3F1] dark:bg-[#30243D] rounded w-2/3" />
              <div className="h-4 bg-[#F0EAF7] dark:bg-[#2A2235] rounded w-full" />
              <div className="h-4 bg-[#F0EAF7] dark:bg-[#2A2235] rounded w-5/6" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="p-6 rounded-2xl bg-[#FFFDFF] dark:bg-[#1E1927] border border-red-300 dark:border-red-900 text-red-700 dark:text-red-400 text-sm">
          {error}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredAyahs.map((ayah) => {
            const { cleanAyahText } = splitAyahBasmalah(
              ayah.text,
              selectedSurah,
              ayah.numberInSurah
            );
            const saadiText = getTafsirText(saadiMap, ayah.numberInSurah);
            const ibnKathirText = getTafsirText(ibnKathirMap, ayah.numberInSurah);

            return (
              <article
                key={ayah.number}
                className="p-5 sm:p-6 rounded-2xl bg-[#FFFDFF] dark:bg-[#1E1927] border border-[#E8E0F0] dark:border-[#332A3F] space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EBE3F1] dark:border-[#332A3F]">
                  <div className="flex items-center gap-2 text-xs text-[#6D6277] dark:text-[#A49B8B] tabular-nums">
                    <BookOpenCheck className="w-4 h-4 text-[#6C49A4] dark:text-[#D4AF61]" />
                    <span className="font-semibold text-[#6C49A4] dark:text-[#D4AF61]">
                      {surahData?.name} · الآية {toArabicIndic(ayah.numberInSurah)}
                    </span>
                    <span>·</span>
                    <span>صفحة {toArabicIndic(ayah.page)}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onPlayAyah(
                          selectedSurah,
                          ayah.numberInSurah,
                          ayah.number,
                          surahData?.name || ""
                        )
                      }
                      className="min-h-[38px] px-3 rounded-lg bg-[#6C49A4]/10 dark:bg-[#D4AF61]/15 text-[#6C49A4] dark:text-[#D4AF61] text-xs font-medium flex items-center gap-1.5 hover:bg-[#6C49A4]/20 transition-colors"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>استماع</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onJumpToMushafPage(ayah.page)}
                      className="min-h-[38px] px-3 rounded-lg border border-[#E2D7EB] dark:border-[#3A3046] text-xs font-medium flex items-center gap-1 hover:bg-[#F7F4FB] dark:hover:bg-[#2A2235]"
                    >
                      <span>عرض في المصحف</span>
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <p className="font-quran text-2xl sm:text-[27px] leading-[2.15] text-[#30253D] dark:text-[#F4EFE5]">
                  {cleanAyahText}{" "}
                  <span className="text-[#B58B3B] dark:text-[#D4AF61] text-[0.78em]">
                    ﴿{toArabicIndic(ayah.numberInSurah)}﴾
                  </span>
                </p>

                <div
                  className={`grid gap-4 ${
                    activeTafsir === "both" ? "lg:grid-cols-2" : "grid-cols-1"
                  }`}
                >
                  {(activeTafsir === "saadi" || activeTafsir === "both") && (
                    <div className="p-4 rounded-xl bg-[#F7F4FB] dark:bg-[#15111C] border border-[#EAE0CC] dark:border-[#332A3F] space-y-2">
                      <h4 className="text-sm font-bold text-[#6C49A4] dark:text-[#D4AF61]">
                        تفسير السعدي
                      </h4>
                      <p className="text-[15px] leading-[1.9] text-[#2D2821] dark:text-[#DFD9CE] whitespace-pre-line">
                        {saadiText}
                      </p>
                    </div>
                  )}

                  {(activeTafsir === "ibnKathir" || activeTafsir === "both") && (
                    <div className="p-4 rounded-xl bg-[#F7F4FB] dark:bg-[#15111C] border border-[#EAE0CC] dark:border-[#332A3F] space-y-2">
                      <h4 className="text-sm font-bold text-[#8C6D46] dark:text-[#D4AF61]">
                        تفسير ابن كثير
                      </h4>
                      <p className="text-[15px] leading-[1.9] text-[#2D2821] dark:text-[#DFD9CE] whitespace-pre-line">
                        {ibnKathirText}
                      </p>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
