export type SubtitleStatus = 'yes' | 'no' | 'not_needed';

export type ResolutionTier = '4K' | '1080p' | '720p' | 'SD' | 'Unknown';

export type SourceType =
  | 'UHD BluRay REMUX'
  | 'BluRay REMUX'
  | 'BluRay'
  | 'WEB-DL / WEBRip'
  | 'DVD REMUX'
  | 'DVDRip'
  | 'HDTV / DVB'
  | 'VHSRip'
  | 'Archive';

export type VideoCodec = 'HEVC / H.265' | 'AVC / H.264' | 'MPEG-2' | 'XviD';

export type AudioFormat =
  | 'TrueHD Atmos'
  | 'TrueHD'
  | 'DTS-HD MA'
  | 'FLAC'
  | 'LPCM / PCM'
  | 'DDP / EAC3'
  | 'AC3 / DD'
  | 'AAC'
  | 'MP2';

export type HdrFormat = 'Dolby Vision + HDR' | 'Dolby Vision' | 'HDR' | 'SDR';

export type EditionTag =
  | 'Criterion'
  | 'Uncut'
  | "Director's Cut"
  | 'Theatrical Cut'
  | 'Édition JPN'
  | 'Sous-titres incrustés'
  | 'Série / TV'
  | 'Coffret / Collection'
  | 'Amazon'
  | 'Netflix'
  | 'MUBI';

export interface TechnicalSpecs {
  resolution: string | null;
  resolutionTier: ResolutionTier;
  source: SourceType;
  videoCodec: VideoCodec | null;
  audioFormat: AudioFormat | null;
  audioChannels: string | null;
  hdr: HdrFormat | null;
  editionTags: EditionTag[];
  releaseGroup: string | null;
  notes: string[];
  qualityScore: number;
  summaryLabel: string;
}

export interface ArchiveRelease {
  id: string;
  rowIndex: number;
  rawName: string;
  cleanTitle: string;
  directors: string[];
  directorRaw: string;
  year: number;
  sizeGb: number;
  enSubs: SubtitleStatus;
  archiveUrl: string;
  archiveId: string;
  specs: TechnicalSpecs;
}

export interface TmdbCastMember {
  name: string;
  character: string;
  profilePath: string | null;
}

export interface TmdbMetadata {
  workId: string;
  tmdbId: number;
  mediaType: 'movie' | 'tv';
  imdbId: string | null;
  titleFr: string | null;
  titleEn: string | null;
  originalTitle: string | null;
  taglineFr: string | null;
  taglineEn: string | null;
  overviewFr: string | null;
  overviewEn: string | null;
  posterPath: string | null;
  backdropPath: string | null;
  releaseDate: string | null;
  runtime: number | null;
  voteAverage: number | null;
  voteCount: number | null;
  genresFr: string[];
  genresEn: string[];
  originCountries: string[];
  originalLanguage: string | null;
  cast: TmdbCastMember[];
  keywords: string[];
  fetchedAt: number;
  manualMatch?: boolean;
  notFound?: boolean;
}

export interface TmdbSearchCandidate {
  tmdbId: number;
  mediaType: 'movie' | 'tv';
  title: string;
  originalTitle: string;
  releaseDate: string;
  posterPath: string | null;
  overview: string;
  voteAverage: number;
}

export interface ArchiveOrgFile {
  name: string;
  format: string;
  sizeBytes: number;
  length: string | null;
  category: 'video' | 'subtitle' | 'other';
  downloadUrl: string;
}

export interface ArchiveOrgInspection {
  archiveId: string;
  title: string | null;
  uploader: string | null;
  addedDate: string | null;
  description: string | null;
  files: ArchiveOrgFile[];
  totalSizeBytes: number;
  fetchedAt: number;
}

export interface FilmWork {
  id: string;
  title: string;
  directors: string[];
  directorDisplay: string;
  year: number;
  decade: number;
  releases: ArchiveRelease[];
  primaryRelease: ArchiveRelease;
  versionCount: number;
  maxSizeGb: number;
  minSizeGb: number;
  totalSizeGb: number;
  bestResolutionTier: ResolutionTier;
  bestQualityScore: number;
  hasEnSubs: boolean;
  enSubsStatuses: SubtitleStatus[];
  resolutionTiers: ResolutionTier[];
  sources: SourceType[];
  videoCodecs: VideoCodec[];
  audioFormats: AudioFormat[];
  hasHdr: boolean;
  editionTags: EditionTag[];
  searchIndex: string;
}

export type SortField =
  | 'title'
  | 'year'
  | 'director'
  | 'size'
  | 'quality'
  | 'rating'
  | 'versions'
  | 'runtime';

export type SortOrder = 'asc' | 'desc';

export type ViewMode = 'grid' | 'table';

export type NavTab = 'catalogue' | 'collections' | 'realisateurs' | 'maliste';

export type TmdbLanguage = 'fr-FR' | 'en-US';

export type RuntimeBucket = 'all' | 'short' | 'standard' | 'epic';

export type TmdbFilterStatus = 'all' | 'enriched' | 'unenriched';

export interface FilterState {
  query: string;
  genres: string[];
  director: string;
  decades: number[];
  yearMin: number | null;
  yearMax: number | null;
  countries: string[];
  languages: string[];
  minRating: number | null;
  runtimeBucket: RuntimeBucket;
  tmdbStatus: TmdbFilterStatus;
  resolutions: ResolutionTier[];
  sources: SourceType[];
  videoCodecs: VideoCodec[];
  audioFormats: AudioFormat[];
  hdrOnly: boolean;
  editionTags: EditionTag[];
  enSubs: 'all' | SubtitleStatus;
  sizeMinGb: number | null;
  sizeMaxGb: number | null;
  multiVersionOnly: boolean;
  watchlistOnly: boolean;
  sortBy: SortField;
  sortOrder: SortOrder;
}

export interface CatalogStats {
  totalWorks: number;
  totalFiles: number;
  totalSizeTb: number;
  totalDirectors: number;
  uhd4kCount: number;
  remuxCount: number;
  multiVersionWorks: number;
  enrichedCount: number;
  minYear: number;
  maxYear: number;
}

export interface FacetItem<T extends string | number = string> {
  value: T;
  count: number;
}

export interface CatalogFacets {
  genres: FacetItem<string>[];
  decades: FacetItem<number>[];
  countries: FacetItem<string>[];
  languages: FacetItem<string>[];
  resolutions: FacetItem<ResolutionTier>[];
  sources: FacetItem<SourceType>[];
  videoCodecs: FacetItem<VideoCodec>[];
  audioFormats: FacetItem<AudioFormat>[];
  editionTags: FacetItem<EditionTag>[];
  directors: FacetItem<string>[];
}

export interface DirectorSummary {
  name: string;
  workCount: number;
  fileCount: number;
  totalSizeGb: number;
  minYear: number;
  maxYear: number;
  uhd4kCount: number;
  remuxCount: number;
  sampleWorks: FilmWork[];
}

export interface CuratedCollection {
  id: string;
  title: string;
  subtitle: string;
  category: 'technical' | 'editorial' | 'genre';
  workCount: number;
  fileCount: number;
  totalSizeGb: number;
  previewWorks: FilmWork[];
  applyFilter: Partial<FilterState>;
}
