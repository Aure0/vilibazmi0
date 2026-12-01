import {useCallback, useDeferredValue, useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowDownUp,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  List,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type {
  FilmWork,
  FilterState,
  NavTab,
  SortField,
  TmdbLanguage,
  TmdbMetadata,
  ViewMode,
} from './types/film';
import {parseCsvToCatalog} from './utils/csvParser';
import {
  buildCuratedCollections,
  buildDirectorIndex,
  computeCatalogStats,
  computeFacets,
  countActiveFilters,
  DEFAULT_FILTER_STATE,
  filterAndSortWorks,
} from './utils/filterEngine';
import {decodeCacheJson, estimateCompactCacheBytes} from './utils/cacheCodec';
import {formatSizeAuto} from './utils/format';
import {resolveAssetUrl} from './utils/assetUrl';
import {
  clearTmdbCacheStore,
  deleteTmdbEntries,
  exportTmdbCacheToFile,
  getSavedApiKey,
  getSavedAutoEnrich,
  getSavedCustomCsv,
  getSavedTmdbLanguage,
  getSavedWatchlist,
  loadAllTmdbCache,
  loadStaticTmdbCacheJson,
  saveArchiveBulk,
  saveTmdbBulk,
  saveTmdbEntry,
  setSavedApiKey,
  setSavedAutoEnrich,
  setSavedCustomCsv,
  setSavedTmdbLanguage,
  setSavedWatchlist,
} from './services/storage';
import {enrichFilmFromTmdb} from './services/tmdb';
import {TopBar} from './components/TopBar';
import {EditorialHero} from './components/EditorialHero';
import {FilterSidebar} from './components/FilterSidebar';
import {FilmCard} from './components/FilmCard';
import {FilmTable} from './components/FilmTable';
import {FilmDetailModal} from './components/FilmDetailModal';
import {CollectionsView} from './components/CollectionsView';
import {DirectorsView} from './components/DirectorsView';
import {
  type BatchSyncProgress,
  DataSettingsModal,
} from './components/DataSettingsModal';

const DEFAULT_CSV_URL = resolveAssetUrl(
  'assets/aistudio/vilibazmio_archive.xlsx_-_Films_ef59c7e6.csv',
);
const PAGE_SIZE = 48;

const SORT_OPTIONS: {value: SortField; label: string}[] = [
  {value: 'director', label: 'Réalisateur'},
  {value: 'title', label: 'Titre'},
  {value: 'year', label: 'Année'},
  {value: 'quality', label: 'Qualité technique'},
  {value: 'size', label: 'Taille (Go)'},
  {value: 'versions', label: 'Nombre de versions'},
  {value: 'rating', label: 'Note TMDB'},
  {value: 'runtime', label: 'Durée'},
];

export default function App() {
  // Catalog data state
  const [works, setWorks] = useState<FilmWork[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [csvSourceLabel, setCsvSourceLabel] = useState('vilibazmio_archive.csv (embarqué)');
  const [isCustomCsv, setIsCustomCsv] = useState(false);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  // TMDB cache & settings
  const [tmdbMap, setTmdbMap] = useState<Record<string, TmdbMetadata>>({});
  const [cacheHydrated, setCacheHydrated] = useState(false);
  const tmdbMapRef = useRef<Record<string, TmdbMetadata>>({});
  tmdbMapRef.current = tmdbMap;
  const [apiKey, setApiKey] = useState<string>(() => getSavedApiKey());
  const [tmdbLang, setTmdbLang] = useState<TmdbLanguage>(() => getSavedTmdbLanguage());
  const [autoEnrichVisible, setAutoEnrichVisible] = useState<boolean>(() =>
    getSavedAutoEnrich(),
  );

  // Navigation, filters & UI state
  const [activeTab, setActiveTab] = useState<NavTab>('catalogue');
  const [filter, setFilter] = useState<FilterState>(DEFAULT_FILTER_STATE);
  const deferredFilter = useDeferredValue(filter);
  const [activeCollectionLabel, setActiveCollectionLabel] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );
  const [showFilters, setShowFilters] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  const [page, setPage] = useState<number>(1);
  const [watchlist, setWatchlist] = useState<Set<string>>(() => getSavedWatchlist());

  // Modals
  const [selectedWorkId, setSelectedWorkId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);

  // Batch TMDB synchronization
  const [syncProgress, setSyncProgress] = useState<BatchSyncProgress>({
    running: false,
    total: 0,
    done: 0,
    found: 0,
    failed: 0,
    currentTitle: '',
  });
  const batchAbortRef = useRef<AbortController | null>(null);
  const inflightIdsRef = useRef<Set<string>>(new Set());

  const loadEmbeddedCsv = useCallback(async () => {
    setLoadingCatalog(true);
    setCatalogError(null);
    try {
      const res = await fetch(DEFAULT_CSV_URL);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      if (/^\s*<!doctype\s+html/i.test(text) || /^\s*<html/i.test(text)) {
        throw new Error('Réponse HTML inattendue au lieu du fichier CSV');
      }
      const parsed = parseCsvToCatalog(text);
      setWorks(parsed.works);
      setNotice(parsed.notice);
      setCsvSourceLabel('vilibazmio_archive.csv (embarqué)');
      setIsCustomCsv(false);
    } catch (err) {
      setCatalogError(
        err instanceof Error
          ? `Impossible de charger le CSV d'archive (${err.message}).`
          : 'Impossible de charger le fichier CSV.',
      );
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  // Initial load: CSV + static ./tmdb-cache.json + IndexedDB cache
  useEffect(() => {
    const custom = getSavedCustomCsv();
    if (custom) {
      const parsed = parseCsvToCatalog(custom.text);
      setWorks(parsed.works);
      setNotice(parsed.notice);
      setCsvSourceLabel(custom.label);
      setIsCustomCsv(true);
      setLoadingCatalog(false);
    } else {
      loadEmbeddedCsv();
    }

    let cancelled = false;
    Promise.all([loadStaticTmdbCacheJson(), loadAllTmdbCache()]).then(
      async ([staticBundle, idbCache]) => {
        if (cancelled) return;
        const staticTmdb = staticBundle?.tmdb || {};
        const merged = {...staticTmdb, ...idbCache};
        if (Object.keys(merged).length > 0) {
          setTmdbMap(merged);
        }
        setCacheHydrated(true);

        // Background-hydrate IndexedDB with any new entries from self-hosted ./tmdb-cache.json
        const missingInIdb = Object.values(staticTmdb).filter((e) => !idbCache[e.workId]);
        if (missingInIdb.length > 0) {
          void saveTmdbBulk(missingInIdb);
        }
        if (staticBundle && Object.keys(staticBundle.archive).length > 0) {
          void saveArchiveBulk(Object.values(staticBundle.archive));
        }
      },
    );

    return () => {
      cancelled = true;
    };
  }, [loadEmbeddedCsv]);

  // Derived catalog data
  const stats = useMemo(() => computeCatalogStats(works, tmdbMap), [works, tmdbMap]);
  const facets = useMemo(
    () => computeFacets(works, tmdbMap, tmdbLang),
    [works, tmdbMap, tmdbLang],
  );
  const directors = useMemo(() => buildDirectorIndex(works), [works]);
  const collections = useMemo(
    () => buildCuratedCollections(works, tmdbMap, tmdbLang),
    [works, tmdbMap, tmdbLang],
  );

  // Effective filter (uses deferredFilter for smooth typing & forces watchlistOnly in "Ma liste")
  const effectiveFilter = useMemo<FilterState>(
    () =>
      activeTab === 'maliste'
        ? {...deferredFilter, watchlistOnly: true}
        : deferredFilter,
    [activeTab, deferredFilter],
  );

  const filteredWorks = useMemo(
    () => filterAndSortWorks(works, effectiveFilter, tmdbMap, watchlist, tmdbLang),
    [works, effectiveFilter, tmdbMap, watchlist, tmdbLang],
  );

  const filteredFilesCount = useMemo(
    () => filteredWorks.reduce((acc, w) => acc + w.versionCount, 0),
    [filteredWorks],
  );

  const filteredSizeGb = useMemo(
    () => filteredWorks.reduce((acc, w) => acc + w.totalSizeGb, 0),
    [filteredWorks],
  );

  const totalPages = Math.max(1, Math.ceil(filteredWorks.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageWorks = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredWorks.slice(start, start + PAGE_SIZE);
  }, [filteredWorks, safePage]);

  // Reset pagination whenever filters or tab change
  useEffect(() => {
    setPage(1);
  }, [filter, activeTab]);

  // Spotlight film for editorial hero (prefers an enriched film with backdrop, else Seven Samurai 4K)
  const spotlightWork = useMemo(() => {
    if (works.length === 0) return null;
    const enrichedWithBackdrop = works.find(
      (w) => tmdbMap[w.id] && !tmdbMap[w.id].notFound && tmdbMap[w.id].backdropPath,
    );
    if (enrichedWithBackdrop) return enrichedWithBackdrop;
    return (
      works.find((w) => w.title === 'Seven Samurai' && w.year === 1954) ||
      works.find((w) => w.bestResolutionTier === '4K' && w.versionCount > 1) ||
      works[0]
    );
  }, [works, tmdbMap]);

  const selectedWork = useMemo(
    () => (selectedWorkId ? works.find((w) => w.id === selectedWorkId) || null : null),
    [selectedWorkId, works],
  );

  // Close mobile filter slide-over on Escape and prevent background scroll on < 1024px
  useEffect(() => {
    if (!showFilters || isDesktop) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowFilters(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [showFilters, isDesktop]);

  // Enrich single film helper
  const handleEnrichSingle = useCallback(
    async (work: FilmWork) => {
      if (!apiKey.trim()) return;
      if (inflightIdsRef.current.has(work.id)) return;
      inflightIdsRef.current.add(work.id);
      try {
        const entry = await enrichFilmFromTmdb(work, apiKey);
        await saveTmdbEntry(entry);
        setTmdbMap((prev) => ({...prev, [entry.workId]: entry}));
      } catch {
        // swallow transient per-item failure
      } finally {
        inflightIdsRef.current.delete(work.id);
      }
    },
    [apiKey],
  );

  // Auto-enrich visible page smoothly (uses tmdbMapRef so completed items never abort the loop)
  useEffect(() => {
    if (!cacheHydrated || !apiKey.trim() || !autoEnrichVisible || syncProgress.running) return;
    if (activeTab !== 'catalogue' && activeTab !== 'maliste') return;

    const missing = pageWorks
      .filter((w) => !tmdbMapRef.current[w.id] && !inflightIdsRef.current.has(w.id))
      .slice(0, 16);
    if (missing.length === 0) return;

    const controller = new AbortController();
    let active = true;
    let cursor = 0;

    async function worker() {
      while (active && !controller.signal.aborted && cursor < missing.length) {
        const work = missing[cursor++];
        if (tmdbMapRef.current[work.id] || inflightIdsRef.current.has(work.id)) continue;
        inflightIdsRef.current.add(work.id);
        try {
          const entry = await enrichFilmFromTmdb(work, apiKey, controller.signal);
          if (!active) break;
          await saveTmdbEntry(entry);
          setTmdbMap((prev) => ({...prev, [entry.workId]: entry}));
        } catch {
          // ignore abort or transient network error
        } finally {
          inflightIdsRef.current.delete(work.id);
        }
      }
    }

    // 2 gentle concurrent workers for instant visible-page poster loading
    void Promise.all([worker(), worker()]);

    return () => {
      active = false;
      controller.abort();
    };
  }, [cacheHydrated, apiKey, autoEnrichVisible, pageWorks, activeTab, syncProgress.running]);

  // Handlers
  const updateFilter = useCallback((patch: Partial<FilterState>) => {
    setFilter((prev) => ({...prev, ...patch}));
  }, []);

  const resetFilters = useCallback(() => {
    setFilter(DEFAULT_FILTER_STATE);
    setActiveCollectionLabel(null);
  }, []);

  const handleSelectWork = useCallback((work: FilmWork) => {
    setSelectedWorkId(work.id);
  }, []);

  const toggleWatchlist = useCallback((workId: string) => {
    setWatchlist((prev) => {
      const next = new Set(prev);
      if (next.has(workId)) next.delete(workId);
      else next.add(workId);
      setSavedWatchlist(next);
      return next;
    });
  }, []);

  const handleSaveApiKey = useCallback((key: string) => {
    setApiKey(key);
    setSavedApiKey(key);
  }, []);

  const handleChangeTmdbLang = useCallback((lang: TmdbLanguage) => {
    setTmdbLang(lang);
    setSavedTmdbLanguage(lang);
  }, []);

  const handleChangeAutoEnrich = useCallback((enabled: boolean) => {
    setAutoEnrichVisible(enabled);
    setSavedAutoEnrich(enabled);
  }, []);

  const handleUpdateTmdbEntry = useCallback(async (entry: TmdbMetadata) => {
    await saveTmdbEntry(entry);
    setTmdbMap((prev) => ({...prev, [entry.workId]: entry}));
  }, []);

  const runBatchOnTargets = useCallback(
    async (targets: FilmWork[]) => {
      if (!apiKey.trim() || syncProgress.running || targets.length === 0) return;

      const controller = new AbortController();
      batchAbortRef.current = controller;

      setSyncProgress({
        running: true,
        total: targets.length,
        done: 0,
        found: 0,
        failed: 0,
        currentTitle: targets[0].title,
      });

      const CONCURRENCY = 4;
      let cursor = 0;
      let done = 0;
      let found = 0;
      let failed = 0;
      let latestTitle = targets[0].title;
      let pendingBatch: TmdbMetadata[] = [];

      const flushPending = async () => {
        if (pendingBatch.length === 0) return;
        const toFlush = pendingBatch;
        pendingBatch = [];
        await saveTmdbBulk(toFlush);
        setTmdbMap((prev) => {
          const next = {...prev};
          for (const item of toFlush) next[item.workId] = item;
          return next;
        });
      };

      async function worker() {
        while (!controller.signal.aborted && cursor < targets.length) {
          const work = targets[cursor++];
          latestTitle = work.title;
          try {
            const entry = await enrichFilmFromTmdb(work, apiKey, controller.signal);
            pendingBatch.push(entry);
            if (entry.notFound) failed++;
            else found++;
          } catch {
            if (controller.signal.aborted) break;
            failed++;
          }
          done++;
          if (pendingBatch.length >= 4 || done === targets.length) {
            await flushPending();
          }
          setSyncProgress({
            running: !controller.signal.aborted,
            total: targets.length,
            done,
            found,
            failed,
            currentTitle: latestTitle,
          });
        }
      }

      await Promise.all(Array.from({length: CONCURRENCY}, () => worker()));
      await flushPending();

      setSyncProgress((prev) => ({...prev, running: false}));
      batchAbortRef.current = null;
    },
    [apiKey, syncProgress.running],
  );

  const handleStartBatchSync = useCallback(
    async (scope: 'filtered' | 'all') => {
      const pool = scope === 'filtered' ? filteredWorks : works;
      const targets = pool.filter((w) => !tmdbMapRef.current[w.id]);
      await runBatchOnTargets(targets);
    },
    [filteredWorks, works, runBatchOnTargets],
  );

  const handleRetryNotFound = useCallback(async () => {
    const notFoundIds = Object.values(tmdbMapRef.current)
      .filter((e) => e.notFound)
      .map((e) => e.workId);
    if (notFoundIds.length === 0) return;
    await deleteTmdbEntries(notFoundIds);
    const notFoundSet = new Set(notFoundIds);
    setTmdbMap((prev) => {
      const next = {...prev};
      for (const id of notFoundIds) delete next[id];
      return next;
    });
    const targets = works.filter((w) => notFoundSet.has(w.id));
    await runBatchOnTargets(targets);
  }, [works, runBatchOnTargets]);

  const handleStopBatchSync = useCallback(() => {
    batchAbortRef.current?.abort();
    setSyncProgress((prev) => ({...prev, running: false}));
  }, []);

  const handleExportCacheJson = useCallback(async () => {
    return exportTmdbCacheToFile(tmdbMapRef.current, true);
  }, []);

  const handleImportCacheJson = useCallback(
    async (
      jsonText: string,
    ): Promise<{imported: number; archiveImported?: number; error?: string}> => {
      try {
        const parsed = JSON.parse(jsonText);
        const decoded = decodeCacheJson(parsed);
        if (!decoded) {
          return {imported: 0, error: 'Format JSON non reconnu.'};
        }
        const tmdbList = Object.values(decoded.tmdb);
        const archiveList = Object.values(decoded.archive);
        if (tmdbList.length === 0 && archiveList.length === 0) {
          return {imported: 0, error: 'Aucune fiche TMDB valide trouvée dans ce fichier.'};
        }
        if (tmdbList.length > 0) {
          await saveTmdbBulk(tmdbList);
          setTmdbMap((prev) => {
            const next = {...prev};
            for (const entry of tmdbList) next[entry.workId] = entry;
            return next;
          });
        }
        if (archiveList.length > 0) {
          await saveArchiveBulk(archiveList);
        }
        return {imported: tmdbList.length, archiveImported: archiveList.length};
      } catch {
        return {imported: 0, error: 'Le fichier JSON est invalide.'};
      }
    },
    [],
  );

  const handleClearCache = useCallback(async () => {
    await clearTmdbCacheStore();
    setTmdbMap({});
  }, []);

  const handleImportCsvText = useCallback((csvText: string, label: string) => {
    const parsed = parseCsvToCatalog(csvText);
    setWorks(parsed.works);
    setNotice(parsed.notice);
    setCsvSourceLabel(label);
    setIsCustomCsv(true);
    setSavedCustomCsv(csvText, label);
    setFilter(DEFAULT_FILTER_STATE);
    setActiveCollectionLabel(null);
    return {worksCount: parsed.works.length, filesCount: parsed.releases.length};
  }, []);

  const handleResetCsv = useCallback(() => {
    setSavedCustomCsv(null);
    setFilter(DEFAULT_FILTER_STATE);
    setActiveCollectionLabel(null);
    loadEmbeddedCsv();
  }, [loadEmbeddedCsv]);

  const handleApplyCollection = useCallback(
    (patch: Partial<FilterState>, label: string) => {
      setFilter({...DEFAULT_FILTER_STATE, ...patch});
      setActiveCollectionLabel(label);
      setActiveTab('catalogue');
      window.scrollTo({top: 0, behavior: 'smooth'});
    },
    [],
  );

  const handleJumpToDirector = useCallback((directorName: string) => {
    setFilter({...DEFAULT_FILTER_STATE, director: directorName, sortBy: 'year', sortOrder: 'asc'});
    setActiveCollectionLabel(`Rétrospective : ${directorName}`);
    setActiveTab('catalogue');
    window.scrollTo({top: 0, behavior: 'smooth'});
  }, []);

  const handleJumpToGenre = useCallback((genreName: string) => {
    setFilter({...DEFAULT_FILTER_STATE, genres: [genreName]});
    setActiveCollectionLabel(`Genre : ${genreName}`);
    setActiveTab('catalogue');
  }, []);

  const activeFiltersCount = countActiveFilters(filter);
  const filteredUnenrichedCount = useMemo(
    () => filteredWorks.filter((w) => !tmdbMap[w.id]).length,
    [filteredWorks, tmdbMap],
  );
  const totalUnenrichedCount = useMemo(
    () => works.filter((w) => !tmdbMap[w.id]).length,
    [works, tmdbMap],
  );
  const notFoundCount = useMemo(
    () => Object.values(tmdbMap).filter((e) => e.notFound).length,
    [tmdbMap],
  );
  const estimatedCacheBytes = useMemo(
    () => (settingsOpen && stats.enrichedCount > 0 ? estimateCompactCacheBytes(tmdbMap) : 0),
    [settingsOpen, stats.enrichedCount, tmdbMap],
  );

  return (
    <div className="min-h-screen bg-[#0B0B0C] text-[#F3EFE6]">
      <TopBar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          if (tab !== 'catalogue') setActiveCollectionLabel(null);
        }}
        watchlistCount={watchlist.size}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {activeTab === 'catalogue' && !loadingCatalog && !catalogError && (
        <EditorialHero
          spotlightWork={spotlightWork}
          spotlightTmdb={spotlightWork ? tmdbMap[spotlightWork.id] : undefined}
          stats={stats}
          lang={tmdbLang}
          notice={notice}
          hasTmdbKey={Boolean(apiKey)}
          onInspectSpotlight={(w) => setSelectedWorkId(w.id)}
          onOpenSettings={() => setSettingsOpen(true)}
          onQuickFilter4K={() => {
            handleApplyCollection(
              {resolutions: ['4K'], sortBy: 'size', sortOrder: 'desc'},
              'Masters 4K UHD & 2160p',
            );
          }}
        />
      )}

      <main className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8">
        {loadingCatalog ? (
          <div className="flex min-h-[45vh] flex-col items-center justify-center text-center">
            <p className="font-serif text-2xl text-[#F3EFE6]">
              Chargement de la cinémathèque…
            </p>
            <p className="mt-2 font-mono text-xs text-[#8A867E]">
              Indexation des 1 737 fichiers Archive.org et extraction des spécifications techniques
            </p>
          </div>
        ) : catalogError ? (
          <div
            role="alert"
            className="mx-auto max-w-xl rounded-md border border-[#E5989B]/40 bg-[#141416] p-6 text-center"
          >
            <h2 className="font-serif text-2xl text-[#F3EFE6]">
              Impossible de charger le catalogue
            </h2>
            <p className="mt-2 text-sm text-[#A39F97]">{catalogError}</p>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="mt-4 rounded-md bg-[#D4A359] px-4 py-2 text-xs font-semibold text-[#0B0B0C]"
            >
              Importer un fichier CSV manuellement
            </button>
          </div>
        ) : activeTab === 'collections' ? (
          <CollectionsView
            collections={collections}
            tmdbMap={tmdbMap}
            lang={tmdbLang}
            onApplyCollection={handleApplyCollection}
            onSelectWork={(w) => setSelectedWorkId(w.id)}
          />
        ) : activeTab === 'realisateurs' ? (
          <DirectorsView
            directors={directors}
            onSelectDirector={handleJumpToDirector}
          />
        ) : (
          /* CATALOGUE & MA LISTE WORKSPACE */
          <div className="space-y-6">
            {/* Heading for Watchlist tab */}
            {activeTab === 'maliste' && (
              <div className="border-b border-white/[0.08] pb-4">
                <h1 className="font-serif text-3xl font-medium text-[#F3EFE6]">
                  Ma liste de visionnage ({watchlist.size})
                </h1>
                <p className="mt-1 text-sm text-[#8A867E]">
                  Sélection personnelle sauvegardée localement dans votre navigateur.
                </p>
              </div>
            )}

            {/* Active collection banner */}
            {activeCollectionLabel && activeTab === 'catalogue' && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#D4A359]/35 bg-[#161411] px-4 py-3">
                <div className="text-sm">
                  <span className="text-[#8A867E]">Sélection active : </span>
                  <span className="font-serif text-lg font-medium text-[#F3EFE6]">
                    {activeCollectionLabel}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D4A359] hover:text-[#E2B671]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Revenir à tout le catalogue</span>
                </button>
              </div>
            )}

            {/* Workspace Toolbar: Search, Filter Toggle, Sort, View Mode, TMDB Language */}
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-1 items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowFilters((s) => !s)}
                  aria-expanded={showFilters}
                  className={`inline-flex items-center gap-2 rounded-md border px-3.5 py-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    showFilters
                      ? 'border-[#D4A359]/60 bg-[#D4A359]/10 text-[#D4A359]'
                      : 'border-white/15 bg-[#141416] text-[#F3EFE6] hover:border-white/30'
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    Filtres{activeFiltersCount > 0 ? ` (${activeFiltersCount})` : ''}
                  </span>
                </button>

                <div className="relative flex-1 max-w-xl">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E6B64]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    aria-label="Rechercher dans tout le catalogue"
                    placeholder="Rechercher un titre, réalisateur, acteur, année, codec, identifiant Archive.org..."
                    value={filter.query}
                    onChange={(e) => updateFilter({query: e.target.value})}
                    className="w-full rounded-md border border-white/15 bg-[#141416] py-2.5 pl-10 pr-9 text-sm text-[#F3EFE6] placeholder:text-[#6E6B64] focus:border-[#D4A359]"
                  />
                  {filter.query && (
                    <button
                      type="button"
                      onClick={() => updateFilter({query: ''})}
                      aria-label="Effacer la recherche"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#8A867E] hover:text-[#F3EFE6]"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {/* Sort control */}
                <div className="flex items-center gap-1.5">
                  <label htmlFor="catalog-sort" className="sr-only">
                    Trier par
                  </label>
                  <select
                    id="catalog-sort"
                    value={filter.sortBy}
                    onChange={(e) => updateFilter({sortBy: e.target.value as SortField})}
                    className="rounded-md border border-white/15 bg-[#141416] px-3 py-2 text-xs text-[#F3EFE6]"
                  >
                    {SORT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        Tri : {opt.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      updateFilter({
                        sortOrder: filter.sortOrder === 'asc' ? 'desc' : 'asc',
                      })
                    }
                    aria-label={
                      filter.sortOrder === 'asc'
                        ? 'Ordre croissant — basculer en décroissant'
                        : 'Ordre décroissant — basculer en croissant'
                    }
                    className="inline-flex h-9 items-center gap-1 rounded-md border border-white/15 bg-[#141416] px-2.5 font-mono text-xs text-[#A39F97] hover:border-white/30 hover:text-[#F3EFE6]"
                  >
                    <ArrowDownUp className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{filter.sortOrder === 'asc' ? 'A→Z' : 'Z→A'}</span>
                  </button>
                </div>

                {/* TMDB Language quick selector */}
                <div
                  role="group"
                  aria-label="Langue TMDB"
                  className="flex items-center rounded-md border border-white/15 bg-[#141416] p-0.5 font-mono text-[11px]"
                >
                  <button
                    type="button"
                    aria-pressed={tmdbLang === 'fr-FR'}
                    onClick={() => handleChangeTmdbLang('fr-FR')}
                    className={`rounded px-2 py-1.5 transition-colors ${
                      tmdbLang === 'fr-FR'
                        ? 'bg-[#25252A] text-[#F3EFE6]'
                        : 'text-[#8A867E] hover:text-[#F3EFE6]'
                    }`}
                  >
                    FR
                  </button>
                  <button
                    type="button"
                    aria-pressed={tmdbLang === 'en-US'}
                    onClick={() => handleChangeTmdbLang('en-US')}
                    className={`rounded px-2 py-1.5 transition-colors ${
                      tmdbLang === 'en-US'
                        ? 'bg-[#25252A] text-[#F3EFE6]'
                        : 'text-[#8A867E] hover:text-[#F3EFE6]'
                    }`}
                  >
                    EN
                  </button>
                </div>

                {/* Grid / Table view mode switcher */}
                <div
                  role="group"
                  aria-label="Mode d'affichage"
                  className="flex items-center rounded-md border border-white/15 bg-[#141416] p-0.5 text-xs"
                >
                  <button
                    type="button"
                    aria-pressed={viewMode === 'grid'}
                    onClick={() => setViewMode('grid')}
                    className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 transition-colors whitespace-nowrap ${
                      viewMode === 'grid'
                        ? 'bg-[#25252A] text-[#F3EFE6]'
                        : 'text-[#8A867E] hover:text-[#F3EFE6]'
                    }`}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Grille</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={viewMode === 'table'}
                    onClick={() => setViewMode('table')}
                    className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 transition-colors whitespace-nowrap ${
                      viewMode === 'table'
                        ? 'bg-[#25252A] text-[#F3EFE6]'
                        : 'text-[#8A867E] hover:text-[#F3EFE6]'
                    }`}
                  >
                    <List className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Index</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Result Counter & Quick Summary Line */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-3 text-xs text-[#8A867E]">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono tabular-nums">
                <span className="text-[#F3EFE6]">
                  {filteredWorks.length.toLocaleString('fr-FR')} œuvre
                  {filteredWorks.length > 1 ? 's' : ''}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {filteredFilesCount.toLocaleString('fr-FR')} fichier
                  {filteredFilesCount > 1 ? 's' : ''}
                </span>
                <span aria-hidden="true">·</span>
                <span>{formatSizeAuto(filteredSizeGb)}</span>
              </div>

              {activeFiltersCount > 0 && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D4A359] hover:text-[#E2B671]"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>Effacer tous les filtres ({activeFiltersCount})</span>
                </button>
              )}
            </div>

            {/* Mobile Filter Slide-Over Sheet (mounted only when < lg) */}
            {showFilters && !isDesktop && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Filtres du catalogue"
                className="fixed inset-0 z-50 flex"
              >
                <div
                  className="fixed inset-0 bg-black/75 backdrop-blur-xs"
                  onClick={() => setShowFilters(false)}
                />
                <div className="relative z-10 flex h-full w-full max-w-sm flex-col bg-[#0B0B0C] shadow-2xl border-r border-white/10">
                  <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3.5">
                    <span className="font-serif text-xl font-medium text-[#F3EFE6]">
                      Filtres avancés
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowFilters(false)}
                      aria-label="Fermer les filtres"
                      className="flex h-8 w-8 items-center justify-center rounded border border-white/15 bg-[#141416] text-[#F3EFE6]"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="flex-1 overflow-y-auto p-3">
                    <FilterSidebar
                      filter={filter}
                      facets={facets}
                      enrichedCount={stats.enrichedCount}
                      onChange={updateFilter}
                      onReset={resetFilters}
                    />
                  </div>
                  <div className="border-t border-white/[0.08] bg-[#111113] p-3">
                    <button
                      type="button"
                      onClick={() => setShowFilters(false)}
                      className="w-full rounded-md bg-[#D4A359] py-2.5 text-xs font-semibold text-[#0B0B0C] hover:bg-[#E2B671]"
                    >
                      Voir {filteredWorks.length.toLocaleString('fr-FR')} œuvre
                      {filteredWorks.length > 1 ? 's' : ''}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Main 2-column layout: Desktop Sidebar + Results */}
            <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
              {showFilters && isDesktop && (
                <div className="lg:col-span-3">
                  <FilterSidebar
                    filter={filter}
                    facets={facets}
                    enrichedCount={stats.enrichedCount}
                    onChange={updateFilter}
                    onReset={resetFilters}
                  />
                </div>
              )}

              <div className={showFilters && isDesktop ? 'lg:col-span-9' : 'lg:col-span-12'}>
                {filteredWorks.length === 0 ? (
                  <div className="rounded-md border border-white/[0.08] bg-[#111113] px-6 py-16 text-center">
                    <h2 className="font-serif text-2xl font-medium text-[#F3EFE6]">
                      {activeTab === 'maliste' && watchlist.size === 0
                        ? 'Votre liste de visionnage est vide'
                        : 'Aucun film ne correspond à ces critères'}
                    </h2>
                    <p className="mx-auto mt-2 max-w-md text-sm text-[#8A867E]">
                      {activeTab === 'maliste' && watchlist.size === 0
                        ? 'Ajoutez des films depuis le catalogue en cliquant sur l’icône marque-page d’une carte ou d’une fiche.'
                        : 'Essayez d’élargir votre recherche ou de réinitialiser certains filtres techniques ou cinématographiques.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        if (activeTab === 'maliste' && watchlist.size === 0) {
                          setActiveTab('catalogue');
                        } else {
                          resetFilters();
                        }
                      }}
                      className="mt-5 rounded-md bg-[#D4A359] px-4 py-2 text-xs font-semibold text-[#0B0B0C] hover:bg-[#E2B671]"
                    >
                      {activeTab === 'maliste' && watchlist.size === 0
                        ? 'Parcourir le catalogue'
                        : 'Réinitialiser les filtres'}
                    </button>
                  </div>
                ) : (
                  <>
                    {viewMode === 'grid' ? (
                      <div
                        data-testid="catalog-grid"
                        className={`grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 sm:gap-x-5 sm:gap-y-8 ${
                          showFilters
                            ? 'md:grid-cols-3 xl:grid-cols-4'
                            : 'md:grid-cols-4 xl:grid-cols-5'
                        }`}
                      >
                        {pageWorks.map((work) => (
                          <FilmCard
                            key={work.id}
                            work={work}
                            tmdb={tmdbMap[work.id]}
                            lang={tmdbLang}
                            inWatchlist={watchlist.has(work.id)}
                            onSelect={handleSelectWork}
                            onToggleWatchlist={toggleWatchlist}
                          />
                        ))}
                      </div>
                    ) : (
                      <FilmTable
                        works={pageWorks}
                        tmdbMap={tmdbMap}
                        lang={tmdbLang}
                        watchlist={watchlist}
                        onSelect={handleSelectWork}
                        onToggleWatchlist={toggleWatchlist}
                      />
                    )}

                    {/* Pagination Bar */}
                    {totalPages > 1 && (
                      <nav
                        aria-label="Pagination du catalogue"
                        className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.08] pt-6"
                      >
                        <p className="font-mono text-xs text-[#8A867E] tabular-nums">
                          Affichage de {(safePage - 1) * PAGE_SIZE + 1} à{' '}
                          {Math.min(safePage * PAGE_SIZE, filteredWorks.length)} sur{' '}
                          {filteredWorks.length.toLocaleString('fr-FR')} œuvres
                        </p>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={safePage <= 1}
                            onClick={() => {
                              setPage((p) => Math.max(1, p - 1));
                              window.scrollTo({top: 0, behavior: 'smooth'});
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-[#141416] px-3 py-2 text-xs text-[#F3EFE6] hover:border-[#D4A359] disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Précédent</span>
                          </button>

                          <span className="px-3 font-mono text-xs text-[#A39F97] tabular-nums">
                            Page {safePage} / {totalPages}
                          </span>

                          <button
                            type="button"
                            disabled={safePage >= totalPages}
                            onClick={() => {
                              setPage((p) => Math.min(totalPages, p + 1));
                              window.scrollTo({top: 0, behavior: 'smooth'});
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-[#141416] px-3 py-2 text-xs text-[#F3EFE6] hover:border-[#D4A359] disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <span>Suivant</span>
                            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </nav>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="mt-16 border-t border-white/[0.08] bg-[#09090A]">
        <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-4 px-4 py-8 text-xs text-[#8A867E] sm:flex-row sm:items-center sm:px-8">
          <div>
            <span className="font-serif text-base text-[#F3EFE6]">
              Cinémathèque Vilibazmio
            </span>
            <span aria-hidden="true" className="mx-2 text-[#6E6B64]">·</span>
            <span className="font-mono tabular-nums">
              {stats.totalWorks.toLocaleString('fr-FR')} œuvres /{' '}
              {stats.totalFiles.toLocaleString('fr-FR')} archives
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <span>Métadonnées cinéma fournies par TMDB · Fichiers hébergés sur Archive.org</span>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="text-[#D4A359] underline-offset-4 hover:underline"
            >
              Exporter cache GitHub Pages
            </button>
          </div>
        </div>
      </footer>

      {/* Film Detail Monograph Modal */}
      {selectedWork && (
        <FilmDetailModal
          work={selectedWork}
          tmdb={tmdbMap[selectedWork.id]}
          lang={tmdbLang}
          apiKey={apiKey}
          inWatchlist={watchlist.has(selectedWork.id)}
          onClose={() => setSelectedWorkId(null)}
          onToggleWatchlist={toggleWatchlist}
          onSelectDirector={handleJumpToDirector}
          onSelectGenre={handleJumpToGenre}
          onUpdateTmdb={handleUpdateTmdbEntry}
          onEnrichSingle={handleEnrichSingle}
          onOpenSettings={() => {
            setSelectedWorkId(null);
            setSettingsOpen(true);
          }}
        />
      )}

      {/* TMDB & Data Settings Modal */}
      {settingsOpen && (
        <DataSettingsModal
          apiKey={apiKey}
          tmdbLang={tmdbLang}
          autoEnrichVisible={autoEnrichVisible}
          totalWorks={stats.totalWorks}
          enrichedCount={stats.enrichedCount}
          notFoundCount={notFoundCount}
          estimatedCacheBytes={estimatedCacheBytes}
          filteredUnenrichedCount={filteredUnenrichedCount}
          totalUnenrichedCount={totalUnenrichedCount}
          csvSourceLabel={csvSourceLabel}
          isCustomCsv={isCustomCsv}
          syncProgress={syncProgress}
          onClose={() => setSettingsOpen(false)}
          onSaveApiKey={handleSaveApiKey}
          onChangeTmdbLang={handleChangeTmdbLang}
          onChangeAutoEnrich={handleChangeAutoEnrich}
          onStartBatchSync={handleStartBatchSync}
          onRetryNotFound={handleRetryNotFound}
          onStopBatchSync={handleStopBatchSync}
          onExportCacheJson={handleExportCacheJson}
          onImportCacheJson={handleImportCacheJson}
          onClearCache={handleClearCache}
          onImportCsvText={handleImportCsvText}
          onResetCsv={handleResetCsv}
        />
      )}
    </div>
  );
}
