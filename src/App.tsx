import { useEffect, useState } from "react";
import {
  BookMarked,
  BookOpen,
  Bookmark,
  Compass,
  GraduationCap,
  Home,
  Menu,
  Mic,
  MoonStar,
  Search,
  Settings,
  Target,
  Trophy,
  UserRound,
  X,
} from "lucide-react";
import {
  AppSettings,
  AppView,
  AyahItem,
  BookmarkAyah,
  BookmarkPage,
  HifzPlan,
  MoshafItem,
  QuranMeta,
  RecitationSession,
  ReciterItem,
} from "./types/quran";
import {
  LastReadingPosition,
  loadBookmarkAyahs,
  loadBookmarkPages,
  loadConfirmedReadPages,
  loadFavoriteSurahs,
  loadHifzPlans,
  loadLastPosition,
  loadSettings,
  loadTasmeeSessions,
  saveBookmarkAyahs,
  saveBookmarkPages,
  saveConfirmedReadPages,
  saveFavoriteSurahs,
  saveHifzPlans,
  saveLastAudio,
  saveLastPosition,
  saveSettings,
  saveTasmeeSessions,
} from "./utils/storage";
import {
  fetchFullSurah,
  fetchMushafPage,
  fetchQuranMeta,
} from "./utils/quranApi";
import { getEveryAyahUrl, pad3, toArabicIndic } from "./utils/arabic";
import { UI_STRINGS } from "./data/i18n";

import HomeView from "./components/HomeView";
import MushafReader from "./components/MushafReader";
import AyahTafsirModal from "./components/AyahTafsirModal";
import TafsirView from "./components/TafsirView";
import RecitersView from "./components/RecitersView";
import AudioPlayerBar, {
  AudioTrackState,
  AyahQueueEntry,
} from "./components/AudioPlayerBar";
import SmartTasmeeView from "./components/SmartTasmeeView";
import HifzView from "./components/HifzView";
import TajweedView from "./components/TajweedView";
import SearchView from "./components/SearchView";
import BookmarksView from "./components/BookmarksView";
import SettingsView from "./components/SettingsView";
import OfflineIndicator from "./components/OfflineIndicator";
import ScoresView from "./components/ScoresView";
import ProfileView from "./components/ProfileView";

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [activeView, setActiveView] = useState<AppView>("home");
  const [lastPosition, setLastPosition] = useState<LastReadingPosition>(() =>
    loadLastPosition()
  );
  const [currentPage, setCurrentPage] = useState<number>(() =>
    loadLastPosition().page
  );
  const [meta, setMeta] = useState<QuranMeta | null>(null);

  const [bookmarkAyahs, setBookmarkAyahs] = useState<BookmarkAyah[]>(() =>
    loadBookmarkAyahs()
  );
  const [bookmarkPages, setBookmarkPages] = useState<BookmarkPage[]>(() =>
    loadBookmarkPages()
  );
  const [favoriteSurahs, setFavoriteSurahs] = useState<number[]>(() =>
    loadFavoriteSurahs()
  );
  const [hifzPlans, setHifzPlans] = useState<HifzPlan[]>(() =>
    loadHifzPlans()
  );
  const [tasmeeSessions, setTasmeeSessions] = useState<RecitationSession[]>(() =>
    loadTasmeeSessions()
  );
  const [confirmedReadPages, setConfirmedReadPages] = useState<number[]>(() =>
    loadConfirmedReadPages()
  );

  const [selectedAyah, setSelectedAyah] = useState<AyahItem | null>(null);
  const [audioTrack, setAudioTrack] = useState<AudioTrackState | null>(null);
  const [activeReciterObj, setActiveReciterObj] = useState<{
    reciter: ReciterItem;
    moshaf: MoshafItem;
  } | null>(null);

  const [tasmeeInitialRange, setTasmeeInitialRange] = useState<{
    surahNumber: number;
    fromAyah: number;
    toAyah: number;
  } | null>(null);

  const [moreMenuOpen, setMoreMenuOpen] = useState(false);

  const t = UI_STRINGS[settings.language];

  // Sync dark mode & document language/direction
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    root.lang = settings.language;
    root.dir = settings.language === "ar" ? "rtl" : "ltr";
  }, [settings.theme, settings.language]);

  // Fetch Quran Meta once
  useEffect(() => {
    fetchQuranMeta().then(setMeta).catch(() => {});
  }, []);

  // Prevent iOS Safari pinch-zoom and multi-touch scaling for native app feel
  useEffect(() => {
    const preventGesture = (e: Event) => e.preventDefault();
    const preventMultiTouch = (e: TouchEvent) => {
      if (e.touches.length > 1) {
        e.preventDefault();
      }
    };
    document.addEventListener("gesturestart", preventGesture, { passive: false });
    document.addEventListener("gesturechange", preventGesture, { passive: false });
    document.addEventListener("touchmove", preventMultiTouch, { passive: false });
    return () => {
      document.removeEventListener("gesturestart", preventGesture);
      document.removeEventListener("gesturechange", preventGesture);
      document.removeEventListener("touchmove", preventMultiTouch);
    };
  }, []);

  const updateSettings = (patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  };

  const handleChangePage = (page: number) => {
    setCurrentPage(page);
    fetchMushafPage(page, settings.showTranslation)
      .then((data) => {
        const first = data?.ayahs?.[0];
        if (first) {
          const pos: LastReadingPosition = {
            page,
            surahNumber: first.surah.number,
            surahName: first.surah.name,
            ayahNumber: first.numberInSurah,
            juz: first.juz,
            updatedAt: Date.now(),
          };
          setLastPosition(pos);
          saveLastPosition(pos);
        }
      })
      .catch(() => {});
  };

  const handleJumpToSurahAyah = (surahNumber: number, ayahNumber: number) => {
    fetchFullSurah(surahNumber, settings.showTranslation)
      .then((data) => {
        const target = data.ayahs?.find((a) => a.numberInSurah === ayahNumber);
        const page = target?.page || 1;
        setCurrentPage(page);
        setActiveView("mushaf");
        const pos: LastReadingPosition = {
          page,
          surahNumber,
          surahName: data.name || "",
          ayahNumber,
          juz: target?.juz || 1,
          updatedAt: Date.now(),
        };
        setLastPosition(pos);
        saveLastPosition(pos);
      })
      .catch(() => {});
  };

  const handleToggleAyahBookmark = (ayah: AyahItem, note?: string) => {
    setBookmarkAyahs((prev) => {
      const exists = prev.find((b) => b.globalAyahNumber === ayah.number);
      let next: BookmarkAyah[];
      if (exists && note === undefined) {
        next = prev.filter((b) => b.globalAyahNumber !== ayah.number);
      } else if (exists) {
        next = prev.map((b) =>
          b.globalAyahNumber === ayah.number ? { ...b, note } : b
        );
      } else {
        next = [
          {
            id: `ayah_${ayah.number}`,
            surahNumber: ayah.surah.number,
            surahName: ayah.surah.name,
            ayahNumber: ayah.numberInSurah,
            globalAyahNumber: ayah.number,
            page: ayah.page,
            text: ayah.text,
            note,
            listName: "قائمة المراجعة",
            createdAt: Date.now(),
          },
          ...prev,
        ];
      }
      saveBookmarkAyahs(next);
      return next;
    });
  };

  const handleTogglePageBookmark = (
    page: number,
    surahName: string,
    juz: number
  ) => {
    setBookmarkPages((prev) => {
      const exists = prev.some((p) => p.page === page);
      const next = exists
        ? prev.filter((p) => p.page !== page)
        : [{ page, surahName, juz, createdAt: Date.now() }, ...prev];
      saveBookmarkPages(next);
      return next;
    });
  };

  const handleToggleFavoriteSurah = (surahNumber: number) => {
    setFavoriteSurahs((prev) => {
      const exists = prev.includes(surahNumber);
      const next = exists
        ? prev.filter((n) => n !== surahNumber)
        : [...prev, surahNumber];
      saveFavoriteSurahs(next);
      return next;
    });
  };

  const handleToggleConfirmedReadPage = (page: number) => {
    if (!Number.isInteger(page) || page < 1 || page > 604) return;
    setConfirmedReadPages((previous) => {
      const next = previous.includes(page)
        ? previous.filter((value) => value !== page)
        : [...previous, page].sort((a, b) => a - b);
      saveConfirmedReadPages(next);
      return next;
    });
  };

  const handlePlaySingleAyah = (
    surahNumber: number,
    ayahNumber: number,
    globalAyahNumber: number,
    surahName: string
  ) => {
    const folder = settings.defaultReciterFolder || "Alafasy_128kbps";
    const url = getEveryAyahUrl(folder, surahNumber, ayahNumber);
    setAudioTrack({
      title: `${surahName} · الآية ${toArabicIndic(ayahNumber)}`,
      subtitle: "تلاوة آية محددة",
      audioUrl: url,
      reciterId: settings.defaultReciterId,
      surahNumber,
      ayahNumber,
      globalAyahNumber: globalAyahNumber > 0 ? globalAyahNumber : undefined,
      mode: "ayah",
    });
  };

  const handlePlayPageAyahQueue = (
    startAyah: AyahItem,
    pageAyahs: AyahItem[]
  ) => {
    const folder = settings.defaultReciterFolder || "Alafasy_128kbps";
    const queue: AyahQueueEntry[] = pageAyahs.map((a) => ({
      surahNumber: a.surah.number,
      ayahNumber: a.numberInSurah,
      globalAyahNumber: a.number,
      surahName: a.surah.name,
      page: a.page,
    }));
    const startIdx = Math.max(
      0,
      queue.findIndex((q) => q.globalAyahNumber === startAyah.number)
    );
    const current = queue[startIdx] || queue[0];
    if (!current) return;

    setAudioTrack({
      title: `${current.surahName} · الآية ${toArabicIndic(current.ayahNumber)}`,
      subtitle: `تلاوة متصلة · صفحة ${toArabicIndic(current.page)}`,
      audioUrl: getEveryAyahUrl(folder, current.surahNumber, current.ayahNumber),
      reciterId: settings.defaultReciterId,
      surahNumber: current.surahNumber,
      ayahNumber: current.ayahNumber,
      globalAyahNumber: current.globalAyahNumber,
      page: current.page,
      mode: "ayah",
      queue,
      queueIndex: startIdx,
    });
  };

  const handleAdvanceAyahQueue = async (delta: number) => {
    if (!audioTrack || audioTrack.mode !== "ayah" || !audioTrack.queue?.length) {
      return;
    }
    const folder = settings.defaultReciterFolder || "Alafasy_128kbps";
    const nextIdx = (audioTrack.queueIndex ?? 0) + delta;

    if (nextIdx >= 0 && nextIdx < audioTrack.queue.length) {
      const target = audioTrack.queue[nextIdx];
      setAudioTrack({
        ...audioTrack,
        title: `${target.surahName} · الآية ${toArabicIndic(target.ayahNumber)}`,
        subtitle: `تلاوة متصلة · صفحة ${toArabicIndic(target.page)}`,
        audioUrl: getEveryAyahUrl(folder, target.surahNumber, target.ayahNumber),
        surahNumber: target.surahNumber,
        ayahNumber: target.ayahNumber,
        globalAyahNumber: target.globalAyahNumber,
        page: target.page,
        queueIndex: nextIdx,
      });
      return;
    }

    // Reached end of page -> turn to next page and continue seamlessly
    if (delta > 0 && audioTrack.page && audioTrack.page < 604) {
      const nextPage = audioTrack.page + 1;
      try {
        const nextPageData = await fetchMushafPage(
          nextPage,
          settings.showTranslation
        );
        if (nextPageData.ayahs?.length) {
          handleChangePage(nextPage);
          handlePlayPageAyahQueue(nextPageData.ayahs[0], nextPageData.ayahs);
        }
      } catch {
        // Ignore network failure during auto-turn
      }
    }
  };

  const handlePlaySurah = (
    reciter: ReciterItem,
    moshaf: MoshafItem,
    surahNumber: number,
    surahName: string
  ) => {
    const audioUrl = `${moshaf.server}${pad3(surahNumber)}.mp3`;
    setActiveReciterObj({ reciter, moshaf });
    setAudioTrack({
      title: surahName,
      subtitle: `${reciter.name} · ${moshaf.name}`,
      audioUrl,
      reciterId: reciter.id,
      surahNumber,
      mode: "surah",
    });
    saveLastAudio({
      reciterId: reciter.id,
      reciterName: reciter.name,
      moshafName: moshaf.name,
      surahNumber,
      surahName,
      currentTime: 0,
      audioUrl,
    });
  };

  const handleAdjacentSurah = (delta: number) => {
    if (!audioTrack || !activeReciterObj || !meta) return;
    const nextNum = audioTrack.surahNumber + delta;
    if (nextNum < 1 || nextNum > 114) return;
    const surahMeta = meta.surahs.references.find((s) => s.number === nextNum);
    if (!surahMeta) return;
    handlePlaySurah(
      activeReciterObj.reciter,
      activeReciterObj.moshaf,
      nextNum,
      surahMeta.name
    );
  };

  const navigateTo = (view: AppView) => {
    setActiveView(view);
    setMoreMenuOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const currentAyahBookmark = selectedAyah
    ? bookmarkAyahs.find((b) => b.globalAyahNumber === selectedAyah.number)
    : undefined;
  const currentSurahAyahCount =
    meta?.surahs.references.find((s) => s.number === lastPosition.surahNumber)
      ?.numberOfAyahs ?? lastPosition.ayahNumber;
  const activePrimaryView: AppView =
    activeView === "home" || activeView === "mushaf" ? activeView : "reciters";

  return (
    <div className={activeView === "mushaf" ? "mushaf-app-frame flex flex-col" : "min-h-screen flex flex-col bg-[#F7F4FB] dark:bg-[#15111C] text-[#30253D] dark:text-[#F4EEF8]"}>
      {/* Top Navigation Bar (Strict 3-zone contract on desktop, compact sticky on mobile) */}
      {activeView !== "mushaf" && (
      <header className="sticky top-0 z-30 h-16 bg-white/85 dark:bg-[#1A1523]/90 backdrop-blur-xl border-b border-[#E8E0F0] dark:border-[#33283F] shadow-[0_4px_24px_rgba(53,34,79,0.04)]">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4 sm:gap-8">
          {/* Brand mark */}
          <button
            type="button"
            onClick={() => navigateTo("home")}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#805AB1] to-[#55377F] text-[#F8EAC0] shadow-md shadow-violet-950/15"><MoonStar className="h-5 w-5" /></span>
            <span className="font-display text-xl sm:text-2xl font-bold text-[#563A7C] dark:text-[#E4C987]">{t.appName}</span>
          </button>

          {/* Three primary destinations; other tools remain available in the secondary menu. */}
          <nav className="hidden lg:flex items-center gap-1.5 text-sm font-medium text-[#6E6278] dark:text-[#C4B9D0]">
            {[
              { id: "home", label: "الرئيسية", icon: Home },
              { id: "mushaf", label: "المصحف", icon: BookOpen },
              { id: "reciters", label: "استكشاف", icon: Compass },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id as AppView)}
                className={`whitespace-nowrap shrink-0 inline-flex items-center gap-2 px-3 py-2 rounded-xl transition-colors ${
                  activePrimaryView === item.id
                    ? "bg-[#F0EAF7] dark:bg-[#322640] text-[#634291] dark:text-[#E4C987] font-bold"
                    : "hover:bg-[#F7F3FA] dark:hover:bg-[#251D30] hover:text-[#563A7C] dark:hover:text-white"
                }`}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigateTo("mushaf")}
              className="hidden lg:inline-flex min-h-[42px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#7650A7] to-[#56377F] text-white text-xs font-bold shadow-md shadow-violet-950/15 hover:brightness-105 transition whitespace-nowrap shrink-0"
            >
              {t.openMushaf}
            </button>

            <button
              type="button"
              onClick={() => setMoreMenuOpen((o) => !o)}
              aria-label="القائمة الكاملة"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-[#F0EAF7] dark:hover:bg-[#2A2235] text-[#634291] dark:text-[#E4C987]"
            >
              {moreMenuOpen ? (
                <X className="w-5 h-5" />
              ) : (
                <Menu className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>
      </header>
      )}
      {activeView !== "mushaf" && <OfflineIndicator />}

      {/* Secondary tools remain available without crowding the three main destinations. */}
      {moreMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/45 backdrop-blur-xs flex justify-end"
          onClick={() => setMoreMenuOpen(false)}
        >
          <aside
            className="w-80 max-w-[88vw] h-full bg-[#FFFDFF] dark:bg-[#1C1726] border-l border-[#E8E0F0] dark:border-[#382D46] p-5 space-y-4 overflow-y-auto shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#ECE4F2] dark:border-[#382D46]">
              <span className="flex items-center gap-2 font-display text-xl font-bold text-[#563A7C] dark:text-[#E4C987]">
                <MoonStar className="h-5 w-5" /> المزيد من الأدوات
              </span>
              <button
                type="button"
                onClick={() => setMoreMenuOpen(false)}
                className="w-10 h-10 flex items-center justify-center rounded-xl hover:bg-[#F0EAF7] dark:hover:bg-[#2A2235]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1">
              {[
                { id: "scores", label: "التقدم والإنجاز", icon: Trophy },
                { id: "profile", label: "الحساب", icon: UserRound },
                { id: "tafsir", label: "التفسير (السعدي وابن كثير)", icon: BookMarked },
                { id: "tasmee", label: "التسميع الذاتي", icon: Mic },
                { id: "hifz", label: "الحفظ والمراجعة", icon: Target },
                { id: "tajweed", label: "أحكام التجويد", icon: GraduationCap },
                { id: "bookmarks", label: "المفضلة والعلامات", icon: Bookmark },
                { id: "search", label: "البحث في القرآن", icon: Search },
                { id: "settings", label: "الإعدادات والتنزيلات", icon: Settings },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id as AppView)}
                    className={`w-full min-h-[50px] px-3.5 rounded-2xl flex items-center gap-3 text-sm font-semibold transition-colors ${
                      activeView === item.id
                        ? "bg-gradient-to-l from-[#6F4A9D] to-[#583781] text-white shadow-md shadow-violet-950/10"
                        : "hover:bg-[#F4EFF9] dark:hover:bg-[#2A2235] text-[#554964] dark:text-[#E2D9EB]"
                    }`}
                  >
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${activeView === item.id ? "bg-white/15" : "bg-[#F0EAF7] text-[#705098] dark:bg-[#332740] dark:text-[#D6BEEC]"}`}><Icon className="w-4 h-4" /></span>
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Container */}
      <main
        className={activeView === "mushaf" ? "mushaf-app-main flex-1 w-full" : `flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-7 ${
          audioTrack ? "pb-36 lg:pb-28" : "pb-24 lg:pb-10"
        }`}
      >
        {activeView === "home" && (
          <HomeView
            lastPosition={lastPosition}
            confirmedReadPages={confirmedReadPages}
            onNavigate={navigateTo}
            onResumeMushaf={() => {
              setCurrentPage(lastPosition.page);
              navigateTo("mushaf");
            }}
            onOpenSurah={(surahNumber) =>
              handleJumpToSurahAyah(surahNumber, 1)
            }
            onStartTasmee={(surahNumber, fromAyah, toAyah) => {
              setTasmeeInitialRange({ surahNumber, fromAyah, toAyah });
              navigateTo("tasmee");
            }}
          />
        )}

        {activeView === "scores" && (
          <ScoresView
            meta={meta}
            confirmedReadPages={confirmedReadPages}
            sessions={tasmeeSessions}
            plans={hifzPlans}
            lastPosition={lastPosition}
            onOpenSurah={(surahNumber) =>
              handleJumpToSurahAyah(surahNumber, 1)
            }
            onNavigate={navigateTo}
          />
        )}

        {activeView === "profile" && (
          <ProfileView
            lastPosition={lastPosition}
            confirmedReadPages={confirmedReadPages}
            sessions={tasmeeSessions}
            bookmarksCount={bookmarkAyahs.length + bookmarkPages.length}
            onNavigate={navigateTo}
          />
        )}

        {activeView === "mushaf" && (
          <MushafReader
            pageNumber={currentPage}
            meta={meta}
            fontSize={settings.fontSize}
            viewMode={settings.mushafViewMode}
            showTranslation={settings.showTranslation}
            theme={settings.theme}
            defaultTafsir={settings.defaultTafsir}
            bookmarkAyahs={bookmarkAyahs}
            bookmarkPages={bookmarkPages}
            confirmedReadPages={confirmedReadPages}
            playingGlobalAyah={
              audioTrack?.mode === "ayah"
                ? (audioTrack.globalAyahNumber ?? null)
                : null
            }
            onChangePage={handleChangePage}
            onChangeFontSize={(size) => updateSettings({ fontSize: size })}
            onChangeViewMode={(mode) =>
              updateSettings({ mushafViewMode: mode })
            }
            onSelectAyah={(ayah) => setSelectedAyah(ayah)}
            onTogglePageBookmark={handleTogglePageBookmark}
            onToggleConfirmedReadPage={handleToggleConfirmedReadPage}
            onPlayPageAudio={(ayah, pageAyahs) =>
              handlePlayPageAyahQueue(ayah, pageAyahs)
            }
            onOpenSearch={() => navigateTo("search")}
            onStartTasmeePage={(surahNumber, fromAyah, toAyah) => {
              setTasmeeInitialRange({ surahNumber, fromAyah, toAyah });
              navigateTo("tasmee");
            }}
            onBack={() => navigateTo("home")}
            onToggleTheme={() => updateSettings({ theme: settings.theme === "dark" ? "light" : "dark" })}
          />
        )}

        {activeView === "tafsir" && (
          <TafsirView
            meta={meta}
            defaultTafsir={settings.defaultTafsir}
            onPlayAyah={handlePlaySingleAyah}
            onJumpToMushafPage={(page) => {
              handleChangePage(page);
              navigateTo("mushaf");
            }}
          />
        )}

        {activeView === "reciters" && (
          <RecitersView
            meta={meta}
            activeReciterId={audioTrack?.reciterId || null}
            activeSurahNumber={audioTrack?.surahNumber || null}
            defaultReciterId={settings.defaultReciterId}
            onPlaySurah={handlePlaySurah}
            onSetDefaultReciter={(reciter) => {
              updateSettings({
                defaultReciterId: reciter.id,
                defaultReciterFolder:
                  reciter.everyAyahMurattal || settings.defaultReciterFolder,
              });
            }}
          />
        )}

        {activeView === "tasmee" && (
          <SmartTasmeeView
            meta={meta}
            settings={settings}
            initialRange={tasmeeInitialRange}
            sessions={tasmeeSessions}
            onSaveSession={(session) => {
              setTasmeeSessions((prev) => {
                const next = [session, ...prev].slice(0, 30);
                saveTasmeeSessions(next);
                return next;
              });
            }}
            onPlayExampleAyah={handlePlaySingleAyah}
          />
        )}

        {activeView === "hifz" && (
          <HifzView
            meta={meta}
            plans={hifzPlans}
            onAddPlan={(plan) => {
              setHifzPlans((prev) => {
                const next = [plan, ...prev];
                saveHifzPlans(next);
                return next;
              });
            }}
            onUpdatePlan={(updated) => {
              setHifzPlans((prev) => {
                const next = prev.map((p) =>
                  p.id === updated.id ? updated : p
                );
                saveHifzPlans(next);
                return next;
              });
            }}
            onDeletePlan={(id) => {
              setHifzPlans((prev) => {
                const next = prev.filter((p) => p.id !== id);
                saveHifzPlans(next);
                return next;
              });
            }}
            onLaunchTasmee={(surahNumber, fromAyah, toAyah) => {
              setTasmeeInitialRange({ surahNumber, fromAyah, toAyah });
              navigateTo("tasmee");
            }}
          />
        )}

        {activeView === "tajweed" && (
          <TajweedView
            onPlayExampleAyah={(surahNumber, ayahNumber, title) =>
              handlePlaySingleAyah(surahNumber, ayahNumber, 0, title)
            }
            onPracticeInTasmee={(surahNumber, ayahNumber) => {
              setTasmeeInitialRange({
                surahNumber,
                fromAyah: ayahNumber,
                toAyah: ayahNumber,
              });
              navigateTo("tasmee");
            }}
          />
        )}

        {activeView === "search" && (
          <SearchView
            meta={meta}
            onJumpToPage={(page) => {
              handleChangePage(page);
              navigateTo("mushaf");
            }}
            onJumpToSurahAyah={handleJumpToSurahAyah}
          />
        )}

        {activeView === "bookmarks" && (
          <BookmarksView
            meta={meta}
            lastPosition={lastPosition}
            bookmarkAyahs={bookmarkAyahs}
            bookmarkPages={bookmarkPages}
            favoriteSurahs={favoriteSurahs}
            onJumpToPage={(page) => {
              handleChangePage(page);
              navigateTo("mushaf");
            }}
            onJumpToSurah={(surahNum) => handleJumpToSurahAyah(surahNum, 1)}
            onRemoveAyahBookmark={(id) => {
              setBookmarkAyahs((prev) => {
                const next = prev.filter((b) => b.id !== id);
                saveBookmarkAyahs(next);
                return next;
              });
            }}
            onRemovePageBookmark={(page) => {
              setBookmarkPages((prev) => {
                const next = prev.filter((p) => p.page !== page);
                saveBookmarkPages(next);
                return next;
              });
            }}
            onToggleFavoriteSurah={handleToggleFavoriteSurah}
            onUpdateAyahListName={(id, listName) => {
              setBookmarkAyahs((prev) => {
                const next = prev.map((b) =>
                  b.id === id ? { ...b, listName } : b
                );
                saveBookmarkAyahs(next);
                return next;
              });
            }}
          />
        )}

        {activeView === "settings" && (
          <SettingsView settings={settings} onUpdateSettings={updateSettings} />
        )}
      </main>

      {/* Ayah Tap Tafsir & Actions Modal */}
      <AyahTafsirModal
        ayah={selectedAyah}
        defaultTafsir={settings.defaultTafsir}
        isBookmarked={Boolean(currentAyahBookmark)}
        existingNote={currentAyahBookmark?.note || ""}
        onClose={() => setSelectedAyah(null)}
        onListenAyah={(ayah) =>
          handlePlaySingleAyah(
            ayah.surah.number,
            ayah.numberInSurah,
            ayah.number,
            ayah.surah.name
          )
        }
        onToggleBookmark={handleToggleAyahBookmark}
        onStartTasmeeAyah={(ayah) => {
          setTasmeeInitialRange({
            surahNumber: ayah.surah.number,
            fromAyah: ayah.numberInSurah,
            toAyah: ayah.numberInSurah,
          });
          navigateTo("tasmee");
        }}
      />

      {/* Persistent Audio Player */}
      <AudioPlayerBar
        track={audioTrack}
        onClose={() => setAudioTrack(null)}
        onNextSurah={() => handleAdjacentSurah(1)}
        onPrevSurah={() => handleAdjacentSurah(-1)}
        onNextAyah={() => handleAdvanceAyahQueue(1)}
        onPrevAyah={() => handleAdvanceAyahQueue(-1)}
        onSaveAudioProgress={() => {}}
      />

      {/* Three primary tabs outside the reader; reader mode exposes its contextual tools. */}
      {activeView !== "mushaf" && (
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-[68px] grid-cols-3 pb-safe bg-white/95 dark:bg-[#1A1523]/95 backdrop-blur-xl border-t border-[#E8E0F0] dark:border-[#332A3F] shadow-[0_-8px_28px_rgba(53,34,79,0.08)] grid items-center">
        {[
          { id: "home", label: "الرئيسية", icon: Home },
          { id: "mushaf", label: "المصحف", icon: BookOpen },
          { id: "reciters", label: "استكشاف", icon: Compass },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activePrimaryView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => navigateTo(tab.id as AppView)}
              className={`h-full flex flex-col items-center justify-center gap-1 transition-colors ${
                isActive
                  ? "text-[#68458E] dark:text-[#E4C987] font-bold"
                  : "text-[#776B82] dark:text-[#B9AEC5]"
              }`}
            >
              <span className={`flex h-8 w-9 items-center justify-center rounded-xl transition-colors ${isActive ? "bg-[#F1EAF8] dark:bg-[#342842]" : ""}`}><Icon className="w-5 h-5" /></span>
              <span className="text-[10px] leading-none">{tab.label}</span>
            </button>
          );
        })}
      </nav>
      )}
    </div>
  );
}
