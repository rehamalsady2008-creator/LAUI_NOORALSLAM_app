import { useState } from "react";
import { ChevronLeft, Search } from "lucide-react";
import { QuranMeta } from "../types/quran";
import { searchQuranText } from "../utils/quranApi";
import { stripArabicDiacritics, toArabicIndic } from "../utils/arabic";

function normalizeNumerals(value: string): string {
  return value.replace(/[٠-٩۰-۹]/g, (digit) => {
    const code = digit.charCodeAt(0);
    const western = code >= 0x06f0 ? code - 0x06f0 : code - 0x0660;
    return String(western);
  });
}

interface SearchViewProps {
  meta: QuranMeta | null;
  onJumpToPage: (page: number) => void;
  onJumpToSurahAyah: (surahNumber: number, ayahNumber: number) => void;
}

export default function SearchView({
  meta,
  onJumpToPage,
  onJumpToSurahAyah,
}: SearchViewProps) {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<
    Array<{
      number: number;
      text: string;
      numberInSurah: number;
      surah: { number: number; name: string; englishName: string };
      page?: number;
    }>
  >([]);
  const [totalCount, setTotalCount] = useState(0);
  const [searched, setSearched] = useState(false);

  // Instant smart match for Surah name, Page (1..604), Juz (1..30), Hizb (1..60)
  const trimmed = query.trim();
  const normalizedQuery = normalizeNumerals(trimmed);
  const numericVal = Number(normalizedQuery.replace(/[^\d]/g, ""));
  const hasPageShortcut =
    numericVal >= 1 &&
    numericVal <= 604 &&
    (trimmed.includes("صفحة") || /^\d+$/.test(normalizedQuery));
  const hasJuzShortcut =
    numericVal >= 1 && numericVal <= 30 && trimmed.includes("جزء");
  const hasHizbShortcut =
    numericVal >= 1 && numericVal <= 60 && trimmed.includes("حزب");

  const matchedSurahs = trimmed
    ? (meta?.surahs?.references || []).filter(
        (s) =>
          stripArabicDiacritics(s.name).includes(
            stripArabicDiacritics(trimmed)
          ) || s.englishName.toLowerCase().includes(trimmed.toLowerCase())
      )
    : [];

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trimmed) return;
    setLoading(true);
    setSearched(true);
    try {
      const res = await searchQuranText(trimmed);
      setResults(res.matches || []);
      setTotalCount(res.count || 0);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="p-5 sm:p-6 rounded-2xl bg-[#FFFDFF] dark:bg-[#1E1927] border border-[#E8E0F0] dark:border-[#332A3F] space-y-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#6C49A4] dark:text-[#D4AF61]">
            البحث في القرآن الكريم
          </h1>
          <p className="text-sm text-[#6D6277] dark:text-[#A49B8B]">
            ابحث عن أي كلمة أو عبارة قرآنية، أو اكتب اسم السورة أو رقم الصفحة أو الجزء أو الحزب
          </p>
        </div>

        <form onSubmit={handleSearch} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#887A94] absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="مثال: آية الكرسي، الله نور السماوات، الكهف، صفحة 293، جزء 30..."
              className="w-full min-h-[46px] pr-10 pl-4 rounded-xl bg-[#F7F4FB] dark:bg-[#15111C] border border-[#E2D7EB] dark:border-[#3A3046] text-sm focus:outline-none focus:border-[#6C49A4]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="min-h-[46px] px-6 rounded-xl bg-[#6C49A4] text-white text-sm font-medium hover:bg-[#55377F] disabled:opacity-60 whitespace-nowrap"
          >
            {loading ? "جاري البحث..." : "بحث"}
          </button>
        </form>

        {/* Quick Example Queries */}
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#6D6277] dark:text-[#A49B8B]">
          <span>اقتراحات:</span>
          {["الرحمن", "المتقين", "الصبر", "صفحة ٢٥٥", "جزء ٣٠"].map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => setQuery(sample)}
              className="underline decoration-[#D4AF61]/50 hover:text-[#6C49A4] dark:hover:text-[#D4AF61]"
            >
              {sample}
            </button>
          ))}
        </div>
      </div>

      {/* Instant Navigation Shortcuts (Page / Juz / Hizb / Surah) */}
      {(hasPageShortcut ||
        hasJuzShortcut ||
        hasHizbShortcut ||
        matchedSurahs.length > 0) && (
        <div className="p-5 rounded-2xl bg-[#FFFDFF] dark:bg-[#1E1927] border border-[#E8E0F0] dark:border-[#332A3F] space-y-3">
          <h2 className="text-sm font-bold text-[#6C49A4] dark:text-[#D4AF61]">
            انتقال سريع
          </h2>
          <div className="flex flex-wrap gap-2">
            {hasPageShortcut && (
              <button
                type="button"
                onClick={() => onJumpToPage(numericVal)}
                className="min-h-[42px] px-4 rounded-xl bg-[#6C49A4] text-white text-xs font-medium flex items-center gap-1.5"
              >
                <span>الانتقال إلى صفحة {toArabicIndic(numericVal)}</span>
                <ChevronLeft className="w-4 h-4" />
              </button>
            )}

            {hasJuzShortcut && meta?.juzs?.references[numericVal - 1] && (
              <button
                type="button"
                onClick={() => {
                  const j = meta.juzs.references[numericVal - 1];
                  onJumpToSurahAyah(j.surah, j.ayah);
                }}
                className="min-h-[42px] px-4 rounded-xl bg-[#6C49A4] text-white text-xs font-medium flex items-center gap-1.5"
              >
                <span>الانتقال إلى الجزء {toArabicIndic(numericVal)}</span>
                <ChevronLeft className="w-4 h-4" />
              </button>
            )}

            {hasHizbShortcut && meta?.hizbs?.references[numericVal - 1] && (
              <button
                type="button"
                onClick={() => {
                  const h = meta.hizbs.references[numericVal - 1];
                  onJumpToSurahAyah(h.surah, h.ayah);
                }}
                className="min-h-[42px] px-4 rounded-xl bg-[#6C49A4] text-white text-xs font-medium flex items-center gap-1.5"
              >
                <span>الانتقال إلى الحزب {toArabicIndic(numericVal)}</span>
                <ChevronLeft className="w-4 h-4" />
              </button>
            )}

            {matchedSurahs.slice(0, 6).map((s) => (
              <button
                key={s.number}
                type="button"
                onClick={() => onJumpToSurahAyah(s.number, 1)}
                className="min-h-[42px] px-4 rounded-xl bg-[#F7F4FB] dark:bg-[#15111C] border border-[#E2D7EB] dark:border-[#3A3046] text-xs font-medium hover:border-[#6C49A4]"
              >
                {s.name} ({toArabicIndic(s.numberOfAyahs)} آية)
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Ayah Search Results */}
      {searched && (
        <div className="p-5 rounded-2xl bg-[#FFFDFF] dark:bg-[#1E1927] border border-[#E8E0F0] dark:border-[#332A3F] space-y-4">
          <div className="flex items-center justify-between text-xs text-[#6D6277] dark:text-[#A49B8B]">
            <span className="font-bold text-sm text-[#30253D] dark:text-[#F4EEF8]">
              نتائج البحث في الآيات
            </span>
            <span className="tabular-nums">
              {toArabicIndic(totalCount)} نتيجة
            </span>
          </div>

          {results.length === 0 ? (
            <p className="text-sm text-[#6D6277] dark:text-[#A49B8B] py-6 text-center">
              لم يتم العثور على آيات مطابقة لـ «{trimmed}». جرب كلمة أخرى دون تشكيل.
            </p>
          ) : (
            <div className="divide-y divide-[#EBE3F1] dark:divide-[#332A3F]">
              {results.map((match) => (
                <button
                  key={match.number}
                  type="button"
                  onClick={() =>
                    onJumpToSurahAyah(match.surah.number, match.numberInSurah)
                  }
                  className="w-full py-4 px-2 text-right hover:bg-[#F7F4FB] dark:hover:bg-[#2A2235] rounded-xl transition-colors flex items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0">
                    <p className="text-xs font-semibold text-[#6C49A4] dark:text-[#D4AF61] tabular-nums">
                      {match.surah.name} · الآية{" "}
                      {toArabicIndic(match.numberInSurah)}
                    </p>
                    <p className="font-quran text-xl leading-[1.95] text-[#30253D] dark:text-[#F4EFE5]">
                      {match.text}
                    </p>
                  </div>
                  <ChevronLeft className="w-4 h-4 text-[#887A94] shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
