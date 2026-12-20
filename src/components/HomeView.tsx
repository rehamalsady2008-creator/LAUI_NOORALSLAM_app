import { useEffect, useState } from "react";
import {
  BookOpen,
  CalendarCheck2,
  Check,
  ChevronLeft,
  Compass,
  Headphones,
  Mic,
  MoonStar,
  Sparkles,
  Target,
} from "lucide-react";
import { AppView } from "../types/quran";
import { LastReadingPosition } from "../utils/storage";
import { fetchFullSurah } from "../utils/quranApi";
import { toArabicIndic } from "../utils/arabic";

interface HomeViewProps {
  lastPosition: LastReadingPosition;
  confirmedReadPages: number[];
  onNavigate: (view: AppView) => void;
  onResumeMushaf: () => void;
  onOpenSurah: (surahNumber: number) => void;
  onStartTasmee: (surahNumber: number, fromAyah: number, toAyah: number) => void;
}

interface DailyGoals {
  day: string;
  pageDone: boolean;
  kahfDone: boolean;
}

function localDayKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function readGoals(): DailyGoals {
  const today = localDayKey();
  try {
    const stored = JSON.parse(localStorage.getItem("mushaf_alnoor_daily_goals_v1") || "null") as DailyGoals | null;
    if (stored?.day === today) return stored;
  } catch {
    // Daily goals remain optional if local storage is unavailable.
  }
  return { day: today, pageDone: false, kahfDone: false };
}

export default function HomeView({
  lastPosition,
  confirmedReadPages,
  onNavigate,
  onResumeMushaf,
  onOpenSurah,
  onStartTasmee,
}: HomeViewProps) {
  const [dailyGoals, setDailyGoals] = useState<DailyGoals>(readGoals);
  const [fatihaPreview, setFatihaPreview] = useState<Array<{ text: string; number: number }>>([]);
  const readingProgress = Math.min(100, (confirmedReadPages.length / 604) * 100);

  useEffect(() => {
    try {
      localStorage.setItem("mushaf_alnoor_daily_goals_v1", JSON.stringify(dailyGoals));
    } catch {
      // The reading experience remains available without local storage.
    }
  }, [dailyGoals]);

  useEffect(() => {
    let cancelled = false;
    fetchFullSurah(1, false)
      .then((data) => {
        if (!cancelled) {
          setFatihaPreview((data.ayahs || []).slice(0, 2).map((ayah) => ({
            text: ayah.text,
            number: ayah.numberInSurah,
          })));
        }
      })
      .catch(() => setFatihaPreview([]));
    return () => { cancelled = true; };
  }, []);

  const toggleGoal = (goal: "pageDone" | "kahfDone") => {
    setDailyGoals((current) => ({ ...current, [goal]: !current[goal] }));
  };

  return (
    <div className="home-view mx-auto max-w-4xl space-y-5 pb-3 text-[#30253D] dark:text-[#F4EEF8] sm:space-y-6">
      <section className="noor-pattern relative isolate overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#7651A5] via-[#5D3E86] to-[#392751] px-5 py-6 text-white shadow-xl shadow-violet-950/15 sm:px-8 sm:py-8">
        <div className="pointer-events-none absolute -left-14 -top-16 h-56 w-56 rounded-full bg-[#E8D39A]/15 blur-3xl noor-glow" />
        <div className="pointer-events-none absolute -bottom-24 right-10 h-56 w-56 rounded-full bg-[#C9A7EE]/20 blur-3xl" />
        <div className="relative flex items-start justify-between gap-4">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-[#F4E8C8]">
              <Sparkles className="h-3.5 w-3.5" /> سكينةٌ لقلبك ونورٌ ليومك
            </div>
            <h1 className="font-display text-3xl font-bold leading-tight sm:text-4xl">مصحف النور</h1>
            <p className="mt-2 text-base font-semibold text-white/95 sm:text-lg">ابدئي رحلتك بآيةٍ واحدة</p>
            <p className="mt-2 text-sm leading-relaxed text-white/75">قراءة هادئة تحفظ موضعك وترافق وردك اليومي.</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <button type="button" onClick={() => onOpenSurah(1)} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#F7E8BE] px-4 text-sm font-bold text-[#392751] shadow-md transition hover:bg-white">
                <BookOpen className="h-4 w-4" /> ابدئي بالفاتحة
              </button>
              <button type="button" onClick={onResumeMushaf} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 text-sm font-semibold text-white transition hover:bg-white/20">
                متابعة موضعك
              </button>
            </div>
          </div>
          <div className="relative hidden h-20 w-20 shrink-0 items-center justify-center rounded-[1.7rem] border border-white/20 bg-white/10 text-[#F4E8C8] shadow-inner backdrop-blur sm:flex">
            <MoonStar className="h-10 w-10" strokeWidth={1.35} />
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-[1.8rem] border border-[#E9E0D1] bg-white shadow-sm dark:border-[#3A3046] dark:bg-[#1E1927]">
        <div className="relative bg-gradient-to-br from-[#FBF8F0] via-[#F6F1E6] to-[#EEE5D3] px-5 py-5 text-center text-[#30253D] dark:from-[#272033] dark:via-[#292137] dark:to-[#332B3D] dark:text-[#F4EEF8] sm:px-8">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#D8C69C]/70 bg-white/65 px-3 py-1 text-xs font-bold text-[#76613A] dark:border-[#665336] dark:bg-white/5 dark:text-[#E4C987]">
            <BookOpen className="h-3.5 w-3.5" /> بداية التلاوة
          </span>
          {fatihaPreview.length > 0 ? (
            <p className="font-quran mx-auto mt-3 max-w-3xl text-2xl leading-[2.1] sm:text-3xl" dir="rtl">
              {fatihaPreview.map((ayah) => <span key={ayah.number}>{ayah.text} <span className="text-[#A0844A] dark:text-[#E0C580]">﴿{toArabicIndic(ayah.number)}﴾</span> </span>)}
            </p>
          ) : (
            <div className="mx-auto mt-5 h-10 max-w-md animate-pulse rounded-xl bg-black/5" aria-label="جارٍ تحميل الآيات" />
          )}
        </div>
        <button type="button" onClick={() => onOpenSurah(1)} className="flex min-h-14 w-full items-center justify-between gap-3 px-5 text-right transition hover:bg-[#FBF9FD] dark:hover:bg-[#25202F] sm:px-7">
          <span><strong className="block text-sm">سورة الفاتحة</strong><span className="mt-1 block text-xs text-[#766B82] dark:text-[#B9AEC5]">افتحي المصحف وابدئي التلاوة</span></span>
          <span className="inline-flex items-center gap-1 text-sm font-bold text-[#68458E] dark:text-[#D4B8ED]">ابدئي <ChevronLeft className="h-4 w-4" /></span>
        </button>
      </section>

      <section className="rounded-[1.7rem] border border-[#E8E0F0] bg-white p-5 shadow-sm dark:border-[#332A3F] dark:bg-[#1E1927] sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">وردك اليومي</h2>
            <p className="mt-1 text-xs text-[#766B82] dark:text-[#B9AEC5]">تسجيل يدوي للأهداف على هذا الجهاز</p>
          </div>
          <button type="button" onClick={() => onNavigate("hifz")} className="min-h-10 rounded-xl px-3 text-xs font-bold text-[#68458E] hover:bg-[#F0EAF7] dark:text-[#D4B8ED] dark:hover:bg-[#2A2235]">خطة الحفظ</button>
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-[#F0EAF5] dark:bg-[#332A3F]" role="progressbar" aria-label="تقدم القراءة المسجل يدوياً" aria-valuemin={0} aria-valuemax={100} aria-valuenow={readingProgress}>
          <div className="h-full rounded-full bg-gradient-to-l from-[#8461AF] via-[#B391D6] to-[#E0C580] transition-all" style={{ width: `${readingProgress}%` }} />
        </div>
        <div className="mt-2 flex items-center justify-between gap-3 text-[11px] text-[#766B82] dark:text-[#B9AEC5]">
          <span>{toArabicIndic(confirmedReadPages.length)} من ٦٠٤ صفحة مسجّلة يدويًا</span>
          <button type="button" onClick={onResumeMushaf} className="font-bold text-[#68458E] dark:text-[#D4B8ED]">متابعة القراءة</button>
        </div>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <button type="button" onClick={() => { toggleGoal("pageDone"); onResumeMushaf(); }} className="flex min-h-[72px] items-center gap-3 rounded-2xl border border-[#E8E0F0] px-4 text-right transition hover:border-[#CDB8E2] dark:border-[#332A3F]">
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${dailyGoals.pageDone ? "bg-[#E4F1E9] text-[#3F8567]" : "bg-[#F1EAF8] text-[#704B99] dark:bg-[#342842] dark:text-[#D4B8ED]"}`}>{dailyGoals.pageDone ? <Check className="h-5 w-5" /> : <CalendarCheck2 className="h-5 w-5" />}</span>
            <span><strong className="block text-sm">صفحة من وردك</strong><span className="mt-1 block text-xs text-[#766B82] dark:text-[#B9AEC5]">صفحة {toArabicIndic(lastPosition.page)} · تسجيل يدوي</span></span>
          </button>
          <button type="button" onClick={() => { toggleGoal("kahfDone"); onOpenSurah(18); }} className="flex min-h-[72px] items-center gap-3 rounded-2xl border border-[#E8E0F0] px-4 text-right transition hover:border-[#CDB8E2] dark:border-[#332A3F]">
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${dailyGoals.kahfDone ? "bg-[#E4F1E9] text-[#3F8567]" : "bg-[#FAF0D9] text-[#98783D] dark:bg-[#393026] dark:text-[#E0C580]"}`}>{dailyGoals.kahfDone ? <Check className="h-5 w-5" /> : <Target className="h-5 w-5" />}</span>
            <span><strong className="block text-sm">سورة الكهف</strong><span className="mt-1 block text-xs text-[#766B82] dark:text-[#B9AEC5]">افتحي السورة لقراءتها</span></span>
          </button>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3">
        <button type="button" onClick={() => onStartTasmee(lastPosition.surahNumber, lastPosition.ayahNumber, lastPosition.ayahNumber)} className="flex min-h-[86px] items-center gap-3 rounded-[1.4rem] border border-[#E8E0F0] bg-white p-4 text-right shadow-sm transition hover:border-[#CDB8E2] dark:border-[#332A3F] dark:bg-[#1E1927]">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#F1EAF8] text-[#704B99] dark:bg-[#342842] dark:text-[#D4B8ED]"><Mic className="h-5 w-5" /></span>
          <span><strong className="block text-sm">التسميع</strong><span className="mt-1 block text-[11px] text-[#766B82] dark:text-[#B9AEC5]">تدريب من موضعك</span></span>
        </button>
        <button type="button" onClick={() => onNavigate("reciters")} className="flex min-h-[86px] items-center gap-3 rounded-[1.4rem] border border-[#E8E0F0] bg-white p-4 text-right shadow-sm transition hover:border-[#CDB8E2] dark:border-[#332A3F] dark:bg-[#1E1927]">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FAF0D9] text-[#98783D] dark:bg-[#393026] dark:text-[#E0C580]"><Headphones className="h-5 w-5" /></span>
          <span><strong className="block text-sm">استكشاف التلاوات</strong><span className="mt-1 block text-[11px] text-[#766B82] dark:text-[#B9AEC5]">مكتبة القراء</span></span>
        </button>
      </section>
      <div className="flex items-center justify-center gap-2 pb-1 text-[11px] text-[#8B8097] dark:text-[#A99DB4]"><Compass className="h-3.5 w-3.5" /> الأدوات الأخرى متاحة من القائمة العلوية</div>
    </div>
  );
}
