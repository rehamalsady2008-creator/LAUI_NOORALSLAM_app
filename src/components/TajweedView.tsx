import { useState } from "react";
import { CheckCircle2, Mic, Volume2, XCircle } from "lucide-react";
import { TAJWEED_LESSONS } from "../data/tajweedData";

interface TajweedViewProps {
  onPlayExampleAyah: (
    surahNumber: number,
    ayahNumber: number,
    title: string
  ) => void;
  onPracticeInTasmee: (surahNumber: number, ayahNumber: number) => void;
}

export default function TajweedView({
  onPlayExampleAyah,
  onPracticeInTasmee,
}: TajweedViewProps) {
  const [selectedId, setSelectedId] = useState(TAJWEED_LESSONS[0].id);
  const [levelFilter, setLevelFilter] = useState<string>("الكل");
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>(
    {}
  );

  const filteredLessons = TAJWEED_LESSONS.filter(
    (l) => levelFilter === "الكل" || l.level === levelFilter
  );

  const activeLesson =
    TAJWEED_LESSONS.find((l) => l.id === selectedId) || TAJWEED_LESSONS[0];

  const userAnswer = selectedAnswers[activeLesson.id];
  const isAnswered = userAnswer !== undefined;

  return (
    <div className="space-y-6">
      <div className="p-5 rounded-2xl bg-[#FFFDFF] dark:bg-[#1E1927] border border-[#E8E0F0] dark:border-[#332A3F] flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#6C49A4] dark:text-[#D4AF61]">
            قسم التجويد وتعليم القرآن الكريم
          </h1>
          <p className="text-sm text-[#6D6277] dark:text-[#A49B8B]">
            دروس منهجية لأحكام التجويد مع أمثلة صوتية قرآنية وتدريبات عملية للمبتدئين والمتقدمين
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F0EAF7] dark:bg-[#30243D]">
          {["الكل", "مبتدئ", "متوسط", "متقدم"].map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setLevelFilter(lvl)}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                levelFilter === lvl
                  ? "bg-[#FFFDFF] dark:bg-[#1E1927] text-[#6C49A4] dark:text-[#D4AF61] shadow-xs"
                  : "text-[#6D6277] dark:text-[#A49B8B]"
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Curriculum Sidebar */}
        <div className="lg:col-span-4 rounded-2xl bg-[#FFFDFF] dark:bg-[#1E1927] border border-[#E8E0F0] dark:border-[#332A3F] divide-y divide-[#EBE3F1] dark:divide-[#332A3F] overflow-hidden">
          {filteredLessons.map((lesson, idx) => (
            <button
              key={lesson.id}
              type="button"
              onClick={() => setSelectedId(lesson.id)}
              className={`w-full p-4 text-right transition-colors flex items-center justify-between gap-3 ${
                activeLesson.id === lesson.id
                  ? "bg-[#6C49A4]/10 dark:bg-[#D4AF61]/15"
                  : "hover:bg-[#F7F4FB] dark:hover:bg-[#2A2235]"
              }`}
            >
              <div>
                <p className="text-sm font-bold text-[#6C49A4] dark:text-[#D4AF61]">
                  {idx + 1}. {lesson.category}
                </p>
                <p className="text-xs text-[#6D6277] dark:text-[#A49B8B] mt-0.5">
                  المستوى: {lesson.level}
                </p>
              </div>
            </button>
          ))}
        </div>

        {/* Lesson Content */}
        <div className="lg:col-span-8 space-y-5">
          <div className="p-5 sm:p-6 rounded-2xl bg-[#FFFDFF] dark:bg-[#1E1927] border border-[#E8E0F0] dark:border-[#332A3F] space-y-5">
            <div>
              <span className="text-xs font-medium text-[#8C6D46] dark:text-[#D4AF61]">
                المستوى: {activeLesson.level}
              </span>
              <h2 className="font-display text-2xl font-bold text-[#6C49A4] dark:text-[#D4AF61] mt-1">
                {activeLesson.category}
              </h2>
              <p className="text-sm text-[#584D63] dark:text-[#C8C0B2] leading-relaxed mt-2">
                {activeLesson.summary}
              </p>
            </div>

            <div className="space-y-4">
              {activeLesson.rules.map((rule) => (
                <div
                  key={rule.name}
                  className="p-4 rounded-2xl bg-[#F7F4FB] dark:bg-[#15111C] border border-[#EAE0CC] dark:border-[#332A3F] space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-[#6C49A4] dark:text-[#D4AF61]">
                      {rule.name}
                    </h3>
                    {rule.letters && (
                      <span className="text-xs font-semibold text-[#8C6D46] dark:text-[#D4AF61]">
                        الحروف: {rule.letters}
                      </span>
                    )}
                  </div>
                  <p className="text-sm leading-relaxed text-[#2D2821] dark:text-[#DFD9CE]">
                    {rule.description}
                  </p>

                  {/* Quranic Audio Examples */}
                  <div className="space-y-2.5 pt-2">
                    {rule.examples.map((ex, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl bg-[#FFFDFF] dark:bg-[#1E1927] border border-[#E8E0F0] dark:border-[#3A3046] space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#6D6277] dark:text-[#A49B8B]">
                            {ex.title}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                onPlayExampleAyah(
                                  ex.surahNumber,
                                  ex.ayahNumber,
                                  ex.title
                                )
                              }
                              className="min-h-[36px] px-3 rounded-lg bg-[#6C49A4] text-white text-xs font-medium flex items-center gap-1.5 hover:bg-[#55377F]"
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                              <span>استماع للمثال</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onPracticeInTasmee(
                                  ex.surahNumber,
                                  ex.ayahNumber
                                )
                              }
                              className="min-h-[36px] px-3 rounded-lg border border-[#E2D7EB] dark:border-[#3A3046] text-xs font-medium flex items-center gap-1.5 hover:bg-[#F7F4FB] dark:hover:bg-[#2A2235]"
                            >
                              <Mic className="w-3.5 h-3.5 text-[#B58B3B]" />
                              <span>تدرّب بصوتك</span>
                            </button>
                          </div>
                        </div>

                        <p className="font-quran text-2xl leading-[2] text-[#30253D] dark:text-[#F4EFE5]">
                          {ex.arabicText}
                        </p>
                        <p className="text-xs text-[#6D6277] dark:text-[#A49B8B]">
                          موضع الشاهد: <strong className="text-[#6C49A4] dark:text-[#D4AF61]">{ex.highlightedPart}</strong> — {ex.explanation}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Interactive Practical Quiz */}
            <div className="p-5 rounded-2xl bg-[#F7F0E2] dark:bg-[#272033] border border-[#DECBA6] dark:border-[#2D3631] space-y-3">
              <h3 className="text-base font-bold text-[#6C49A4] dark:text-[#D4AF61]">
                تدريب عملي تفاعلي
              </h3>
              <p className="text-sm font-medium">{activeLesson.quiz.question}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {activeLesson.quiz.options.map((opt, idx) => {
                  const isCorrect = idx === activeLesson.quiz.correctIndex;
                  const isChosen = userAnswer === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() =>
                        setSelectedAnswers((prev) => ({
                          ...prev,
                          [activeLesson.id]: idx,
                        }))
                      }
                      className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-sm text-right flex items-center justify-between gap-2 transition-colors ${
                        !isAnswered
                          ? "bg-[#FFFDFF] dark:bg-[#1E1927] border-[#E2D7EB] dark:border-[#3A3046] hover:border-[#6C49A4]"
                          : isCorrect
                          ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-800 dark:text-emerald-300"
                          : isChosen
                          ? "bg-red-50 dark:bg-red-950/40 border-red-400 text-red-700 dark:text-red-300"
                          : "bg-[#FFFDFF] dark:bg-[#1E1927] border-[#E2D7EB] dark:border-[#3A3046] opacity-60"
                      }`}
                    >
                      <span>{opt}</span>
                      {isAnswered && isCorrect && (
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                      )}
                      {isAnswered && isChosen && !isCorrect && (
                        <XCircle className="w-4 h-4 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
              {isAnswered && (
                <p className="text-xs text-[#584D63] dark:text-[#C8C0B2] pt-1">
                  التوضيح: {activeLesson.quiz.explanation}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
