import { useEffect, useMemo, useState } from "react";
import { Check, Download, Headphones, Play, Search } from "lucide-react";
import { MoshafItem, QuranMeta, ReciterItem } from "../types/quran";
import { fetchReciters } from "../utils/quranApi";
import { pad3, toArabicIndic } from "../utils/arabic";

interface RecitersViewProps {
  meta: QuranMeta | null;
  activeReciterId: number | null;
  activeSurahNumber: number | null;
  onPlaySurah: (
    reciter: ReciterItem,
    moshaf: MoshafItem,
    surahNumber: number,
    surahName: string
  ) => void;
  onSetDefaultReciter: (reciter: ReciterItem) => void;
  defaultReciterId: number;
}

export default function RecitersView({
  meta,
  activeReciterId,
  activeSurahNumber,
  onPlaySurah,
  onSetDefaultReciter,
  defaultReciterId,
}: RecitersViewProps) {
  const [reciters, setReciters] = useState<ReciterItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [styleFilter, setStyleFilter] = useState<
    "featured" | "all" | "murattal" | "mujawwad"
  >("featured");
  const [selectedReciter, setSelectedReciter] = useState<ReciterItem | null>(
    null
  );
  const [selectedMoshafIndex, setSelectedMoshafIndex] = useState(0);
  const [downloadedUrls, setDownloadedUrls] = useState<Set<string>>(new Set());
  const [downloadingUrl, setDownloadingUrl] = useState<string | null>(null);

  useEffect(() => {
    fetchReciters()
      .then((list) => {
        setReciters(list);
        if (list.length > 0) {
          const def = list.find((r) => r.id === defaultReciterId) || list[0];
          setSelectedReciter(def);
        }
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "تعذر تحميل القراء");
      })
      .finally(() => setLoading(false));
  }, [defaultReciterId]);

  useEffect(() => {
    // Check already cached audio files via Cache API
    if (typeof caches === "undefined") return;
    caches
      .open("mushaf-alnoor-audio-v1")
      .then((cache) => cache.keys())
      .then((keys) => {
        setDownloadedUrls(new Set(keys.map((k) => k.url)));
      })
      .catch(() => {});
  }, []);

  const filteredReciters = useMemo(() => {
    const q = searchQuery.trim();
    return reciters.filter((r) => {
      if (styleFilter === "featured" && !r.featured && !q) return false;
      if (
        styleFilter === "murattal" &&
        !r.moshaf.some((m) => m.style === "murattal")
      ) {
        return false;
      }
      if (
        styleFilter === "mujawwad" &&
        !r.moshaf.some((m) => m.style === "mujawwad")
      ) {
        return false;
      }
      if (q) {
        return (
          r.name.includes(q) ||
          r.rawName.includes(q) ||
          r.englishName.toLowerCase().includes(q.toLowerCase())
        );
      }
      return true;
    });
  }, [reciters, searchQuery, styleFilter]);

  const activeMoshaf =
    selectedReciter?.moshaf[selectedMoshafIndex] || selectedReciter?.moshaf[0];

  const handleDownloadSurahOffline = async (audioUrl: string) => {
    if (typeof caches === "undefined") return;
    setDownloadingUrl(audioUrl);
    try {
      const cache = await caches.open("mushaf-alnoor-audio-v1");
      const response = await fetch(audioUrl, { mode: "cors" });
      if (response.ok) {
        await cache.put(audioUrl, response);
        setDownloadedUrls((prev) => new Set(prev).add(audioUrl));
      }
    } catch {
      // Fallback: open or ignore if CORS blocks direct caching on a particular CDN
    } finally {
      setDownloadingUrl(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Filter Bar */}
      <div className="p-5 rounded-2xl bg-[#FFFDFF] dark:bg-[#1E1927] border border-[#E8E0F0] dark:border-[#332A3F] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#6C49A4] dark:text-[#D4AF61]">
              استكشاف القراء والتلاوات
            </h1>
            <p className="text-sm text-[#6D6277] dark:text-[#A49B8B]">
              تصفّح القراء والتلاوات المتاحة عبر مزود الصوت، وابحث بالاسم أو نوع الأداء.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F0EAF7] dark:bg-[#30243D] flex-wrap">
            {[
              { id: "featured", label: "كبار القراء" },
              { id: "murattal", label: "المرتل" },
              { id: "mujawwad", label: "المجود" },
              { id: "all", label: "جميع القراء" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() =>
                  setStyleFilter(
                    tab.id as "featured" | "all" | "murattal" | "mujawwad"
                  )
                }
                className={`min-h-[38px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  styleFilter === tab.id
                    ? "bg-[#FFFDFF] dark:bg-[#1E1927] text-[#6C49A4] dark:text-[#D4AF61] shadow-xs"
                    : "text-[#6D6277] dark:text-[#A49B8B]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-[#887A94] absolute right-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث عن قارئ (مثال: السديس، المنشاوي، الحصري، العفاسي...)"
            className="w-full min-h-[44px] pr-10 pl-4 rounded-xl bg-[#F7F4FB] dark:bg-[#15111C] border border-[#E2D7EB] dark:border-[#3A3046] text-sm focus:outline-none focus:border-[#6C49A4]"
          />
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 space-y-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-16 rounded-2xl bg-[#FFFDFF] dark:bg-[#1E1927] border border-[#E8E0F0] dark:border-[#332A3F] animate-pulse"
              />
            ))}
          </div>
          <div className="lg:col-span-7 h-96 rounded-2xl bg-[#FFFDFF] dark:bg-[#1E1927] border border-[#E8E0F0] dark:border-[#332A3F] animate-pulse" />
        </div>
      ) : error ? (
        <div className="p-6 rounded-2xl bg-[#FFFDFF] dark:bg-[#1E1927] border border-red-300 text-red-700 text-sm">
          {error}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Reciters Directory */}
          <div className="lg:col-span-5 rounded-2xl bg-[#FFFDFF] dark:bg-[#1E1927] border border-[#E8E0F0] dark:border-[#332A3F] overflow-hidden">
            <div className="px-4 py-3 border-b border-[#EBE3F1] dark:border-[#332A3F] flex items-center justify-between text-xs text-[#6D6277] dark:text-[#A49B8B]">
              <span className="font-semibold">قائمة القراء</span>
              <span className="tabular-nums">
                {toArabicIndic(filteredReciters.length)} قارئ
              </span>
            </div>
            <div className="max-h-[580px] overflow-y-auto divide-y divide-[#EBE3F1] dark:divide-[#332A3F]">
              {filteredReciters.map((r) => {
                const isSelected = selectedReciter?.id === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setSelectedReciter(r);
                      setSelectedMoshafIndex(0);
                    }}
                    className={`w-full min-h-[64px] px-4 py-3 flex items-center justify-between gap-3 text-right transition-colors ${
                      isSelected
                        ? "bg-[#6C49A4]/10 dark:bg-[#D4AF61]/15"
                        : "hover:bg-[#F7F4FB] dark:hover:bg-[#2A2235]"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-10 h-10 rounded-full bg-[#F0EAF7] dark:bg-[#30243D] text-[#6C49A4] dark:text-[#D4AF61] flex items-center justify-center shrink-0">
                        <Headphones className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold truncate">{r.name}</p>
                        <p className="text-xs text-[#6D6277] dark:text-[#A49B8B] truncate">
                          {r.moshaf.map((m) => m.name).join(" · ")}
                        </p>
                      </div>
                    </div>
                    {r.id === defaultReciterId && (
                      <span className="text-[11px] font-medium text-[#6C49A4] dark:text-[#D4AF61] shrink-0">
                        الافتراضي
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Reciter Surahs & Moshaf Styles */}
          <div className="lg:col-span-7 rounded-2xl bg-[#FFFDFF] dark:bg-[#1E1927] border border-[#E8E0F0] dark:border-[#332A3F] p-5 space-y-5">
            {selectedReciter && activeMoshaf ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EBE3F1] dark:border-[#332A3F]">
                  <div>
                    <h2 className="font-display text-2xl font-bold text-[#6C49A4] dark:text-[#D4AF61]">
                      {selectedReciter.name}
                    </h2>
                    <p className="text-xs text-[#6D6277] dark:text-[#A49B8B] mt-0.5 tabular-nums">
                      {activeMoshaf.name} ·{" "}
                      {toArabicIndic(activeMoshaf.surahList.length)} سورة متاحة
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSetDefaultReciter(selectedReciter)}
                    className={`min-h-[40px] px-3.5 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap ${
                      selectedReciter.id === defaultReciterId
                        ? "bg-[#6C49A4] text-white border-[#6C49A4]"
                        : "border-[#E2D7EB] dark:border-[#3A3046] hover:bg-[#F7F4FB] dark:hover:bg-[#2A2235]"
                    }`}
                  >
                    {selectedReciter.id === defaultReciterId
                      ? "القارئ الافتراضي"
                      : "تعيين كقارئ افتراضي"}
                  </button>
                </div>

                {/* Narration / Moshaf Style Selector */}
                {selectedReciter.moshaf.length > 1 && (
                  <div className="flex flex-wrap gap-2">
                    {selectedReciter.moshaf.map((m, idx) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setSelectedMoshafIndex(idx)}
                        className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                          selectedMoshafIndex === idx
                            ? "bg-[#6C49A4] text-white border-[#6C49A4]"
                            : "bg-[#F7F4FB] dark:bg-[#15111C] border-[#E2D7EB] dark:border-[#3A3046]"
                        }`}
                      >
                        {m.name}
                      </button>
                    ))}
                  </div>
                )}

                {/* Surahs Audio List */}
                <div className="max-h-[480px] overflow-y-auto divide-y divide-[#EBE3F1] dark:divide-[#332A3F]">
                  {(meta?.surahs?.references || [])
                    .filter((s) => activeMoshaf.surahList.includes(s.number))
                    .map((s) => {
                      const audioUrl = `${activeMoshaf.server}${pad3(s.number)}.mp3`;
                      const isCurrentlyPlaying =
                        activeReciterId === selectedReciter.id &&
                        activeSurahNumber === s.number;
                      const isDownloaded = downloadedUrls.has(audioUrl);
                      const isDownloading = downloadingUrl === audioUrl;

                      return (
                        <div
                          key={s.number}
                          className={`min-h-[58px] py-2.5 px-2 flex items-center justify-between gap-3 rounded-xl ${
                            isCurrentlyPlaying
                              ? "bg-[#6C49A4]/10 dark:bg-[#D4AF61]/15"
                              : "hover:bg-[#F7F4FB] dark:hover:bg-[#2A2235]"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              onPlaySurah(
                                selectedReciter,
                                activeMoshaf,
                                s.number,
                                s.name
                              )
                            }
                            className="flex items-center gap-3 flex-1 text-right min-w-0"
                          >
                            <span className="w-9 h-9 rounded-xl bg-[#6C49A4] text-white flex items-center justify-center shrink-0">
                              <Play className="w-4 h-4 fill-current" />
                            </span>
                            <div className="min-w-0">
                              <p className="font-display text-base font-bold truncate">
                                {toArabicIndic(s.number)}. {s.name}
                              </p>
                              <p className="text-xs text-[#6D6277] dark:text-[#A49B8B] tabular-nums">
                                {s.revelationType === "Meccan" ? "مكية" : "مدنية"} ·{" "}
                                {toArabicIndic(s.numberOfAyahs)} آية
                              </p>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDownloadSurahOffline(audioUrl)}
                            disabled={isDownloading}
                            title="تنزيل للاستماع دون إنترنت"
                            className="min-w-[44px] min-h-[44px] px-3 rounded-xl border border-[#E2D7EB] dark:border-[#3A3046] flex items-center justify-center gap-1.5 text-xs hover:bg-[#F0EAF7] dark:hover:bg-[#222925] transition-colors shrink-0"
                          >
                            {isDownloaded ? (
                              <>
                                <Check className="w-4 h-4 text-[#6C49A4] dark:text-[#6CC4A1]" />
                                <span className="hidden sm:inline">محفوظة</span>
                              </>
                            ) : (
                              <>
                                <Download className="w-4 h-4" />
                                <span className="hidden sm:inline">
                                  {isDownloading ? "جاري التنزيل..." : "تنزيل"}
                                </span>
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                </div>
              </>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
