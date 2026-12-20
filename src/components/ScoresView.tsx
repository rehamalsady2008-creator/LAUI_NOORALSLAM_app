import { ArrowUpLeft, BookOpen, ChevronLeft, Mic, Trophy } from "lucide-react";
import { AppView, HifzPlan, QuranMeta, RecitationSession } from "../types/quran";
import { LastReadingPosition } from "../utils/storage";
import { toArabicIndic } from "../utils/arabic";

interface ScoresViewProps {
  meta: QuranMeta | null;
  confirmedReadPages: number[];
  sessions: RecitationSession[];
  plans: HifzPlan[];
  lastPosition: LastReadingPosition;
  onOpenSurah: (surahNumber: number) => void;
  onNavigate: (view: AppView) => void;
}

export default function ScoresView({
  meta,
  confirmedReadPages,
  sessions,
  plans,
  lastPosition,
  onOpenSurah,
  onNavigate,
}: ScoresViewProps) {
  const hasSavedPosition = lastPosition.updatedAt > 0;
  const activitySurahs = new Set<number>([
    ...sessions.map((session) => session.surahNumber),
    ...plans.map((plan) => plan.surahNumber),
    ...(hasSavedPosition ? [lastPosition.surahNumber] : []),
  ]);
  const currentSurah = lastPosition.surahNumber;
  const readingProgress = (confirmedReadPages.length / 604) * 100;
  const readingProgressLabel = toArabicIndic(readingProgress.toFixed(1)).replace(".", "٫");

  return (
    <div className="space-y-5 text-[#30253D] dark:text-[#F4EEF8] sm:space-y-6">
      <header className="relative overflow-hidden rounded-[1.8rem] border border-[#E8E0F0] bg-gradient-to-l from-[#F4EEF9] via-white to-[#FBF8F1] p-5 dark:border-[#332A3F] dark:from-[#30243D] dark:via-[#211A2C] dark:to-[#292237] sm:p-7">
        <div className="flex items-center gap-2 text-[#735296] dark:text-[#D4B8ED]"><Trophy className="h-5 w-5" /><span className="text-xs font-bold">تقدمك على هذا الجهاز</span></div>
        <h1 className="mt-2 text-2xl font-bold sm:text-3xl">رحلتك مع القرآن</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#766B82] dark:text-[#B9AEC5]">الأرقام محفوظة محليًا. موضع الاستئناف أو جلسة التسميع لا يثبت إتمام القراءة أو الحفظ.</p>
      </header>

      <section className="rounded-[1.8rem] border border-[#E8E0F0] bg-white p-5 shadow-sm dark:border-[#332A3F] dark:bg-[#1E1927] sm:p-6">
        <div className="flex items-end justify-between gap-4">
          <div><p className="text-xs text-[#766B82] dark:text-[#B9AEC5]">صفحات أكدتِ قراءتها يدويًا</p><p className="mt-1 text-3xl font-bold tabular-nums">{toArabicIndic(confirmedReadPages.length)} <span className="text-base font-medium text-[#8A7F94]">من ٦٠٤</span></p></div>
          <span className="rounded-2xl border border-[#E8DDF2] bg-[#F6F1FB] px-3 py-2 text-sm font-bold text-[#68458E] dark:border-[#49365D] dark:bg-[#30243D] dark:text-[#E4C987]">{readingProgressLabel}٪</span>
        </div>
        <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-[#F0EAF5] dark:bg-[#332A3F]" role="progressbar" aria-label="تقدم القراءة المسجل" aria-valuemin={0} aria-valuemax={100} aria-valuenow={readingProgress}><div className="h-full rounded-full bg-gradient-to-l from-[#8461AF] via-[#B391D6] to-[#E0C580] transition-all" style={{ width: `${readingProgress}%` }} /></div>
        <p className="mt-2 text-xs text-[#766B82] dark:text-[#B9AEC5]">هذا سجل تأكيد يدوي على الجهاز، وليس إثباتًا مستقلًا لإتمام الختمة.</p>
        <p className="mt-3 text-xs text-[#766B82] dark:text-[#B9AEC5]">سُوَر لها نشاط محفوظ: {toArabicIndic(activitySurahs.size)} · لا يعني ذلك إتمام أي سورة.</p>
        <button type="button" onClick={() => onOpenSurah(currentSurah)} className="mt-4 flex w-full items-center justify-between rounded-2xl bg-[#F6F2FA] px-4 py-3 text-right transition hover:bg-[#F0EAF7] dark:bg-[#2A2235] dark:hover:bg-[#342842]">
          <span><span className="block text-xs text-[#766B82] dark:text-[#B9AEC5]">{hasSavedPosition ? "آخر موضع محفوظ" : "ابدئي القراءة"}</span><strong className="mt-1 block text-sm">{hasSavedPosition ? `${lastPosition.surahName} · الآية ${toArabicIndic(lastPosition.ayahNumber)} · الصفحة ${toArabicIndic(lastPosition.page)}` : "ابدئي من الفاتحة"}</strong></span>
          <ArrowUpLeft className="h-5 w-5 text-[#7651A4] dark:text-[#D4B8ED]" />
        </button>
      </section>

      <section className="rounded-[1.8rem] border border-[#E8E0F0] bg-white p-5 shadow-sm dark:border-[#332A3F] dark:bg-[#1E1927]">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div><h2 className="text-lg font-bold">سُوَر القرآن الكريم</h2><p className="mt-1 text-xs leading-relaxed text-[#766B82] dark:text-[#B9AEC5]">اضغطي على سورة لفتحها. اللون يرمز إلى نشاط محفوظ، لا إلى إتمام السورة.</p></div>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F1EAF8] text-[#704B99] dark:bg-[#342842] dark:text-[#D4B8ED]"><BookOpen className="h-5 w-5" /></span>
        </div>
        {meta?.surahs?.references?.length ? (
          <div className="grid grid-cols-6 gap-2 sm:grid-cols-8">
            {meta.surahs.references.map((surah) => {
              const hasActivity = activitySurahs.has(surah.number);
              const isCurrent = hasSavedPosition && currentSurah === surah.number;
              return <button key={surah.number} type="button" title={`${surah.name} · ${hasActivity ? "لها نشاط محفوظ" : "لا نشاط محفوظ"}`} aria-label={`فتح سورة ${surah.name}`} onClick={() => onOpenSurah(surah.number)} className={`aspect-square rounded-xl border text-xs font-bold tabular-nums transition active:scale-95 ${hasActivity ? "border-[#D6C4E8] bg-[#F2ECF8] text-[#68458E] dark:border-[#654B7E] dark:bg-[#382A49] dark:text-[#E3C9F3]" : "border-[#EEE9F2] bg-[#FBF9FC] text-[#8A7F94] hover:bg-[#F5F0F8] dark:border-[#332A3F] dark:bg-[#211B2B] dark:text-[#B9AEC5] dark:hover:bg-[#30243D]"} ${isCurrent ? "ring-2 ring-[#D4AF61] ring-offset-2 ring-offset-white dark:ring-offset-[#1E1927]" : ""}`}>{toArabicIndic(surah.number)}</button>;
            })}
          </div>
        ) : (
          <div className="grid grid-cols-6 gap-2" aria-label="جارٍ تحميل الفهرس">{Array.from({ length: 24 }).map((_, index) => <span key={index} className="aspect-square animate-pulse rounded-xl bg-[#F2ECF8] dark:bg-[#30243D]" />)}</div>
        )}
      </section>

      <section className="grid grid-cols-2 gap-3">
        <button type="button" onClick={() => onNavigate("tasmee")} className="rounded-[1.5rem] border border-[#E8E0F0] bg-white p-4 text-right shadow-sm transition hover:border-[#CDB8E2] dark:border-[#332A3F] dark:bg-[#1E1927]"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F1EAF8] text-[#704B99] dark:bg-[#342842] dark:text-[#D4B8ED]"><Mic className="h-5 w-5" /></span><strong className="mt-3 block text-sm">جلسات التسميع</strong><span className="mt-1 block text-xs text-[#766B82] dark:text-[#B9AEC5]">{toArabicIndic(sessions.length)} جلسة محفوظة</span></button>
        <button type="button" onClick={() => onNavigate("hifz")} className="rounded-[1.5rem] border border-[#E8E0F0] bg-white p-4 text-right shadow-sm transition hover:border-[#CDB8E2] dark:border-[#332A3F] dark:bg-[#1E1927]"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FAF0D9] text-[#98783D] dark:bg-[#393026] dark:text-[#E0C580]"><BookOpen className="h-5 w-5" /></span><strong className="mt-3 block text-sm">خطط الحفظ</strong><span className="mt-1 block text-xs text-[#766B82] dark:text-[#B9AEC5]">{toArabicIndic(plans.length)} خطة على الجهاز</span></button>
      </section>

      <button type="button" onClick={() => onNavigate("profile")} className="flex w-full items-center justify-between rounded-2xl border border-[#E8E0F0] bg-white px-4 py-4 text-sm text-[#6D6277] shadow-sm transition hover:bg-[#FBF9FC] dark:border-[#332A3F] dark:bg-[#1E1927] dark:text-[#B9AEC5]"><span>مزامنة تقدمك بين الأجهزة غير متاحة حتى ربط الحساب والخادم.</span><ChevronLeft className="h-4 w-4 shrink-0" /></button>
    </div>
  );
}
