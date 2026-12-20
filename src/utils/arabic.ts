const ARABIC_DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];

export function toArabicIndic(num: number | string): string {
  return String(num)
    .split("")
    .map((ch) => {
      const idx = ch.charCodeAt(0) - 48;
      return idx >= 0 && idx <= 9 ? ARABIC_DIGITS[idx] : ch;
    })
    .join("");
}

export function stripArabicDiacritics(input: string): string {
  return input
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\uFEFF]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ـ/g, "")
    .replace(/[^\u0621-\u064A\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const BASMALAH_UTHMANI = "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ";

/**
 * AlQuran Cloud prepends Basmalah to Ayah 1 of Surahs 2..114 (except 9).
 * For authentic Mushaf page display, we strip that inline prefix when Ayah 1 starts with it
 * (except Surah Al-Fatiha 1:1 where Basmalah IS Ayah 1) and render the dedicated Basmalah ornament above the ayah.
 */
export function splitAyahBasmalah(
  text: string,
  surahNumber: number,
  numberInSurah: number
): { hasBasmalahPrefix: boolean; cleanAyahText: string } {
  const trimmed = text.replace(/^\uFEFF/, "").trim();
  if (surahNumber === 1 || surahNumber === 9 || numberInSurah !== 1) {
    return { hasBasmalahPrefix: false, cleanAyahText: trimmed };
  }

  if (trimmed.startsWith(BASMALAH_UTHMANI)) {
    return {
      hasBasmalahPrefix: true,
      cleanAyahText: trimmed.slice(BASMALAH_UTHMANI.length).trim(),
    };
  }

  // Fallback check via normalized prefix
  const words = trimmed.split(/\s+/);
  if (words.length > 4) {
    const first4Norm = stripArabicDiacritics(words.slice(0, 4).join(" "));
    if (first4Norm === "بسم الله الرحمن الرحيم") {
      return {
        hasBasmalahPrefix: true,
        cleanAyahText: words.slice(4).join(" ").trim(),
      };
    }
  }

  return { hasBasmalahPrefix: false, cleanAyahText: trimmed };
}

export function pad3(n: number): string {
  return String(n).padStart(3, "0");
}

export function getEveryAyahUrl(
  folder: string,
  surahNumber: number,
  ayahNumberInSurah: number
): string {
  return `https://everyayah.com/data/${folder}/${pad3(surahNumber)}${pad3(ayahNumberInSurah)}.mp3`;
}

export function getGlobalAyahAudioUrl(
  edition: string,
  globalAyahNumber: number
): string {
  return `https://cdn.islamic.network/quran/audio/128/${edition}/${globalAyahNumber}.mp3`;
}

const UTHMANI_WORD_ALIASES: Record<string, string[]> = {
  الرحمن: ["الرحمان"],
  الرحمان: ["الرحمن"],
  ملك: ["مالك"],
  مالك: ["ملك"],
  الصلوه: ["الصلاه"],
  صلوه: ["صلاه"],
  الزكوه: ["الزكاه"],
  زكوه: ["زكاه"],
  الحيوه: ["الحياه"],
  حيوه: ["حياه"],
  السموت: ["السماوات", "السموات"],
  سموت: ["سماوات"],
  اوليك: ["اولئك", "اولاءك"],
  ذلك: ["ذالك"],
  هذا: ["هاذا"],
  هذه: ["هاذه"],
  هؤلاء: ["هاؤلاء", "هاولا"],
  لكن: ["لاكن"],
  اله: ["الاه"],
  العلين: ["العالمين"],
  العلمين: ["العالمين"],
  تبارك: ["تبرك"],
};

export function normalizeQuranWordForMatch(word: string): string {
  return word
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\uFEFF]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/[ىي]/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/ـ/g, "")
    .replace(/[^\u0621-\u064A]/g, "")
    .trim();
}

function consonantalSkeleton(word: string): string {
  if (word.length <= 2) return word;
  return word[0] + word.slice(1).replace(/[اوي]/g, "");
}

function wordsMatch(
  expectedRaw: string,
  spokenRaw: string,
  strictness: "lenient" | "medium" | "strict"
): boolean {
  const exp = normalizeQuranWordForMatch(expectedRaw);
  const spk = normalizeQuranWordForMatch(spokenRaw);
  if (!exp || !spk) return false;
  if (exp === spk) return true;

  const aliases = UTHMANI_WORD_ALIASES[exp];
  if (aliases && aliases.includes(spk)) return true;

  const skExp = consonantalSkeleton(exp);
  const skSpk = consonantalSkeleton(spk);
  if (skExp === skSpk && skExp.length >= 2) return true;

  const dist = levenshtein(exp, spk);
  if (strictness === "strict") {
    return dist <= (exp.length >= 6 ? 1 : 0);
  }
  if (strictness === "lenient") {
    return (
      exp.includes(spk) ||
      spk.includes(exp) ||
      dist <= (exp.length >= 5 ? 2 : 1)
    );
  }
  // medium (balanced)
  return dist <= (exp.length >= 4 ? 1 : 0) || levenshtein(skExp, skSpk) <= 0;
}

export interface QuranSpeechEvaluation {
  matchedCount: number;
  hasError: boolean;
  errorWordIndex: number;
  spokenWord: string;
  expectedWord: string;
  completedAyah: boolean;
  feedbackArabic: string;
}

/**
 * Approximate deterministic comparison of expected words against browser transcript text.
 * This does not evaluate pronunciation, tajweed, or the correctness of the recitation.
 */
export function evaluateQuranicSpeech(
  expectedWords: string[],
  spokenTranscript: string,
  strictness: "lenient" | "medium" | "strict" = "medium",
  isFinalResult = true
): QuranSpeechEvaluation {
  const spokenTokens = spokenTranscript
    .split(/\s+/)
    .map((t) => normalizeQuranWordForMatch(t))
    .filter(Boolean);

  if (spokenTokens.length === 0) {
    return {
      matchedCount: 0,
      hasError: false,
      errorWordIndex: -1,
      spokenWord: "",
      expectedWord: "",
      completedAyah: false,
      feedbackArabic: "لم يتم التقاط كلمات واضحة بعد. تفضل بالتلاوة.",
    };
  }

  let matched = 0;

  for (let i = 0; i < Math.min(spokenTokens.length, expectedWords.length); i++) {
    const spk = spokenTokens[i];
    const exp = expectedWords[i];

    if (wordsMatch(exp, spk, strictness)) {
      matched++;
      continue;
    }

    // While user is still mid-word on the last interim token, do not prematurely halt
    // unless they already moved past it to another word or speech chunk is final.
    const isLastInterimToken = !isFinalResult && i === spokenTokens.length - 1;
    const expNorm = normalizeQuranWordForMatch(exp);
    if (isLastInterimToken && (expNorm.startsWith(spk) || spk.length <= 2)) {
      break;
    }

    // Check if the user accidentally skipped the current word and said the next word
    const skippedWord =
      i + 1 < expectedWords.length &&
      wordsMatch(expectedWords[i + 1], spk, strictness);

    return {
      matchedCount: matched,
      hasError: true,
      errorWordIndex: i,
      spokenWord: spk,
      expectedWord: exp,
      completedAyah: false,
      feedbackArabic: skippedWord
        ? `تجاوزت الكلمة «${exp}» وقرأت «${spk}». أعد القراءة من موضع التوقف.`
        : `توقف التسميع: الكلمة الصحيحة هي «${exp}».`,
    };
  }

  // Interim browser transcripts can be revised; never advance an ayah from them alone.
  const completedAyah = isFinalResult && matched >= expectedWords.length;

  return {
    matchedCount: matched,
    hasError: false,
    errorWordIndex: -1,
    spokenWord: "",
    expectedWord: "",
    completedAyah,
    feedbackArabic: completedAyah
      ? "انتهت مطابقة كلمات التفريغ الآلي لهذه الآية (تقدير غير مؤكد)."
      : "تمت مطابقة الكلمات حتى هذا الموضع من التفريغ الآلي (تقدير غير مؤكد).",
  };
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] =
        a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[m][n];
}
