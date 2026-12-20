import "dotenv/config";
import express from "express";
import http from "http";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import JSZip from "jszip";
import { CURATED_RECITERS_META } from "./src/data/curatedReciters";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

// Lightweight in-memory cache for Quran, Tafsir, and Reciters data
const cache = new Map<string, { data: unknown; expiresAt: number }>();

function getCached<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.data as T;
}

function setCached(key: string, data: unknown, ttlMs = 1000 * 60 * 60 * 12) {
  cache.set(key, { data, expiresAt: Date.now() + ttlMs });
}

async function fetchJsonWithRetry<T>(url: string, retries = 2): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i <= retries; i++) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeout);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} from ${url}`);
      }
      return (await res.json()) as T;
    } catch (err) {
      lastErr = err;
      if (i < retries) {
        await new Promise((r) => setTimeout(r, 350 * (i + 1)));
      }
    }
  }
  throw lastErr;
}

function stripArabicDiacritics(input: string): string {
  return input
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ـ/g, "")
    .trim();
}



async function startServer() {
  const app = express();
  app.use(express.json({ limit: "15mb" }));

  // 1. Quran Meta (114 Surahs, 30 Juzs, 240 Hizb Quarters, 604 Pages)
  app.get("/api/quran/meta", async (_req, res) => {
    try {
      const cached = getCached("quran_meta");
      if (cached) return res.json(cached);

      const json = await fetchJsonWithRetry<{ code: number; data: unknown }>(
        "https://api.alquran.cloud/v1/meta"
      );
      setCached("quran_meta", json.data, 1000 * 60 * 60 * 24);
      res.json(json.data);
    } catch (err) {
      console.error("Error fetching Quran meta:", err);
      res.status(502).json({ error: "تعذر تحميل فهرس المصحف الشريف، يرجى المحاولة لاحقًا." });
    }
  });

  // 2. Madinah Mushaf Page (1..604) in Uthmani script (+ optional English translation)
  app.get("/api/quran/page/:pageNumber", async (req, res) => {
    const pageNumber = Number(req.params.pageNumber);
    const includeTranslation = req.query.translation === "1";

    if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > 604) {
      return res.status(400).json({ error: "رقم الصفحة يجب أن يكون بين 1 و 604." });
    }

    try {
      const cacheKey = `page_${pageNumber}_${includeTranslation ? "en" : "ar"}`;
      const cached = getCached(cacheKey);
      if (cached) return res.json(cached);

      const uthmaniPromise = fetchJsonWithRetry<{
        code: number;
        data: { number: number; ayahs: Array<Record<string, unknown>>; surahs: Record<string, unknown> };
      }>(`https://api.alquran.cloud/v1/page/${pageNumber}/quran-uthmani`);

      const translationPromise = includeTranslation
        ? fetchJsonWithRetry<{
            code: number;
            data: { ayahs: Array<{ number: number; text: string }> };
          }>(`https://api.alquran.cloud/v1/page/${pageNumber}/en.sahih`)
        : Promise.resolve(null);

      const [uthmaniRes, transRes] = await Promise.all([uthmaniPromise, translationPromise]);
      const translationMap = new Map<number, string>();
      if (transRes?.data?.ayahs) {
        for (const a of transRes.data.ayahs) {
          translationMap.set(a.number, a.text);
        }
      }

      const payload = {
        page: pageNumber,
        surahs: uthmaniRes.data.surahs,
        ayahs: uthmaniRes.data.ayahs.map((a) => ({
          ...a,
          translation: translationMap.get(Number(a.number)) || undefined,
        })),
      };

      setCached(cacheKey, payload, 1000 * 60 * 60 * 24);
      res.json(payload);
    } catch (err) {
      console.error(`Error fetching page ${pageNumber}:`, err);
      res.status(502).json({ error: "تعذر تحميل صفحة المصحف، تأكد من الاتصال بالإنترنت." });
    }
  });

  // 3. Full Surah in Uthmani script (for Smart Recitation, Memorization, Tafsir explorer)
  app.get("/api/quran/surah/:surahNumber", async (req, res) => {
    const surahNumber = Number(req.params.surahNumber);
    const includeTranslation = req.query.translation === "1";

    if (!Number.isInteger(surahNumber) || surahNumber < 1 || surahNumber > 114) {
      return res.status(400).json({ error: "رقم السورة يجب أن يكون بين 1 و 114." });
    }

    try {
      const cacheKey = `surah_${surahNumber}_${includeTranslation ? "en" : "ar"}`;
      const cached = getCached(cacheKey);
      if (cached) return res.json(cached);

      const uthmaniPromise = fetchJsonWithRetry<{
        code: number;
        data: {
          number: number;
          name: string;
          englishName: string;
          englishNameTranslation: string;
          revelationType: string;
          numberOfAyahs: number;
          ayahs: Array<Record<string, unknown>>;
        };
      }>(`https://api.alquran.cloud/v1/surah/${surahNumber}/quran-uthmani`);

      const translationPromise = includeTranslation
        ? fetchJsonWithRetry<{
            code: number;
            data: { ayahs: Array<{ number: number; text: string }> };
          }>(`https://api.alquran.cloud/v1/surah/${surahNumber}/en.sahih`)
        : Promise.resolve(null);

      const [uthmaniRes, transRes] = await Promise.all([uthmaniPromise, translationPromise]);
      const translationMap = new Map<number, string>();
      if (transRes?.data?.ayahs) {
        for (const a of transRes.data.ayahs) {
          translationMap.set(a.number, a.text);
        }
      }

      const payload = {
        ...uthmaniRes.data,
        ayahs: uthmaniRes.data.ayahs.map((a) => ({
          ...a,
          translation: translationMap.get(Number(a.number)) || undefined,
        })),
      };

      setCached(cacheKey, payload, 1000 * 60 * 60 * 24);
      res.json(payload);
    } catch (err) {
      console.error(`Error fetching surah ${surahNumber}:`, err);
      res.status(502).json({ error: "تعذر تحميل السورة الكريمة." });
    }
  });

  function cleanTafsirText(text: string): string {
    return text
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/p>/gi, "\n\n")
      .replace(/<[^>]+>/g, "")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  // 4. Tafsir (Al-Sa'di + Ibn Kathir) for a Surah or Ayah
  async function loadSurahTafsir(slug: string, surahNumber: number) {
    const key = `tafsir_${slug}_${surahNumber}`;
    const cached = getCached<Array<{ ayah: number; surah: number; text: string }>>(key);
    if (cached) return cached;

    const url = `https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir/${slug}/${surahNumber}.json`;
    const raw = await fetchJsonWithRetry<unknown>(url);
    const rawList: Array<{ ayah: number; surah: number; text: string }> = Array.isArray(raw)
      ? raw
      : Array.isArray((raw as { ayahs?: unknown[] })?.ayahs)
      ? ((raw as { ayahs: Array<{ ayah: number; surah: number; text: string }> }).ayahs)
      : [];
    const list = rawList.map((entry) => ({
      ...entry,
      text: cleanTafsirText(String(entry.text || "")),
    }));
    setCached(key, list, 1000 * 60 * 60 * 24);
    return list;
  }

  function findAyahTafsir(
    entries: Array<{ ayah: number; surah: number; text: string }>,
    ayahNumber: number
  ): string {
    const exact = entries.find((e) => Number(e.ayah) === ayahNumber);
    if (exact?.text) return exact.text;
    return "لم يُعثر على نص التفسير لهذه الآية.";
  }

  app.get("/api/tafsir/:surahNumber/:ayahNumber", async (req, res) => {
    const surahNumber = Number(req.params.surahNumber);
    const ayahNumber = Number(req.params.ayahNumber);

    if (
      !Number.isInteger(surahNumber) ||
      surahNumber < 1 ||
      surahNumber > 114 ||
      !Number.isInteger(ayahNumber) ||
      ayahNumber < 1
    ) {
      return res.status(400).json({ error: "رقم السورة أو الآية غير صحيح." });
    }

    try {
      const [saadiList, ibnKathirList] = await Promise.all([
        loadSurahTafsir("ar-tafseer-al-saddi", surahNumber),
        loadSurahTafsir("ar-tafsir-ibn-kathir", surahNumber),
      ]);

      res.json({
        surah: surahNumber,
        ayah: ayahNumber,
        saadi: findAyahTafsir(saadiList, ayahNumber),
        ibnKathir: findAyahTafsir(ibnKathirList, ayahNumber),
      });
    } catch (err) {
      console.error(`Error fetching tafsir ${surahNumber}:${ayahNumber}:`, err);
      res.status(502).json({ error: "تعذر تحميل التفسير، يرجى المحاولة مجددًا." });
    }
  });

  app.get("/api/tafsir/surah/:surahNumber", async (req, res) => {
    const surahNumber = Number(req.params.surahNumber);
    if (!Number.isInteger(surahNumber) || surahNumber < 1 || surahNumber > 114) {
      return res.status(400).json({ error: "رقم السورة غير صحيح." });
    }
    try {
      const [saadiList, ibnKathirList] = await Promise.all([
        loadSurahTafsir("ar-tafseer-al-saddi", surahNumber),
        loadSurahTafsir("ar-tafsir-ibn-kathir", surahNumber),
      ]);
      res.json({
        surah: surahNumber,
        saadi: saadiList,
        ibnKathir: ibnKathirList,
      });
    } catch (err) {
      console.error(`Error fetching surah tafsir ${surahNumber}:`, err);
      res.status(502).json({ error: "تعذر تحميل تفسير السورة." });
    }
  });

  // 5. Quran Full-Text Search
  app.get("/api/quran/search", async (req, res) => {
    const rawQuery = String(req.query.q || "").trim();
    if (!rawQuery) {
      return res.json({ count: 0, matches: [] });
    }

    try {
      const normalized = stripArabicDiacritics(rawQuery);
      const cacheKey = `search_${normalized}`;
      const cached = getCached(cacheKey);
      if (cached) return res.json(cached);

      const url = `https://api.alquran.cloud/v1/search/${encodeURIComponent(
        normalized
      )}/all/quran-simple-clean`;
      const resJson = await fetchJsonWithRetry<{
        code: number;
        data?: { count: number; matches: Array<Record<string, unknown>> };
      }>(url);

      const payload = {
        count: resJson.data?.count || 0,
        matches: (resJson.data?.matches || []).slice(0, 60),
      };
      setCached(cacheKey, payload, 1000 * 60 * 30);
      res.json(payload);
    } catch {
      // AlQuran Cloud returns 404 when no matches are found
      res.json({ count: 0, matches: [] });
    }
  });

  // 6. Reciters Library (MP3Quran v3 + Curated Prominent Reciters + EveryAyah Ayah-level Folders)
  app.get("/api/reciters", async (_req, res) => {
    try {
      const cached = getCached("reciters_list");
      if (cached) return res.json(cached);

      const mp3Res = await fetchJsonWithRetry<{
        reciters: Array<{
          id: number;
          name: string;
          letter: string;
          moshaf: Array<{
            id: number;
            name: string;
            rewaya_id: number;
            server: string;
            surah_total: number;
            surah_list: string;
          }>;
        }>;
      }>("https://www.mp3quran.net/api/v3/reciters?language=ar");

      const rawReciters = mp3Res.reciters || [];

      const enriched = rawReciters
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
              style: m.name.includes("مجود")
                ? "mujawwad"
                : m.name.includes("مرتل")
                ? "murattal"
                : "other",
              server: m.server.endsWith("/") ? m.server : `${m.server}/`,
              surahTotal: m.surah_total,
              surahList: m.surah_list
                .split(",")
                .map((n) => Number(n))
                .filter((n) => Number.isFinite(n) && n > 0),
            })),
          };
        })
        .sort((a, b) => a.priority - b.priority || a.name.localeCompare(b.name, "ar"));

      setCached("reciters_list", enriched, 1000 * 60 * 60 * 12);
      res.json(enriched);
    } catch (err) {
      console.error("Error fetching reciters:", err);
      res.status(502).json({ error: "تعذر تحميل مكتبة القراء حاليًا." });
    }
  });

  // 7. Source project ZIP export
  const EXCLUDED_EXPORT_DIRS = new Set([
    "node_modules",
    "dist",
    "dev-dist",
    ".git",
    ".vite",
    ".aistudio",
    "Pods",
    ".gradle",
    "build",
    "DerivedData",
  ]);
  const EXCLUDED_EXPORT_FILES = new Set([
    ".env",
    ".DS_Store",
  ]);

  function shouldExcludeExportFile(fileName: string): boolean {
    if (fileName === ".env.example" || fileName === ".env.sample") return false;
    return (
      EXCLUDED_EXPORT_FILES.has(fileName) ||
      /^\.env(?:\.|$)/i.test(fileName)
    );
  }

  async function addDirectoryToZip(
    zip: JSZip,
    currentDir: string,
    rootDir: string
  ) {
    const entries = await fs.readdir(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (EXCLUDED_EXPORT_DIRS.has(entry.name)) continue;
        await addDirectoryToZip(
          zip,
          path.join(currentDir, entry.name),
          rootDir
        );
      } else if (entry.isFile()) {
        if (shouldExcludeExportFile(entry.name)) continue;
        const fullPath = path.join(currentDir, entry.name);
        const relPath = path.relative(rootDir, fullPath).replace(/\\/g, "/");
        const content = await fs.readFile(fullPath);
        zip.file(relPath, content);
      }
    }
  }

  app.get("/api/export-zip", async (_req, res) => {
    try {
      const zip = new JSZip();
      await addDirectoryToZip(zip, __dirname, __dirname);
      const buffer = await zip.generateAsync({
        type: "nodebuffer",
        compression: "DEFLATE",
        compressionOptions: { level: 6 },
      });

      res.setHeader("Content-Type", "application/zip");
      res.setHeader(
        "Content-Disposition",
        'attachment; filename="mushaf-alnoor-project.zip"'
      );
      res.setHeader("Content-Length", String(buffer.length));
      res.send(buffer);
    } catch (err) {
      console.error("Error generating project ZIP:", err);
      res.status(500).json({ error: "تعذر إنشاء ملف المشروع المضغوط." });
    }
  });

  const httpServer = http.createServer(app);

  // Vite dev middleware or production static serving
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: { server: httpServer },
        allowedHosts: ["3001-iqmbbazi7pshojj5poiia-46f68f8d.sg1.manus.computer"],
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Mushaf Al-Noor server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
