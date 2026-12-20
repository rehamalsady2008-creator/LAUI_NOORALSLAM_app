export type AppView =
  | "home"
  | "mushaf"
  | "tafsir"
  | "reciters"
  | "tasmee"
  | "hifz"
  | "tajweed"
  | "bookmarks"
  | "search"
  | "settings"
  | "scores"
  | "profile";

export interface SurahReference {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  numberOfAyahs: number;
  revelationType: "Meccan" | "Medinan";
}

export interface JuzReference {
  surah: number;
  ayah: number;
}

export interface HizbQuarterReference {
  surah: number;
  ayah: number;
}

export interface QuranMeta {
  ayahs: { count: number };
  surahs: { count: number; references: SurahReference[] };
  juzs: { count: number; references: JuzReference[] };
  hizbs: { count: number; references: JuzReference[] };
  quarters: { count: number; references: HizbQuarterReference[] };
  pages: { count: number; references: Array<{ surah: number; ayah: number }> };
}

export interface AyahItem {
  number: number; // Global ayah number 1..6236
  text: string;
  numberInSurah: number;
  juz: number;
  manzil: number;
  page: number;
  ruku: number;
  hizbQuarter: number;
  sajda: boolean | { id: number; recommended: boolean; obligatory: boolean };
  surah: SurahReference;
  translation?: string;
}

export interface MushafPageData {
  page: number;
  surahs: Record<string, SurahReference>;
  ayahs: AyahItem[];
}

export interface TafsirResponse {
  surah: number;
  ayah: number;
  saadi: string;
  ibnKathir: string;
}

export interface MoshafItem {
  id: number;
  name: string;
  style: "murattal" | "mujawwad" | "other";
  server: string;
  surahTotal: number;
  surahList: number[];
}

export interface ReciterItem {
  id: number;
  name: string;
  rawName: string;
  englishName: string;
  letter: string;
  featured: boolean;
  priority: number;
  everyAyahMurattal: string | null;
  everyAyahMujawwad: string | null;
  alquranCloudEdition: string | null;
  moshaf: MoshafItem[];
}

export interface BookmarkAyah {
  id: string;
  surahNumber: number;
  surahName: string;
  ayahNumber: number;
  globalAyahNumber: number;
  page: number;
  text: string;
  note?: string;
  listName?: string;
  createdAt: number;
}

export interface BookmarkPage {
  page: number;
  surahName: string;
  juz: number;
  createdAt: number;
}

export interface HifzPlan {
  id: string;
  surahNumber: number;
  surahName: string;
  totalAyahs: number;
  dailyTarget: number;
  reviewTime: string;
  memorizedAyahs: number[];
  reviewNeededAyahs: number[];
  remindersEnabled: boolean;
  createdAt: number;
}

export interface RecitationSession {
  id: string;
  surahNumber: number;
  surahName: string;
  fromAyah: number;
  toAyah: number;
  blindMode: boolean;
  accuracy: number;
  mistakesCount: number;
  mistakeWords: Array<{ ayah: number; expected: string; spoken: string }>;
  masteredAyahs: number[];
  reviewAyahs: number[];
  audioDataUrl?: string;
  createdAt: number;
}

export interface AppSettings {
  theme: "light" | "dark";
  language: "ar" | "en";
  fontSize: number; // 20..40
  mushafViewMode: "page" | "list";
  showTranslation: boolean;
  defaultTafsir: "saadi" | "ibnKathir";
  defaultReciterId: number;
  defaultReciterFolder: string;
  tasmeeStrictness: "lenient" | "medium" | "strict";
  tasmeeSilenceSeconds: number;
  tasmeeAutoHint: boolean;
  tasmeeSaveRecording: boolean;
  dailyReminderEnabled: boolean;
}
