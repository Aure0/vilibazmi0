import {useEffect, useState} from 'react';
import {
  Bookmark,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileVideo,
  HardDrive,
  RefreshCw,
  Search,
  Subtitles,
  X,
} from 'lucide-react';
import type {
  ArchiveOrgInspection,
  FilmWork,
  TmdbLanguage,
  TmdbMetadata,
  TmdbSearchCandidate,
} from '../types/film';
import {
  fetchTmdbDetailsById,
  getTmdbBackdropUrl,
  getTmdbPosterUrl,
  searchTmdbCandidates,
} from '../services/tmdb';
import {formatBytes, inspectArchiveOrgItem} from '../services/archiveOrg';
import {loadArchiveInspection, saveArchiveInspection} from '../services/storage';
import {
  getDisplayGenres,
  getDisplayOverview,
  getDisplayTitle,
} from '../utils/filterEngine';
import {
  formatCountryName,
  formatLanguageName,
  formatRating,
  formatSizeGb,
} from '../utils/format';
import {FilmPoster} from './FilmPoster';

interface FilmDetailModalProps {
  work: FilmWork;
  tmdb?: TmdbMetadata;
  lang: TmdbLanguage;
  apiKey: string;
  inWatchlist: boolean;
  onClose: () => void;
  onToggleWatchlist: (workId: string) => void;
  onSelectDirector: (director: string) => void;
  onSelectGenre: (genre: string) => void;
  onUpdateTmdb: (entry: TmdbMetadata) => void;
  onEnrichSingle: (work: FilmWork) => Promise<void>;
  onOpenSettings: () => void;
}

export function FilmDetailModal({
  work,
  tmdb,
  lang,
  apiKey,
  inWatchlist,
  onClose,
  onToggleWatchlist,
  onSelectDirector,
  onSelectGenre,
  onUpdateTmdb,
  onEnrichSingle,
  onOpenSettings,
}: FilmDetailModalProps) {
  const [selectedReleaseIdx, setSelectedReleaseIdx] = useState(0);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Archive.org live file listing state
  const [inspection, setInspection] = useState<ArchiveOrgInspection | null>(null);
  const [inspectLoading, setInspectLoading] = useState(true);
  const [inspectError, setInspectError] = useState<string | null>(null);
  const [showAllOtherFiles, setShowAllOtherFiles] = useState(false);

  // Manual TMDB rematch state
  const [showRematch, setShowRematch] = useState(false);
  const [rematchQuery, setRematchQuery] = useState(work.title);
  const [rematchCandidates, setRematchCandidates] = useState<TmdbSearchCandidate[]>([]);
  const [rematchLoading, setRematchLoading] = useState(false);
  const [enrichingNow, setEnrichingNow] = useState(false);

  const release = work.releases[selectedReleaseIdx] || work.primaryRelease;
  const displayTitle = getDisplayTitle(work, tmdb, lang);
  const genres = getDisplayGenres(tmdb, lang);
  const overview = getDisplayOverview(tmdb, lang);
  const tagline =
    tmdb && !tmdb.notFound
      ? lang === 'fr-FR'
        ? tmdb.taglineFr || tmdb.taglineEn
        : tmdb.taglineEn || tmdb.taglineFr
      : null;
  const backdropUrl =
    tmdb && !tmdb.notFound ? getTmdbBackdropUrl(tmdb.backdropPath, 'w1280') : null;

  // Close on Escape and lock background body scroll
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  // Reset selected release when switching work
  useEffect(() => {
    setSelectedReleaseIdx(0);
    setShowRematch(false);
    setRematchQuery(work.title);
    setRematchCandidates([]);
  }, [work.id, work.title]);

  // Automatically load Archive.org files as soon as the film modal opens or edition changes
  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    setInspection(null);
    setInspectError(null);
    setShowAllOtherFiles(false);
    setInspectLoading(true);

    (async () => {
      try {
        const cached = await loadArchiveInspection(release.archiveId);
        if (!active) return;
        if (cached) {
          setInspection(cached);
          setInspectLoading(false);
          return;
        }
        const live = await inspectArchiveOrgItem(release.archiveId, controller.signal);
        if (!active) return;
        setInspection(live);
        setInspectLoading(false);
        void saveArchiveInspection(live);
      } catch (err) {
        if (!active || controller.signal.aborted) return;
        setInspectError(
          err instanceof Error
            ? `Impossible de récupérer la liste des fichiers sur Archive.org (${err.message}). Vous pouvez ouvrir directement la page d’archive.`
            : 'Impossible de récupérer les fichiers Archive.org.',
        );
        setInspectLoading(false);
      }
    })();

    return () => {
      active = false;
      controller.abort();
    };
  }, [release.archiveId]);

  const handleRefreshArchive = async () => {
    setInspectLoading(true);
    setInspectError(null);
    try {
      const data = await inspectArchiveOrgItem(release.archiveId);
      setInspection(data);
      await saveArchiveInspection(data);
    } catch (err) {
      setInspectError(
        err instanceof Error
          ? `Impossible d’interroger Archive.org (${err.message}). Vous pouvez ouvrir directement la page d’archive.`
          : 'Erreur lors de la récupération des fichiers Archive.org.',
      );
    } finally {
      setInspectLoading(false);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(release.archiveUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // clipboard blocked in sandbox
    }
  };

  const handleRunRematchSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKey.trim()) {
      onOpenSettings();
      return;
    }
    setRematchLoading(true);
    try {
      const list = await searchTmdbCandidates(rematchQuery, null, apiKey, lang);
      setRematchCandidates(list);
    } finally {
      setRematchLoading(false);
    }
  };

  const handlePickCandidate = async (cand: TmdbSearchCandidate) => {
    if (!apiKey.trim()) return;
    setRematchLoading(true);
    try {
      const fresh = await fetchTmdbDetailsById(
        work.id,
        cand.tmdbId,
        cand.mediaType,
        apiKey,
        true,
      );
      onUpdateTmdb(fresh);
      setShowRematch(false);
    } finally {
      setRematchLoading(false);
    }
  };

  const handleAutoEnrich = async () => {
    if (!apiKey.trim()) {
      onOpenSettings();
      return;
    }
    setEnrichingNow(true);
    try {
      await onEnrichSingle(work);
    } finally {
      setEnrichingNow(false);
    }
  };

  const subsLabel =
    release.enSubs === 'yes'
      ? 'Oui — sous-titres anglais présents'
      : release.enSubs === 'not_needed'
        ? 'Non requis (muet ou sans dialogues)'
        : 'Non — pas de sous-titres anglais';

  const videoFiles = inspection ? inspection.files.filter((f) => f.category === 'video') : [];
  const subtitleFiles = inspection
    ? inspection.files.filter((f) => f.category === 'subtitle')
    : [];
  const otherFiles = inspection ? inspection.files.filter((f) => f.category === 'other') : [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="film-detail-title"
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/80 p-3 backdrop-blur-sm sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative my-4 w-full max-w-5xl overflow-hidden rounded-lg border border-white/[0.12] bg-[#111113] shadow-2xl">
        {/* Top close button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer la fiche film"
          className="absolute right-4 top-4 z-30 flex h-9 w-9 items-center justify-center rounded-md border border-white/15 bg-[#0B0B0C]/85 text-[#F3EFE6] transition-colors hover:border-[#D4A359] hover:text-[#D4A359]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        {/* Cinematic backdrop header */}
        <div className="relative border-b border-white/[0.08] bg-[#0D0D0F]">
          {backdropUrl && (
            <div className="pointer-events-none absolute inset-0">
              <img
                src={backdropUrl}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover opacity-35"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#111113] via-[#111113]/75 to-[#0B0B0C]/50" />
            </div>
          )}

          <div className="relative grid grid-cols-1 gap-6 p-6 sm:grid-cols-12 sm:p-8">
            {/* Poster column */}
            <div className="sm:col-span-4 md:col-span-3">
              <div className="overflow-hidden rounded-sm border border-white/10 shadow-lg">
                <FilmPoster work={work} tmdb={tmdb} lang={lang} size="lg" />
              </div>
            </div>

            {/* Monograph header column */}
            <div className="flex flex-col justify-end sm:col-span-8 md:col-span-9 sm:pr-10">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-xs text-[#D4A359] tabular-nums">
                <span>{work.year || 'Année inconnue'}</span>
                {tmdb && !tmdb.notFound && tmdb.runtime ? (
                  <>
                    <span aria-hidden="true" className="text-[#6E6B64]">·</span>
                    <span>{tmdb.runtime} min</span>
                  </>
                ) : null}
                {tmdb && !tmdb.notFound && tmdb.originCountries.length > 0 && (
                  <>
                    <span aria-hidden="true" className="text-[#6E6B64]">·</span>
                    <span>
                      {tmdb.originCountries.map((c) => formatCountryName(c)).join(', ')}
                    </span>
                  </>
                )}
                {tmdb && !tmdb.notFound && tmdb.originalLanguage && (
                  <>
                    <span aria-hidden="true" className="text-[#6E6B64]">·</span>
                    <span>VO {formatLanguageName(tmdb.originalLanguage)}</span>
                  </>
                )}
                {tmdb && !tmdb.notFound && tmdb.voteAverage && (
                  <>
                    <span aria-hidden="true" className="text-[#6E6B64]">·</span>
                    <span className="text-[#F3EFE6]">
                      ★ {formatRating(tmdb.voteAverage)} / 10
                      {tmdb.voteCount ? ` (${tmdb.voteCount.toLocaleString('fr-FR')})` : ''}
                    </span>
                  </>
                )}
              </div>

              <h2
                id="film-detail-title"
                className="mt-2 font-serif text-3xl font-medium leading-tight text-[#F3EFE6] sm:text-4xl"
              >
                {displayTitle}
              </h2>

              {tmdb &&
                !tmdb.notFound &&
                tmdb.originalTitle &&
                tmdb.originalTitle.toLowerCase() !== displayTitle.toLowerCase() && (
                  <p className="mt-1 font-serif text-base italic text-[#8A867E]">
                    {tmdb.originalTitle}
                  </p>
                )}

              {/* Clickable directors */}
              <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[#A39F97]">
                <span className="text-[#6E6B64]">Réalisation</span>
                {work.directors.map((dir, idx) => (
                  <span key={dir} className="inline-flex items-center">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectDirector(dir);
                        onClose();
                      }}
                      className="font-medium text-[#F3EFE6] underline-offset-4 hover:text-[#D4A359] hover:underline"
                    >
                      {dir}
                    </button>
                    {idx < work.directors.length - 1 ? <span className="mr-1">,</span> : null}
                  </span>
                ))}
              </div>

              {/* Genres (interactive buttons) */}
              {genres.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                  {genres.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => {
                        onSelectGenre(g);
                        onClose();
                      }}
                      className="text-[#A39F97] underline-offset-4 hover:text-[#D4A359] hover:underline"
                    >
                      {g}
                    </button>
                  ))}
                </div>
              )}

              {tagline && (
                <p className="mt-4 font-serif text-base italic text-[#D4A359]/90">
                  « {tagline} »
                </p>
              )}

              {overview ? (
                <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#C8C3B9]">
                  {overview}
                </p>
              ) : (
                <p className="mt-3 max-w-2xl text-xs leading-relaxed text-[#8A867E]">
                  Aucun synopsis disponible pour cette œuvre.
                  {apiKey && (
                    <>
                      {' '}
                      <button
                        type="button"
                        onClick={handleAutoEnrich}
                        disabled={enrichingNow}
                        className="font-medium text-[#D4A359] underline underline-offset-4 hover:text-[#E2B671]"
                      >
                        {enrichingNow ? 'Recherche sur TMDB…' : 'Compléter via TMDB'}
                      </button>
                    </>
                  )}
                </p>
              )}

              {/* Primary modal actions */}
              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                <a
                  href={release.archiveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-md bg-[#D4A359] px-4 py-2 text-xs font-semibold text-[#0B0B0C] transition-colors hover:bg-[#E2B671] whitespace-nowrap"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Ouvrir sur Archive.org</span>
                </a>

                <button
                  type="button"
                  onClick={() => onToggleWatchlist(work.id)}
                  aria-pressed={inWatchlist}
                  className={`inline-flex items-center gap-2 rounded-md border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    inWatchlist
                      ? 'border-[#D4A359] bg-[#D4A359]/15 text-[#D4A359]'
                      : 'border-white/15 bg-[#17171A] text-[#F3EFE6] hover:border-white/30'
                  }`}
                >
                  <Bookmark
                    className="h-3.5 w-3.5"
                    fill={inWatchlist ? 'currentColor' : 'none'}
                    aria-hidden="true"
                  />
                  <span>{inWatchlist ? 'Dans ma liste' : 'Ajouter à ma liste'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-[#17171A] px-3 py-2 text-xs font-medium text-[#A39F97] transition-colors hover:border-white/30 hover:text-[#F3EFE6] whitespace-nowrap"
                >
                  {copiedUrl ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#D4A359]" aria-hidden="true" />
                      <span>Lien copié</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copier le lien</span>
                    </>
                  )}
                </button>

                {tmdb && !tmdb.notFound && tmdb.tmdbId > 0 && (
                  <a
                    href={`https://www.themoviedb.org/${tmdb.mediaType}/${tmdb.tmdbId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2 py-2 text-xs text-[#A39F97] underline-offset-4 hover:text-[#F3EFE6] hover:underline whitespace-nowrap"
                  >
                    TMDB
                  </a>
                )}
                {tmdb && !tmdb.notFound && tmdb.imdbId && (
                  <a
                    href={`https://www.imdb.com/title/${tmdb.imdbId}/`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2 py-2 text-xs text-[#A39F97] underline-offset-4 hover:text-[#F3EFE6] hover:underline whitespace-nowrap"
                  >
                    IMDb
                  </a>
                )}
                <a
                  href={`https://letterboxd.com/search/${encodeURIComponent(work.title)}/`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2 py-2 text-xs text-[#A39F97] underline-offset-4 hover:text-[#F3EFE6] hover:underline whitespace-nowrap"
                >
                  Letterboxd
                </a>
                {apiKey && (
                  <button
                    type="button"
                    onClick={() => setShowRematch((v) => !v)}
                    className="px-2 py-2 text-xs text-[#8A867E] underline-offset-4 hover:text-[#D4A359] hover:underline whitespace-nowrap"
                  >
                    Corriger la fiche TMDB
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Manual TMDB rematch panel */}
        {showRematch && (
          <div className="border-b border-white/[0.08] bg-[#161619] p-6">
            <h3 className="text-xs font-semibold text-[#D4A359]">
              Ré-associer manuellement une fiche TMDB
            </h3>
            <form onSubmit={handleRunRematchSearch} className="mt-2.5 flex gap-2">
              <input
                type="text"
                value={rematchQuery}
                onChange={(e) => setRematchQuery(e.target.value)}
                placeholder="Titre original ou alternatif..."
                className="flex-1 rounded border border-white/15 bg-[#0B0B0C] px-3 py-2 text-xs text-[#F3EFE6]"
              />
              <button
                type="submit"
                disabled={rematchLoading}
                className="inline-flex items-center gap-1.5 rounded bg-[#D4A359] px-4 py-2 text-xs font-semibold text-[#0B0B0C] hover:bg-[#E2B671]"
              >
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{rematchLoading ? 'Recherche…' : 'Chercher'}</span>
              </button>
            </form>
            {rematchCandidates.length > 0 && (
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {rematchCandidates.map((cand) => {
                  const thumb = getTmdbPosterUrl(cand.posterPath, 'w185');
                  return (
                    <button
                      key={`${cand.mediaType}-${cand.tmdbId}`}
                      type="button"
                      onClick={() => handlePickCandidate(cand)}
                      className="flex items-start gap-3 rounded border border-white/10 bg-[#111113] p-2.5 text-left transition-colors hover:border-[#D4A359]"
                    >
                      {thumb ? (
                        <img
                          src={thumb}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="h-16 w-11 shrink-0 rounded-sm object-cover"
                        />
                      ) : (
                        <div className="flex h-16 w-11 shrink-0 items-center justify-center rounded-sm bg-[#1C1C1F] font-mono text-[10px] text-[#6E6B64]">
                          TMDB
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold text-[#F3EFE6]">
                          {cand.title}
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-[#8A867E] tabular-nums">
                          {cand.releaseDate ? cand.releaseDate.slice(0, 4) : '—'} ·{' '}
                          {cand.mediaType === 'tv' ? 'Série' : 'Film'} · #{cand.tmdbId}
                        </div>
                        {cand.overview && (
                          <p className="mt-1 line-clamp-2 text-[11px] text-[#A39F97]">
                            {cand.overview}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Body: Versions + Technical File Specifications + Live Archive.org Inspector + Cast */}
        <div className="space-y-8 p-6 sm:p-8">
          {/* 1. Versions & Spécifications Techniques */}
          <section aria-labelledby="section-versions">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/[0.08] pb-3">
              <h3
                id="section-versions"
                className="font-serif text-2xl font-medium text-[#F3EFE6]"
              >
                {work.versionCount > 1
                  ? `Éditions archivées (${work.versionCount} versions disponibles)`
                  : 'Spécifications du fichier archivé'}
              </h3>
            </div>

            {/* Interactive Edition Tabs when multiple versions exist */}
            {work.versionCount > 1 && (
              <div
                role="tablist"
                aria-label="Choisir une version du film"
                className="mt-4 flex flex-wrap gap-2"
              >
                {work.releases.map((rel, idx) => {
                  const isSelected = idx === selectedReleaseIdx;
                  return (
                    <button
                      key={rel.id}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => setSelectedReleaseIdx(idx)}
                      className={`rounded-md border px-3.5 py-2 text-left transition-colors ${
                        isSelected
                          ? 'border-[#D4A359] bg-[#D4A359]/15 text-[#F3EFE6]'
                          : 'border-white/10 bg-[#17171A] text-[#A39F97] hover:border-white/25 hover:text-[#F3EFE6]'
                      }`}
                    >
                      <div className="font-mono text-xs font-medium tabular-nums">
                        Édition {idx + 1} · {rel.specs.summaryLabel}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-[#8A867E] tabular-nums">
                        {formatSizeGb(rel.sizeGb, 2)} · {rel.year} · ST EN :{' '}
                        {rel.enSubs === 'yes'
                          ? 'Oui'
                          : rel.enSubs === 'not_needed'
                            ? 'Non requis'
                            : 'Non'}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Archival Accession Definition List (dl) */}
            <dl className="mt-5 grid grid-cols-1 gap-x-8 gap-y-4 border-t border-white/[0.06] pt-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <dt className="text-[11px] text-[#8A867E]">Nom du fichier d&apos;archive</dt>
                <dd className="mt-1 break-words font-mono text-xs text-[#F3EFE6]">
                  {release.rawName}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-[#8A867E]">Résolution &amp; Source</dt>
                <dd className="mt-1 font-mono text-xs text-[#D4A359] tabular-nums">
                  {[release.specs.resolution || 'Non précisée', release.specs.source]
                    .filter(Boolean)
                    .join(' · ')}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-[#8A867E]">Taille de l&apos;archive</dt>
                <dd className="mt-1 font-mono text-xs text-[#F3EFE6] tabular-nums">
                  {formatSizeGb(release.sizeGb, 2)}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-[#8A867E]">Codec vidéo &amp; Dynamique</dt>
                <dd className="mt-1 font-mono text-xs text-[#F3EFE6]">
                  {[release.specs.videoCodec || 'Non indiqué dans le titre', release.specs.hdr]
                    .filter(Boolean)
                    .join(' · ')}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-[#8A867E]">Piste audio détectée</dt>
                <dd className="mt-1 font-mono text-xs text-[#F3EFE6] tabular-nums">
                  {release.specs.audioFormat
                    ? `${release.specs.audioFormat}${
                        release.specs.audioChannels ? ` ${release.specs.audioChannels}` : ''
                      }`
                    : 'Non indiquée dans le titre'}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-[#8A867E]">Sous-titres anglais</dt>
                <dd className="mt-1 text-xs text-[#F3EFE6]">{subsLabel}</dd>
              </div>
              <div>
                <dt className="text-[11px] text-[#8A867E]">Identifiant Archive.org</dt>
                <dd className="mt-1 break-all font-mono text-xs text-[#A39F97]">
                  {release.archiveId}
                </dd>
              </div>
              {release.specs.releaseGroup && (
                <div>
                  <dt className="text-[11px] text-[#8A867E]">Provenance / Archiveur</dt>
                  <dd className="mt-1 font-mono text-xs text-[#F3EFE6]">
                    {release.specs.releaseGroup}
                  </dd>
                </div>
              )}
              {(release.specs.editionTags.length > 0 || release.specs.notes.length > 0) && (
                <div>
                  <dt className="text-[11px] text-[#8A867E]">Mentions d&apos;édition</dt>
                  <dd className="mt-1 text-xs text-[#D4A359]">
                    {[...release.specs.editionTags, ...release.specs.notes].join(' · ')}
                  </dd>
                </div>
              )}
            </dl>
          </section>

          {/* 2. Automatic Archive.org File Listing */}
          <section
            aria-labelledby="section-archive-inspector"
            className="rounded-md border border-white/[0.08] bg-[#141416] p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3
                  id="section-archive-inspector"
                  className="font-serif text-xl font-medium text-[#F3EFE6]"
                >
                  Fichiers disponibles sur Archive.org
                </h3>
                <p className="mt-0.5 text-xs text-[#8A867E]">
                  Téléchargement direct des pistes vidéo (MKV, MP4) et sous-titres (SRT, ASS)
                  hébergés sur l&apos;archive.
                </p>
              </div>

              {!inspectLoading && (
                <button
                  type="button"
                  onClick={handleRefreshArchive}
                  className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-[#17171A] px-3 py-1.5 text-xs font-medium text-[#A39F97] transition-colors hover:border-[#D4A359] hover:text-[#D4A359] whitespace-nowrap"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                  <span>Actualiser</span>
                </button>
              )}
            </div>

            {inspectLoading && (
              <div
                role="status"
                aria-live="polite"
                className="mt-4 flex items-center gap-2.5 border-t border-white/[0.07] pt-4 text-xs text-[#A39F97]"
              >
                <RefreshCw className="h-3.5 w-3.5 animate-spin text-[#D4A359]" aria-hidden="true" />
                <span>Récupération des fichiers depuis Archive.org…</span>
              </div>
            )}

            {!inspectLoading && inspectError && (
              <p className="mt-4 border-t border-white/[0.07] pt-3 text-xs text-[#E5989B]" role="alert">
                {inspectError}
              </p>
            )}

            {!inspectLoading && inspection && (
              <div className="mt-4 space-y-4 border-t border-white/[0.07] pt-4">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs text-[#A39F97] tabular-nums">
                  <span>{videoFiles.length} fichier(s) vidéo</span>
                  <span aria-hidden="true">·</span>
                  <span>{subtitleFiles.length} fichier(s) sous-titres</span>
                  {inspection.addedDate && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Ajouté le {inspection.addedDate.slice(0, 10)}</span>
                    </>
                  )}
                  {inspection.totalSizeBytes > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Total média : {formatBytes(inspection.totalSizeBytes)}</span>
                    </>
                  )}
                </div>

                {inspection.files.length === 0 ? (
                  <p className="text-xs text-[#8A867E]">
                    Aucun fichier média public retourné par Archive.org pour cet identifiant.
                    Consultez la page Archive.org directement.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {[
                      ...videoFiles,
                      ...subtitleFiles,
                      ...(showAllOtherFiles ? otherFiles : otherFiles.slice(0, 5)),
                    ].map((file) => (
                      <div
                        key={file.name}
                        className="flex flex-wrap items-center justify-between gap-3 rounded border border-white/[0.06] bg-[#0F0F11] px-3 py-2.5"
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-2.5">
                          {file.category === 'video' ? (
                            <FileVideo
                              className="h-4 w-4 shrink-0 text-[#D4A359]"
                              aria-hidden="true"
                            />
                          ) : file.category === 'subtitle' ? (
                            <Subtitles
                              className="h-4 w-4 shrink-0 text-[#A8B8CE]"
                              aria-hidden="true"
                            />
                          ) : (
                            <HardDrive
                              className="h-4 w-4 shrink-0 text-[#6E6B64]"
                              aria-hidden="true"
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="truncate font-mono text-xs text-[#F3EFE6]">
                              {file.name}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 font-mono text-[11px] text-[#8A867E] tabular-nums">
                              <span>{file.format}</span>
                              <span aria-hidden="true">·</span>
                              <span>{formatBytes(file.sizeBytes)}</span>
                              {file.length && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{file.length}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                        <a
                          href={file.downloadUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded border border-white/15 px-3 py-1.5 text-xs font-medium text-[#F3EFE6] transition-colors hover:border-[#D4A359] hover:text-[#D4A359] whitespace-nowrap"
                        >
                          <Download className="h-3 w-3" aria-hidden="true" />
                          <span>Télécharger</span>
                        </a>
                      </div>
                    ))}
                    {otherFiles.length > 5 && (
                      <button
                        type="button"
                        onClick={() => setShowAllOtherFiles((v) => !v)}
                        className="pt-1 text-xs font-medium text-[#D4A359] hover:text-[#E2B671]"
                      >
                        {showAllOtherFiles
                          ? 'Masquer les fichiers annexes'
                          : `Afficher les ${otherFiles.length - 5} autres fichiers annexes`}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* 3. Cast & Keywords from TMDB */}
          {tmdb && !tmdb.notFound && (tmdb.cast.length > 0 || tmdb.keywords.length > 0) && (
            <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {tmdb.cast.length > 0 && (
                <div className="lg:col-span-8">
                  <h3 className="border-b border-white/[0.08] pb-2 font-serif text-xl font-medium text-[#F3EFE6]">
                    Distribution principale
                  </h3>
                  <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {tmdb.cast.slice(0, 10).map((member) => (
                      <li
                        key={`${member.name}-${member.character}`}
                        className="flex items-baseline justify-between gap-2 border-b border-white/[0.04] py-1.5 text-xs"
                      >
                        <span className="font-medium text-[#F3EFE6]">{member.name}</span>
                        {member.character && (
                          <span className="truncate text-[#8A867E]">{member.character}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {tmdb.keywords.length > 0 && (
                <div className="lg:col-span-4">
                  <h3 className="border-b border-white/[0.08] pb-2 font-serif text-xl font-medium text-[#F3EFE6]">
                    Thèmes &amp; Mots-clés
                  </h3>
                  <p className="mt-3 text-xs leading-relaxed text-[#A39F97]">
                    {tmdb.keywords.join(' · ')}
                  </p>
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
