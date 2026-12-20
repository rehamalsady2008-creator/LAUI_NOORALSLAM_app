import { useState } from "react";
import { Download, Share, Smartphone, X } from "lucide-react";
import { usePWAInstall } from "../hooks/usePWAInstall";

export default function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="min-h-[42px] px-4 py-2 rounded-xl bg-[#6C49A4] text-white text-xs font-semibold flex items-center gap-2 hover:bg-[#55377F] transition-colors whitespace-nowrap"
      >
        <Download className="w-4 h-4" />
        <span>تثبيت التطبيق على الجهاز</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="min-h-[42px] px-4 py-2 rounded-xl border border-[#6C49A4] text-[#6C49A4] dark:border-[#D4AF61] dark:text-[#D4AF61] text-xs font-semibold flex items-center gap-2 hover:bg-[#6C49A4]/10 transition-colors whitespace-nowrap"
        >
          <Smartphone className="w-4 h-4" />
          <span>تثبيت على iPhone</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-2xl bg-[#FFFDFF] dark:bg-[#1E1927] border border-[#E8E0F0] dark:border-[#332A3F] p-6 space-y-4 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[#6C49A4] dark:text-[#D4AF61]">
                  تثبيت مصحف النور على iPhone وiPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-[#F0EAF7] dark:hover:bg-[#30243D]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="text-sm text-[#584D63] dark:text-[#DFD9CE] space-y-2.5 leading-relaxed list-decimal list-inside">
                <li>
                  اضغط على زر <strong>المشاركة</strong>{" "}
                  <Share className="inline w-4 h-4 text-[#6C49A4] dark:text-[#D4AF61]" />{" "}
                  في شريط متصفح Safari.
                </li>
                <li>
                  اختر <strong>إضافة إلى الشاشة الرئيسية</strong> (Add to Home
                  Screen).
                </li>
                <li>
                  اضغط <strong>إضافة</strong> ليعمل التطبيق بملء الشاشة كتطبيق
                  مستقل.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[44px] rounded-xl bg-[#6C49A4] text-white text-sm font-medium"
              >
                حسناً
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
