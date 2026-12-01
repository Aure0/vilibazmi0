import {useEffect, useState} from 'react';
import type {FilmWork, TmdbLanguage, TmdbMetadata} from '../types/film';
import {getTmdbPosterUrl} from '../services/tmdb';
import {getDisplayTitle} from '../utils/filterEngine';
import {formatSizeGb} from '../utils/format';

interface FilmPosterProps {
  work: FilmWork;
  tmdb?: TmdbMetadata;
  lang: TmdbLanguage;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const ARCHIVAL_PALETTES = [
  {bg: 'from-[#1C1917] via-[#141312] to-[#0E0D0C]', accent: '#D4A359', rule: 'border-[#D4A359]/25'},
  {bg: 'from-[#191C22] via-[#121418] to-[#0C0D10]', accent: '#A8B8CE', rule: 'border-[#A8B8CE]/20'},
  {bg: 'from-[#221718] via-[#171112] to-[#0E0B0C]', accent: '#D09488', rule: 'border-[#D09488]/20'},
  {bg: 'from-[#161E1B] via-[#101614] to-[#0B0E0D]', accent: '#9AB8A6', rule: 'border-[#9AB8A6]/20'},
  {bg: 'from-[#1E1A22] via-[#141217] to-[#0D0C0F]', accent: '#BEB0CE', rule: 'border-[#BEB0CE]/20'},
  {bg: 'from-[#211C15] via-[#16130F] to-[#0E0C0A]', accent: '#C8B089', rule: 'border-[#C8B089]/25'},
];

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function FilmPoster({
  work,
  tmdb,
  lang,
  size = 'md',
  className = '',
}: FilmPosterProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const tmdbSize = size === 'lg' ? 'w500' : size === 'sm' ? 'w185' : 'w342';
  const posterUrl = tmdb && !tmdb.notFound ? getTmdbPosterUrl(tmdb.posterPath, tmdbSize) : null;
  const displayTitle = getDisplayTitle(work, tmdb, lang);

  useEffect(() => {
    setImgFailed(false);
  }, [posterUrl]);

  if (posterUrl && !imgFailed) {
    return (
      <div
        className={`relative aspect-[2/3] w-full overflow-hidden bg-[#141416] ${className}`}
      >
        <img
          src={posterUrl}
          alt={`Affiche de ${displayTitle} (${work.year})`}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  // Bespoke Criterion-inspired archival typographic jacket fallback
  const palette = ARCHIVAL_PALETTES[hashString(work.directorDisplay || work.title) % ARCHIVAL_PALETTES.length];
  const isCompact = size === 'sm';

  return (
    <div
      className={`relative flex aspect-[2/3] w-full flex-col justify-between overflow-hidden bg-gradient-to-b ${palette.bg} ${isCompact ? 'p-2.5' : 'p-4'} ${className}`}
    >
      {/* Subtle inner archival frame */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-2 border ${palette.rule}`}
      />

      {/* Top archival kicker */}
      <div className="relative z-10 flex items-center justify-between gap-2 font-mono text-[10px] tracking-wider text-[#A39F97] tabular-nums">
        <span className="truncate">{work.primaryRelease.specs.summaryLabel}</span>
        <span className="shrink-0">{work.year || '—'}</span>
      </div>

      {/* Centered editorial title block */}
      <div className="relative z-10 my-auto flex flex-col items-center text-center px-1">
        <div
          aria-hidden="true"
          className="mb-3 h-[1px] w-7 opacity-60"
          style={{backgroundColor: palette.accent}}
        />
        <span
          className={`font-serif font-medium leading-[1.15] text-[#F3EFE6] line-clamp-4 ${
            isCompact ? 'text-sm' : size === 'lg' ? 'text-2xl' : 'text-lg sm:text-xl'
          }`}
        >
          {displayTitle}
        </span>
        {!isCompact && (
          <span className="mt-2.5 line-clamp-2 text-[11px] font-medium tracking-wide text-[#A39F97]">
            {work.directorDisplay}
          </span>
        )}
      </div>

      {/* Bottom archival provenance line */}
      <div className="relative z-10 flex items-center justify-between gap-2 border-t border-white/[0.08] pt-2 font-mono text-[10px] text-[#8A867E] tabular-nums">
        <span>{formatSizeGb(work.maxSizeGb)}</span>
        <span>
          {work.versionCount > 1 ? `${work.versionCount} éd.` : work.hasEnSubs ? 'ST EN' : 'VO'}
        </span>
      </div>
    </div>
  );
}
