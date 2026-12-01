import type {
  FilmWork,
  TmdbCastMember,
  TmdbLanguage,
  TmdbMetadata,
  TmdbSearchCandidate,
} from '../types/film';
import {normalizeForKey} from '../utils/csvParser';

const TMDB_BASE = 'https://api.themoviedb.org/3';
export const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p';

// Standard TMDB Genre ID -> English label map so bilingual FR+EN metadata takes 1 API call instead of 2
const TMDB_GENRES_EN: Record<number, string> = {
  12: 'Adventure',
  14: 'Fantasy',
  16: 'Animation',
  18: 'Drama',
  27: 'Horror',
  28: 'Action',
  35: 'Comedy',
  36: 'History',
  37: 'Western',
  53: 'Thriller',
  80: 'Crime',
  99: 'Documentary',
  878: 'Science Fiction',
  9648: 'Mystery',
  10402: 'Music',
  10749: 'Romance',
  10751: 'Family',
  10752: 'War',
  10759: 'Action & Adventure',
  10762: 'Kids',
  10763: 'News',
  10764: 'Reality',
  10765: 'Sci-Fi & Fantasy',
  10766: 'Soap',
  10767: 'Talk',
  10768: 'War & Politics',
  10770: 'TV Movie',
};

export function getTmdbPosterUrl(
  posterPath: string | null | undefined,
  size: 'w185' | 'w342' | 'w500' | 'w780' = 'w342',
): string | null {
  if (!posterPath) return null;
  return `${TMDB_IMAGE_BASE}/${size}${posterPath}`;
}

export function getTmdbBackdropUrl(
  backdropPath: string | null | undefined,
  size: 'w780' | 'w1280' | 'original' = 'w1280',
): string | null {
  if (!backdropPath) return null;
  return `${TMDB_IMAGE_BASE}/${size}${backdropPath}`;
}

function isBearerToken(apiKey: string): boolean {
  return apiKey.trim().length > 60 && apiKey.includes('.');
}

function waitAbortable(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, {once: true});
  });
}

async function tmdbFetch<T>(
  endpoint: string,
  params: Record<string, string>,
  apiKey: string,
  signal?: AbortSignal,
): Promise<T> {
  const trimmedKey = apiKey.trim();
  const url = new URL(`${TMDB_BASE}${endpoint}`);
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (isBearerToken(trimmedKey)) {
    headers.Authorization = `Bearer ${trimmedKey}`;
  } else {
    url.searchParams.set('api_key', trimmedKey);
  }

  for (const [k, v] of Object.entries(params)) {
    if (v) url.searchParams.set(k, v);
  }

  let attempt = 0;
  const maxAttempts = 3;

  while (attempt < maxAttempts) {
    attempt++;
    const res = await fetch(url.toString(), {headers, signal});

    if (res.status === 429) {
      if (attempt >= maxAttempts) throw new Error('TMDB HTTP 429 (limite atteinte)');
      const retryAfter = parseInt(res.headers.get('Retry-After') || '2', 10);
      await waitAbortable(Math.max(1200, retryAfter * 1000) * attempt, signal);
      continue;
    }

    if (res.status >= 500 && attempt < maxAttempts) {
      await waitAbortable(600 * attempt, signal);
      continue;
    }

    if (!res.ok) {
      throw new Error(`TMDB HTTP ${res.status}`);
    }

    return res.json() as Promise<T>;
  }

  throw new Error('TMDB unreachable');
}

export async function verifyTmdbApiKey(apiKey: string): Promise<{ok: boolean; message: string}> {
  if (!apiKey.trim()) {
    return {ok: false, message: 'Veuillez saisir une clé API TMDB v3 ou un jeton Read Access v4.'};
  }
  try {
    await tmdbFetch('/configuration', {}, apiKey);
    return {ok: true, message: 'Connexion à TMDB vérifiée avec succès.'};
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erreur inconnue';
    return {
      ok: false,
      message: `Clé refusée ou inaccessible (${msg}). Vérifiez votre clé TMDB gratuite.`,
    };
  }
}

interface TmdbSearchResultRaw {
  id: number;
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  release_date?: string;
  first_air_date?: string;
  poster_path?: string | null;
  overview?: string;
  vote_average?: number;
  popularity?: number;
}

interface TmdbSearchResponse {
  results?: TmdbSearchResultRaw[];
}

interface TmdbTranslationItem {
  iso_639_1?: string;
  iso_3166_1?: string;
  data?: {
    title?: string;
    name?: string;
    tagline?: string;
    overview?: string;
  };
}

interface TmdbDetailsRaw {
  id: number;
  imdb_id?: string | null;
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  tagline?: string;
  overview?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  release_date?: string;
  first_air_date?: string;
  runtime?: number | null;
  episode_run_time?: number[];
  vote_average?: number;
  vote_count?: number;
  genres?: {id: number; name: string}[];
  production_countries?: {iso_3166_1: string; name: string}[];
  origin_country?: string[];
  original_language?: string;
  credits?: {
    cast?: {name: string; character?: string; profile_path?: string | null}[];
    crew?: {name: string; job?: string}[];
  };
  keywords?: {
    keywords?: {name: string}[];
    results?: {name: string}[];
  };
  external_ids?: {
    imdb_id?: string | null;
  };
  translations?: {
    translations?: TmdbTranslationItem[];
  };
}

function buildSearchTitleVariants(title: string): string[] {
  const variants: string[] = [title];
  if (/\bAKA\b/i.test(title)) {
    for (const part of title.split(/\bAKA\b/i)) {
      if (part.trim()) variants.push(part.trim());
    }
  }
  if (title.includes(' / ')) {
    for (const part of title.split(' / ')) {
      if (part.trim()) variants.push(part.trim());
    }
  }
  const withoutParens = title.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s{2,}/g, ' ').trim();
  if (withoutParens && withoutParens !== title) {
    variants.push(withoutParens);
  }
  const insideParens = title.match(/\(([^)]+)\)/);
  if (insideParens && insideParens[1].length > 2) {
    variants.push(insideParens[1].trim());
  }
  return Array.from(new Set(variants));
}

function scoreCandidate(
  cand: TmdbSearchResultRaw,
  workTitle: string,
  targetYear: number,
): number {
  let score = 0;
  const candTitle = cand.title || cand.name || '';
  const candOrig = cand.original_title || cand.original_name || '';
  const normTarget = normalizeForKey(workTitle);
  const normCand = normalizeForKey(candTitle);
  const normOrig = normalizeForKey(candOrig);

  if (normCand === normTarget || normOrig === normTarget) score += 100;
  else if (normCand.includes(normTarget) || normTarget.includes(normCand)) score += 60;
  else if (normOrig.includes(normTarget) || normTarget.includes(normOrig)) score += 55;

  const dateStr = cand.release_date || cand.first_air_date || '';
  const candYear = dateStr ? parseInt(dateStr.slice(0, 4), 10) : 0;
  if (candYear && targetYear) {
    const diff = Math.abs(candYear - targetYear);
    if (diff === 0) score += 80;
    else if (diff === 1) score += 55;
    else if (diff === 2) score += 25;
    else if (diff > 5) score -= 50;
  }

  if (cand.poster_path) score += 10;
  score += Math.min((cand.popularity || 0) / 10, 15);
  return score;
}

function extractEnglishTranslation(frData: TmdbDetailsRaw): {
  title: string | null;
  tagline: string | null;
  overview: string | null;
} {
  const list = frData.translations?.translations || [];
  const enList = list.filter((t) => t.iso_639_1 === 'en');
  // Prefer en-US first, then any en variant
  const primary = enList.find((t) => t.iso_3166_1 === 'US') || enList[0];

  const title =
    primary?.data?.title ||
    primary?.data?.name ||
    enList.find((t) => t.data?.title || t.data?.name)?.data?.title ||
    enList.find((t) => t.data?.name)?.data?.name ||
    (frData.original_language === 'en' ? frData.original_title || frData.original_name || null : null);

  const tagline =
    primary?.data?.tagline ||
    enList.find((t) => t.data?.tagline)?.data?.tagline ||
    null;

  const overview =
    primary?.data?.overview ||
    enList.find((t) => t.data?.overview)?.data?.overview ||
    null;

  return {
    title: title || null,
    tagline: tagline || null,
    overview: overview || null,
  };
}

export async function fetchTmdbDetailsById(
  workId: string,
  tmdbId: number,
  mediaType: 'movie' | 'tv',
  apiKey: string,
  manualMatch = false,
  signal?: AbortSignal,
): Promise<TmdbMetadata> {
  // Single request returns FR details + credits + keywords + external_ids + translations (EN)
  const frData = await tmdbFetch<TmdbDetailsRaw>(
    `/${mediaType}/${tmdbId}`,
    {
      language: 'fr-FR',
      append_to_response: 'credits,keywords,external_ids,translations',
    },
    apiKey,
    signal,
  );

  const enTrans = extractEnglishTranslation(frData);
  let titleEn = enTrans.title;
  let taglineEn = enTrans.tagline;
  let overviewEn = enTrans.overview;
  let runtime =
    frData.runtime || (frData.episode_run_time && frData.episode_run_time[0]) || null;
  let posterPath = frData.poster_path || null;
  let backdropPath = frData.backdrop_path || null;

  // Fallback to dedicated en-US request only if translations missed both title & overview or poster
  if ((!titleEn && !overviewEn) || !posterPath) {
    try {
      const enData = await tmdbFetch<TmdbDetailsRaw>(
        `/${mediaType}/${tmdbId}`,
        {language: 'en-US'},
        apiKey,
        signal,
      );
      titleEn = titleEn || enData.title || enData.name || null;
      taglineEn = taglineEn || enData.tagline || null;
      overviewEn = overviewEn || enData.overview || null;
      runtime = runtime || enData.runtime || null;
      posterPath = posterPath || enData.poster_path || null;
      backdropPath = backdropPath || enData.backdrop_path || null;
    } catch {
      // keep FR data
    }
  }

  const cast: TmdbCastMember[] = (frData.credits?.cast || []).slice(0, 10).map((c) => ({
    name: c.name,
    character: c.character || '',
    profilePath: null,
  }));

  const rawKeywords = frData.keywords?.keywords || frData.keywords?.results || [];
  const keywords = rawKeywords.slice(0, 10).map((k) => k.name);

  const originCountries =
    frData.production_countries && frData.production_countries.length > 0
      ? frData.production_countries.map((c) => c.iso_3166_1)
      : frData.origin_country || [];

  const genresFr = (frData.genres || []).map((g) => g.name);
  const genresEn = (frData.genres || []).map((g) => TMDB_GENRES_EN[g.id] || g.name);

  return {
    workId,
    tmdbId,
    mediaType,
    imdbId: frData.imdb_id || frData.external_ids?.imdb_id || null,
    titleFr: frData.title || frData.name || null,
    titleEn: titleEn || frData.title || frData.name || null,
    originalTitle: frData.original_title || frData.original_name || null,
    taglineFr: frData.tagline || null,
    taglineEn: taglineEn || null,
    overviewFr: frData.overview || null,
    overviewEn: overviewEn || null,
    posterPath,
    backdropPath,
    releaseDate: frData.release_date || frData.first_air_date || null,
    runtime,
    voteAverage:
      typeof frData.vote_average === 'number' && frData.vote_average > 0
        ? Math.round(frData.vote_average * 10) / 10
        : null,
    voteCount: frData.vote_count || null,
    genresFr,
    genresEn,
    originCountries,
    originalLanguage: frData.original_language || null,
    cast,
    keywords,
    fetchedAt: Date.now(),
    manualMatch,
    notFound: false,
  };
}

export async function enrichFilmFromTmdb(
  work: FilmWork,
  apiKey: string,
  signal?: AbortSignal,
): Promise<TmdbMetadata> {
  const variants = buildSearchTitleVariants(work.title);
  const preferTv = work.editionTags.includes('Série / TV') && work.versionCount === 1;
  const mediaOrder: ('movie' | 'tv')[] = preferTv ? ['tv', 'movie'] : ['movie', 'tv'];

  let bestMatch: {id: number; mediaType: 'movie' | 'tv'; score: number} | null = null;

  for (const mediaType of mediaOrder) {
    for (const queryTitle of variants) {
      const attempts = work.year > 1888 ? [String(work.year), ''] : [''];
      for (const yearParam of attempts) {
        const params: Record<string, string> = {
          query: queryTitle,
          include_adult: 'true',
          language: 'en-US',
        };
        if (yearParam) {
          params[mediaType === 'movie' ? 'year' : 'first_air_date_year'] = yearParam;
        }
        const searchRes = await tmdbFetch<TmdbSearchResponse>(
          `/search/${mediaType}`,
          params,
          apiKey,
          signal,
        );
        const results = searchRes.results || [];
        if (results.length > 0) {
          for (const cand of results.slice(0, 6)) {
            const s = scoreCandidate(cand, queryTitle, work.year);
            if (!bestMatch || s > bestMatch.score) {
              bestMatch = {id: cand.id, mediaType, score: s};
            }
          }
          if (bestMatch && bestMatch.score >= 130) break;
        }
      }
      if (bestMatch && bestMatch.score >= 130) break;
    }
    if (bestMatch && bestMatch.score >= 70) break;
  }

  if (!bestMatch || bestMatch.score < 40) {
    return {
      workId: work.id,
      tmdbId: 0,
      mediaType: 'movie',
      imdbId: null,
      titleFr: null,
      titleEn: null,
      originalTitle: null,
      taglineFr: null,
      taglineEn: null,
      overviewFr: null,
      overviewEn: null,
      posterPath: null,
      backdropPath: null,
      releaseDate: null,
      runtime: null,
      voteAverage: null,
      voteCount: null,
      genresFr: [],
      genresEn: [],
      originCountries: [],
      originalLanguage: null,
      cast: [],
      keywords: [],
      fetchedAt: Date.now(),
      notFound: true,
    };
  }

  return fetchTmdbDetailsById(
    work.id,
    bestMatch.id,
    bestMatch.mediaType,
    apiKey,
    false,
    signal,
  );
}

export async function searchTmdbCandidates(
  query: string,
  year: number | null,
  apiKey: string,
  language: TmdbLanguage,
): Promise<TmdbSearchCandidate[]> {
  if (!query.trim() || !apiKey.trim()) return [];
  const params: Record<string, string> = {
    query: query.trim(),
    language,
    include_adult: 'true',
  };
  if (year && year > 1888) {
    params.year = String(year);
  }
  const [movies, tv] = await Promise.all([
    tmdbFetch<TmdbSearchResponse>('/search/movie', params, apiKey).catch(() => ({results: []})),
    tmdbFetch<TmdbSearchResponse>(
      '/search/tv',
      {query: query.trim(), language, include_adult: 'true'},
      apiKey,
    ).catch(() => ({results: []})),
  ]);

  return [
    ...(movies.results || []).slice(0, 8).map((r) => ({
      tmdbId: r.id,
      mediaType: 'movie' as const,
      title: r.title || '',
      originalTitle: r.original_title || '',
      releaseDate: r.release_date || '',
      posterPath: r.poster_path || null,
      overview: r.overview || '',
      voteAverage: r.vote_average || 0,
    })),
    ...(tv.results || []).slice(0, 4).map((r) => ({
      tmdbId: r.id,
      mediaType: 'tv' as const,
      title: r.name || '',
      originalTitle: r.original_name || '',
      releaseDate: r.first_air_date || '',
      posterPath: r.poster_path || null,
      overview: r.overview || '',
      voteAverage: r.vote_average || 0,
    })),
  ];
}
