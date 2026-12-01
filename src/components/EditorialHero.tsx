import {ArrowUpRight, Download, SlidersHorizontal} from 'lucide-react';
import type {CatalogStats, FilmWork, TmdbLanguage, TmdbMetadata} from '../types/film';
import {getTmdbBackdropUrl} from '../services/tmdb';
import {getDisplayGenres, getDisplayOverview, getDisplayTitle} from '../utils/filterEngine';

interface EditorialHeroProps {
  spotlightWork: FilmWork | null;
  spotlightTmdb?: TmdbMetadata;
  stats: CatalogStats;
  lang: TmdbLanguage;
  notice: string | null;
  hasTmdbKey: boolean;
  onInspectSpotlight: (work: FilmWork) => void;
  onOpenSettings: () => void;
  onQuickFilter4K: () => void;
}

export function EditorialHero({
  spotlightWork,
  spotlightTmdb,
  stats,
  lang,
  notice,
  hasTmdbKey,
  onInspectSpotlight,
  onOpenSettings,
  onQuickFilter4K,
}: EditorialHeroProps) {
  const backdropUrl =
    spotlightTmdb && !spotlightTmdb.notFound
      ? getTmdbBackdropUrl(spotlightTmdb.backdropPath, 'w1280')
      : null;

  const spotlightTitle = spotlightWork
    ? getDisplayTitle(spotlightWork, spotlightTmdb, lang)
    : 'Archive Cinémathèque';
  const spotlightGenres = getDisplayGenres(spotlightTmdb, lang);
  const spotlightOverview = getDisplayOverview(spotlightTmdb, lang);

  return (
    <section className="border-b border-white/[0.08] bg-[#0B0B0C]">
      {/* Editorial Spotlight Band */}
      <div className="relative overflow-hidden">
        {backdropUrl && (
          <div className="pointer-events-none absolute inset-0">
            <img
              src={backdropUrl}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover opacity-30"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0B0B0C] via-[#0B0B0C]/85 to-[#0B0B0C]/45" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0C] via-transparent to-[#0B0B0C]/70" />
          </div>
        )}

        <div className="relative mx-auto max-w-[1440px] px-4 py-7 sm:px-8 lg:py-9">
          <div className="grid grid-cols-1 items-end gap-6 lg:grid-cols-12">
            {/* Left focal column */}
            <div className="lg:col-span-8">
              <p className="text-xs font-medium tracking-wider text-[#D4A359]">
                Catalogue d&apos;archives cinématographiques · {stats.minYear}–{stats.maxYear}
              </p>
              <h1 className="mt-2 max-w-3xl font-serif text-3xl font-medium leading-[1.08] tracking-tight text-[#F3EFE6] sm:text-5xl">
                {spotlightWork ? spotlightTitle : 'Archives Cinéma Mondial'}
              </h1>

              {spotlightWork && (
                <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-[#A39F97]">
                  <span className="text-[#F3EFE6]">{spotlightWork.directorDisplay}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{spotlightWork.year}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-xs text-[#D4A359] tabular-nums">
                    {spotlightWork.primaryRelease.specs.summaryLabel}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-xs tabular-nums">
                    {spotlightWork.maxSizeGb.toLocaleString('fr-FR', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}{' '}
                    Go
                  </span>
                  {spotlightWork.versionCount > 1 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-xs tabular-nums">
                        {spotlightWork.versionCount} versions archivées
                      </span>
                    </>
                  )}
                  {spotlightGenres.length > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{spotlightGenres.slice(0, 3).join(', ')}</span>
                    </>
                  )}
                </div>
              )}

              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#A39F97]">
                {spotlightOverview
                  ? spotlightOverview
                  : `Explorez l’intégralité des ${stats.totalFiles.toLocaleString('fr-FR')} fichiers du catalogue regroupés en ${stats.totalWorks.toLocaleString('fr-FR')} œuvres uniques : filtrage technique poussé (4K UHD, BluRay REMUX, codecs audio/vidéo, poids en Go), inspection directe des fichiers Archive.org et enrichissement TMDB en français ou anglais.`}
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                {spotlightWork && (
                  <button
                    type="button"
                    onClick={() => onInspectSpotlight(spotlightWork)}
                    className="inline-flex items-center gap-2 rounded-md bg-[#F3EFE6] px-4 py-2.5 text-xs font-semibold text-[#0B0B0C] transition-colors hover:bg-[#D4A359] whitespace-nowrap shrink-0"
                  >
                    <span>Consulter la fiche</span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onQuickFilter4K}
                  className="inline-flex items-center gap-2 rounded-md border border-white/15 bg-[#141416] px-4 py-2.5 text-xs font-medium text-[#F3EFE6] transition-colors hover:border-[#D4A359]/60 hover:text-[#D4A359] whitespace-nowrap shrink-0"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Explorer les masters 4K ({stats.uhd4kCount})</span>
                </button>
                {!hasTmdbKey && stats.enrichedCount === 0 && (
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="inline-flex items-center gap-1.5 px-2 py-2 text-xs font-medium text-[#D4A359] underline-offset-4 hover:underline whitespace-nowrap shrink-0"
                  >
                    Connecter une clé TMDB ou charger un cache JSON
                  </button>
                )}
              </div>
            </div>

            {/* Right editorial archive notice */}
            <div className="lg:col-span-4">
              <div className="rounded-lg border border-white/[0.08] bg-[#141416]/90 p-4">
                <div className="flex items-start gap-3">
                  <Download className="mt-0.5 h-4 w-4 shrink-0 text-[#D4A359]" aria-hidden="true" />
                  <div className="text-xs leading-relaxed text-[#A39F97]">
                    <p className="font-semibold text-[#F3EFE6]">
                      Conseil de lecture Archive.org
                    </p>
                    <p className="mt-1">
                      {notice
                        ? 'Archive.org n’est pas une plateforme de streaming : téléchargez les fichiers (MKV/SRT) depuis chaque fiche pour profiter des sous-titres et de la qualité originale.'
                        : 'Téléchargez les fichiers originaux depuis Archive.org pour profiter de la pleine qualité et des pistes sous-titres.'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Full-width archival metrics strip (tabular numerals, clean hairlines) */}
      <div className="border-t border-white/[0.07] bg-[#101012]">
        <div className="mx-auto grid max-w-[1440px] grid-cols-2 divide-x divide-white/[0.06] px-4 sm:grid-cols-3 lg:grid-cols-6 sm:px-8">
          <div className="py-3.5 pr-4">
            <div className="font-mono text-lg font-medium text-[#F3EFE6] tabular-nums">
              {stats.totalWorks.toLocaleString('fr-FR')}
            </div>
            <div className="text-xs text-[#8A867E]">Œuvres uniques</div>
          </div>
          <div className="px-4 py-3.5">
            <div className="font-mono text-lg font-medium text-[#F3EFE6] tabular-nums">
              {stats.totalFiles.toLocaleString('fr-FR')}
            </div>
            <div className="text-xs text-[#8A867E]">Fichiers CSV référencés</div>
          </div>
          <div className="px-4 py-3.5">
            <div className="font-mono text-lg font-medium text-[#F3EFE6] tabular-nums">
              {stats.totalSizeTb.toLocaleString('fr-FR', {minimumFractionDigits: 2})} To
            </div>
            <div className="text-xs text-[#8A867E]">Volume d&apos;archives</div>
          </div>
          <div className="px-4 py-3.5">
            <div className="font-mono text-lg font-medium text-[#F3EFE6] tabular-nums">
              {stats.remuxCount.toLocaleString('fr-FR')}
            </div>
            <div className="text-xs text-[#8A867E]">Masters BluRay REMUX</div>
          </div>
          <div className="px-4 py-3.5">
            <div className="font-mono text-lg font-medium text-[#F3EFE6] tabular-nums">
              {stats.totalDirectors.toLocaleString('fr-FR')}
            </div>
            <div className="text-xs text-[#8A867E]">Réalisateurs</div>
          </div>
          <div className="py-3.5 pl-4">
            <div className="font-mono text-lg font-medium text-[#D4A359] tabular-nums">
              {stats.enrichedCount.toLocaleString('fr-FR')} / {stats.totalWorks.toLocaleString('fr-FR')}
            </div>
            <div className="text-xs text-[#8A867E]">Fiches enrichies TMDB</div>
          </div>
        </div>
      </div>
    </section>
  );
}
