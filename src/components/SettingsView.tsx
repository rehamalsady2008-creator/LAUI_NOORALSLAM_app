import { useEffect, useState } from "react";
import {
  Check,
  Download,
  FileArchive,
  Moon,
  ShieldCheck,
  Smartphone,
  Sun,
  Trash2,
} from "lucide-react";
import { AppSettings } from "../types/quran";
import { fetchMushafPage } from "../utils/quranApi";
import { clearOfflineCache, getOfflineKeyCount } from "../utils/storage";
import { toArabicIndic } from "../utils/arabic";
import PWAInstallButton from "./PWAInstallButton";

interface SettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
}

export default function SettingsView({
  settings,
  onUpdateSettings,
}: SettingsViewProps) {
  const [offlineStats, setOfflineStats] = useState({
    pages: 0,
    surahs: 0,
    tafsirs: 0,
  });
  const [cachedAudioUrls, setCachedAudioUrls] = useState<string[]>([]);
  const [downloadingBatch, setDownloadingBatch] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState("");
  const [exportingZip, setExportingZip] = useState(false);
  const [exportMessage, setExportMessage] = useState("");

  const refreshStats = () => {
    getOfflineKeyCount().then(setOfflineStats).catch(() => {});
    if (typeof caches !== "undefined") {
      caches
        .open("mushaf-alnoor-audio-v1")
        .then((c) => c.keys())
        .then((keys) => setCachedAudioUrls(keys.map((k) => k.url)))
        .catch(() => {});
    }
  };

  useEffect(() => {
    refreshStats();
  }, []);

  const downloadPageRange = async (
    label: string,
    startPage: number,
    endPage: number
  ) => {
    setDownloadingBatch(true);
    try {
      for (let p = startPage; p <= endPage; p++) {
        setDownloadProgress(
          `جاري تنزيل ${label}: صفحة ${toArabicIndic(p)} من ${toArabicIndic(endPage)}`
        );
        await fetchMushafPage(p, false);
      }
      setDownloadProgress(`تم تنزيل ${label} بنجاح للعمل دون إنترنت!`);
      refreshStats();
    } catch {
      setDownloadProgress("تعذر تنزيل بعض الصفحات، تأكد من الاتصال بالإنترنت.");
    } finally {
      setDownloadingBatch(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="p-5 sm:p-6 rounded-2xl bg-[#FFFDFF] dark:bg-[#1E1927] border border-[#E8E0F0] dark:border-[#332A3F]">
        <h1 className="font-display text-2xl font-bold text-[#6C49A4] dark:text-[#D4AF61]">
          الإعدادات وإدارة التنزيلات
        </h1>
        <p className="text-sm text-[#6D6277] dark:text-[#A49B8B]">
          تخصيص مظهر المصحف، الخطوط، التفسير الافتراضي، التسميع الذاتي، تثبيت التطبيق، وتصدير المشروع
        </p>
      </div>

      {/* Appearance & Reading */}
      <div className="p-5 sm:p-6 rounded-2xl bg-[#FFFDFF] dark:bg-[#1E1927] border border-[#E8E0F0] dark:border-[#332A3F] space-y-5">
        <h2 className="text-base font-bold text-[#6C49A4] dark:text-[#D4AF61]">
          المظهر وعرض المصحف
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="block text-xs font-medium text-[#6D6277] dark:text-[#A49B8B]">
              الوضع البصري
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onUpdateSettings({ theme: "light" })}
                className={`min-h-[44px] px-4 rounded-xl border text-xs font-medium flex items-center justify-center gap-2 ${
                  settings.theme === "light"
                    ? "bg-[#6C49A4] text-white border-[#6C49A4]"
                    : "border-[#E2D7EB] dark:border-[#3A3046]"
                }`}
              >
                <Sun className="w-4 h-4" />
                <span>الوضع النهاري</span>
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ theme: "dark" })}
                className={`min-h-[44px] px-4 rounded-xl border text-xs font-medium flex items-center justify-center gap-2 ${
                  settings.theme === "dark"
                    ? "bg-[#6C49A4] text-white border-[#6C49A4]"
                    : "border-[#E2D7EB] dark:border-[#3A3046]"
                }`}
              >
                <Moon className="w-4 h-4" />
                <span>الوضع الليلي الأسود</span>
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-[#6D6277] dark:text-[#A49B8B]">
              نوع عرض المصحف الافتراضي
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onUpdateSettings({ mushafViewMode: "page" })}
                className={`min-h-[44px] px-4 rounded-xl border text-xs font-medium ${
                  settings.mushafViewMode === "page"
                    ? "bg-[#6C49A4] text-white border-[#6C49A4]"
                    : "border-[#E2D7EB] dark:border-[#3A3046]"
                }`}
              >
                صفحات المصحف
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ mushafViewMode: "list" })}
                className={`min-h-[44px] px-4 rounded-xl border text-xs font-medium ${
                  settings.mushafViewMode === "list"
                    ? "bg-[#6C49A4] text-white border-[#6C49A4]"
                    : "border-[#E2D7EB] dark:border-[#3A3046]"
                }`}
              >
                عرض الآيات نصيًا
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[#6D6277] dark:text-[#A49B8B]">
              حجم خط الآيات القرآنية
            </span>
            <span className="font-bold tabular-nums">
              {toArabicIndic(settings.fontSize)} px
            </span>
          </div>
          <input
            type="range"
            min={20}
            max={40}
            step={2}
            value={settings.fontSize}
            onChange={(e) =>
              onUpdateSettings({ fontSize: Number(e.target.value) })
            }
            className="w-full accent-[#6C49A4] dark:accent-[#D4AF61]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div className="space-y-2">
            <label className="block text-xs font-medium text-[#6D6277] dark:text-[#A49B8B]">
              التفسير الافتراضي
            </label>
            <select
              value={settings.defaultTafsir}
              onChange={(e) =>
                onUpdateSettings({
                  defaultTafsir: e.target.value as "saadi" | "ibnKathir",
                })
              }
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#F7F4FB] dark:bg-[#15111C] border border-[#E2D7EB] dark:border-[#3A3046] text-sm"
            >
              <option value="saadi">تفسير السعدي</option>
              <option value="ibnKathir">تفسير ابن كثير</option>
            </select>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-[#6D6277] dark:text-[#A49B8B]">
              لغة واجهة التطبيق
            </label>
            <select
              value={settings.language}
              onChange={(e) =>
                onUpdateSettings({
                  language: e.target.value as "ar" | "en",
                })
              }
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#F7F4FB] dark:bg-[#15111C] border border-[#E2D7EB] dark:border-[#3A3046] text-sm"
            >
              <option value="ar">العربية (الأساسية)</option>
              <option value="en">English (Interface)</option>
            </select>
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-sm cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={settings.showTranslation}
            onChange={(e) =>
              onUpdateSettings({ showTranslation: e.target.checked })
            }
            className="accent-[#6C49A4]"
          />
          <span>إظهار ترجمة معاني القرآن بالإنجليزية (Sahih International) أسفل الآيات</span>
        </label>
      </div>

      {/* Offline Downloads Manager */}
      <div className="p-5 sm:p-6 rounded-2xl bg-[#FFFDFF] dark:bg-[#1E1927] border border-[#E8E0F0] dark:border-[#332A3F] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#6C49A4] dark:text-[#D4AF61]">
              إدارة التنزيلات والعمل دون إنترنت
            </h2>
            <p className="text-xs text-[#6D6277] dark:text-[#A49B8B] mt-0.5 tabular-nums">
              المحفوظ محليًا حاليًا: {toArabicIndic(offlineStats.pages)} صفحة مصحف ·{" "}
              {toArabicIndic(offlineStats.surahs)} سورة ·{" "}
              {toArabicIndic(offlineStats.tafsirs)} مادة تفسير
            </p>
          </div>

          <button
            type="button"
            onClick={async () => {
              await clearOfflineCache();
              if (typeof caches !== "undefined") {
                await caches.delete("mushaf-alnoor-audio-v1").catch(() => {});
              }
              refreshStats();
              setDownloadProgress("تم مسح الذاكرة المؤقتة والتنزيلات الصوتية.");
            }}
            className="min-h-[40px] px-3 rounded-xl border border-[#E2D7EB] dark:border-[#3A3046] text-xs font-medium flex items-center gap-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>تفريغ التنزيلات</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={downloadingBatch}
            onClick={() => downloadPageRange("جزء عمّ (الصفحات 582–604)", 582, 604)}
            className="min-h-[44px] px-4 rounded-xl bg-[#6C49A4] text-white text-xs font-medium flex items-center gap-2 hover:bg-[#55377F] disabled:opacity-60"
          >
            <Download className="w-4 h-4" />
            <span>تنزيل جزء عمّ للقراءة دون إنترنت</span>
          </button>

          <button
            type="button"
            disabled={downloadingBatch}
            onClick={() => downloadPageRange("الجزء الأول (الصفحات 1–21)", 1, 21)}
            className="min-h-[44px] px-4 rounded-xl border border-[#E2D7EB] dark:border-[#3A3046] text-xs font-medium flex items-center gap-2 hover:bg-[#F7F4FB] dark:hover:bg-[#2A2235] disabled:opacity-60"
          >
            <Download className="w-4 h-4 text-[#6C49A4] dark:text-[#D4AF61]" />
            <span>تنزيل الجزء الأول (١–٢١)</span>
          </button>
        </div>

        {downloadProgress && (
          <p className="text-xs font-medium text-[#6C49A4] dark:text-[#6CC4A1] flex items-center gap-1.5">
            <Check className="w-4 h-4" />
            <span>{downloadProgress}</span>
          </p>
        )}

        {cachedAudioUrls.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-[#EBE3F1] dark:border-[#332A3F]">
            <p className="text-xs font-bold text-[#6C49A4] dark:text-[#D4AF61] tabular-nums">
              التلاوات الصوتية المحملة دون إنترنت ({toArabicIndic(cachedAudioUrls.length)}):
            </p>
            <div className="max-h-40 overflow-y-auto divide-y divide-[#EBE3F1] dark:divide-[#332A3F] text-xs">
              {cachedAudioUrls.map((url) => (
                <div
                  key={url}
                  className="py-2 flex items-center justify-between gap-2"
                >
                  <span className="truncate text-[#655A70] dark:text-[#B9B0A0]" dir="ltr">
                    {url.split("/").slice(-2).join("/")}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      const cache = await caches.open("mushaf-alnoor-audio-v1");
                      await cache.delete(url);
                      refreshStats();
                    }}
                    className="text-red-600 hover:underline shrink-0"
                  >
                    حذف
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="p-4 rounded-xl bg-[#F7F4FB] dark:bg-[#15111C] border border-[#EAE0CC] dark:border-[#332A3F] text-xs text-[#655A70] dark:text-[#B9B0A0] space-y-1.5 leading-relaxed">
          <p>
            <strong>يعمل دون إنترنت:</strong> صفحات المصحف المحفوظة، السور والآيات المحملة، التفاسير المفتوحة مسبقًا، العلامات المرجعية، والملاحظات الشخصية، والتلاوات الصوتية المحملة من مكتبة القراء.
          </p>
          <p>
            <strong>يتطلب اتصالًا بالإنترنت:</strong> بث التلاوات الجديدة غير المحملة، والبحث النصي الكامل في المصحف لأول مرة.
          </p>
        </div>
      </div>

      {/* App Installation (iPhone & Android) + Project ZIP Export */}
      <div className="p-5 sm:p-6 rounded-2xl bg-[#FFFDFF] dark:bg-[#1E1927] border border-[#E8E0F0] dark:border-[#332A3F] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-base font-bold text-[#6C49A4] dark:text-[#D4AF61]">
              <Smartphone className="w-5 h-5" />
              <span>تثبيت التطبيق على iPhone وAndroid وتصدير الكود (ZIP)</span>
            </div>
            <p className="text-xs text-[#6D6277] dark:text-[#A49B8B]">
              يمكنك تنزيل نسخة من ملفات المشروع للاحتفاظ بها أو مواصلة تطويرها. هذا الإجراء لا ينشئ مستودع GitHub ولا ينشر التطبيق.
            </p>
          </div>
          <PWAInstallButton />
        </div>

        <div className="p-4 rounded-xl bg-[#F7F4FB] dark:bg-[#15111C] border border-[#EAE0CC] dark:border-[#332A3F] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-[#30253D] dark:text-[#F4EEF8]">
                تصدير ملفات المشروع مع مجلدي iOS وAndroid (ZIP)
              </h3>
              <p className="text-xs text-[#6D6277] dark:text-[#A49B8B]">
                يتضمن ملفات المصدر ونسخ مجلدي المنصتين الموجودة في هذا المشروع. يلزم تثبيت الاعتماديات ومراجعة إعدادات المنصة قبل فتحه أو بنائه في Xcode أو Android Studio.
              </p>
            </div>

            <button
              type="button"
              disabled={exportingZip}
              onClick={async () => {
                setExportingZip(true);
                setExportMessage("جاري تجهيز وضغط جميع ملفات المشروع (مع iOS وAndroid)...");
                try {
                  const res = await fetch("/api/export-zip");
                  if (!res.ok) throw new Error("تعذر إنشاء الملف المضغوط");
                  const blob = await res.blob();
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = "mushaf-alnoor-project.zip";
                  document.body.appendChild(a);
                  a.click();
                  a.remove();
                  URL.revokeObjectURL(url);
                  setExportMessage(
                    "تم تنزيل نسخة ملفات المشروع بصيغة ZIP. راجعي الإعدادات والحقوق قبل البناء أو النشر."
                  );
                } catch {
                  setExportMessage(
                    "تعذر تصدير ملف المشروع، يرجى المحاولة مجددًا."
                  );
                } finally {
                  setExportingZip(false);
                }
              }}
              className="min-h-[44px] px-5 rounded-xl bg-[#6C49A4] text-white text-xs font-bold flex items-center gap-2 hover:bg-[#55377F] disabled:opacity-60 whitespace-nowrap"
            >
              <FileArchive className="w-4 h-4" />
              <span>
                {exportingZip ? "جاري التصدير..." : "تحميل المشروع كاملًا (ZIP)"}
              </span>
            </button>
          </div>

          {exportMessage && (
            <p className="text-xs font-medium text-[#6C49A4] dark:text-[#6CC4A1]">
              {exportMessage}
            </p>
          )}

          <div
            dir="ltr"
            className="text-[11px] font-mono bg-[#F0EAF7] dark:bg-[#272033] text-[#584D63] dark:text-[#C8BFA8] p-3 rounded-lg space-y-1 overflow-x-auto"
          >
            <p># Install, type-check, and build the web application</p>
            <p>npm install && npm run lint && npm run build</p>
            <p># Native project preparation (device builds still require platform toolchains)</p>
            <p>npx cap sync && npx cap open ios && npx cap open android</p>
          </div>
        </div>
      </div>

      {/* Sources, Content Accuracy & Privacy Policy */}
      <div className="p-5 sm:p-6 rounded-2xl bg-[#FFFDFF] dark:bg-[#1E1927] border border-[#E8E0F0] dark:border-[#332A3F] space-y-3 text-xs text-[#655A70] dark:text-[#B9B0A0] leading-relaxed">
        <div className="flex items-center gap-2 text-sm font-bold text-[#6C49A4] dark:text-[#D4AF61]">
          <ShieldCheck className="w-5 h-5" />
          <span>توثيق المصادر وسياسة الخصوصية</span>
        </div>
        <p>
          <strong>النص القرآني:</strong> يجلب المشروع بيانات الصفحات والسور من Al Quran Cloud بصيغة quran-uthmani. يعاد تنسيق النص داخل التطبيق ولا يعرض صورة صفحة مطبوعة ثابتة؛ لم يُجرَ تدقيق مستقل لجميع الآيات أو مطابقة مع نسخة ورقية.
        </p>
        <p>
          <strong>التفسير:</strong> يُطلب من مستودع spa5k/tafsir_api. اسم المستودع MIT لا يثبت ترخيص نصوص كل تفسير أو اكتمالها؛ لا يعرض التطبيق تفسيرًا لآية بلا سجل مطابق.
        </p>
        <p>
          <strong>القراء والصوتيات:</strong> قائمة القراء من MP3Quran؛ وتُستخدم روابط تسجيلات من خوادمه، وEveryAyah، وAl Quran Cloud بحسب القارئ. الحقوق تختلف بحسب التسجيل، ولم تُثبت تراخيص كل ملف على حدة.
        </p>
        <p>
          <strong>الخصوصية:</strong> تُحفظ بعض بيانات القراءة محليًا. لا يُنشأ تسجيل مراجعة محلي إلا بعد تفعيل الخيار اختياريًا؛ لكن خدمة التعرف الصوتي التي يوفرها المتصفح أو النظام قد تعالج الصوت خارج الجهاز، ولا يضمن التطبيق أن المعالجة محلية.
        </p>
      </div>
    </div>
  );
}
