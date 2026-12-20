import {
  MushafPageData,
  QuranMeta,
  ReciterItem,
  TafsirResponse,
} from "../types/quran";
import { getOfflineItem, setOfflineItem } from "./storage";
import { stripArabicDiacritics, toArabicIndic } from "./arabic";
import { CURATED_RECITERS_META } from "../data/curatedReciters";

function isCapacitorNative(): boolean {
  if (typeof window === "undefined") return false;
  const proto = window.location.protocol;
  if (proto === "capacitor:" || proto === "file:") return true;
  const cap = (
    window as unknown as {
      Capacitor?: { isNativePlatform?: () => boolean };
    }
  ).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

async function fetchBackendJson<T>(apiPath: string): Promise<T | null> {
  if (isCapacitorNative()) return null;
  try {
    const res = await fetch(apiPath);
    const ct = res.headers.get("content-type") || "";
    if (!res.ok || !ct.includes("application/json")) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

function cleanTafsirText(text: string): string {
  return text
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function findAyahTafsir(
  entries: Array<{ ayah: number; surah: number; text: string }>,
  ayahNumber: number
): string {
  const exact = entries.find((e) => Number(e.ayah) === ayahNumber);
  if (exact?.text) return exact.text;
  return "لم يُعثر على نص التفسير لهذه الآية.";
}

export async function fetchQuranMeta(): Promise<QuranMeta> {
  const cacheKey = "meta_v1";
  const offline = await getOfflineItem<QuranMetaPayload>(cacheKey);
  if (offline) {
    const normalized = normalizeQuranMeta(offline);
    await setOfflineItem(cacheKey, normalized);
    return normalized;
  }

  const backend = await fetchBackendJson<QuranMetaPayload>("/api/quran/meta");
  if (backend) {
    const normalized = normalizeQuranMeta(backend);
    await setOfflineItem(cacheKey, normalized);
    return normalized;
  }

  const res = await fetch("https://api.alquran.cloud/v1/meta");
  if (!res.ok) throw new Error("تعذر تحميل فهرس القرآن الكريم");
  const json = (await res.json()) as { data: QuranMetaPayload };
  const normalized = normalizeQuranMeta(json.data);
  await setOfflineItem(cacheKey, normalized);
  return normalized;
}

type QuranMetaPayload = Partial<QuranMeta> & {
  hizbQuarters?: QuranMeta["quarters"];
};

export function getSurahStartPage(
  pages: QuranMeta["pages"] | undefined,
  surahNumber: number
): number | null {
  const references = pages?.references;
  if (!references?.length) return null;

  let pageIndex = -1;
  for (let index = 0; index < references.length; index += 1) {
    const reference = references[index];
    if (
      reference.surah < surahNumber ||
      (reference.surah === surahNumber && reference.ayah <= 1)
    ) {
      pageIndex = index;
    } else {
      break;
    }
  }

  return pageIndex >= 0 ? pageIndex + 1 : null;
}

export function normalizeQuranMeta(payload: QuranMetaPayload): QuranMeta {
  const quarters = payload.quarters ?? payload.hizbQuarters ?? { count: 0, references: [] };
  const hizbs = payload.hizbs ?? {
    count: Math.ceil(quarters.count / 4),
    references: quarters.references.filter((_, index) => index % 4 === 0),
  };
  return { ...payload, quarters, hizbs } as QuranMeta;
}

export async function fetchMushafPage(
  pageNumber: number,
  includeTranslation = false
): Promise<MushafPageData> {
  const cacheKey = `page_${pageNumber}_${includeTranslation ? "en" : "ar"}`;
  const offline = await getOfflineItem<MushafPageData>(cacheKey);
  if (offline) return offline;

  const backend = await fetchBackendJson<MushafPageData>(
    `/api/quran/page/${pageNumber}${includeTranslation ? "?translation=1" : ""}`
  );
  if (backend) {
    await setOfflineItem(cacheKey, backend);
    return backend;
  }

  const uthmaniReq = fetch(
    `https://api.alquran.cloud/v1/page/${pageNumber}/quran-uthmani`
  ).then((r) => {
    if (!r.ok) throw new Error("تعذر تحميل صفحة المصحف");
    return r.json();
  });

  const transReq = includeTranslation
    ? fetch(`https://api.alquran.cloud/v1/page/${pageNumber}/en.sahih`)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null)
    : Promise.resolve(null);

  const [uthmaniRes, transRes] = await Promise.all([uthmaniReq, transReq]);
  const translationMap = new Map<number, string>();
  if (transRes?.data?.ayahs) {
    for (const a of transRes.data.ayahs as Array<{
      number: number;
      text: string;
    }>) {
      translationMap.set(a.number, a.text);
    }
  }

  const data: MushafPageData = {
    page: pageNumber,
    surahs: uthmaniRes.data.surahs,
    ayahs: uthmaniRes.data.ayahs.map((a: Record<string, unknown>) => ({
      ...a,
      translation: translationMap.get(Number(a.number)) || undefined,
    })),
  };

  await setOfflineItem(cacheKey, data);
  return data;
}

export interface SurahFullData {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  revelationType: "Meccan" | "Medinan";
  numberOfAyahs: number;
  ayahs: Array<{
    number: number;
    text: string;
    numberInSurah: number;
    juz: number;
    page: number;
    hizbQuarter: number;
    sajda: boolean | { id: number; recommended: boolean; obligatory: boolean };
    translation?: string;
  }>;
}

export async function fetchFullSurah(
  surahNumber: number,
  includeTranslation = false
): Promise<SurahFullData> {
  const cacheKey = `surah_${surahNumber}_${includeTranslation ? "en" : "ar"}`;
  const offline = await getOfflineItem<SurahFullData>(cacheKey);
  if (offline) return offline;

  const backend = await fetchBackendJson<SurahFullData>(
    `/api/quran/surah/${surahNumber}${includeTranslation ? "?translation=1" : ""}`
  );
  if (backend) {
    await setOfflineItem(cacheKey, backend);
    return backend;
  }

  const uthmaniReq = fetch(
    `https://api.alquran.cloud/v1/surah/${surahNumber}/quran-uthmani`
  ).then((r) => {
    if (!r.ok) throw new Error("تعذر تحميل السورة الكريمة");
    return r.json();
  });

  const transReq = includeTranslation
    ? fetch(`https://api.alquran.cloud/v1/surah/${surahNumber}/en.sahih`)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null)
    : Promise.resolve(null);

  const [uthmaniRes, transRes] = await Promise.all([uthmaniReq, transReq]);
  const translationMap = new Map<number, string>();
  if (transRes?.data?.ayahs) {
    for (const a of transRes.data.ayahs as Array<{
      number: number;
      text: string;
    }>) {
      translationMap.set(a.number, a.text);
    }
  }

  const data: SurahFullData = {
    ...uthmaniRes.data,
    ayahs: uthmaniRes.data.ayahs.map((a: Record<string, unknown>) => ({
      ...a,
      translation: translationMap.get(Number(a.number)) || undefined,
    })),
  };

  await setOfflineItem(cacheKey, data);
  return data;
}

async function fetchDirectSurahTafsirSlug(
  slug: string,
  surahNumber: number
): Promise<Array<{ ayah: number; surah: number; text: string }>> {
  const res = await fetch(
    `https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir/${slug}/${surahNumber}.json`
  );
  if (!res.ok) throw new Error("تعذر تحميل التفسير");
  const raw = (await res.json()) as unknown;
  const rawList: Array<{ ayah: number; surah: number; text: string }> =
    Array.isArray(raw)
      ? raw
      : Array.isArray((raw as { ayahs?: unknown[] })?.ayahs)
      ? (raw as { ayahs: Array<{ ayah: number; surah: number; text: string }> })
          .ayahs
      : [];
  return rawList.map((entry) => ({
    ...entry,
    text: cleanTafsirText(String(entry.text || "")),
  }));
}

export async function fetchAyahTafsir(
  surahNumber: number,
  ayahNumber: number
): Promise<TafsirResponse> {
  const cacheKey = `tafsir_${surahNumber}_${ayahNumber}`;
  const offline = await getOfflineItem<TafsirResponse>(cacheKey);
  if (offline) return offline;

  const backend = await fetchBackendJson<TafsirResponse>(
    `/api/tafsir/${surahNumber}/${ayahNumber}`
  );
  if (backend) {
    await setOfflineItem(cacheKey, backend);
    return backend;
  }

  const surahTafsir = await fetchSurahTafsir(surahNumber);
  const data: TafsirResponse = {
    surah: surahNumber,
    ayah: ayahNumber,
    saadi: findAyahTafsir(surahTafsir.saadi, ayahNumber),
    ibnKathir: findAyahTafsir(surahTafsir.ibnKathir, ayahNumber),
  };
  await setOfflineItem(cacheKey, data);
  return data;
}

export async function fetchSurahTafsir(surahNumber: number): Promise<{
  surah: number;
  saadi: Array<{ ayah: number; surah: number; text: string }>;
  ibnKathir: Array<{ ayah: number; surah: number; text: string }>;
}> {
  const cacheKey = `tafsir_surah_${surahNumber}`;
  const offline = await getOfflineItem<{
    surah: number;
    saadi: Array<{ ayah: number; surah: number; text: string }>;
    ibnKathir: Array<{ ayah: number; surah: number; text: string }>;
  }>(cacheKey);
  if (offline) return offline;

  const backend = await fetchBackendJson<{
    surah: number;
    saadi: Array<{ ayah: number; surah: number; text: string }>;
    ibnKathir: Array<{ ayah: number; surah: number; text: string }>;
  }>(`/api/tafsir/surah/${surahNumber}`);
  if (backend) {
    await setOfflineItem(cacheKey, backend);
    return backend;
  }

  const [saadi, ibnKathir] = await Promise.all([
    fetchDirectSurahTafsirSlug("ar-tafseer-al-saddi", surahNumber),
    fetchDirectSurahTafsirSlug("ar-tafsir-ibn-kathir", surahNumber),
  ]);
  const data = { surah: surahNumber, saadi, ibnKathir };
  await setOfflineItem(cacheKey, data);
  return data;
}

export async function searchQuranText(query: string): Promise<{
  count: number;
  matches: Array<{
    number: number;
    text: string;
    numberInSurah: number;
    surah: { number: number; name: string; englishName: string };
    page?: number;
  }>;
}> {
  const backend = await fetchBackendJson<{
    count: number;
    matches: Array<{
      number: number;
      text: string;
      numberInSurah: number;
      surah: { number: number; name: string; englishName: string };
      page?: number;
    }>;
  }>(`/api/quran/search?q=${encodeURIComponent(query)}`);
  if (backend) return backend;

  const normalized = stripArabicDiacritics(query.trim());
  if (!normalized) return { count: 0, matches: [] };
  try {
    const res = await fetch(
      `https://api.alquran.cloud/v1/search/${encodeURIComponent(
        normalized
      )}/all/quran-simple-clean`
    );
    if (!res.ok) return { count: 0, matches: [] };
    const json = await res.json();
    return {
      count: json?.data?.count || 0,
      matches: (json?.data?.matches || []).slice(0, 60),
    };
  } catch {
    return { count: 0, matches: [] };
  }
}

export async function fetchReciters(): Promise<ReciterItem[]> {
  const cacheKey = "reciters_v1";
  try {
    const backend = await fetchBackendJson<ReciterItem[]>("/api/reciters");
    if (backend) {
      await setOfflineItem(cacheKey, backend);
      return backend;
    }

    const res = await fetch(
      "https://www.mp3quran.net/api/v3/reciters?language=ar"
    );
    if (!res.ok) throw new Error("Network error");
    const mp3Res = (await res.json()) as {
      reciters: Array<{
        id: number;
        name: string;
        letter: string;
        moshaf: Array<{
          id: number;
          name: string;
          server: string;
          surah_total: number;
          surah_list: string;
        }>;
      }>;
    };

    const enriched: ReciterItem[] = (mp3Res.reciters || [])
      .filter((r) => r.moshaf && r.moshaf.length > 0)
      .map((r) => {
        const curated = CURATED_RECITERS_META.find((c) =>
          c.matchNames.some((m) => r.name.includes(m))
        );
        const priorityIndex = curated
          ? CURATED_RECITERS_META.indexOf(curated)
          : 999;

        return {
          id: r.id,
          name: curated ? curated.displayNameAr : `الشيخ ${r.name}`,
          rawName: r.name,
          englishName: curated?.displayNameEn || r.name,
          letter: r.letter,
          featured: priorityIndex !== 999,
          priority: priorityIndex,
          everyAyahMurattal: curated?.everyAyahMurattal || null,
          everyAyahMujawwad: curated?.everyAyahMujawwad || null,
          alquranCloudEdition: curated?.alquranCloudEdition || null,
          moshaf: r.moshaf.map((m) => ({
            id: m.id,
            name: m.name,
            style: (m.name.includes("مجود")
              ? "mujawwad"
              : m.name.includes("مرتل")
              ? "murattal"
              : "other") as "mujawwad" | "murattal" | "other",
            server: m.server.endsWith("/") ? m.server : `${m.server}/`,
            surahTotal: m.surah_total,
            surahList: m.surah_list
              .split(",")
              .map((n) => Number(n))
              .filter((n) => Number.isFinite(n) && n > 0),
          })),
        };
      })
      .sort(
        (a, b) => a.priority - b.priority || a.name.localeCompare(b.name, "ar")
      );

    await setOfflineItem(cacheKey, enriched);
    return enriched;
  } catch {
    const offline = await getOfflineItem<ReciterItem[]>(cacheKey);
    if (offline) return offline;
    throw new Error("تعذر تحميل قائمة القراء");
  }
}
