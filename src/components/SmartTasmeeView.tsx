import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  HelpCircle,
  History,
  Mic,
  MicOff,
  RotateCcw,
  Volume2,
} from "lucide-react";
import { AppSettings, QuranMeta, RecitationSession } from "../types/quran";
import { fetchFullSurah, SurahFullData } from "../utils/quranApi";
import {
  evaluateQuranicSpeech,
  splitAyahBasmalah,
  toArabicIndic,
} from "../utils/arabic";

interface SmartTasmeeViewProps {
  meta: QuranMeta | null;
  settings: AppSettings;
  initialRange: { surahNumber: number; fromAyah: number; toAyah: number } | null;
  sessions: RecitationSession[];
  onSaveSession: (session: RecitationSession) => void;
  onPlayExampleAyah: (
    surahNumber: number,
    ayahNumber: number,
    globalAyahNumber: number,
    surahName: string
  ) => void;
}

interface SpeechRecLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult:
    | ((e: {
        results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }>;
      }) => void)
    | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export default function SmartTasmeeView({
  meta,
  settings,
  initialRange,
  sessions,
  onSaveSession,
  onPlayExampleAyah,
}: SmartTasmeeViewProps) {
  const [surahNumber, setSurahNumber] = useState(
    initialRange?.surahNumber || 1
  );
  const [fromAyah, setFromAyah] = useState(initialRange?.fromAyah || 1);
  const [toAyah, setToAyah] = useState(initialRange?.toAyah || 7);
  const [surahData, setSurahData] = useState<SurahFullData | null>(null);
  const [loadingSurah, setLoadingSurah] = useState(true);

  const [blindMode, setBlindMode] = useState(true);
  const [strictness, setStrictness] = useState<"lenient" | "medium" | "strict">(
    settings.tasmeeStrictness
  );
  const [silenceSeconds, setSilenceSeconds] = useState(
    settings.tasmeeSilenceSeconds
  );
  const [autoHint, setAutoHint] = useState(settings.tasmeeAutoHint);
  const [saveAudioConsent, setSaveAudioConsent] = useState(false);

  // Active Recitation State
  const [isListening, setIsListening] = useState(false);
  const [recognitionSupported, setRecognitionSupported] = useState(() => {
    if (typeof window === "undefined") return false;
    const browserWindow = window as unknown as {
      SpeechRecognition?: unknown;
      webkitSpeechRecognition?: unknown;
    };
    return Boolean(browserWindow.SpeechRecognition || browserWindow.webkitSpeechRecognition);
  });
  const [currentAyahIdx, setCurrentAyahIdx] = useState(0);
  const [matchedWordCount, setMatchedWordCount] = useState(0);
  const [errorState, setErrorState] = useState<{
    wordIndex: number;
    spokenWord: string;
    expectedWord: string;
    feedback: string;
  } | null>(null);
  const [revealedHintCount, setRevealedHintCount] = useState(0);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [statusMessage, setStatusMessage] = useState(
    "اختر السورة والآيات ثم اضغط «ابدأ التسميع» للقراءة بصوتك."
  );
  const [micLevel, setMicLevel] = useState(0);
  const [showHistory, setShowHistory] = useState(false);

  // Session accumulation
  const [masteredAyahs, setMasteredAyahs] = useState<number[]>([]);
  const [reviewAyahs, setReviewAyahs] = useState<number[]>([]);
  const [mistakeWordsLog, setMistakeWordsLog] = useState<
    Array<{ ayah: number; expected: string; spoken: string }>
  >([]);
  const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recognitionRef = useRef<SpeechRecLike | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const silenceTimerRef = useRef<number | null>(null);
  const lastActivityRef = useRef<number>(Date.now());
  const speechResultOffsetRef = useRef<number>(0);
  const lastSpeechResultCountRef = useRef<number>(0);
  const isListeningRef = useRef<boolean>(false);

  useEffect(() => {
    if (initialRange) {
      setSurahNumber(initialRange.surahNumber);
      setFromAyah(initialRange.fromAyah);
      setToAyah(initialRange.toAyah);
    }
  }, [initialRange]);

  useEffect(() => {
    let cancelled = false;
    setLoadingSurah(true);
    fetchFullSurah(surahNumber, false)
      .then((data) => {
        if (!cancelled) {
          setSurahData(data);
          setFromAyah((prev) =>
            Math.min(Math.max(1, prev), data.numberOfAyahs)
          );
          setToAyah((prev) =>
            initialRange && initialRange.surahNumber === surahNumber
              ? Math.min(initialRange.toAyah, data.numberOfAyahs)
              : Math.min(data.numberOfAyahs, Math.max(prev, 7))
          );
          resetSessionProgress();
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingSurah(false);
      });
    return () => {
      cancelled = true;
    };
  }, [surahNumber]);

  const targetAyahs = useMemo(() => {
    if (!surahData?.ayahs) return [];
    const start = Math.max(1, Math.min(fromAyah, toAyah));
    const end = Math.min(surahData.numberOfAyahs, Math.max(fromAyah, toAyah));
    return surahData.ayahs.filter(
      (a) => a.numberInSurah >= start && a.numberInSurah <= end
    );
  }, [surahData, fromAyah, toAyah]);

  const activeAyah = targetAyahs[currentAyahIdx] || null;

  const activeAyahWords = useMemo(() => {
    if (!activeAyah) return [];
    const { cleanAyahText } = splitAyahBasmalah(
      activeAyah.text,
      surahNumber,
      activeAyah.numberInSurah
    );
    return cleanAyahText.split(/\s+/).filter(Boolean);
  }, [activeAyah, surahNumber]);

  // Keep latest state accessible to SpeechRecognition callbacks
  const stateRef = useRef({
    activeAyah,
    activeAyahWords,
    currentAyahIdx,
    targetAyahs,
    strictness,
    masteredAyahs,
    reviewAyahs,
    mistakeWordsLog,
    surahData,
  });

  stateRef.current = {
    activeAyah,
    activeAyahWords,
    currentAyahIdx,
    targetAyahs,
    strictness,
    masteredAyahs,
    reviewAyahs,
    mistakeWordsLog,
    surahData,
  };

  function resetSessionProgress() {
    setCurrentAyahIdx(0);
    setMatchedWordCount(0);
    setErrorState(null);
    setRevealedHintCount(0);
    setLiveTranscript("");
    setMasteredAyahs([]);
    setReviewAyahs([]);
    setMistakeWordsLog([]);
    setRecordedAudioUrl(null);
    speechResultOffsetRef.current = 0;
    lastSpeechResultCountRef.current = 0;
  }

  useEffect(() => {
    return () => {
      stopAllAudioCapture();
    };
  }, []);

  // Auto-hint timer during silence
  useEffect(() => {
    if (!isListening || errorState) return;
    if (silenceTimerRef.current) window.clearInterval(silenceTimerRef.current);

    silenceTimerRef.current = window.setInterval(() => {
      const elapsedSec = (Date.now() - lastActivityRef.current) / 1000;
      if (elapsedSec >= silenceSeconds) {
        if (
          autoHint &&
          matchedWordCount + revealedHintCount < activeAyahWords.length
        ) {
          setRevealedHintCount((c) => c + 1);
          setStatusMessage(
            "تلميح تلقائي: ظهرت الكلمة التالية لمساعدتك على مواصلة التلاوة."
          );
        } else {
          setStatusMessage(
            "بانتظار قراءتك — يمكنك المتابعة أو طلب تلميح الكلمة التالية."
          );
        }
        lastActivityRef.current = Date.now();
      }
    }, 800);

    return () => {
      if (silenceTimerRef.current) window.clearInterval(silenceTimerRef.current);
    };
  }, [
    isListening,
    errorState,
    silenceSeconds,
    autoHint,
    matchedWordCount,
    revealedHintCount,
    activeAyahWords.length,
  ]);

  function finalizeRecordingUrl(): Promise<string | undefined> {
    if (!saveAudioConsent || audioChunksRef.current.length === 0) {
      return Promise.resolve(undefined);
    }
    const blob = new Blob(audioChunksRef.current, {
      type: mediaRecorderRef.current?.mimeType || "audio/webm",
    });
    return new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = String(reader.result || "");
        setRecordedAudioUrl(result);
        resolve(result);
      };
      reader.readAsDataURL(blob);
    });
  }

  function stopAllAudioCapture() {
    isListeningRef.current = false;
    if (silenceTimerRef.current) {
      window.clearInterval(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // Ignore
      }
      recognitionRef.current = null;
    }
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore
      }
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setMicLevel(0);
    setIsListening(false);
  }

  async function finishAndSaveSession(
    mastered: number[],
    review: number[],
    mistakes: Array<{ ayah: number; expected: string; spoken: string }>
  ) {
    const sData = stateRef.current.surahData;
    const tAyahs = stateRef.current.targetAyahs;
    if (!sData) return;

    const savedUrl = await finalizeRecordingUrl();
    const total = Math.max(1, tAyahs.length);
    const cleanMastered = Array.from(new Set(mastered));
    const cleanReview = Array.from(new Set(review));
    const accuracy = Math.max(
      0,
      Math.min(100, Math.round((cleanMastered.length / total) * 100))
    );

    const session: RecitationSession = {
      id: `tasmee_${Date.now()}`,
      surahNumber: sData.number,
      surahName: sData.name,
      fromAyah,
      toAyah,
      blindMode,
      accuracy,
      mistakesCount: mistakes.length,
      mistakeWords: mistakes,
      masteredAyahs: cleanMastered,
      reviewAyahs: cleanReview,
      audioDataUrl: saveAudioConsent ? savedUrl : undefined,
      createdAt: Date.now(),
    };
    onSaveSession(session);
    setStatusMessage(
      `تم حفظ الجلسة · الآيات التي طابقت آليًا: ${toArabicIndic(accuracy)}٪ (تقدير غير مؤكد)`
    );
  }

  function handleSpeechEvaluation(
    transcript: string,
    isFinal: boolean,
    latestResultIndex: number
  ) {
    const {
      activeAyah: curAyah,
      activeAyahWords: expWords,
      currentAyahIdx: curIdx,
      targetAyahs: tAyahs,
      strictness: curStrictness,
      masteredAyahs: curMastered,
      reviewAyahs: curReview,
      mistakeWordsLog: curMistakes,
    } = stateRef.current;

    if (!curAyah || expWords.length === 0) return;

    const evaluation = evaluateQuranicSpeech(
      expWords,
      transcript,
      curStrictness,
      isFinal
    );

    if (evaluation.hasError && evaluation.errorWordIndex >= 0) {
      // Browser speech recognition is fallible: surface a review hint, never block recitation.
      const mistake = {
        ayah: curAyah.numberInSurah,
        expected: evaluation.expectedWord,
        spoken: evaluation.spokenWord,
      };
      const alreadyLogged = curMistakes.some(
        (item) =>
          item.ayah === mistake.ayah &&
          item.expected === mistake.expected &&
          item.spoken === mistake.spoken
      );
      if (!alreadyLogged) {
        setMistakeWordsLog([...curMistakes, mistake]);
      }
      setMatchedWordCount(Math.max(0, evaluation.errorWordIndex));
      setErrorState({
        wordIndex: evaluation.errorWordIndex,
        spokenWord: evaluation.spokenWord,
        expectedWord: evaluation.expectedWord,
        feedback: evaluation.feedbackArabic,
      });
      setStatusMessage(
        "لم يؤكد التعرف الآلي هذه الكلمة. هذا تقدير غير موثوق ولا يوقف تلاوتك؛ راجعها بنفسك إن رغبت."
      );
      return;
    }

    setMatchedWordCount((prev) => Math.max(prev, evaluation.matchedCount));
    if (evaluation.matchedCount > 0) {
      setRevealedHintCount(0);
    }

    if (evaluation.completedAyah) {
      setErrorState(null);
      setMatchedWordCount(expWords.length);
      const nextMastered = curMastered.includes(curAyah.numberInSurah)
        ? curMastered
        : [...curMastered, curAyah.numberInSurah];
      setMasteredAyahs(nextMastered);

      speechResultOffsetRef.current = latestResultIndex;

      if (curIdx + 1 < tAyahs.length) {
        setStatusMessage(
          `اكتملت المطابقة الآلية التقديرية للآية ${toArabicIndic(
            curAyah.numberInSurah
          )}، أكمل الآية التالية.`
        );
        setTimeout(() => {
          setCurrentAyahIdx(curIdx + 1);
          setMatchedWordCount(0);
          setRevealedHintCount(0);
          setLiveTranscript("");
        }, 650);
      } else {
        stopAllAudioCapture();
        finishAndSaveSession(nextMastered, curReview, curMistakes);
      }
    } else if (evaluation.matchedCount > 0) {
      setStatusMessage("ظهرت مطابقة آلية تقديرية حتى هنا؛ واصل القراءة...");
    }
  }

  function continueWithoutAutomaticJudgment() {
    const current = stateRef.current;
    const ayah = current.targetAyahs[current.currentAyahIdx];
    if (!ayah) return;

    const nextReview = current.reviewAyahs.includes(ayah.numberInSurah)
      ? current.reviewAyahs
      : [...current.reviewAyahs, ayah.numberInSurah];
    const nextIndex = current.currentAyahIdx + 1;
    setReviewAyahs(nextReview);
    setErrorState(null);
    setMatchedWordCount(0);
    setRevealedHintCount(0);
    setLiveTranscript("");
    speechResultOffsetRef.current = lastSpeechResultCountRef.current;

    if (nextIndex < current.targetAyahs.length) {
      setCurrentAyahIdx(nextIndex);
      setStatusMessage(
        "تجاوزنا المطابقة الآلية لهذه الآية بناءً على اختيارك؛ لم يصدر حكم على صحة التلاوة. تابع الآية التالية."
      );
      return;
    }

    stopAllAudioCapture();
    setStatusMessage(
      "انتهى المقطع. الآيات التي تعذر تقييمها آليًا أُدرجت للمراجعة الذاتية."
    );
    void finishAndSaveSession(
      current.masteredAyahs,
      nextReview,
      current.mistakeWordsLog
    );
  }

  const startRecitation = async () => {
    if (!activeAyah) return;
    setErrorState(null);
    setMatchedWordCount(0);
    setRevealedHintCount(0);
    speechResultOffsetRef.current = 0;
    lastSpeechResultCountRef.current = 0;
    setLiveTranscript("");
    setStatusMessage("جاري تفعيل الميكروفون... تفضل بالتلاوة الآن.");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      audioChunksRef.current = [];
      lastActivityRef.current = Date.now();
      isListeningRef.current = true;

      // Waveform level meter
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        const audioCtx = new AudioCtx();
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const dataArr = new Uint8Array(analyser.frequencyBinCount);
        const updateMeter = () => {
          analyser.getByteFrequencyData(dataArr);
          const avg =
            dataArr.reduce((acc, v) => acc + v, 0) / dataArr.length;
          setMicLevel(Math.min(100, Math.round((avg / 128) * 100)));
          if (avg > 14) {
            lastActivityRef.current = Date.now();
          }
          if (isListeningRef.current) {
            animFrameRef.current = requestAnimationFrame(updateMeter);
          }
        };
        updateMeter();
      }

      // Optional local recording for user self-review (saved only if user opted in)
      if (saveAudioConsent && typeof MediaRecorder !== "undefined") {
        const recorder = new MediaRecorder(stream);
        mediaRecorderRef.current = recorder;
        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
        };
        recorder.start(500);
      }

      // Native browser Arabic SpeechRecognition (ar-SA) paired with deterministic Quran word verifier
      const SpeechRecCtor =
        (window as unknown as { SpeechRecognition?: new () => SpeechRecLike })
          .SpeechRecognition ||
        (
          window as unknown as {
            webkitSpeechRecognition?: new () => SpeechRecLike;
          }
        ).webkitSpeechRecognition;

      if (SpeechRecCtor) {
        setRecognitionSupported(true);
        const startRecognitionLoop = () => {
          if (!isListeningRef.current) return;
          const rec = new SpeechRecCtor();
          rec.lang = "ar-SA";
          rec.continuous = true;
          rec.interimResults = true;
          speechResultOffsetRef.current = 0;

          rec.onresult = (event) => {
            lastActivityRef.current = Date.now();
            lastSpeechResultCountRef.current = event.results.length;
            const startIdx = speechResultOffsetRef.current;
            let combined = "";
            let latestIsFinal = false;

            for (let i = startIdx; i < event.results.length; i++) {
              combined += " " + event.results[i][0].transcript;
              latestIsFinal = event.results[i].isFinal;
            }
            const cleaned = combined.trim();
            if (!cleaned) return;

            setLiveTranscript(cleaned);
            handleSpeechEvaluation(
              cleaned,
              latestIsFinal,
              event.results.length
            );
          };

          rec.onerror = (ev) => {
            if (ev?.error === "not-allowed" || ev?.error === "service-not-allowed") {
              setStatusMessage(
                "يرجى السماح بصلاحية الميكروفون والتعرف الصوتي في المتصفح."
              );
              stopAllAudioCapture();
            }
          };

          rec.onend = () => {
            // Restart recognition seamlessly while session is still active
            if (isListeningRef.current) {
              try {
                startRecognitionLoop();
              } catch {
                // Ignore restart errors
              }
            }
          };

          rec.start();
          recognitionRef.current = rec;
        };

        startRecognitionLoop();
      } else {
        setRecognitionSupported(false);
        setStatusMessage(
          "الميكروفون نشط للتسجيل الذاتي. متصفحك لا يدعم التعرف التلقائي الفوري؛ يمكنك تسجيل تلاوتك والاستماع لها ومقارنتها بتلاوة القارئ أو إظهار الكلمات تباعًا."
        );
      }

      setIsListening(true);
    } catch {
      stopAllAudioCapture();
      setStatusMessage(
        "تعذر الوصول إلى الميكروفون. يرجى السماح بصلاحية الميكروفون من المتصفح."
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Configuration Panel */}
      <div className="p-5 rounded-2xl bg-[#FFFDFF] dark:bg-[#1E1927] border border-[#E8E0F0] dark:border-[#332A3F] space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#6C49A4] dark:text-[#D4AF61]">
              التسميع الذاتي ومطابقة الكلمات
            </h1>
            <p className="text-sm text-[#6D6277] dark:text-[#A49B8B]">
              قد يعرض المتصفح مطابقة تقريبية للكلمات؛ لا تُعدّ تصحيحًا للتلاوة أو التجويد، ولن توقفك نتيجة آلية غير مؤكدة.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setBlindMode((b) => !b)}
              className={`min-h-[42px] px-4 rounded-xl border text-xs font-medium flex items-center gap-2 transition-colors whitespace-nowrap ${
                blindMode
                  ? "bg-[#6C49A4] text-white border-[#6C49A4]"
                  : "bg-[#F7F4FB] dark:bg-[#15111C] border-[#E2D7EB] dark:border-[#3A3046]"
              }`}
            >
              {blindMode ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
              <span>
                {blindMode ? "وضع المصحف الفارغ (مفعل)" : "وضع إظهار النص"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowHistory((s) => !s)}
              className="min-h-[42px] px-3.5 rounded-xl border border-[#E2D7EB] dark:border-[#3A3046] text-xs font-medium flex items-center gap-1.5 hover:bg-[#F7F4FB] dark:hover:bg-[#2A2235] whitespace-nowrap"
            >
              <History className="w-4 h-4" />
              <span>سجل الجلسات ({toArabicIndic(sessions.length)})</span>
            </button>
          </div>
        </div>

        {/* Surah & Range Selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#6D6277] dark:text-[#A49B8B] mb-1">
              السورة
            </label>
            <select
              value={surahNumber}
              onChange={(e) => {
                stopAllAudioCapture();
                setSurahNumber(Number(e.target.value));
              }}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F7F4FB] dark:bg-[#15111C] border border-[#E2D7EB] dark:border-[#3A3046] text-sm"
            >
              {(meta?.surahs?.references || []).map((s) => (
                <option key={s.number} value={s.number}>
                  {toArabicIndic(s.number)}. {s.name} (
                  {toArabicIndic(s.numberOfAyahs)} آية)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#6D6277] dark:text-[#A49B8B] mb-1">
              من الآية
            </label>
            <input
              type="number"
              min={1}
              max={surahData?.numberOfAyahs || 286}
              value={fromAyah}
              onChange={(e) => {
                setFromAyah(Number(e.target.value));
                resetSessionProgress();
              }}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F7F4FB] dark:bg-[#15111C] border border-[#E2D7EB] dark:border-[#3A3046] text-sm tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#6D6277] dark:text-[#A49B8B] mb-1">
              إلى الآية
            </label>
            <input
              type="number"
              min={1}
              max={surahData?.numberOfAyahs || 286}
              value={toAyah}
              onChange={(e) => {
                setToAyah(Number(e.target.value));
                resetSessionProgress();
              }}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F7F4FB] dark:bg-[#15111C] border border-[#E2D7EB] dark:border-[#3A3046] text-sm tabular-nums"
            />
          </div>
        </div>

        {/* Correction Settings Strip */}
        <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-[#EBE3F1] dark:border-[#332A3F] text-xs">
          <div className="flex items-center gap-2">
            <span className="text-[#6D6277] dark:text-[#A49B8B]">
              إعداد المطابقة:
            </span>
            {[
              { id: "lenient", label: "متساهل" },
              { id: "medium", label: "متوسط" },
              { id: "strict", label: "صارم" },
            ].map((lvl) => (
              <button
                key={lvl.id}
                type="button"
                onClick={() =>
                  setStrictness(lvl.id as "lenient" | "medium" | "strict")
                }
                className={`px-2.5 py-1.5 rounded-lg border transition-colors ${
                  strictness === lvl.id
                    ? "bg-[#6C49A4] text-white border-[#6C49A4]"
                    : "border-[#E2D7EB] dark:border-[#3A3046]"
                }`}
              >
                {lvl.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[#6D6277] dark:text-[#A49B8B]">
              مهلة التلميح:
            </span>
            {[3, 5, 8].map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => setSilenceSeconds(sec)}
                className={`px-2.5 py-1.5 rounded-lg border tabular-nums ${
                  silenceSeconds === sec
                    ? "bg-[#B58B3B] text-white border-[#B58B3B]"
                    : "border-[#E2D7EB] dark:border-[#3A3046]"
                }`}
              >
                {toArabicIndic(sec)} ث
              </button>
            ))}
          </div>

          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={autoHint}
              onChange={(e) => setAutoHint(e.target.checked)}
              className="accent-[#6C49A4]"
            />
            <span>تلميح تلقائي عند النسيان</span>
          </label>

          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={saveAudioConsent}
              onChange={(e) => setSaveAudioConsent(e.target.checked)}
              className="accent-[#6C49A4]"
            />
            <span>أوافق على حفظ تسجيل صوتي محليًا لهذه الجلسة (اختياري)</span>
          </label>
        </div>
        <p className="text-xs leading-relaxed text-[#6D6277] dark:text-[#A49B8B]">
          عند تشغيل التعرف الصوتي، قد يعالج المتصفح أو نظام التشغيل الصوت عبر خدمة خارج الجهاز؛ تختلف الممارسة حسب الجهاز والإعدادات. إيقاف حفظ التسجيل يمنع إنشاء نسخة مراجعة محلية، لكنه لا يضمن أن خدمة التعرف نفسها تعمل محليًا.
        </p>
        {!recognitionSupported && (
          <p role="status" className="rounded-xl border border-amber-300/70 bg-amber-50/70 p-3 text-xs leading-relaxed text-amber-900 dark:border-amber-900 dark:bg-amber-950/20 dark:text-amber-200">
            لا يدعم هذا المتصفح حاليًا التفريغ الصوتي الفوري المستخدم للمطابقة. يمكنك استخدام التسميع اليدوي، لكن لا يوجد في التطبيق اتصال بنموذج متخصص للتعرف على التلاوة القرآنية.
          </p>
        )}
      </div>

      {/* Interactive Blank/Followed Mushaf Recitation Stage */}
      <div className="rounded-3xl bg-[#FFFDF7] dark:bg-[#1A1523] border-2 border-[#D8C59B] dark:border-[#342E21] p-5 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EBE3F1] dark:border-[#332A3F]">
          <div>
            <h2 className="font-display text-xl font-bold text-[#6C49A4] dark:text-[#D4AF61]">
              {surahData?.name || "..."} · الآية{" "}
              {activeAyah ? toArabicIndic(activeAyah.numberInSurah) : "—"} من{" "}
              {toArabicIndic(toAyah)}
            </h2>
            <p className="text-xs text-[#6D6277] dark:text-[#A49B8B] tabular-nums">
              آيات طابقت آليًا (تقدير غير مؤكد): {toArabicIndic(masteredAyahs.length)} /{" "}
              {toArabicIndic(targetAyahs.length)}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {activeAyah && (
              <button
                type="button"
                onClick={() =>
                  onPlayExampleAyah(
                    surahNumber,
                    activeAyah.numberInSurah,
                    activeAyah.number,
                    surahData?.name || ""
                  )
                }
                className="min-h-[40px] px-3 rounded-xl border border-[#E2D7EB] dark:border-[#3A3046] text-xs font-medium flex items-center gap-1.5 hover:bg-[#F7F4FB] dark:hover:bg-[#2A2235]"
              >
                <Volume2 className="w-4 h-4 text-[#6C49A4] dark:text-[#D4AF61]" />
                <span>استمع للآية بصوت القارئ</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                stopAllAudioCapture();
                resetSessionProgress();
                setStatusMessage("تمت إعادة تعيين التسميع.");
              }}
              className="min-h-[40px] px-3 rounded-xl border border-[#E2D7EB] dark:border-[#3A3046] text-xs font-medium flex items-center gap-1.5 hover:bg-[#F7F4FB] dark:hover:bg-[#2A2235]"
            >
              <RotateCcw className="w-4 h-4" />
              <span>إعادة</span>
            </button>
          </div>
        </div>

        {/* Mushaf Page Surface (Blank / Revealed Word-by-Word) */}
        {loadingSurah ? (
          <div className="h-44 rounded-2xl bg-[#F7F4FB] dark:bg-[#272033] animate-pulse" />
        ) : (
          <div className="space-y-6">
            {/* Previously completed ayahs in this session */}
            {currentAyahIdx > 0 && (
              <div className="p-4 rounded-2xl bg-[#F7F4FB]/80 dark:bg-[#272033]/70 border border-[#EAE0CC] dark:border-[#332A3F] font-quran text-xl leading-[2.1] text-[#6C49A4] dark:text-[#84D2B3]">
                {targetAyahs.slice(0, currentAyahIdx).map((a) => {
                  const { cleanAyahText } = splitAyahBasmalah(
                    a.text,
                    surahNumber,
                    a.numberInSurah
                  );
                  return (
                    <span key={a.number}>
                      {cleanAyahText}{" "}
                      <span className="text-[#B58B3B] dark:text-[#D4AF61]">
                        ﴿{toArabicIndic(a.numberInSurah)}﴾
                      </span>{" "}
                    </span>
                  );
                })}
              </div>
            )}

            {/* Current Target Ayah Word-by-Word */}
            {activeAyah && (
              <div className="p-6 rounded-2xl bg-[#F7F4FB] dark:bg-[#15111C] border border-[#DFCFAF] dark:border-[#2C3530] min-h-[160px] flex flex-col justify-center">
                <div
                  className="font-quran text-2xl sm:text-3xl leading-[2.4] flex flex-wrap gap-x-2.5 gap-y-2 justify-center"
                  dir="rtl"
                >
                  {activeAyahWords.map((word, idx) => {
                    const isMatched = idx < matchedWordCount;
                    const isErrorWord = errorState?.wordIndex === idx;
                    const isHintRevealed =
                      idx >= matchedWordCount &&
                      idx < matchedWordCount + revealedHintCount;

                    const isVisible =
                      !blindMode || isMatched || isErrorWord || isHintRevealed;

                    return (
                      <span
                        key={idx}
                        className={`px-2 py-0.5 rounded-xl transition-all ${
                          isErrorWord
                            ? "bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 ring-2 ring-amber-500/60"
                            : isMatched
                            ? "text-[#6C49A4] dark:text-[#6CC4A1] bg-[#6C49A4]/10 dark:bg-[#6CC4A1]/10"
                            : isHintRevealed
                            ? "text-[#9E762A] dark:text-[#D4AF61] bg-[#B58B3B]/15"
                            : isVisible
                            ? "text-[#30253D] dark:text-[#F4EEF8]"
                            : "bg-[#EAE0CC]/70 dark:bg-[#30243D] text-transparent select-none min-w-[3.2rem]"
                        }`}
                      >
                        {isVisible ? word : "ــــــــ"}
                      </span>
                    );
                  })}
                  <span className="text-[#B58B3B] dark:text-[#D4AF61] text-xl self-center">
                    ﴿{toArabicIndic(activeAyah.numberInSurah)}﴾
                  </span>
                </div>
              </div>
            )}

            {/* Upcoming Ayahs Preview Slots in Range */}
            {currentAyahIdx + 1 < targetAyahs.length && (
              <div className="p-4 rounded-2xl bg-[#F7F4FB]/50 dark:bg-[#251E2F]/50 border border-dashed border-[#DFCFAF] dark:border-[#29322D] text-center space-y-2">
                <p className="text-xs text-[#6D6277] dark:text-[#A49B8B]">
                  الآيات القادمة في هذا المقطع (
                  {toArabicIndic(targetAyahs.length - currentAyahIdx - 1)} آيات
                  متبقية):
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  {targetAyahs
                    .slice(currentAyahIdx + 1, currentAyahIdx + 7)
                    .map((a) => (
                      <span
                        key={a.number}
                        className="text-xs font-quran px-2.5 py-1 rounded-lg bg-[#F0EAF7] dark:bg-[#2A2235] text-[#887A94] dark:text-[#A49B8B]"
                      >
                        {blindMode
                          ? `آية ${toArabicIndic(a.numberInSurah)}`
                          : a.text}
                      </span>
                    ))}
                </div>
              </div>
            )}

            {/* Error Alert Banner (Explicit Icon + Label) */}
            {errorState && (
              <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/20 border border-amber-300 dark:border-amber-900 space-y-2">
                <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-bold text-sm">
                  <HelpCircle className="w-5 h-5 shrink-0" />
                  <span>
                    موضع لم يؤكده التعرف الآلي: «{errorState.expectedWord}»
                  </span>
                </div>
                <p className="text-sm text-[#4B4438] dark:text-[#E5DCCB]">
                  قد يكون هذا اختلافًا في التعرف الصوتي، وليس خطأً في تلاوتك. استمر في القراءة أو راجع الموضع بنفسك؛ لا يصدر التطبيق حكمًا دينيًا أو تقييمًا للتجويد.
                  {errorState.spokenWord
                    ? ` (النص الذي التقطه المتصفح: «${errorState.spokenWord}»)`
                    : ""}
                </p>
                <button
                  type="button"
                  onClick={continueWithoutAutomaticJudgment}
                  className="min-h-[40px] px-3 rounded-lg border border-amber-400 dark:border-amber-800 text-xs font-semibold text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-950/40"
                >
                  تجاوز المطابقة لهذه الآية والمتابعة يدويًا
                </button>
              </div>
            )}

            {/* Status & Live Transcript */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#F5EFE2] dark:bg-[#272033] text-xs">
              <div className="flex items-center gap-2">
                {errorState ? (
                  <HelpCircle className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-[#6C49A4] dark:text-[#6CC4A1] shrink-0" />
                )}
                <span className="font-medium">{statusMessage}</span>
              </div>
              {liveTranscript && (
                <span className="text-[#6D6277] dark:text-[#A49B8B] truncate max-w-md">
                  المسموع: «{liveTranscript}»
                </span>
              )}
            </div>

            {/* Mic Level Visualizer + Primary Controls */}
            <div className="flex flex-col items-center gap-4 pt-2">
              {isListening && (
                <div className="w-full max-w-md space-y-1">
                  <div className="h-2 rounded-full bg-[#EAE0CC] dark:bg-[#332A3F] overflow-hidden">
                    <div
                      className="h-full bg-[#6C49A4] dark:bg-[#D4AF61] transition-all duration-100"
                      style={{ width: `${Math.max(8, micLevel)}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-3">
                {!isListening ? (
                  <button
                    type="button"
                    onClick={startRecitation}
                    className="min-h-[48px] px-7 py-3 rounded-2xl bg-[#6C49A4] text-white font-bold text-sm flex items-center gap-2 hover:bg-[#55377F] shadow-sm transition-colors"
                  >
                    <Mic className="w-5 h-5" />
                    <span>
                      {errorState ? "ابدأ من أول الآية" : "ابدأ التسميع"}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      stopAllAudioCapture();
                      finalizeRecordingUrl();
                    }}
                    className="min-h-[48px] px-6 py-3 rounded-2xl border border-red-300 dark:border-red-900 text-red-700 dark:text-red-300 font-bold text-sm flex items-center gap-2 hover:bg-red-50 dark:hover:bg-red-950/30"
                  >
                    <MicOff className="w-4 h-4" />
                    <span>إيقاف التسميع مؤقتًا</span>
                  </button>
                )}

                {isListening && (
                  <button
                    type="button"
                    onClick={continueWithoutAutomaticJudgment}
                    className="min-h-[48px] px-4 py-3 rounded-2xl border border-[#E2D7EB] dark:border-[#3A3046] text-sm font-medium hover:bg-[#F7F4FB] dark:hover:bg-[#2A2235]"
                  >
                    تجاوز المطابقة والمتابعة يدويًا
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    if (
                      matchedWordCount + revealedHintCount <
                      activeAyahWords.length
                    ) {
                      setRevealedHintCount((c) => c + 1);
                    }
                  }}
                  className="min-h-[48px] px-4 py-3 rounded-2xl border border-[#E2D7EB] dark:border-[#3A3046] text-sm font-medium flex items-center gap-1.5 hover:bg-[#F7F4FB] dark:hover:bg-[#2A2235]"
                >
                  <HelpCircle className="w-4 h-4 text-[#B58B3B]" />
                  <span>تلميح الكلمة التالية</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Sessions History Panel */}
      {showHistory && (
        <div className="p-5 rounded-2xl bg-[#FFFDFF] dark:bg-[#1E1927] border border-[#E8E0F0] dark:border-[#332A3F] space-y-4">
          <h3 className="text-base font-bold text-[#6C49A4] dark:text-[#D4AF61]">
            سجل جلسات التسميع والآيات التي تحتاج مراجعة
          </h3>
          {sessions.length === 0 ? (
            <p className="text-sm text-[#6D6277] dark:text-[#A49B8B]">
              لم تُسجل جلسات تسميع بعد. أكمل تسميع مقطع ليتم حفظه هنا.
            </p>
          ) : (
            <div className="divide-y divide-[#EBE3F1] dark:divide-[#332A3F]">
              {sessions.map((s) => (
                <div
                  key={s.id}
                  className="py-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <p className="font-bold text-sm">
                      {s.surahName} (الآيات {toArabicIndic(s.fromAyah)} –{" "}
                      {toArabicIndic(s.toAyah)})
                    </p>
                    <p className="text-xs text-[#6D6277] dark:text-[#A49B8B] tabular-nums">
                      مطابقة آلية غير مؤكدة: {toArabicIndic(s.accuracy)}٪ · آيات تجاوزت المطابقة:{" "}
                      {toArabicIndic(s.reviewAyahs.length)} ·{" "}
                      {s.blindMode ? "مصحف فارغ" : "مع النص"}
                    </p>
                    {s.reviewAyahs.length > 0 && (
                      <p className="text-xs text-amber-700 dark:text-amber-400">
                        آيات تحتاج مراجعة:{" "}
                        {s.reviewAyahs.map((n) => toArabicIndic(n)).join("، ")}
                      </p>
                    )}
                  </div>

                  {s.audioDataUrl && (
                    <audio
                      controls
                      src={s.audioDataUrl}
                      className="h-9 max-w-[230px]"
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
