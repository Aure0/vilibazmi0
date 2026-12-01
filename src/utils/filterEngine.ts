import type {
  AudioFormat,
  CatalogFacets,
  CatalogStats,
  CuratedCollection,
  DirectorSummary,
  EditionTag,
  FacetItem,
  FilmWork,
  FilterState,
  ResolutionTier,
  SourceType,
  TmdbLanguage,
  TmdbMetadata,
  VideoCodec,
} from '../types/film';
import {normalizeForKey} from './csvParser';
import {formatCountryName, formatLanguageName} from './format';

export const DEFAULT_FILTER_STATE: FilterState = {
  query: '',
  genres: [],
  director: '',
  decades: [],
  yearMin: null,
  yearMax: null,
  countries: [],
  languages: [],
  minRating: null,
  runtimeBucket: 'all',
  resolutions: [],
  sources: [],
  videoCodecs: [],
  audioFormats: [],
  hdrOnly: false,
  editionTags: [],
  enSubs: 'all',
  sizeMinGb: null,
  sizeMaxGb: null,
  multiVersionOnly: false,
  watchlistOnly: false,
  sortBy: 'director',
  sortOrder: 'asc',
};

export function getDisplayTitle(
  work: FilmWork,
  tmdb: TmdbMetadata | undefined,
  lang: TmdbLanguage,
): string {
  if (!tmdb || tmdb.notFound) return work.title;
  if (lang === 'fr-FR') {
    return tmdb.titleFr || tmdb.titleEn || work.title;
  }
  return tmdb.titleEn || tmdb.titleFr || work.title;
}

export function getDisplayGenres(
  tmdb: TmdbMetadata | undefined,
  lang: TmdbLanguage,
): string[] {
  if (!tmdb || tmdb.notFound) return [];
  if (lang === 'fr-FR') {
    return tmdb.genresFr.length > 0 ? tmdb.genresFr : tmdb.genresEn;
  }
  return tmdb.genresEn.length > 0 ? tmdb.genresEn : tmdb.genresFr;
}

export function getDisplayOverview(
  tmdb: TmdbMetadata | undefined,
  lang: TmdbLanguage,
): string | null {
  if (!tmdb || tmdb.notFound) return null;
  if (lang === 'fr-FR') {
    return tmdb.overviewFr || tmdb.overviewEn || null;
  }
  return tmdb.overviewEn || tmdb.overviewFr || null;
}

export function remapGenresForLanguage(
  activeGenres: string[],
  tmdbMap: Record<string, TmdbMetadata>,
  targetLang: TmdbLanguage,
): string[] {
  if (activeGenres.length === 0) return activeGenres;

  const frToEn = new Map<string, string>();
  const enToFr = new Map<string, string>();

  for (const entry of Object.values(tmdbMap)) {
    if (!entry || entry.notFound) continue;
    const len = Math.min(entry.genresFr.length, entry.genresEn.length);
    for (let i = 0; i < len; i++) {
      const fr = entry.genresFr[i];
      const en = entry.genresEn[i];
      if (fr && en) {
        if (!frToEn.has(fr)) frToEn.set(fr, en);
        if (!enToFr.has(en)) enToFr.set(en, fr);
      }
    }
  }

  const map = targetLang === 'fr-FR' ? enToFr : frToEn;
  const remapped = activeGenres.map((g) => map.get(g) || g);
  return Array.from(new Set(remapped));
}

export function countActiveFilters(filter: FilterState): number {
  let count = 0;
  if (filter.query.trim()) count++;
  if (filter.genres.length > 0) count += filter.genres.length;
  if (filter.director.trim()) count++;
  if (filter.decades.length > 0) count += filter.decades.length;
  if (filter.yearMin !== null || filter.yearMax !== null) count++;
  if (filter.countries.length > 0) count += filter.countries.length;
  if (filter.languages.length > 0) count += filter.languages.length;
  if (filter.minRating !== null) count++;
  if (filter.runtimeBucket !== 'all') count++;
  if (filter.resolutions.length > 0) count += filter.resolutions.length;
  if (filter.sources.length > 0) count += filter.sources.length;
  if (filter.videoCodecs.length > 0) count += filter.videoCodecs.length;
  if (filter.audioFormats.length > 0) count += filter.audioFormats.length;
  if (filter.hdrOnly) count++;
  if (filter.editionTags.length > 0) count += filter.editionTags.length;
  if (filter.enSubs !== 'all') count++;
  if (filter.sizeMinGb !== null || filter.sizeMaxGb !== null) count++;
  if (filter.multiVersionOnly) count++;
  if (filter.watchlistOnly) count++;
  return count;
}

export function filterAndSortWorks(
  works: FilmWork[],
  filter: FilterState,
  tmdbMap: Record<string, TmdbMetadata>,
  watchlist: Set<string>,
  lang: TmdbLanguage,
): FilmWork[] {
  const queryTokens = filter.query.trim()
    ? normalizeForKey(filter.query).split(' ').filter(Boolean)
    : [];
  const directorNorm = filter.director.trim() ? normalizeForKey(filter.director) : '';

  const filtered = works.filter((work) => {
    const tmdb = tmdbMap[work.id];
    const hasValidTmdb = Boolean(tmdb && !tmdb.notFound);

    if (filter.watchlistOnly && !watchlist.has(work.id)) {
      return false;
    }

    if (filter.multiVersionOnly && work.versionCount < 2) return false;

    if (filter.hdrOnly && !work.hasHdr) return false;

    if (filter.enSubs !== 'all' && !work.enSubsStatuses.includes(filter.enSubs)) {
      return false;
    }

    if (filter.decades.length > 0 && !filter.decades.includes(work.decade)) {
      return false;
    }

    if (filter.yearMin !== null && work.year < filter.yearMin) return false;
    if (filter.yearMax !== null && work.year > filter.yearMax) return false;

    if (filter.sizeMinGb !== null && work.maxSizeGb < filter.sizeMinGb) return false;
    if (filter.sizeMaxGb !== null && work.minSizeGb > filter.sizeMaxGb) return false;

    if (
      filter.resolutions.length > 0 &&
      !filter.resolutions.some((r) => work.resolutionTiers.includes(r))
    ) {
      return false;
    }

    if (
      filter.sources.length > 0 &&
      !filter.sources.some((s) => work.sources.includes(s))
    ) {
      return false;
    }

    if (
      filter.videoCodecs.length > 0 &&
      !filter.videoCodecs.some((c) => work.videoCodecs.includes(c))
    ) {
      return false;
    }

    if (
      filter.audioFormats.length > 0 &&
      !filter.audioFormats.some((a) => work.audioFormats.includes(a))
    ) {
      return false;
    }

    if (
      filter.editionTags.length > 0 &&
      !filter.editionTags.some((t) => work.editionTags.includes(t))
    ) {
      return false;
    }

    if (directorNorm) {
      const dirMatch = work.directors.some((d) => normalizeForKey(d).includes(directorNorm));
      if (!dirMatch) return false;
    }

    if (filter.genres.length > 0) {
      if (!hasValidTmdb || !tmdb) return false;
      const allWorkGenres = new Set([...tmdb.genresFr, ...tmdb.genresEn]);
      if (allWorkGenres.size === 0) return false;
      const matchesAny = filter.genres.some((g) => allWorkGenres.has(g));
      if (!matchesAny) return false;
    }

    if (filter.countries.length > 0) {
      if (!hasValidTmdb || !tmdb.originCountries.some((c) => filter.countries.includes(c))) {
        return false;
      }
    }

    if (filter.languages.length > 0) {
      if (
        !hasValidTmdb ||
        !tmdb.originalLanguage ||
        !filter.languages.includes(tmdb.originalLanguage)
      ) {
        return false;
      }
    }

    if (filter.minRating !== null) {
      if (!hasValidTmdb || tmdb.voteAverage === null || tmdb.voteAverage < filter.minRating) {
        return false;
      }
    }

    if (filter.runtimeBucket !== 'all') {
      if (!hasValidTmdb || !tmdb.runtime) return false;
      if (filter.runtimeBucket === 'short' && tmdb.runtime >= 60) return false;
      if (filter.runtimeBucket === 'standard' && (tmdb.runtime < 60 || tmdb.runtime > 150)) {
        return false;
      }
      if (filter.runtimeBucket === 'epic' && tmdb.runtime <= 150) return false;
    }

    if (queryTokens.length > 0) {
      let haystack = work.searchIndex;
      if (hasValidTmdb && tmdb) {
        const countryNames = tmdb.originCountries.map((c) => formatCountryName(c));
        const languageName = tmdb.originalLanguage
          ? formatLanguageName(tmdb.originalLanguage)
          : '';
        const tmdbText = normalizeForKey(
          [
            tmdb.titleFr || '',
            tmdb.titleEn || '',
            tmdb.originalTitle || '',
            tmdb.taglineFr || '',
            tmdb.taglineEn || '',
            tmdb.overviewFr || '',
            tmdb.overviewEn || '',
            tmdb.imdbId || '',
            ...tmdb.genresFr,
            ...tmdb.genresEn,
            ...tmdb.originCountries,
            ...countryNames,
            tmdb.originalLanguage || '',
            languageName,
            ...tmdb.cast.map((c) => c.name),
            ...tmdb.keywords,
          ].join(' '),
        );
        haystack = `${haystack} ${tmdbText}`;
      }
      for (const token of queryTokens) {
        if (!haystack.includes(token)) return false;
      }
    }

    return true;
  });

  const mult = filter.sortOrder === 'asc' ? 1 : -1;

  return filtered.sort((a, b) => {
    const tmdbA = tmdbMap[a.id];
    const tmdbB = tmdbMap[b.id];

    let cmp = 0;
    switch (filter.sortBy) {
      case 'title':
        cmp = getDisplayTitle(a, tmdbA, lang).localeCompare(
          getDisplayTitle(b, tmdbB, lang),
          'fr',
          {sensitivity: 'base'},
        );
        break;
      case 'year':
        cmp = a.year - b.year;
        break;
      case 'director':
        cmp = a.directorDisplay.localeCompare(b.directorDisplay, 'fr', {
          sensitivity: 'base',
        });
        if (cmp === 0) cmp = a.year - b.year;
        break;
      case 'size':
        cmp = a.maxSizeGb - b.maxSizeGb;
        break;
      case 'quality':
        cmp = a.bestQualityScore - b.bestQualityScore;
        break;
      case 'versions':
        cmp = a.versionCount - b.versionCount;
        break;
      case 'rating': {
        const ra = tmdbA && !tmdbA.notFound && tmdbA.voteAverage ? tmdbA.voteAverage : -1;
        const rb = tmdbB && !tmdbB.notFound && tmdbB.voteAverage ? tmdbB.voteAverage : -1;
        cmp = ra - rb;
        break;
      }
      case 'runtime': {
        const ta = tmdbA && !tmdbA.notFound && tmdbA.runtime ? tmdbA.runtime : -1;
        const tb = tmdbB && !tmdbB.notFound && tmdbB.runtime ? tmdbB.runtime : -1;
        cmp = ta - tb;
        break;
      }
    }

    if (cmp !== 0) return cmp * mult;
    return a.title.localeCompare(b.title, 'fr', {sensitivity: 'base'});
  });
}

export function computeCatalogStats(
  works: FilmWork[],
  tmdbMap: Record<string, TmdbMetadata>,
): CatalogStats {
  let totalFiles = 0;
  let totalSizeGb = 0;
  let uhd4kCount = 0;
  let remuxCount = 0;
  let multiVersionWorks = 0;
  let enrichedCount = 0;
  let minYear = Infinity;
  let maxYear = 0;
  const directors = new Set<string>();
  const countries = new Set<string>();

  for (const w of works) {
    totalFiles += w.versionCount;
    totalSizeGb += w.totalSizeGb;
    if (w.bestResolutionTier === '4K') uhd4kCount++;
    if (w.sources.includes('BluRay REMUX') || w.sources.includes('UHD BluRay REMUX')) {
      remuxCount++;
    }
    if (w.versionCount > 1) multiVersionWorks++;
    const tmdb = tmdbMap[w.id];
    if (tmdb && !tmdb.notFound) {
      enrichedCount++;
      for (const c of tmdb.originCountries) countries.add(c);
    }
    if (w.year > 0 && w.year < minYear) minYear = w.year;
    if (w.year > maxYear) maxYear = w.year;
    for (const d of w.directors) directors.add(d);
  }

  return {
    totalWorks: works.length,
    totalFiles,
    totalSizeTb: Math.round((totalSizeGb / 1024) * 100) / 100,
    totalDirectors: directors.size,
    totalCountries: countries.size,
    uhd4kCount,
    remuxCount,
    multiVersionWorks,
    enrichedCount,
    minYear: minYear === Infinity ? 1917 : minYear,
    maxYear: maxYear === 0 ? 2026 : maxYear,
  };
}

function mapToSortedFacets<T extends string | number>(
  map: Map<T, number>,
  customOrder?: T[],
): FacetItem<T>[] {
  const entries = Array.from(map.entries()).map(([value, count]) => ({value, count}));
  if (customOrder) {
    return entries.sort((a, b) => {
      const ia = customOrder.indexOf(a.value);
      const ib = customOrder.indexOf(b.value);
      return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
    });
  }
  return entries.sort((a, b) => b.count - a.count);
}

export function computeFacets(
  works: FilmWork[],
  tmdbMap: Record<string, TmdbMetadata>,
  lang: TmdbLanguage,
): CatalogFacets {
  const genreMap = new Map<string, number>();
  const decadeMap = new Map<number, number>();
  const countryMap = new Map<string, number>();
  const languageMap = new Map<string, number>();
  const resolutionMap = new Map<ResolutionTier, number>();
  const sourceMap = new Map<SourceType, number>();
  const videoCodecMap = new Map<VideoCodec, number>();
  const audioFormatMap = new Map<AudioFormat, number>();
  const editionTagMap = new Map<EditionTag, number>();
  const directorMap = new Map<string, number>();

  for (const w of works) {
    if (w.decade > 0) decadeMap.set(w.decade, (decadeMap.get(w.decade) || 0) + 1);
    for (const r of w.resolutionTiers) {
      resolutionMap.set(r, (resolutionMap.get(r) || 0) + 1);
    }
    for (const s of w.sources) {
      sourceMap.set(s, (sourceMap.get(s) || 0) + 1);
    }
    for (const v of w.videoCodecs) {
      videoCodecMap.set(v, (videoCodecMap.get(v) || 0) + 1);
    }
    for (const a of w.audioFormats) {
      audioFormatMap.set(a, (audioFormatMap.get(a) || 0) + 1);
    }
    for (const e of w.editionTags) {
      editionTagMap.set(e, (editionTagMap.get(e) || 0) + 1);
    }
    for (const d of w.directors) {
      directorMap.set(d, (directorMap.get(d) || 0) + 1);
    }

    const tmdb = tmdbMap[w.id];
    if (tmdb && !tmdb.notFound) {
      for (const g of getDisplayGenres(tmdb, lang)) {
        genreMap.set(g, (genreMap.get(g) || 0) + 1);
      }
      for (const c of tmdb.originCountries) {
        countryMap.set(c, (countryMap.get(c) || 0) + 1);
      }
      if (tmdb.originalLanguage) {
        languageMap.set(
          tmdb.originalLanguage,
          (languageMap.get(tmdb.originalLanguage) || 0) + 1,
        );
      }
    }
  }

  return {
    genres: mapToSortedFacets(genreMap),
    decades: Array.from(decadeMap.entries())
      .map(([value, count]) => ({value, count}))
      .sort((a, b) => a.value - b.value),
    countries: mapToSortedFacets(countryMap),
    languages: mapToSortedFacets(languageMap),
    resolutions: mapToSortedFacets(resolutionMap, ['4K', '1080p', '720p', 'SD', 'Unknown']),
    sources: mapToSortedFacets(sourceMap, [
      'UHD BluRay REMUX',
      'BluRay REMUX',
      'BluRay',
      'WEB-DL / WEBRip',
      'DVD REMUX',
      'HDTV / DVB',
      'DVDRip',
      'VHSRip',
      'Archive',
    ]),
    videoCodecs: mapToSortedFacets(videoCodecMap),
    audioFormats: mapToSortedFacets(audioFormatMap),
    editionTags: mapToSortedFacets(editionTagMap),
    directors: mapToSortedFacets(directorMap),
  };
}

export function buildDirectorIndex(works: FilmWork[]): DirectorSummary[] {
  const map = new Map<string, FilmWork[]>();

  for (const w of works) {
    for (const d of w.directors) {
      const list = map.get(d) || [];
      list.push(w);
      map.set(d, list);
    }
  }

  const summaries: DirectorSummary[] = [];

  for (const [name, dirWorks] of map.entries()) {
    const sortedWorks = [...dirWorks].sort((a, b) => a.year - b.year);
    const years = sortedWorks.map((w) => w.year).filter((y) => y > 0);
    const totalSizeGb =
      Math.round(sortedWorks.reduce((acc, w) => acc + w.totalSizeGb, 0) * 100) / 100;
    const fileCount = sortedWorks.reduce((acc, w) => acc + w.versionCount, 0);
    const uhd4kCount = sortedWorks.filter((w) => w.bestResolutionTier === '4K').length;
    const remuxCount = sortedWorks.filter(
      (w) => w.sources.includes('BluRay REMUX') || w.sources.includes('UHD BluRay REMUX'),
    ).length;

    summaries.push({
      name,
      workCount: sortedWorks.length,
      fileCount,
      totalSizeGb,
      minYear: years.length > 0 ? Math.min(...years) : 0,
      maxYear: years.length > 0 ? Math.max(...years) : 0,
      uhd4kCount,
      remuxCount,
      sampleWorks: sortedWorks.slice(0, 4),
    });
  }

  return summaries.sort((a, b) => {
    if (b.workCount !== a.workCount) return b.workCount - a.workCount;
    return a.name.localeCompare(b.name, 'fr', {sensitivity: 'base'});
  });
}

function summarizeGroup(
  id: string,
  title: string,
  subtitle: string,
  category: 'technical' | 'editorial' | 'genre',
  list: FilmWork[],
  applyFilter: Partial<FilterState>,
  tmdbMap: Record<string, TmdbMetadata>,
): CuratedCollection {
  const totalSizeGb = Math.round(list.reduce((acc, w) => acc + w.totalSizeGb, 0) * 10) / 10;
  const fileCount = list.reduce((acc, w) => acc + w.versionCount, 0);
  const previewWorks = [...list]
    .sort((a, b) => {
      const hasPosterA = tmdbMap[a.id]?.posterPath ? 1 : 0;
      const hasPosterB = tmdbMap[b.id]?.posterPath ? 1 : 0;
      if (hasPosterB !== hasPosterA) return hasPosterB - hasPosterA;
      const ratingA = tmdbMap[a.id]?.voteAverage ?? 0;
      const ratingB = tmdbMap[b.id]?.voteAverage ?? 0;
      if (b.bestQualityScore !== a.bestQualityScore) {
        return b.bestQualityScore - a.bestQualityScore;
      }
      return ratingB - ratingA;
    })
    .slice(0, 6);

  return {
    id,
    title,
    subtitle,
    category,
    workCount: list.length,
    fileCount,
    totalSizeGb,
    previewWorks,
    applyFilter,
  };
}

export function buildCuratedCollections(
  works: FilmWork[],
  tmdbMap: Record<string, TmdbMetadata>,
  lang: TmdbLanguage,
): CuratedCollection[] {
  const collections: CuratedCollection[] = [];

  const uhd4k = works.filter((w) => w.resolutionTiers.includes('4K'));
  if (uhd4k.length > 0) {
    collections.push(
      summarizeGroup(
        'col-4k',
        'Masters 4K UHD & 2160p',
        'Restaurations ultra haute définition et transferts 4K natifs de l’archive.',
        'technical',
        uhd4k,
        {resolutions: ['4K'], sortBy: 'size', sortOrder: 'desc'},
        tmdbMap,
      ),
    );
  }

  const remux = works.filter(
    (w) => w.sources.includes('BluRay REMUX') || w.sources.includes('UHD BluRay REMUX'),
  );
  if (remux.length > 0) {
    collections.push(
      summarizeGroup(
        'col-remux',
        'Intégrale BluRay REMUX',
        'Copies sans recompression vidéo issues directement des disques Blu-ray et UHD.',
        'technical',
        remux,
        {sources: ['UHD BluRay REMUX', 'BluRay REMUX'], sortBy: 'quality', sortOrder: 'desc'},
        tmdbMap,
      ),
    );
  }

  const multi = works.filter((w) => w.versionCount >= 2);
  if (multi.length > 0) {
    collections.push(
      summarizeGroup(
        'col-multi',
        'Œuvres en Multi-Éditions',
        'Films disponibles en plusieurs formats ou restaurations comparables (ex. 4K + BluRay REMUX).',
        'technical',
        multi,
        {multiVersionOnly: true, sortBy: 'versions', sortOrder: 'desc'},
        tmdbMap,
      ),
    );
  }

  const heavy = works.filter((w) => w.maxSizeGb >= 40);
  if (heavy.length > 0) {
    collections.push(
      summarizeGroup(
        'col-heavy',
        'Grands Volumes & Fleuves (> 40 Go)',
        'Fresques monumentales et masters au débit vidéo maximal.',
        'technical',
        heavy,
        {sizeMinGb: 40, sortBy: 'size', sortOrder: 'desc'},
        tmdbMap,
      ),
    );
  }

  const silentAndEarly = works.filter((w) => w.year > 0 && w.year <= 1949);
  if (silentAndEarly.length > 0) {
    collections.push(
      summarizeGroup(
        'col-early',
        'Cinéma Muet & Premiers Parlants (1917–1949)',
        'Des pionniers du muet jusqu’à l’âge d’or classique d’avant 1950.',
        'editorial',
        silentAndEarly,
        {yearMin: 1917, yearMax: 1949, sortBy: 'year', sortOrder: 'asc'},
        tmdbMap,
      ),
    );
  }

  const modernClassics = works.filter((w) => w.year >= 1950 && w.year <= 1979);
  if (modernClassics.length > 0) {
    collections.push(
      summarizeGroup(
        'col-modern',
        'Nouvelles Vagues & Modernité (1950–1979)',
        'Âge d’or japonais, Nouvelle Vague, néoréalisme, Cinema Novo et cinéma tchécoslovaque.',
        'editorial',
        modernClassics,
        {yearMin: 1950, yearMax: 1979, sortBy: 'year', sortOrder: 'asc'},
        tmdbMap,
      ),
    );
  }

  const contemporary = works.filter((w) => w.year >= 2015);
  if (contemporary.length > 0) {
    collections.push(
      summarizeGroup(
        'col-contemporary',
        'Cinéma Contemporain (2015–2026)',
        'Œuvres récentes, découvertes de festivals et sorties contemporaines archivées.',
        'editorial',
        contemporary,
        {yearMin: 2015, yearMax: 2026, sortBy: 'year', sortOrder: 'desc'},
        tmdbMap,
      ),
    );
  }

  const noSubsNeeded = works.filter((w) => w.enSubsStatuses.includes('not_needed'));
  if (noSubsNeeded.length > 0) {
    collections.push(
      summarizeGroup(
        'col-experimental',
        'Cinéma Visuel & Sans Dialogues',
        'Œuvres expérimentales, poèmes visuels et courts-métrages ne nécessitant pas de sous-titres.',
        'editorial',
        noSubsNeeded,
        {enSubs: 'not_needed', sortBy: 'year', sortOrder: 'asc'},
        tmdbMap,
      ),
    );
  }

  const genreBuckets = new Map<string, FilmWork[]>();
  for (const w of works) {
    const genres = getDisplayGenres(tmdbMap[w.id], lang);
    for (const g of genres) {
      const list = genreBuckets.get(g) || [];
      list.push(w);
      genreBuckets.set(g, list);
    }
  }

  const topGenres = Array.from(genreBuckets.entries())
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 8);

  for (const [genreName, list] of topGenres) {
    collections.push(
      summarizeGroup(
        `col-genre-${normalizeForKey(genreName)}`,
        genreName,
        `Sélection thématique du catalogue (${list.length} œuvre${list.length > 1 ? 's' : ''}).`,
        'genre',
        list,
        {genres: [genreName], sortBy: 'rating', sortOrder: 'desc'},
        tmdbMap,
      ),
    );
  }

  return collections;
}
