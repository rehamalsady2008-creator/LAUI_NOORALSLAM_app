import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  List,
  Menu,
  Mic,
  Minus,
  Plus,
  Search,
  Sun,
  Volume2,
  X,
} from "lucide-react";
import {
  AyahItem,
  BookmarkAyah,
  BookmarkPage,
  MushafPageData,
  QuranMeta,
} from "../types/quran";
import {
  fetchFullSurah,
  fetchMushafPage,
  getSurahStartPage,
} from "../utils/quranApi";
import { splitAyahBasmalah, stripArabicDiacritics, toArabicIndic } from "../utils/arabic";

function parseArabicNumber(value: string): number {
  return Number(
    value.replace(/[٠-٩]/g, (digit) =>
      String("٠١٢٣٤٥٦٧٨٩".indexOf(digit))
    )
  );
}

interface MushafReaderProps {
  pageNumber: number;
  meta: QuranMeta | null;
  fontSize: number;
  viewMode: "page" | "list";
  showTranslation: boolean;
  theme: "light" | "dark";
  defaultTafsir: "saadi" | "ibnKathir";
  bookmarkAyahs: BookmarkAyah[];
  bookmarkPages: BookmarkPage[];
  confirmedReadPages: number[];
  playingGlobalAyah: number | null;
  onChangePage: (page: number) => void;
  onChangeFontSize: (size: number) => void;
  onChangeViewMode: (mode: "page" | "list") => void;
  onSelectAyah: (ayah: AyahItem) => void;
  onTogglePageBookmark: (page: number, surahName: string, juz: number) => void;
  onToggleConfirmedReadPage: (page: number) => void;
  onPlayPageAudio: (ayah: AyahItem, pageAyahs: AyahItem[]) => void;
  onOpenSearch: () => void;
  onStartTasmeePage: (surahNumber: number, fromAyah: number, toAyah: number) => void;
  onBack: () => void;
  onToggleTheme: () => void;
}

export default function MushafReader({
  pageNumber,
  meta,
  fontSize,
  viewMode,
  showTranslation,
  theme,
  bookmarkAyahs,
  bookmarkPages,
  confirmedReadPages,
  playingGlobalAyah,
  onChangePage,
  onChangeFontSize,
  onChangeViewMode,
  onSelectAyah,
  onTogglePageBookmark,
  onToggleConfirmedReadPage,
  onPlayPageAudio,
  onOpenSearch,
  onStartTasmeePage,
  onBack,
  onToggleTheme,
}: MushafReaderProps) {
  const [pageData, setPageData] = useState<MushafPageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [indexOpen, setIndexOpen] = useState(false);
  const [indexTab, setIndexTab] = useState<"surahs" | "juzs">("surahs");
  const [partsTab, setPartsTab] = useState<"juzs" | "hizbs">("juzs");
  const [surahFilter, setSurahFilter] = useState("");
  const [jumpPageInput, setJumpPageInput] = useState(String(pageNumber));
  const [basmalahText, setBasmalahText] = useState("");

  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    setJumpPageInput(String(pageNumber));
    let cancelled = false;
    setLoading(true);
    setError("");
    fetchMushafPage(pageNumber, showTranslation)
      .then((data) => {
        if (!cancelled) {
          setPageData(data);
          // Silently prefetch adjacent pages for instant navigation & offline reading
          if (pageNumber < 604) {
            fetchMushafPage(pageNumber + 1, showTranslation).catch(() => {});
          }
          if (pageNumber > 1) {
            fetchMushafPage(pageNumber - 1, showTranslation).catch(() => {});
          }
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "تعذر تحميل الصفحة");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [pageNumber, showTranslation]);

  useEffect(() => {
    let cancelled = false;
    fetchFullSurah(1, false)
      .then((data) => {
        const sourceText = data.ayahs?.[0]?.text?.replace(/^\uFEFF/, "").trim();
        if (!cancelled && sourceText) setBasmalahText(sourceText);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const firstAyah = pageData?.ayahs?.[0];
  const primarySurahName = firstAyah?.surah?.name || "المصحف الشريف";
  const currentJuz = firstAyah?.juz || 1;
  const currentHizbQuarter = firstAyah?.hizbQuarter || 1;
  const currentHizb = Math.ceil(currentHizbQuarter / 4);
  const isNight = theme === "dark";

  const isPageBookmarked = bookmarkPages.some((b) => b.page === pageNumber);
  const isPageConfirmedRead = confirmedReadPages.includes(pageNumber);
  const bookmarkedAyahSet = useMemo(
    () => new Set(bookmarkAyahs.map((b) => b.globalAyahNumber)),
    [bookmarkAyahs]
  );

  // Group page ayahs by Surah sections (since a single Mushaf page can end one Surah and start the next)
  const groupedSections = useMemo(() => {
    if (!pageData?.ayahs) return [];
    const sections: Array<{
      surah: AyahItem["surah"];
      startsOnThisPage: boolean;
      ayahs: AyahItem[];
    }> = [];
    for (const ayah of pageData.ayahs) {
      const last = sections[sections.length - 1];
      if (!last || last.surah.number !== ayah.surah.number) {
        sections.push({
          surah: ayah.surah,
          startsOnThisPage: ayah.numberInSurah === 1,
          ayahs: [ayah],
        });
      } else {
        last.ayahs.push(ayah);
      }
    }
    return sections;
  }, [pageData]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const diff = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    // In RTL Mushaf: swipe right-to-left (negative diff) goes to previous page, left-to-right (positive diff) goes to next page
    if (Math.abs(diff) > 65) {
      if (diff > 0 && pageNumber < 604) {
        onChangePage(pageNumber + 1);
      } else if (diff < 0 && pageNumber > 1) {
        onChangePage(pageNumber - 1);
      }
    }
  };

  const navigateToSurahOrJuz = (surahNum: number, ayahNum: number) => {
    setIndexOpen(false);
    fetchFullSurah(surahNum, showTranslation)
      .then((data) => {
        const target = data.ayahs?.find((a) => a.numberInSurah === ayahNum);
        if (target?.page) {
          onChangePage(target.page);
        }
      })
      .catch(() => {});
  };

  const filteredSurahs = useMemo(() => {
    if (!meta?.surahs?.references) return [];
    const q = surahFilter.trim();
    if (!q) return meta.surahs.references;
    const normalizedQuery = stripArabicDiacritics(q);
    return meta.surahs.references.filter(
      (s) =>
        stripArabicDiacritics(s.name).includes(normalizedQuery) ||
        s.englishName.toLowerCase().includes(q.toLowerCase()) ||
        String(s.number) === q
    );
  }, [meta, surahFilter]);

  return (
    <div className={`mushaf-reader-shell ${isNight ? "is-night" : "is-day"}`} dir="rtl">
      <div className="mushaf-reader-topbar">
        <button type="button" onClick={onBack} aria-label="العودة" className="mushaf-topbar-button">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="mushaf-topbar-title">
          <span className="truncate font-display text-base font-bold">{primarySurahName}</span>
          <span className="whitespace-nowrap text-xs">الجزء {toArabicIndic(currentJuz)}</span>
        </div>
        <div className="flex items-center gap-1">
          <button type="button" onClick={onOpenSearch} aria-label="البحث في القرآن" className="mushaf-topbar-button">
            <Search className="h-5 w-5" />
          </button>
          <button type="button" onClick={onToggleTheme} aria-label={isNight ? "الوضع النهاري" : "الوضع الليلي"} title={isNight ? "الوضع النهاري" : "الوضع الليلي"} className="mushaf-topbar-button">
            <Sun className="h-5 w-5" />
          </button>
          <button type="button" onClick={() => setIndexOpen(true)} aria-label="فهرس وخيارات المصحف" className="mushaf-topbar-button">
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Mushaf Action Toolbar */}
      <div className="mushaf-action-toolbar hidden lg:flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-[#FFFDFF] dark:bg-[#1E1927] border border-[#E8E0F0] dark:border-[#332A3F]">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setIndexOpen(true)}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#F7F4FB] dark:bg-[#2A2235] border border-[#E8E0F0] dark:border-[#3A3046] text-sm font-medium flex items-center gap-2 hover:border-[#6C49A4] dark:hover:border-[#D4AF61] transition-colors whitespace-nowrap"
          >
            <List className="w-4 h-4 text-[#6C49A4] dark:text-[#D4AF61]" />
            <span>الفهرس</span>
          </button>

          <button
            type="button"
            onClick={onOpenSearch}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#F7F4FB] dark:bg-[#2A2235] border border-[#E8E0F0] dark:border-[#3A3046] text-sm font-medium flex items-center gap-2 hover:border-[#6C49A4] dark:hover:border-[#D4AF61] transition-colors whitespace-nowrap"
          >
            <Search className="w-4 h-4 text-[#6C49A4] dark:text-[#D4AF61]" />
            <span>بحث</span>
          </button>

          {firstAyah && (
            <>
              <button
                type="button"
                onClick={() =>
                  onPlayPageAudio(firstAyah, pageData?.ayahs || [firstAyah])
                }
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#6C49A4] text-white text-sm font-medium flex items-center gap-2 hover:bg-[#55377F] transition-colors whitespace-nowrap"
              >
                <Volume2 className="w-4 h-4" />
                <span>استماع للصفحة</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const lastInSameSurah =
                    pageData?.ayahs
                      ?.filter((a) => a.surah.number === firstAyah.surah.number)
                      .slice(-1)[0] || firstAyah;
                  onStartTasmeePage(
                    firstAyah.surah.number,
                    firstAyah.numberInSurah,
                    lastInSameSurah.numberInSurah
                  );
                }}
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#B58B3B]/15 text-[#8C6520] dark:text-[#D4AF61] hover:bg-[#B58B3B]/25 text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Mic className="w-4 h-4" />
                <span>التسميع الذكي</span>
              </button>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* View mode toggle */}
          <div className="flex items-center p-1 rounded-xl bg-[#F0EAF7] dark:bg-[#2A2235]">
            <button
              type="button"
              onClick={() => onChangeViewMode("page")}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === "page"
                  ? "bg-[#FFFDFF] dark:bg-[#1E1927] text-[#6C49A4] dark:text-[#D4AF61] shadow-xs"
                  : "text-[#6D6277] dark:text-[#A49B8B]"
              }`}
            >
              صفحة المصحف
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode("list")}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === "list"
                  ? "bg-[#FFFDFF] dark:bg-[#1E1927] text-[#6C49A4] dark:text-[#D4AF61] shadow-xs"
                  : "text-[#6D6277] dark:text-[#A49B8B]"
              }`}
            >
              عرض الآيات
            </button>
          </div>

          {/* Font size controls */}
          <div className="flex items-center gap-1 bg-[#F7F4FB] dark:bg-[#2A2235] border border-[#E8E0F0] dark:border-[#3A3046] rounded-xl px-1.5 py-1">
            <button
              type="button"
              onClick={() => onChangeFontSize(Math.max(20, fontSize - 2))}
              aria-label="تصغير الخط"
              className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-[#EBE3F1] dark:hover:bg-[#30243D]"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-medium px-1 tabular-nums">
              {toArabicIndic(fontSize)}
            </span>
            <button
              type="button"
              onClick={() => onChangeFontSize(Math.min(40, fontSize + 2))}
              aria-label="تكبير الخط"
              className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-[#EBE3F1] dark:hover:bg-[#30243D]"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Page Bookmark */}
          <button
            type="button"
            onClick={() =>
              onTogglePageBookmark(pageNumber, primarySurahName, currentJuz)
            }
            aria-label="حفظ علامة الصفحة"
            className={`min-h-[44px] min-w-[44px] px-3 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              isPageBookmarked
                ? "bg-[#6C49A4]/12 border-[#6C49A4]/40 text-[#6C49A4] dark:text-[#D4AF61]"
                : "border-[#E8E0F0] dark:border-[#3A3046] hover:bg-[#F0EAF7] dark:hover:bg-[#2A2235]"
            }`}
          >
            <Bookmark
              className={`w-4 h-4 ${isPageBookmarked ? "fill-current" : ""}`}
            />
            <span className="hidden sm:inline">
              {isPageBookmarked ? "علامة محفوظة" : "حفظ الصفحة"}
            </span>
          </button>
          <button
            type="button"
            onClick={() => onToggleConfirmedReadPage(pageNumber)}
            disabled={loading || Boolean(error)}
            aria-pressed={isPageConfirmedRead}
            title="تسجيل يدوي فقط؛ لا يتحقق التطبيق من أنك قرأت الصفحة"
            className={`min-h-[44px] px-3 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-50 ${
              isPageConfirmedRead
                ? "bg-emerald-700/10 border-emerald-700/40 text-emerald-800 dark:text-emerald-300"
                : "border-[#E8E0F0] dark:border-[#3A3046] hover:bg-[#F0EAF7] dark:hover:bg-[#2A2235]"
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{isPageConfirmedRead ? "قراءة مسجّلة" : "سجّل قراءتها"}</span>
          </button>
        </div>
      </div>

      {/* Main Ornate Madinah Mushaf Frame */}
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="mushaf-page-frame mx-auto w-full max-w-5xl overflow-hidden"
      >
        {/* Mushaf Content Area */}
        <div className="mushaf-page-content p-3 sm:p-8 md:px-14 min-h-[min(72vh,900px)]">
          {loading ? (
            <div className="space-y-6 py-8 animate-pulse">
              <div className="h-10 bg-[#EBE3F1] dark:bg-[#30243D] rounded-xl w-1/2 mx-auto" />
              <div className="space-y-4">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-6 bg-[#F0EAF7] dark:bg-[#2A2235] rounded w-full"
                  />
                ))}
              </div>
            </div>
          ) : error ? (
            <div className="py-16 text-center space-y-4">
              <p className="text-red-700 dark:text-red-400 text-sm">{error}</p>
              <button
                type="button"
                onClick={() => onChangePage(pageNumber)}
                className="px-5 py-2.5 rounded-xl bg-[#6C49A4] text-white text-sm font-medium"
              >
                إعادة المحاولة
              </button>
            </div>
          ) : viewMode === "page" ? (
            <div className="space-y-6">
              {groupedSections.map((section) => (
                <div key={`${section.surah.number}-${pageNumber}`} className="space-y-4">
                  {section.startsOnThisPage && (
                    <div className="space-y-4 pt-2">
                      {/* Ornate Surah Banner */}
                      <div className="mushaf-surah-banner relative py-2.5 px-6 border-y text-center">
                        <div className="flex items-center justify-between text-xs text-[#7D663E] dark:text-[#C5A767] mb-1">
                          <span>
                            {section.surah.revelationType === "Meccan"
                              ? "مكية"
                              : "مدنية"}
                          </span>
                          <span className="tabular-nums">
                            آياتها {toArabicIndic(section.surah.numberOfAyahs)}
                          </span>
                        </div>
                        <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#6C49A4] dark:text-[#E7CB82]">
                          {section.surah.name}
                        </h2>
                      </div>

                      {/* Source-derived Basmalah; omitted if unavailable. */}
                      {section.surah.number !== 1 &&
                        section.surah.number !== 9 &&
                        basmalahText && (
                          <p className="mushaf-quran-text font-quran text-2xl sm:text-[28px] text-center py-1">
                            {basmalahText}
                          </p>
                        )}
                    </div>
                  )}

                  {/* Quran text flow grouped by the page numbers returned by the source. */}
                  <div
                    className="mushaf-quran-text font-quran text-justify leading-[2.15] select-none"
                    style={{ fontSize: `${fontSize}px` }}
                    dir="rtl"
                  >
                    {section.ayahs.map((ayah) => {
                      const { cleanAyahText } = splitAyahBasmalah(
                        ayah.text,
                        ayah.surah.number,
                        ayah.numberInSurah
                      );
                      const isPlaying = playingGlobalAyah === ayah.number;
                      const isFav = bookmarkedAyahSet.has(ayah.number);

                      return (
                        <span
                          key={ayah.number}
                          onClick={() => onSelectAyah(ayah)}
                          title="اضغط لعرض التفسير وخيارات الآية"
                          className={`inline cursor-pointer rounded-md px-0.5 transition-colors ${
                            isPlaying
                              ? "bg-[#6C49A4]/18 dark:bg-[#D4AF61]/22 text-[#0E4434] dark:text-[#FFE39A]"
                              : isFav
                              ? "bg-[#B58B3B]/12 dark:bg-[#B58B3B]/18"
                              : "hover:bg-[#EFE5D1]/70 dark:hover:bg-white/10"
                          }`}
                        >
                          {cleanAyahText}{" "}
                          <span className="inline-flex items-center justify-center mx-1 text-[0.76em] text-[#9E762A] dark:text-[#D4AF61] font-normal select-none">
                            ﴿{toArabicIndic(ayah.numberInSurah)}﴾
                          </span>{" "}
                        </span>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            /* Verse-by-Verse List View */
            <div className="mushaf-verse-list divide-y divide-[#EBE3F1] dark:divide-[#332A3F]">
              {groupedSections.map((section) => (
                <div key={section.surah.number} className="py-3 space-y-4">
                  {section.startsOnThisPage && (
                      <div className="mushaf-surah-banner py-3 px-4 border-y text-center space-y-2">
                      <h2 className="font-display text-2xl font-bold text-[#6C49A4] dark:text-[#D4AF61]">
                        {section.surah.name}
                      </h2>
                      {section.surah.number !== 1 &&
                        section.surah.number !== 9 &&
                        basmalahText && (
                          <p className="mushaf-quran-text font-quran text-xl">
                            {basmalahText}
                          </p>
                        )}
                    </div>
                  )}

                  {section.ayahs.map((ayah) => {
                    const { cleanAyahText } = splitAyahBasmalah(
                      ayah.text,
                      ayah.surah.number,
                      ayah.numberInSurah
                    );
                    const isPlaying = playingGlobalAyah === ayah.number;
                    const isFav = bookmarkedAyahSet.has(ayah.number);

                    return (
                      <div
                        key={ayah.number}
                        onClick={() => onSelectAyah(ayah)}
                        className={`p-4 rounded-2xl cursor-pointer transition-colors ${
                          isPlaying
                            ? "bg-[#6C49A4]/10 dark:bg-[#D4AF61]/15"
                            : "hover:bg-[#F7F4FB] dark:hover:bg-[#2A2235]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3 mb-2 text-xs text-[#6D6277] dark:text-[#A49B8B]">
                          <span className="tabular-nums font-medium">
                            {ayah.surah.name} · الآية{" "}
                            {toArabicIndic(ayah.numberInSurah)}
                          </span>
                          <div className="flex items-center gap-2">
                            {isFav && (
                              <span className="text-[#B58B3B] dark:text-[#D4AF61]">
                                في المفضلة
                              </span>
                            )}
                            <span>اضغط للتفسير</span>
                          </div>
                        </div>
                        <p
                          className="mushaf-quran-text font-quran leading-[2.15]"
                          style={{ fontSize: `${fontSize}px` }}
                        >
                          {cleanAyahText}{" "}
                          <span className="text-[#9E762A] dark:text-[#D4AF61] text-[0.78em]">
                            ﴿{toArabicIndic(ayah.numberInSurah)}﴾
                          </span>
                        </p>
                        {ayah.translation && (
                          <p
                            dir="ltr"
                            className="mt-2.5 text-sm text-[#655A70] dark:text-[#ACA393] leading-relaxed text-left"
                          >
                            {ayah.translation}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Bottom Mushaf Page Footer & Navigation */}
        <div className="mushaf-page-footer flex items-center justify-between gap-2 px-3 sm:px-8 py-2.5 border-t">
          <button
            type="button"
            aria-label="الصفحة السابقة"
            disabled={pageNumber <= 1}
            onClick={() => onChangePage(Math.max(1, pageNumber - 1))}
            className="mushaf-page-nav min-h-[42px] px-2 sm:px-4 rounded-xl border text-xs sm:text-sm font-medium flex items-center gap-1.5 disabled:opacity-40 transition-colors whitespace-nowrap"
          >
            <ChevronRight className="w-4 h-4" />
            <span>السابقة</span>
          </button>

          <div className="flex flex-col items-center">
            <span className="font-display text-lg font-bold tabular-nums">
              {toArabicIndic(pageNumber)} / {toArabicIndic(604)}
            </span>
            <div className="flex items-center gap-2 py-1">
              <button type="button" onClick={() => onTogglePageBookmark(pageNumber, primarySurahName, currentJuz)} aria-label={isPageBookmarked ? "إزالة علامة الصفحة" : "حفظ الصفحة"} className={`mushaf-footer-icon ${isPageBookmarked ? "is-active" : ""}`}>
                <Bookmark className={`h-4 w-4 ${isPageBookmarked ? "fill-current" : ""}`} />
              </button>
              <button type="button" onClick={() => onToggleConfirmedReadPage(pageNumber)} disabled={loading || Boolean(error)} aria-label={isPageConfirmedRead ? "إلغاء تسجيل القراءة" : "تسجيل قراءة الصفحة"} aria-pressed={isPageConfirmedRead} title="تسجيل يدوي فقط" className={`mushaf-footer-icon ${isPageConfirmedRead ? "is-active" : ""}`}>
                <CheckCircle2 className="h-4 w-4" />
              </button>
            </div>
            <span className="mushaf-page-note text-[10px] sm:text-[11px]">
              اضغطي على آية للتفسير والاستماع · عرض نصّي حسب ترقيم المصدر
            </span>
          </div>

          <button
            type="button"
            aria-label="الصفحة التالية"
            disabled={pageNumber >= 604}
            onClick={() => onChangePage(Math.min(604, pageNumber + 1))}
            className="mushaf-page-nav min-h-[42px] px-2 sm:px-4 rounded-xl border text-xs sm:text-sm font-medium flex items-center gap-1.5 disabled:opacity-40 transition-colors whitespace-nowrap"
          >
            <span>التالية</span>
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Index Drawer Modal (Surahs, Juzs, Hizb Quarters, Page Jump) */}
      {indexOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end md:items-center justify-center"
          onClick={() => setIndexOpen(false)}
        >
          <div
            className="mushaf-index-panel w-full md:max-w-2xl max-h-[88vh] bg-[#FFFDFF] dark:bg-[#1E1927] rounded-t-3xl md:rounded-2xl border border-[#E8E0F0] dark:border-[#3A3046] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3 border-b border-[#EBE3F1] dark:border-[#332A3F]">
              <div className="flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-[#6C49A4] dark:text-[#D4AF61]" />
                <h3 className="text-base font-bold">فهرس المصحف الشريف</h3>
              </div>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => { setIndexOpen(false); onOpenSearch(); }} aria-label="البحث في القرآن" className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-[#F0EAF7] dark:hover:bg-[#30243D]"><Search className="w-5 h-5" /></button>
                <button type="button" onClick={() => setIndexOpen(false)} aria-label="إغلاق الفهرس" className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-[#F0EAF7] dark:hover:bg-[#30243D]"><X className="w-5 h-5" /></button>
              </div>
            </div>

            {/* Index Tabs */}
            <div className="px-5 pt-3">
              <div className="mushaf-index-tabs grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F0EAF7] dark:bg-[#30243D]">
                {[
                  { id: "surahs" as const, label: "السور" },
                  { id: "juzs" as const, label: "الأجزاء" },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setIndexTab(tab.id)}
                    className={`mushaf-index-tab min-h-[40px] px-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                      indexTab === tab.id
                        ? "mushaf-index-tab-active bg-[#FFFDFF] dark:bg-[#1E1927] text-[#6C49A4] dark:text-[#D4AF61] shadow-xs"
                        : "text-[#6D6277] dark:text-[#A49B8B]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const num = parseArabicNumber(jumpPageInput);
                if (num >= 1 && num <= 604) {
                  onChangePage(num);
                  setIndexOpen(false);
                }
              }}
              className="mushaf-page-jump mx-5 mt-3 flex items-center gap-2"
            >
              <label htmlFor="mushaf-page-jump" className="whitespace-nowrap text-xs">اذهب إلى صفحة</label>
              <input id="mushaf-page-jump" type="text" inputMode="numeric" value={toArabicIndic(parseArabicNumber(jumpPageInput) || pageNumber)} onChange={(e) => setJumpPageInput(e.target.value)} aria-label="رقم الصفحة من ١ إلى ٦٠٤" className="min-w-0 flex-1 min-h-[40px] px-3 rounded-lg bg-[#F7F4FB] dark:bg-[#15111C] border border-[#E2D7EB] dark:border-[#3A3046] text-sm tabular-nums" />
              <button type="submit" className="min-h-[40px] px-4 rounded-lg bg-[#6C49A4] dark:bg-[#3A3A3A] text-white text-xs font-semibold">انتقال</button>
            </form>

            {/* Tab Content */}
            <div className="mushaf-index-content p-5 overflow-y-auto space-y-3 flex-1">
              {indexTab === "surahs" && (
                <>
                  <input
                    type="text"
                    value={surahFilter}
                    onChange={(e) => setSurahFilter(e.target.value)}
                    placeholder="ابحث باسم السورة أو رقمها..."
                    className="w-full min-h-[44px] px-4 rounded-xl bg-[#F7F4FB] dark:bg-[#15111C] border border-[#E2D7EB] dark:border-[#3A3046] text-sm focus:outline-none focus:border-[#6C49A4]"
                  />
                  <div className="mushaf-index-rows divide-y divide-[#EBE3F1] dark:divide-[#332A3F]">
                    {filteredSurahs.map((s) => (
                      (() => {
                        const startPage = getSurahStartPage(meta?.pages, s.number);
                        return (
                      <button
                        key={s.number}
                        type="button"
                        onClick={() => navigateToSurahOrJuz(s.number, 1)}
                        className="w-full min-h-[58px] py-3 px-2 flex items-center justify-between gap-4 hover:bg-[#F7F4FB] dark:hover:bg-[#2A2235] rounded-xl transition-colors text-right"
                      >
                        <div className="flex items-center gap-3">
                          <span className="w-9 h-9 rounded-xl bg-[#6C49A4]/10 dark:bg-[#D4AF61]/15 text-[#6C49A4] dark:text-[#D4AF61] text-sm font-bold flex items-center justify-center tabular-nums">
                            {toArabicIndic(s.number)}
                          </span>
                          <div>
                            <p className="font-display text-lg font-bold">
                              {s.name}
                            </p>
                            <p className="text-xs text-[#6D6277] dark:text-[#A49B8B] tabular-nums">
                              {s.revelationType === "Meccan" ? "مكية" : "مدنية"} ·{" "}
                              {toArabicIndic(s.numberOfAyahs)} آية{startPage ? ` · صفحة ${toArabicIndic(startPage)}` : ""}
                            </p>
                          </div>
                        </div>
                        <ChevronLeft className="w-4 h-4 text-[#887A94]" />
                      </button>
                        );
                      })()
                    ))}
                  </div>
                </>
              )}

              {indexTab === "juzs" && (
                <div className="space-y-3">
                  <div className="mushaf-parts-tabs grid grid-cols-2 gap-1 p-1 rounded-lg">
                    <button type="button" onClick={() => setPartsTab("juzs")} className={partsTab === "juzs" ? "mushaf-parts-active" : "mushaf-parts-inactive"}>الأجزاء الثلاثون</button>
                    <button type="button" onClick={() => setPartsTab("hizbs")} className={partsTab === "hizbs" ? "mushaf-parts-active" : "mushaf-parts-inactive"}>الأحزاب والأرباع</button>
                  </div>
                  {partsTab === "juzs" && <div className="mushaf-index-rows grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {meta?.juzs?.references?.map((j, idx) => {
                    const surahObj = meta.surahs.references.find(
                      (s) => s.number === j.surah
                    );
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => navigateToSurahOrJuz(j.surah, j.ayah)}
                        className="min-h-[58px] p-3.5 rounded-xl bg-[#F7F4FB] dark:bg-[#15111C] border border-[#E8E0F0] dark:border-[#332A3F] hover:border-[#6C49A4] flex items-center justify-between text-right transition-colors"
                      >
                        <div>
                          <p className="text-sm font-bold text-[#6C49A4] dark:text-[#D4AF61]">
                            الجزء {toArabicIndic(idx + 1)}
                          </p>
                          <p className="text-xs text-[#6D6277] dark:text-[#A49B8B]">
                            يبدأ من {surahObj?.name} · آية {toArabicIndic(j.ayah)}
                          </p>
                        </div>
                        <ChevronLeft className="w-4 h-4 text-[#887A94]" />
                      </button>
                    );
                  })}
                  </div>}
                </div>
              )}

              {indexTab === "juzs" && partsTab === "hizbs" && (
                <div className="mushaf-index-rows grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {meta?.quarters?.references?.map((q, idx) => {
                    const hizbNumber = Math.floor(idx / 4) + 1;
                    const quarterInHizb = (idx % 4) + 1;
                    const quarterLabels = [
                      "بداية الحزب",
                      "ربع الحزب",
                      "نصف الحزب",
                      "ثلاثة أرباع الحزب",
                    ];
                    const surahObj = meta.surahs.references.find(
                      (s) => s.number === q.surah
                    );
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => navigateToSurahOrJuz(q.surah, q.ayah)}
                        className="min-h-[54px] p-3 rounded-xl bg-[#F7F4FB] dark:bg-[#15111C] border border-[#E8E0F0] dark:border-[#332A3F] hover:border-[#6C49A4] flex items-center justify-between text-right transition-colors"
                      >
                        <div>
                          <p className="text-sm font-semibold">
                            الحزب {toArabicIndic(hizbNumber)} ·{" "}
                            {quarterLabels[quarterInHizb - 1]}
                          </p>
                          <p className="text-xs text-[#6D6277] dark:text-[#A49B8B]">
                            {surahObj?.name} · آية {toArabicIndic(q.ayah)}
                          </p>
                        </div>
                        <ChevronLeft className="w-4 h-4 text-[#887A94]" />
                      </button>
                    );
                  })}
                </div>
              )}

            </div>
          </div>
        </div>
      )}
    </div>
  );
}
