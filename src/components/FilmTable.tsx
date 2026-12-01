import {Bookmark, ExternalLink} from 'lucide-react';
import type {FilmWork, TmdbLanguage, TmdbMetadata} from '../types/film';
import {getDisplayGenres, getDisplayTitle} from '../utils/filterEngine';
import {formatRating, formatSizeGb} from '../utils/format';

interface FilmTableProps {
  works: FilmWork[];
  tmdbMap: Record<string, TmdbMetadata>;
  lang: TmdbLanguage;
  watchlist: Set<string>;
  onSelect: (work: FilmWork) => void;
  onToggleWatchlist: (workId: string) => void;
}

export function FilmTable({
  works,
  tmdbMap,
  lang,
  watchlist,
  onSelect,
  onToggleWatchlist,
}: FilmTableProps) {
  return (
    <div className="overflow-x-auto rounded-md border border-white/[0.08] bg-[#111113]">
      <table className="w-full min-w-[920px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-white/[0.08] bg-[#141416] text-xs font-medium text-[#8A867E]">
            <th scope="col" className="py-3 pl-4 pr-3">Titre</th>
            <th scope="col" className="px-3 py-3">Réalisateur</th>
            <th scope="col" className="px-3 py-3 font-mono">Année</th>
            <th scope="col" className="px-3 py-3">Qualité &amp; Codecs</th>
            <th scope="col" className="px-3 py-3 font-mono text-right">Taille</th>
            <th scope="col" className="px-3 py-3 font-mono text-center">Éditions</th>
            <th scope="col" className="px-3 py-3">ST EN</th>
            <th scope="col" className="px-3 py-3 font-mono text-right">TMDB</th>
            <th scope="col" className="py-3 pl-3 pr-4 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/[0.06]">
          {works.map((work) => {
            const tmdb = tmdbMap[work.id];
            const title = getDisplayTitle(work, tmdb, lang);
            const genres = getDisplayGenres(tmdb, lang);
            const inList = watchlist.has(work.id);
            const specs = work.primaryRelease.specs;

            const subsLabel = work.enSubsStatuses.includes('yes')
              ? 'Oui'
              : work.enSubsStatuses.includes('not_needed')
                ? 'Non requis'
                : 'Non';

            return (
              <tr
                key={work.id}
                className="transition-colors hover:bg-white/[0.03]"
              >
                <td className="py-3 pl-4 pr-3">
                  <button
                    type="button"
                    onClick={() => onSelect(work)}
                    className="text-left font-serif text-base font-medium text-[#F3EFE6] hover:text-[#D4A359]"
                  >
                    {title}
                  </button>
                  {genres.length > 0 && (
                    <div className="mt-0.5 text-[11px] text-[#6E6B64]">
                      {genres.slice(0, 3).join(' · ')}
                    </div>
                  )}
                </td>
                <td className="px-3 py-3 text-xs text-[#A39F97]">
                  {work.directorDisplay}
                </td>
                <td className="px-3 py-3 font-mono text-xs text-[#A39F97] tabular-nums">
                  {work.year || '—'}
                </td>
                <td className="px-3 py-3 font-mono text-xs tabular-nums">
                  <div
                    className={
                      work.bestResolutionTier === '4K'
                        ? 'text-[#D4A359]'
                        : 'text-[#F3EFE6]'
                    }
                  >
                    {specs.summaryLabel}
                  </div>
                  {(specs.videoCodec || specs.audioFormat) && (
                    <div className="mt-0.5 text-[11px] text-[#6E6B64]">
                      {[
                        specs.videoCodec,
                        specs.audioFormat
                          ? `${specs.audioFormat}${specs.audioChannels ? ` ${specs.audioChannels}` : ''}`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                  )}
                </td>
                <td className="px-3 py-3 text-right font-mono text-xs text-[#F3EFE6] tabular-nums whitespace-nowrap">
                  {work.versionCount > 1 && work.minSizeGb !== work.maxSizeGb
                    ? `${work.minSizeGb.toLocaleString('fr-FR', {minimumFractionDigits: 1, maximumFractionDigits: 1})}–${formatSizeGb(work.maxSizeGb, 1)}`
                    : formatSizeGb(work.maxSizeGb, 2)}
                </td>
                <td className="px-3 py-3 text-center font-mono text-xs tabular-nums">
                  <span className={work.versionCount > 1 ? 'text-[#D4A359]' : 'text-[#8A867E]'}>
                    {work.versionCount}
                  </span>
                </td>
                <td className="px-3 py-3 text-xs text-[#A39F97] whitespace-nowrap">
                  {subsLabel}
                </td>
                <td className="px-3 py-3 text-right font-mono text-xs text-[#A39F97] tabular-nums whitespace-nowrap">
                  {tmdb && !tmdb.notFound && tmdb.voteAverage
                    ? `★ ${formatRating(tmdb.voteAverage)}`
                    : '—'}
                </td>
                <td className="py-3 pl-3 pr-4 text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onToggleWatchlist(work.id)}
                      aria-label={
                        inList
                          ? `Retirer ${title} de ma liste`
                          : `Ajouter ${title} à ma liste`
                      }
                      aria-pressed={inList}
                      className={`inline-flex h-8 w-8 items-center justify-center rounded border transition-colors ${
                        inList
                          ? 'border-[#D4A359] text-[#D4A359]'
                          : 'border-white/10 text-[#8A867E] hover:border-white/30 hover:text-[#F3EFE6]'
                      }`}
                    >
                      <Bookmark
                        className="h-3.5 w-3.5"
                        fill={inList ? 'currentColor' : 'none'}
                        aria-hidden="true"
                      />
                    </button>
                    <a
                      href={work.primaryRelease.archiveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Ouvrir ${title} sur Archive.org`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded border border-white/10 text-[#8A867E] transition-colors hover:border-[#D4A359]/60 hover:text-[#D4A359]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
