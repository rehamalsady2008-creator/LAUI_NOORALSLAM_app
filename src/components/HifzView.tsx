import { useState } from "react";
import {
  Bell,
  CheckCircle2,
  Mic,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { HifzPlan, QuranMeta } from "../types/quran";
import { toArabicIndic } from "../utils/arabic";

interface HifzViewProps {
  meta: QuranMeta | null;
  plans: HifzPlan[];
  onAddPlan: (plan: HifzPlan) => void;
  onUpdatePlan: (plan: HifzPlan) => void;
  onDeletePlan: (id: string) => void;
  onLaunchTasmee: (surahNumber: number, fromAyah: number, toAyah: number) => void;
}

export default function HifzView({
  meta,
  plans,
  onAddPlan,
  onUpdatePlan,
  onDeletePlan,
  onLaunchTasmee,
}: HifzViewProps) {
  const [selectedSurah, setSelectedSurah] = useState(67); // Al-Mulk default
  const [dailyTarget, setDailyTarget] = useState(5);
  const [reviewTime, setReviewTime] = useState("06:00");
  const [remindersEnabled, setRemindersEnabled] = useState(true);

  const surahs = meta?.surahs?.references || [];

  const handleCreatePlan = (e: React.FormEvent) => {
    e.preventDefault();
    const s = surahs.find((item) => item.number === selectedSurah);
    if (!s) return;
    const newPlan: HifzPlan = {
      id: `hifz_${Date.now()}`,
      surahNumber: s.number,
      surahName: s.name,
      totalAyahs: s.numberOfAyahs,
      dailyTarget,
      reviewTime,
      memorizedAyahs: [],
      reviewNeededAyahs: [],
      remindersEnabled,
      createdAt: Date.now(),
    };
    onAddPlan(newPlan);
  };

  const toggleAyahMemorized = (plan: HifzPlan, ayahNum: number) => {
    const isMemorized = plan.memorizedAyahs.includes(ayahNum);
    const updated: HifzPlan = {
      ...plan,
      memorizedAyahs: isMemorized
        ? plan.memorizedAyahs.filter((n) => n !== ayahNum)
        : [...plan.memorizedAyahs, ayahNum].sort((a, b) => a - b),
      reviewNeededAyahs: plan.reviewNeededAyahs.filter((n) => n !== ayahNum),
    };
    onUpdatePlan(updated);
  };

  const toggleAyahReview = (plan: HifzPlan, ayahNum: number) => {
    const needsReview = plan.reviewNeededAyahs.includes(ayahNum);
    const updated: HifzPlan = {
      ...plan,
      reviewNeededAyahs: needsReview
        ? plan.reviewNeededAyahs.filter((n) => n !== ayahNum)
        : [...plan.reviewNeededAyahs, ayahNum].sort((a, b) => a - b),
    };
    onUpdatePlan(updated);
  };

  return (
    <div className="space-y-6">
      {/* Create New Plan */}
      <div className="p-5 sm:p-6 rounded-2xl bg-[#FFFDFF] dark:bg-[#1E1927] border border-[#E8E0F0] dark:border-[#332A3F] space-y-5">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#6C49A4] dark:text-[#D4AF61]">
            خطة الحفظ والمراجعة
          </h1>
          <p className="text-sm text-[#6D6277] dark:text-[#A49B8B]">
            حدد السور والورد اليومي، وسجّل الآيات التي تعلّمها كمحفوظة يدويًا. المطابقة الصوتية تقديرية وليست تصحيحًا للتجويد.
          </p>
        </div>

        <form
          onSubmit={handleCreatePlan}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end"
        >
          <div>
            <label className="block text-xs font-medium text-[#6D6277] dark:text-[#A49B8B] mb-1.5">
              السورة المراد حفظها
            </label>
            <select
              value={selectedSurah}
              onChange={(e) => setSelectedSurah(Number(e.target.value))}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#F7F4FB] dark:bg-[#15111C] border border-[#E2D7EB] dark:border-[#3A3046] text-sm"
            >
              {surahs.map((s) => (
                <option key={s.number} value={s.number}>
                  {toArabicIndic(s.number)}. {s.name} ({toArabicIndic(s.numberOfAyahs)} آية)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#6D6277] dark:text-[#A49B8B] mb-1.5">
              عدد الآيات اليومية
            </label>
            <input
              type="number"
              min={1}
              max={50}
              value={dailyTarget}
              onChange={(e) => setDailyTarget(Number(e.target.value))}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#F7F4FB] dark:bg-[#15111C] border border-[#E2D7EB] dark:border-[#3A3046] text-sm tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#6D6277] dark:text-[#A49B8B] mb-1.5">
              وقت المراجعة اليومي
            </label>
            <input
              type="time"
              value={reviewTime}
              onChange={(e) => setReviewTime(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#F7F4FB] dark:bg-[#15111C] border border-[#E2D7EB] dark:border-[#3A3046] text-sm tabular-nums"
            />
          </div>

          <button
            type="submit"
            className="min-h-[44px] px-5 rounded-xl bg-[#6C49A4] text-white text-sm font-medium flex items-center justify-center gap-2 hover:bg-[#55377F] transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة خطة حفظ</span>
          </button>
        </form>

        <label className="flex items-center gap-2 text-xs text-[#6D6277] dark:text-[#A49B8B] cursor-pointer">
          <input
            type="checkbox"
            checked={remindersEnabled}
            onChange={(e) => setRemindersEnabled(e.target.checked)}
            className="accent-[#6C49A4]"
          />
          <Bell className="w-3.5 h-3.5" />
          <span>حفظ تفضيل وقت المراجعة في الخطة؛ إشعارات الجهاز غير مفعّلة حاليًا</span>
        </label>
      </div>

      {/* Plans List */}
      {plans.length === 0 ? (
        <div className="p-8 rounded-2xl bg-[#FFFDFF] dark:bg-[#1E1927] border border-[#E8E0F0] dark:border-[#332A3F] text-center space-y-2">
          <p className="font-bold text-base">لا توجد خطط حفظ مضافة حاليًا</p>
          <p className="text-sm text-[#6D6277] dark:text-[#A49B8B]">
            اختر سورة من الأعلى لبدء جدول الحفظ والمراجعة اليومي.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {plans.map((plan) => {
            const pct = Math.round(
              (plan.memorizedAyahs.length / Math.max(1, plan.totalAyahs)) * 100
            );
            const nextStart =
              plan.memorizedAyahs.length > 0
                ? Math.min(
                    plan.totalAyahs,
                    Math.max(...plan.memorizedAyahs) + 1
                  )
                : 1;
            const nextEnd = Math.min(
              plan.totalAyahs,
              nextStart + plan.dailyTarget - 1
            );

            return (
              <div
                key={plan.id}
                className="p-5 rounded-2xl bg-[#FFFDFF] dark:bg-[#1E1927] border border-[#E8E0F0] dark:border-[#332A3F] space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#6C49A4] dark:text-[#D4AF61]">
                      {plan.surahName}
                    </h2>
                    <p className="text-xs text-[#6D6277] dark:text-[#A49B8B] tabular-nums">
                      الورد اليومي: {toArabicIndic(plan.dailyTarget)} آيات · وقت المراجعة:{" "}
                      {plan.reviewTime} · المنجز:{" "}
                      {toArabicIndic(plan.memorizedAyahs.length)} /{" "}
                      {toArabicIndic(plan.totalAyahs)} ({toArabicIndic(pct)}٪)
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onLaunchTasmee(plan.surahNumber, nextStart, nextEnd)
                      }
                      className="min-h-[40px] px-3.5 rounded-xl bg-[#6C49A4] text-white text-xs font-medium flex items-center gap-1.5 hover:bg-[#55377F] whitespace-nowrap"
                    >
                      <Mic className="w-4 h-4" />
                      <span>
                        اختبر الورد ({toArabicIndic(nextStart)}–{toArabicIndic(nextEnd)})
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeletePlan(plan.id)}
                      aria-label="حذف الخطة"
                      className="min-w-[40px] min-h-[40px] rounded-xl border border-[#E2D7EB] dark:border-[#3A3046] flex items-center justify-center text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="h-2.5 rounded-full bg-[#EBE3F1] dark:bg-[#30243D] overflow-hidden">
                  <div
                    className="h-full bg-[#6C49A4] dark:bg-[#D4AF61] transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>

                {/* Interactive Ayah Grid (tap to mark memorized, shift/button to mark review needed) */}
                <div className="space-y-2">
                  <p className="text-xs text-[#6D6277] dark:text-[#A49B8B]">
                    اضغط على رقم الآية لتحديدها «محفوظة» أو اضغط أيقونة المراجعة لتحديد آيات تحتاج مراجعة:
                  </p>
                  <div className="flex flex-wrap gap-1.5 max-h-48 overflow-y-auto p-1">
                    {Array.from(
                      { length: plan.totalAyahs },
                      (_, i) => i + 1
                    ).map((ayahNum) => {
                      const isMem = plan.memorizedAyahs.includes(ayahNum);
                      const needsRev = plan.reviewNeededAyahs.includes(ayahNum);
                      return (
                        <div
                          key={ayahNum}
                          className={`inline-flex items-center rounded-lg border text-xs tabular-nums ${
                            needsRev
                              ? "bg-amber-100/80 dark:bg-amber-950/40 border-amber-400 text-amber-800 dark:text-amber-300"
                              : isMem
                              ? "bg-[#6C49A4] text-white border-[#6C49A4]"
                              : "bg-[#F7F4FB] dark:bg-[#15111C] border-[#E2D7EB] dark:border-[#3A3046]"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => toggleAyahMemorized(plan, ayahNum)}
                            className="px-2 py-1.5 flex items-center gap-1"
                            title="تحديد كمحفوظة"
                          >
                            {isMem && <CheckCircle2 className="w-3 h-3" />}
                            <span>{toArabicIndic(ayahNum)}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleAyahReview(plan, ayahNum)}
                            className="px-1.5 py-1.5 border-r border-current/15 opacity-75 hover:opacity-100"
                            title="تحتاج مراجعة"
                          >
                            <RotateCcw className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
