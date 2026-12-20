import { useState } from "react";
import {
  Apple,
  ArrowUpLeft,
  BookOpen,
  CloudOff,
  Download,
  Settings,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { AppView, RecitationSession } from "../types/quran";
import { LastReadingPosition } from "../utils/storage";
import { toArabicIndic } from "../utils/arabic";

interface ProfileViewProps {
  lastPosition: LastReadingPosition;
  confirmedReadPages: number[];
  sessions: RecitationSession[];
  bookmarksCount: number;
  onNavigate: (view: AppView) => void;
}

export default function ProfileView({ lastPosition, confirmedReadPages, sessions, bookmarksCount, onNavigate }: ProfileViewProps) {
  const [authMessage, setAuthMessage] = useState("");
  const [exportMessage, setExportMessage] = useState("");

  const exportLocalProgress = () => {
    const payload = {
      app: "مصحف النور",
      exportedAt: new Date().toISOString(),
      storage: "local-device-only",
      lastReadingPosition: lastPosition,
      confirmedReadPages,
      recitationSessions: sessions.map(({ audioDataUrl: _audioDataUrl, ...session }) => session),
      bookmarksCount,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "mushaf-alnoor-progress.json";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setExportMessage("تم تنزيل ملخص JSON؛ التسجيلات الصوتية غير مضمّنة في الملف.");
  };

  return (
    <div className="space-y-5 text-[#30253D] dark:text-[#F4EEF8] sm:space-y-6">
      <header className="flex items-center justify-between rounded-[1.7rem] border border-[#E8E0F0] bg-white p-5 shadow-sm dark:border-[#332A3F] dark:bg-[#1E1927] sm:px-6">
        <div><p className="text-xs font-bold text-[#7651A4] dark:text-[#D4B8ED]">مساحتك الشخصية</p><h1 className="mt-1 text-2xl font-bold sm:text-3xl">الحساب</h1></div>
        <button type="button" onClick={() => onNavigate("settings")} aria-label="الإعدادات" className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#E8E0F0] bg-[#F7F3FA] text-[#68458E] transition hover:bg-[#F0EAF7] dark:border-[#49365D] dark:bg-[#30243D] dark:text-[#E4C987]"><Settings className="h-5 w-5" /></button>
      </header>

      <section className="relative overflow-hidden rounded-[2rem] border border-[#E8E0F0] bg-gradient-to-br from-[#7651A5] via-[#5D3E86] to-[#392751] p-6 text-center text-white shadow-lg shadow-violet-950/10">
        <div className="pointer-events-none absolute -left-12 -top-14 h-44 w-44 rounded-full bg-[#E8D39A]/15 blur-3xl" />
        <div className="relative mx-auto flex h-20 w-20 items-center justify-center rounded-[1.7rem] border border-white/20 bg-white/10 text-[#F4E8C8]"><UserRound className="h-10 w-10" /></div>
        <h2 className="relative mt-4 text-2xl font-bold">قارئة النور</h2>
        <p className="relative mt-1 text-sm text-white/70">تقدمك محفوظ على هذا الجهاز.</p>
        <button type="button" onClick={() => setAuthMessage("تسجيل الدخول عبر Apple ومزامنة الحساب لم يُربطا بعد. يلزم إعداد Apple Developer وخادم مصادقة قبل تفعيلهما.")} className="relative mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#FFFDFF] px-5 text-sm font-bold text-[#493363] shadow-md transition hover:bg-[#F7F0E2]">
          <Apple className="h-5 w-5" /> تسجيل الدخول عبر Apple
        </button>
        {authMessage && <p role="status" className="relative mt-3 rounded-xl border border-amber-200/20 bg-amber-100/10 p-3 text-xs leading-relaxed text-amber-50">{authMessage}</p>}
      </section>

      <section className="rounded-[1.8rem] border border-[#E8E0F0] bg-white p-5 shadow-sm dark:border-[#332A3F] dark:bg-[#1E1927] sm:p-6">
        <div className="flex items-center justify-between gap-3 text-sm text-[#766B82] dark:text-[#B9AEC5]"><span>ملخص تقدمك · على هذا الجهاز</span><ArrowUpLeft className="h-4 w-4" /></div>
        <h2 className="mt-3 text-xl font-bold">ابدئي بآية واحدة</h2>
        <p className="mt-2 text-sm leading-relaxed text-[#766B82] dark:text-[#B9AEC5]">احتفظي بموضع قراءتك وعلاماتك وجلسات التسميع على هذا الجهاز. لا تتم مزامنتها إلى حساب سحابي حاليًا.</p>
        <div className="mt-4 grid grid-cols-2 gap-3">
          {[
            { label: "موضع القراءة", value: lastPosition.updatedAt > 0 ? lastPosition.surahName : "لم يُحفظ بعد", note: lastPosition.updatedAt > 0 ? `صفحة ${toArabicIndic(lastPosition.page)}` : "ابدئي من الفاتحة", icon: BookOpen, tone: "violet" },
            { label: "صفحات مسجّلة", value: `${toArabicIndic(confirmedReadPages.length)} صفحة`, note: "تأكيد يدوي محلي", icon: BookOpen, tone: "gold" },
            { label: "جلسات التسميع", value: `${toArabicIndic(sessions.length)} جلسة`, note: "مطابقة تقديرية", icon: ShieldCheck, tone: "sage" },
            { label: "العلامات", value: `${toArabicIndic(bookmarksCount)} علامة`, note: "محفوظة على الجهاز", icon: ArrowUpLeft, tone: "rose" },
          ].map(({ label, value, note, icon: Icon, tone }) => (
            <div key={label} className="rounded-2xl border border-[#EEE9F2] bg-[#FCFAFD] p-3.5 dark:border-[#332A3F] dark:bg-[#211B2B]">
              <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${tone === "violet" ? "bg-[#F1EAF8] text-[#704B99] dark:bg-[#342842] dark:text-[#D4B8ED]" : tone === "gold" ? "bg-[#FAF0D9] text-[#98783D] dark:bg-[#393026] dark:text-[#E0C580]" : tone === "sage" ? "bg-[#E9F2EE] text-[#52826E] dark:bg-[#26352F] dark:text-[#A9D4BF]" : "bg-[#F9EBF1] text-[#A35D7D] dark:bg-[#3B2632] dark:text-[#E9B8CA]"}`}><Icon className="h-4 w-4" /></span>
              <span className="mt-3 block text-[11px] text-[#766B82] dark:text-[#B9AEC5]">{label}</span><strong className="mt-1 block text-sm">{value}</strong><span className="text-[11px] text-[#8A7F94] dark:text-[#A99CB7]">{note}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="flex items-start gap-3 rounded-[1.6rem] border border-[#E8E0F0] bg-[#F7F3FA] p-4 dark:border-[#332A3F] dark:bg-[#211B2B]"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#704B99] dark:bg-[#342842] dark:text-[#D4B8ED]"><CloudOff className="h-5 w-5" /></span><div><h2 className="font-bold">مزامنة الأجهزة</h2><p className="mt-1 text-xs leading-relaxed text-[#766B82] dark:text-[#B9AEC5]">تسجيل Apple الحقيقي واستعادة تقدمك على جهاز آخر يحتاجان إعداد المصادقة وقاعدة بيانات سحابية؛ الواجهة الحالية لا ترفع بياناتك.</p></div></section>

      <section className="space-y-3">
        <button type="button" onClick={exportLocalProgress} className="flex min-h-[68px] w-full items-center justify-between rounded-2xl border border-[#E8E0F0] bg-white px-4 text-right shadow-sm transition hover:bg-[#FBF9FC] dark:border-[#332A3F] dark:bg-[#1E1927]"><span className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F1EAF8] text-[#704B99] dark:bg-[#342842] dark:text-[#D4B8ED]"><Download className="h-5 w-5" /></span><span><strong className="block text-sm">تصدير ملخص التقدم</strong><span className="text-xs text-[#766B82] dark:text-[#B9AEC5]">موضع القراءة والصفحات المؤكدة والجلسات · JSON</span></span></span><ArrowUpLeft className="h-4 w-4 text-[#8A7F94]" /></button>
        {exportMessage && <p role="status" className="px-2 text-xs text-[#3F8567] dark:text-[#A9D4BF]">{exportMessage}</p>}
        <button type="button" onClick={() => onNavigate("settings")} className="flex min-h-[68px] w-full items-center justify-between rounded-2xl border border-[#E8E0F0] bg-white px-4 text-right shadow-sm transition hover:bg-[#FBF9FC] dark:border-[#332A3F] dark:bg-[#1E1927]"><span className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F1EAF8] text-[#704B99] dark:bg-[#342842] dark:text-[#D4B8ED]"><Settings className="h-5 w-5" /></span><span><strong className="block text-sm">الإعدادات والتنزيلات</strong><span className="text-xs text-[#766B82] dark:text-[#B9AEC5]">المظهر، الترجمة، وحفظ المحتوى محليًا</span></span></span><ArrowUpLeft className="h-4 w-4 text-[#8A7F94]" /></button>
        <button type="button" onClick={() => onNavigate("bookmarks")} className="flex min-h-[68px] w-full items-center justify-between rounded-2xl border border-[#E8E0F0] bg-white px-4 text-right shadow-sm transition hover:bg-[#FBF9FC] dark:border-[#332A3F] dark:bg-[#1E1927]"><span className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FAF0D9] text-[#98783D] dark:bg-[#393026] dark:text-[#E0C580]"><BookOpen className="h-5 w-5" /></span><span><strong className="block text-sm">العلامات المرجعية</strong><span className="text-xs text-[#766B82] dark:text-[#B9AEC5]">{toArabicIndic(bookmarksCount)} علامة محفوظة محليًا</span></span></span><ArrowUpLeft className="h-4 w-4 text-[#8A7F94]" /></button>
      </section>

      <p className="flex items-start gap-2 rounded-2xl border border-[#E8E0F0] bg-white px-4 py-3 text-[11px] leading-relaxed text-[#766B82] dark:border-[#332A3F] dark:bg-[#1E1927] dark:text-[#B9AEC5]"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#7651A4] dark:text-[#D4B8ED]" /> لا يُحفظ تسجيل صوتي محليًا إلا بعد تفعيل ذلك في التسميع؛ وقد يستخدم التعرف الصوتي خدمة خارج الجهاز بحسب النظام والمتصفح.</p>
    </div>
  );
}
