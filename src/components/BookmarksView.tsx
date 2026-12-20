import { useMemo, useState } from "react";
import { Bookmark, ChevronLeft, Heart, StickyNote, Trash2 } from "lucide-react";
import { BookmarkAyah, BookmarkPage, QuranMeta } from "../types/quran";
import { LastReadingPosition } from "../utils/storage";
import { toArabicIndic } from "../utils/arabic";

interface BookmarksViewProps {
  meta: QuranMeta | null;
  lastPosition: LastReadingPosition;
  bookmarkAyahs: BookmarkAyah[];
  bookmarkPages: BookmarkPage[];
  favoriteSurahs: number[];
  onJumpToPage: (page: number) => void;
  onJumpToSurah: (surahNumber: number) => void;
  onRemoveAyahBookmark: (id: string) => void;
  onRemovePageBookmark: (page: number) => void;
  onToggleFavoriteSurah: (surahNumber: number) => void;
  onUpdateAyahListName: (id: string, listName: string) => void;
}

export default function BookmarksView({
  meta,
  lastPosition,
  bookmarkAyahs,
  bookmarkPages,
  favoriteSurahs,
  onJumpToPage,
  onJumpToSurah,
  onRemoveAyahBookmark,
  onRemovePageBookmark,
  onToggleFavoriteSurah,
  onUpdateAyahListName,
}: BookmarksViewProps) {
  const [selectedList, setSelectedList] = useState<string>("الكل");
  const [newListInputs, setNewListInputs] = useState<Record<string, string>>({});

  const customLists = useMemo(() => {
    const names = new Set<string>(["الكل", "قائمة المراجعة", "آيات مؤثرة"]);
    for (const b of bookmarkAyahs) {
      if (b.listName) names.add(b.listName);
    }
    return Array.from(names);
  }, [bookmarkAyahs]);

  const filteredAyahs = useMemo(() => {
    if (selectedList === "الكل") return bookmarkAyahs;
    return bookmarkAyahs.filter((b) => b.listName === selectedList);
  }, [bookmarkAyahs, selectedList]);

  const favSurahObjects = useMemo(() => {
    const refs = meta?.surahs?.references || [];
    return refs.filter((s) => favoriteSurahs.includes(s.number));
  }, [meta, favoriteSurahs]);

  return (
    <div className="space-y-6">
      {/* Last Reading Position Banner */}
      <div className="p-5 rounded-2xl bg-[#6C49A4] text-white flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-white/80">آخر موضع قراءة محفوظ</p>
          <h2 className="font-display text-2xl font-bold mt-0.5">
            {lastPosition.surahName} · صفحة {toArabicIndic(lastPosition.page)}
          </h2>
          <p className="text-xs text-white/85 tabular-nums">
            الجزء {toArabicIndic(lastPosition.juz)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onJumpToPage(lastPosition.page)}
          className="min-h-[44px] px-5 rounded-xl bg-white text-[#6C49A4] font-bold text-sm flex items-center gap-1.5 hover:bg-[#F7F4FB]"
        >
          <span>العودة إلى آخر موضع</span>
          <ChevronLeft className="w-4 h-4" />
        </button>
      </div>

      {/* Bookmarked Pages */}
      <div className="p-5 rounded-2xl bg-[#FFFDFF] dark:bg-[#1E1927] border border-[#E8E0F0] dark:border-[#332A3F] space-y-3">
        <div className="flex items-center gap-2">
          <Bookmark className="w-5 h-5 text-[#6C49A4] dark:text-[#D4AF61]" />
          <h3 className="text-base font-bold">الصفحات المحفوظة</h3>
        </div>
        {bookmarkPages.length === 0 ? (
          <p className="text-sm text-[#6D6277] dark:text-[#A49B8B]">
            لم تحفظ أي صفحة بعد. يمكنك حفظ الصفحة من شريط المصحف.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
            {bookmarkPages.map((bp) => (
              <div
                key={bp.page}
                className="p-3.5 rounded-xl bg-[#F7F4FB] dark:bg-[#15111C] border border-[#E8E0F0] dark:border-[#332A3F] flex items-center justify-between gap-2"
              >
                <button
                  type="button"
                  onClick={() => onJumpToPage(bp.page)}
                  className="text-right flex-1"
                >
                  <p className="font-bold text-sm text-[#6C49A4] dark:text-[#D4AF61] tabular-nums">
                    صفحة {toArabicIndic(bp.page)}
                  </p>
                  <p className="text-xs text-[#6D6277] dark:text-[#A49B8B]">
                    {bp.surahName} · الجزء {toArabicIndic(bp.juz)}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => onRemovePageBookmark(bp.page)}
                  aria-label="إزالة العلامة"
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Favorite Surahs */}
      <div className="p-5 rounded-2xl bg-[#FFFDFF] dark:bg-[#1E1927] border border-[#E8E0F0] dark:border-[#332A3F] space-y-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <Heart className="w-5 h-5 text-[#B58B3B] dark:text-[#D4AF61]" />
            <h3 className="text-base font-bold">السور المفضلة</h3>
          </div>
          <select
            defaultValue=""
            onChange={(e) => {
              const num = Number(e.target.value);
              if (num > 0) {
                onToggleFavoriteSurah(num);
                e.target.value = "";
              }
            }}
            className="min-h-[40px] px-3 rounded-xl bg-[#F7F4FB] dark:bg-[#15111C] border border-[#E2D7EB] dark:border-[#3A3046] text-xs"
          >
            <option value="">+ أضف سورة إلى المفضلة</option>
            {(meta?.surahs?.references || []).map((s) => (
              <option key={s.number} value={s.number}>
                {toArabicIndic(s.number)}. {s.name}
              </option>
            ))}
          </select>
        </div>

        {favSurahObjects.length === 0 ? (
          <p className="text-sm text-[#6D6277] dark:text-[#A49B8B]">
            اختر سورك المفضلة من القائمة أعلاه للوصول السريع إليها.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {favSurahObjects.map((s) => (
              <div
                key={s.number}
                className="inline-flex items-center rounded-xl bg-[#F7F4FB] dark:bg-[#15111C] border border-[#E8E0F0] dark:border-[#332A3F] overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => onJumpToSurah(s.number)}
                  className="px-3.5 py-2 text-sm font-bold text-[#6C49A4] dark:text-[#D4AF61] hover:bg-[#F0EAF7] dark:hover:bg-[#30243D]"
                >
                  {s.name}
                </button>
                <button
                  type="button"
                  onClick={() => onToggleFavoriteSurah(s.number)}
                  aria-label="إزالة من المفضلة"
                  className="px-2 py-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Favorite Ayahs + Personal Notes + Custom Lists */}
      <div className="p-5 rounded-2xl bg-[#FFFDFF] dark:bg-[#1E1927] border border-[#E8E0F0] dark:border-[#332A3F] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <StickyNote className="w-5 h-5 text-[#6C49A4] dark:text-[#D4AF61]" />
            <h3 className="text-base font-bold">
              الآيات المفضلة والملاحظات الشخصية
            </h3>
          </div>

          <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-[#F0EAF7] dark:bg-[#30243D]">
            {customLists.map((listName) => (
              <button
                key={listName}
                type="button"
                onClick={() => setSelectedList(listName)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  selectedList === listName
                    ? "bg-[#FFFDFF] dark:bg-[#1E1927] text-[#6C49A4] dark:text-[#D4AF61] shadow-xs"
                    : "text-[#6D6277] dark:text-[#A49B8B]"
                }`}
              >
                {listName}
              </button>
            ))}
          </div>
        </div>

        {filteredAyahs.length === 0 ? (
          <p className="text-sm text-[#6D6277] dark:text-[#A49B8B] py-4">
            لا توجد آيات محفوظة في هذه القائمة. اضغط على أي آية في المصحف لحفظها أو إضافة ملاحظة.
          </p>
        ) : (
          <div className="divide-y divide-[#EBE3F1] dark:divide-[#332A3F]">
            {filteredAyahs.map((item) => (
              <div key={item.id} className="py-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onJumpToPage(item.page)}
                    className="text-xs font-bold text-[#6C49A4] dark:text-[#D4AF61] hover:underline tabular-nums"
                  >
                    {item.surahName} · الآية {toArabicIndic(item.ayahNumber)} ·
                    صفحة {toArabicIndic(item.page)}
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveAyahBookmark(item.id)}
                    className="text-xs text-red-600 flex items-center gap-1 hover:underline"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>حذف</span>
                  </button>
                </div>

                <p className="font-quran text-2xl leading-[2.05] text-[#30253D] dark:text-[#F4EFE5]">
                  {item.text}
                </p>

                {item.note && (
                  <p className="p-3 rounded-xl bg-[#F7F4FB] dark:bg-[#15111C] border border-[#EAE0CC] dark:border-[#332A3F] text-xs text-[#584D63] dark:text-[#DFD9CE]">
                    ملاحظتك: {item.note}
                  </p>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={newListInputs[item.id] ?? item.listName ?? ""}
                    onChange={(e) =>
                      setNewListInputs((prev) => ({
                        ...prev,
                        [item.id]: e.target.value,
                      }))
                    }
                    placeholder="تصنيف في قائمة خاصة (مثلاً: قائمة المراجعة)..."
                    className="min-h-[38px] px-3 rounded-lg bg-[#F7F4FB] dark:bg-[#15111C] border border-[#E2D7EB] dark:border-[#3A3046] text-xs flex-1 max-w-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateAyahListName(
                        item.id,
                        (newListInputs[item.id] || "قائمة المراجعة").trim()
                      )
                    }
                    className="min-h-[38px] px-3 rounded-lg border border-[#E2D7EB] dark:border-[#3A3046] text-xs font-medium hover:bg-[#F7F4FB] dark:hover:bg-[#2A2235]"
                  >
                    تعيين القائمة
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
