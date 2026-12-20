import {
  AppSettings,
  BookmarkAyah,
  BookmarkPage,
  HifzPlan,
  RecitationSession,
} from "../types/quran";

const SETTINGS_KEY = "mushaf_alnoor_settings_v1";
const LAST_POSITION_KEY = "mushaf_alnoor_last_pos_v1";
const LAST_AUDIO_KEY = "mushaf_alnoor_last_audio_v1";
const BOOKMARK_AYAHS_KEY = "mushaf_alnoor_bookmark_ayahs_v1";
const BOOKMARK_PAGES_KEY = "mushaf_alnoor_bookmark_pages_v1";
const FAVORITE_SURAHS_KEY = "mushaf_alnoor_fav_surahs_v1";
const HIFZ_PLANS_KEY = "mushaf_alnoor_hifz_plans_v1";
const TASMEE_SESSIONS_KEY = "mushaf_alnoor_tasmee_sessions_v1";
const CONFIRMED_READ_PAGES_KEY = "mushaf_alnoor_confirmed_read_pages_v1";

export const DEFAULT_SETTINGS: AppSettings = {
  theme: "dark",
  language: "ar",
  fontSize: 28,
  mushafViewMode: "page",
  showTranslation: false,
  defaultTafsir: "saadi",
  defaultReciterId: 54,
  defaultReciterFolder: "Alafasy_128kbps",
  tasmeeStrictness: "medium",
  tasmeeSilenceSeconds: 5,
  tasmeeAutoHint: true,
  tasmeeSaveRecording: false,
  dailyReminderEnabled: false,
};

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadSettings(): AppSettings {
  return { ...DEFAULT_SETTINGS, ...safeRead<Partial<AppSettings>>(SETTINGS_KEY, {}) };
}

export function saveSettings(settings: AppSettings): void {
  safeWrite(SETTINGS_KEY, settings);
}

export interface LastReadingPosition {
  page: number;
  surahNumber: number;
  surahName: string;
  ayahNumber: number;
  juz: number;
  updatedAt: number;
}

export function loadLastPosition(): LastReadingPosition {
  return safeRead<LastReadingPosition>(LAST_POSITION_KEY, {
    page: 1,
    surahNumber: 1,
    surahName: "سُورَةُ ٱلْفَاتِحَةِ",
    ayahNumber: 1,
    juz: 1,
    updatedAt: 0,
  });
}

export function saveLastPosition(pos: LastReadingPosition): void {
  safeWrite(LAST_POSITION_KEY, pos);
}

export interface LastAudioPosition {
  reciterId: number;
  reciterName: string;
  moshafName: string;
  surahNumber: number;
  surahName: string;
  currentTime: number;
  audioUrl: string;
}

export function loadLastAudio(): LastAudioPosition | null {
  return safeRead<LastAudioPosition | null>(LAST_AUDIO_KEY, null);
}

export function saveLastAudio(audio: LastAudioPosition): void {
  safeWrite(LAST_AUDIO_KEY, audio);
}

export function loadBookmarkAyahs(): BookmarkAyah[] {
  return safeRead<BookmarkAyah[]>(BOOKMARK_AYAHS_KEY, []);
}

export function saveBookmarkAyahs(list: BookmarkAyah[]): void {
  safeWrite(BOOKMARK_AYAHS_KEY, list);
}

export function loadBookmarkPages(): BookmarkPage[] {
  return safeRead<BookmarkPage[]>(BOOKMARK_PAGES_KEY, []);
}

export function saveBookmarkPages(list: BookmarkPage[]): void {
  safeWrite(BOOKMARK_PAGES_KEY, list);
}

export function loadFavoriteSurahs(): number[] {
  return safeRead<number[]>(FAVORITE_SURAHS_KEY, []);
}

export function saveFavoriteSurahs(list: number[]): void {
  safeWrite(FAVORITE_SURAHS_KEY, list);
}

export function loadHifzPlans(): HifzPlan[] {
  return safeRead<HifzPlan[]>(HIFZ_PLANS_KEY, []);
}

export function saveHifzPlans(plans: HifzPlan[]): void {
  safeWrite(HIFZ_PLANS_KEY, plans);
}

export function loadTasmeeSessions(): RecitationSession[] {
  return safeRead<RecitationSession[]>(TASMEE_SESSIONS_KEY, []);
}

export function saveTasmeeSessions(sessions: RecitationSession[]): void {
  safeWrite(TASMEE_SESSIONS_KEY, sessions);
}

// These marks are explicit user confirmations, not automatic proof of reading.
export function loadConfirmedReadPages(): number[] {
  const pages = safeRead<number[]>(CONFIRMED_READ_PAGES_KEY, []);
  if (!Array.isArray(pages)) return [];
  return Array.from(
    new Set(pages.filter((page) => Number.isInteger(page) && page >= 1 && page <= 604))
  ).sort((a, b) => a - b);
}

export function saveConfirmedReadPages(pages: number[]): void {
  const validPages = Array.from(
    new Set(pages.filter((page) => Number.isInteger(page) && page >= 1 && page <= 604))
  ).sort((a, b) => a - b);
  safeWrite(CONFIRMED_READ_PAGES_KEY, validPages);
}

// IndexedDB Offline Cache for Quran pages, Surahs, and Tafsir
const DB_NAME = "mushaf_alnoor_offline_db";
const DB_VERSION = 1;
const STORE_NAME = "offline_cache";

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getOfflineItem<T>(key: string): Promise<T | null> {
  try {
    const db = await openOfflineDb();
    return await new Promise<T | null>((resolve) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function setOfflineItem(key: string, value: unknown): Promise<void> {
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Graceful fallback
  }
}

export async function getOfflineKeyCount(): Promise<{
  pages: number;
  surahs: number;
  tafsirs: number;
}> {
  try {
    const db = await openOfflineDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAllKeys();
      req.onsuccess = () => {
        const keys = (req.result || []).map(String);
        resolve({
          pages: keys.filter((k) => k.startsWith("page_")).length,
          surahs: keys.filter((k) => k.startsWith("surah_")).length,
          tafsirs: keys.filter((k) => k.startsWith("tafsir_")).length,
        });
      };
      req.onerror = () => resolve({ pages: 0, surahs: 0, tafsirs: 0 });
    });
  } catch {
    return { pages: 0, surahs: 0, tafsirs: 0 };
  }
}

export async function clearOfflineCache(): Promise<void> {
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore
  }
}
