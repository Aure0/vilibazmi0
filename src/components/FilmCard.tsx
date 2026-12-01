import {memo} from 'react';
import {Bookmark} from 'lucide-react';
import type {FilmWork, TmdbLanguage, TmdbMetadata} from '../types/film';
import {getDisplayGenres, getDisplayTitle} from '../utils/filterEngine';
import {formatRating, formatSizeGb} from '../utils/format';
import {FilmPoster} from './FilmPoster';

interface FilmCardProps {
  work: FilmWork;
  tmdb?: TmdbMetadata;
  lang: TmdbLanguage;
  inWatchlist: boolean;
  onSelect: (work: FilmWork) => void;
  onToggleWatchlist: (workId: string) => void;
}

export const FilmCard = memo(function FilmCard({
  work,
  tmdb,
  lang,
  inWatchlist,
  onSelect,
  onToggleWatchlist,
}: FilmCardProps) {
  const displayTitle = getDisplayTitle(work, tmdb, lang);
  const genres = getDisplayGenres(tmdb, lang);
  const rating = tmdb && !tmdb.notFound ? tmdb.voteAverage : null;
  const runtime = tmdb && !tmdb.notFound ? tmdb.runtime : null;

  return (
    <article className="group relative flex flex-col">
      {/* Poster button container */}
      <div className="relative overflow-hidden rounded-sm border border-white/[0.08] bg-[#141416] transition-colors duration-200 group-hover:border-white/25">
        <button
          type="button"
          onClick={() => onSelect(work)}
          aria-label={`Ouvrir la fiche de ${displayTitle} (${work.year})`}
          className="block w-full text-left"
        >
          <FilmPoster work={work} tmdb={tmdb} lang={lang} size="md" />
        </button>

        {/* Subtle bookmark affordance (interactive button only) */}
        <button
          type="button"
          onClick={() => onToggleWatchlist(work.id)}
          aria-label={
            inWatchlist
              ? `Retirer ${displayTitle} de ma liste`
              : `Ajouter ${displayTitle} à ma liste`
          }
          aria-pressed={inWatchlist}
          className={`absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-md border backdrop-blur-sm transition-all duration-150 ${
            inWatchlist
              ? 'border-[#D4A359] bg-[#0B0B0C]/85 text-[#D4A359]'
              : 'border-white/15 bg-[#0B0B0C]/70 text-[#F3EFE6]/85 opacity-85 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 hover:border-white/40 hover:text-[#F3EFE6]'
          }`}
        >
          <Bookmark
            className="h-3.5 w-3.5"
            fill={inWatchlist ? 'currentColor' : 'none'}
            aria-hidden="true"
          />
        </button>
      </div>

      {/* Unboxed editorial metadata below poster (zero pill enclosures) */}
      <div className="mt-3 flex flex-1 flex-col">
        <button
          type="button"
          onClick={() => onSelect(work)}
          className="text-left font-serif text-lg font-medium leading-snug text-[#F3EFE6] transition-colors group-hover:text-[#D4A359] line-clamp-2"
        >
          {displayTitle}
        </button>

        <p className="mt-1 truncate text-xs text-[#A39F97]">
          <span>{work.directorDisplay}</span>
          <span aria-hidden="true" className="mx-1.5 text-[#6E6B64]">
            ·
          </span>
          <span className="font-mono tabular-nums">{work.year || '—'}</span>
          {runtime ? (
            <>
              <span aria-hidden="true" className="mx-1.5 text-[#6E6B64]">
                ·
              </span>
              <span className="font-mono tabular-nums">{runtime} min</span>
            </>
          ) : null}
        </p>

        {/* Technical release summary line */}
        <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono text-[11px] text-[#8A867E] tabular-nums">
          <span className={work.bestResolutionTier === '4K' ? 'text-[#D4A359]' : 'text-[#C8C3B9]'}>
            {work.primaryRelease.specs.summaryLabel}
          </span>
          <span aria-hidden="true">/</span>
          <span>{formatSizeGb(work.maxSizeGb)}</span>
          {work.versionCount > 1 && (
            <>
              <span aria-hidden="true">/</span>
              <span className="text-[#D4A359]">{work.versionCount} versions</span>
            </>
          )}
          {rating !== null && (
            <>
              <span aria-hidden="true">/</span>
              <span className="text-[#F3EFE6]">★ {formatRating(rating)}</span>
            </>
          )}
        </div>

        {/* Optional TMDB genres line (clean unboxed text) */}
        {genres.length > 0 && (
          <p className="mt-1 truncate text-[11px] text-[#6E6B64]">
            {genres.slice(0, 3).join(' · ')}
          </p>
        )}
      </div>
    </article>
  );
});
