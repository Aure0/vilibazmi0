import type {
  ArchiveOrgFile,
  ArchiveOrgInspection,
  TmdbCastMember,
  TmdbMetadata,
} from '../types/film';

/**
 * Schema v2 ultra-compact cache format designed for 100% self-hosted GitHub Pages repos.
 * Strips null/empty fields, omits unused avatar paths, and drops `notFound` misses
 * so a complete 1,721-film bilingual FR/EN cache stays ~650–850 KB raw (~200 KB gzip).
 */
export interface CompactTmdbEntry {
  id: number;
  mt?: 'tv';
  im?: string;
  tf?: string;
  te?: string;
  to?: string;
  gf?: string;
  ge?: string;
  of?: string;
  oe?: string;
  p?: string;
  b?: string;
  rd?: string;
  rt?: number;
  va?: number;
  vc?: number;
  gnf?: string[];
  gne?: string[];
  oc?: string[];
  ol?: string;
  c?: [string, string][];
  k?: string[];
  mm?: 1;
}

export interface CompactArchiveEntry {
  t?: string;
  u?: string;
  d?: string;
  tb?: number;
  /** [name, format, sizeBytes, lengthOrEmpty, categoryCode(v|s|o)] */
  f: [string, string, number, string, 'v' | 's' | 'o'][];
}

export interface CompactCacheBundleV2 {
  v: 2;
  t: string;
  m: Record<string, CompactTmdbEntry>;
  a?: Record<string, CompactArchiveEntry>;
}

export interface DecodedCacheBundle {
  tmdb: Record<string, TmdbMetadata>;
  archive: Record<string, ArchiveOrgInspection>;
  schemaVersion: 1 | 2;
  exportedAt: string | null;
}

const MAX_EXPORT_CAST = 8;
const MAX_EXPORT_KEYWORDS = 8;

export function compactTmdbEntry(entry: TmdbMetadata): CompactTmdbEntry | null {
  if (!entry || entry.notFound || !entry.tmdbId) return null;

  const out: CompactTmdbEntry = {id: entry.tmdbId};
  if (entry.mediaType === 'tv') out.mt = 'tv';
  if (entry.imdbId) out.im = entry.imdbId;
  if (entry.titleFr) out.tf = entry.titleFr;
  if (entry.titleEn && entry.titleEn !== entry.titleFr) out.te = entry.titleEn;
  if (
    entry.originalTitle &&
    entry.originalTitle !== entry.titleFr &&
    entry.originalTitle !== entry.titleEn
  ) {
    out.to = entry.originalTitle;
  }
  if (entry.taglineFr) out.gf = entry.taglineFr;
  if (entry.taglineEn && entry.taglineEn !== entry.taglineFr) out.ge = entry.taglineEn;
  if (entry.overviewFr) out.of = entry.overviewFr;
  if (entry.overviewEn && entry.overviewEn !== entry.overviewFr) out.oe = entry.overviewEn;
  if (entry.posterPath) out.p = entry.posterPath;
  if (entry.backdropPath) out.b = entry.backdropPath;
  if (entry.releaseDate) out.rd = entry.releaseDate;
  if (entry.runtime && entry.runtime > 0) out.rt = entry.runtime;
  if (entry.voteAverage && entry.voteAverage > 0) out.va = entry.voteAverage;
  if (entry.voteCount && entry.voteCount > 0) out.vc = entry.voteCount;
  if (entry.genresFr.length > 0) out.gnf = entry.genresFr;
  if (entry.genresEn.length > 0) out.gne = entry.genresEn;
  if (entry.originCountries.length > 0) out.oc = entry.originCountries;
  if (entry.originalLanguage) out.ol = entry.originalLanguage;
  if (entry.cast.length > 0) {
    out.c = entry.cast.slice(0, MAX_EXPORT_CAST).map((m) => [m.name, m.character || '']);
  }
  if (entry.keywords.length > 0) {
    out.k = entry.keywords.slice(0, MAX_EXPORT_KEYWORDS);
  }
  if (entry.manualMatch) out.mm = 1;
  return out;
}

export function expandTmdbEntry(workId: string, raw: CompactTmdbEntry, timestamp: number): TmdbMetadata {
  const titleFr = raw.tf || null;
  const titleEn = raw.te || titleFr;
  const taglineFr = raw.gf || null;
  const taglineEn = raw.ge || taglineFr;
  const overviewFr = raw.of || null;
  const overviewEn = raw.oe || overviewFr;
  const cast: TmdbCastMember[] = Array.isArray(raw.c)
    ? raw.c.map(([name, character]) => ({
        name,
        character: character || '',
        profilePath: null,
      }))
    : [];

  return {
    workId,
    tmdbId: raw.id,
    mediaType: raw.mt === 'tv' ? 'tv' : 'movie',
    imdbId: raw.im || null,
    titleFr,
    titleEn,
    originalTitle: raw.to || titleEn || titleFr,
    taglineFr,
    taglineEn,
    overviewFr,
    overviewEn,
    posterPath: raw.p || null,
    backdropPath: raw.b || null,
    releaseDate: raw.rd || null,
    runtime: typeof raw.rt === 'number' ? raw.rt : null,
    voteAverage: typeof raw.va === 'number' ? raw.va : null,
    voteCount: typeof raw.vc === 'number' ? raw.vc : null,
    genresFr: Array.isArray(raw.gnf) ? raw.gnf : [],
    genresEn: Array.isArray(raw.gne) ? raw.gne : [],
    originCountries: Array.isArray(raw.oc) ? raw.oc : [],
    originalLanguage: raw.ol || null,
    cast,
    keywords: Array.isArray(raw.k) ? raw.k : [],
    fetchedAt: timestamp,
    manualMatch: raw.mm === 1,
    notFound: false,
  };
}

export function compactArchiveEntry(item: ArchiveOrgInspection): CompactArchiveEntry {
  const out: CompactArchiveEntry = {
    f: item.files.slice(0, 20).map((file) => [
      file.name,
      file.format,
      file.sizeBytes,
      file.length || '',
      file.category === 'video' ? 'v' : file.category === 'subtitle' ? 's' : 'o',
    ]),
  };
  if (item.title) out.t = item.title;
  if (item.uploader) out.u = item.uploader;
  if (item.addedDate) out.d = item.addedDate.slice(0, 10);
  if (item.totalSizeBytes > 0) out.tb = item.totalSizeBytes;
  return out;
}

export function expandArchiveEntry(
  archiveId: string,
  raw: CompactArchiveEntry,
  timestamp: number,
): ArchiveOrgInspection {
  const safeId = encodeURIComponent(archiveId);
  const files: ArchiveOrgFile[] = (raw.f || []).map(([name, format, sizeBytes, length, cat]) => {
    const encodedPath = name
      .split('/')
      .map((seg) => encodeURIComponent(seg))
      .join('/');
    return {
      name,
      format,
      sizeBytes,
      length: length || null,
      category: cat === 'v' ? 'video' : cat === 's' ? 'subtitle' : 'other',
      downloadUrl: `https://archive.org/download/${safeId}/${encodedPath}`,
    };
  });

  return {
    archiveId,
    title: raw.t || null,
    uploader: raw.u || null,
    addedDate: raw.d || null,
    description: null,
    files,
    totalSizeBytes: raw.tb || 0,
    fetchedAt: timestamp,
  };
}

export function encodeCompactCache(
  tmdbMap: Record<string, TmdbMetadata>,
  archiveMap?: Record<string, ArchiveOrgInspection>,
): string {
  const m: Record<string, CompactTmdbEntry> = {};
  const sortedWorkIds = Object.keys(tmdbMap).sort();
  for (const workId of sortedWorkIds) {
    const compact = compactTmdbEntry(tmdbMap[workId]);
    if (compact) m[workId] = compact;
  }

  const bundle: CompactCacheBundleV2 = {
    v: 2,
    t: new Date().toISOString(),
    m,
  };

  if (archiveMap) {
    const a: Record<string, CompactArchiveEntry> = {};
    const sortedArchiveIds = Object.keys(archiveMap).sort();
    for (const id of sortedArchiveIds) {
      if (archiveMap[id] && archiveMap[id].files.length > 0) {
        a[id] = compactArchiveEntry(archiveMap[id]);
      }
    }
    if (Object.keys(a).length > 0) {
      bundle.a = a;
    }
  }

  return JSON.stringify(bundle);
}

export function decodeCacheJson(parsed: unknown): DecodedCacheBundle | null {
  if (!parsed || typeof parsed !== 'object') return null;
  const obj = parsed as Record<string, unknown>;

  // Schema v2 compact bundle
  if (obj.v === 2 && obj.m && typeof obj.m === 'object') {
    const exportedAt = typeof obj.t === 'string' ? obj.t : null;
    const timestamp = exportedAt ? Date.parse(exportedAt) || Date.now() : Date.now();
    const tmdb: Record<string, TmdbMetadata> = {};
    for (const [workId, raw] of Object.entries(obj.m as Record<string, CompactTmdbEntry>)) {
      if (raw && typeof raw === 'object' && typeof raw.id === 'number' && raw.id > 0) {
        tmdb[workId] = expandTmdbEntry(workId, raw, timestamp);
      }
    }
    const archive: Record<string, ArchiveOrgInspection> = {};
    if (obj.a && typeof obj.a === 'object') {
      for (const [archiveId, raw] of Object.entries(
        obj.a as Record<string, CompactArchiveEntry>,
      )) {
        if (raw && typeof raw === 'object' && Array.isArray(raw.f)) {
          archive[archiveId] = expandArchiveEntry(archiveId, raw, timestamp);
        }
      }
    }
    return {tmdb, archive, schemaVersion: 2, exportedAt};
  }

  // Schema v1 ({ schemaVersion: 1, entries: {...} }) or raw Record<string, TmdbMetadata>
  const rawEntries =
    obj.entries && typeof obj.entries === 'object'
      ? (obj.entries as Record<string, unknown>)
      : obj;

  const tmdb: Record<string, TmdbMetadata> = {};
  for (const [key, item] of Object.entries(rawEntries)) {
    if (
      item &&
      typeof item === 'object' &&
      typeof (item as TmdbMetadata).workId === 'string' &&
      typeof (item as TmdbMetadata).tmdbId === 'number'
    ) {
      const meta = item as TmdbMetadata;
      tmdb[meta.workId || key] = meta;
    }
  }

  return {
    tmdb,
    archive: {},
    schemaVersion: 1,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : null,
  };
}

export function estimateCompactCacheBytes(
  tmdbMap: Record<string, TmdbMetadata>,
  archiveMap?: Record<string, ArchiveOrgInspection>,
): number {
  const json = encodeCompactCache(tmdbMap, archiveMap);
  return new TextEncoder().encode(json).length;
}
