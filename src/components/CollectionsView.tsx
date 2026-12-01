import {ArrowRight} from 'lucide-react';
import type {
  CuratedCollection,
  FilmWork,
  FilterState,
  TmdbLanguage,
  TmdbMetadata,
} from '../types/film';
import {FilmPoster} from './FilmPoster';
import {formatSizeAuto} from '../utils/format';

interface CollectionsViewProps {
  collections: CuratedCollection[];
  tmdbMap: Record<string, TmdbMetadata>;
  lang: TmdbLanguage;
  onApplyCollection: (filterPatch: Partial<FilterState>, label: string) => void;
  onSelectWork: (work: FilmWork) => void;
}

export function CollectionsView({
  collections,
  tmdbMap,
  lang,
  onApplyCollection,
  onSelectWork,
}: CollectionsViewProps) {
  const technicalCols = collections.filter((c) => c.category === 'technical');
  const editorialCols = collections.filter((c) => c.category === 'editorial');
  const genreCols = collections.filter((c) => c.category === 'genre');

  const renderSection = (heading: string, lead: string, items: CuratedCollection[]) => {
    if (items.length === 0) return null;
    return (
      <section className="space-y-5">
        <div className="border-b border-white/[0.08] pb-3">
          <h2 className="font-serif text-3xl font-medium text-[#F3EFE6]">{heading}</h2>
          <p className="mt-1 text-sm text-[#8A867E]">{lead}</p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {items.map((col) => (
            <article
              key={col.id}
              className="flex flex-col justify-between rounded-md border border-white/[0.08] bg-[#111113] p-5 transition-colors hover:border-white/20"
            >
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="font-serif text-2xl font-medium text-[#F3EFE6]">
                      {col.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#A39F97]">
                      {col.subtitle}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onApplyCollection(col.applyFilter, col.title)}
                    className="inline-flex items-center gap-1.5 rounded border border-white/15 bg-[#17171A] px-3 py-1.5 text-xs font-medium text-[#F3EFE6] transition-colors hover:border-[#D4A359] hover:text-[#D4A359] whitespace-nowrap shrink-0"
                  >
                    <span>Explorer</span>
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-x-2 font-mono text-xs text-[#8A867E] tabular-nums">
                  <span className="text-[#D4A359]">{col.workCount} œuvres</span>
                  <span aria-hidden="true">·</span>
                  <span>{col.fileCount} fichiers</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatSizeAuto(col.totalSizeGb)}</span>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2.5 sm:grid-cols-6">
                {col.previewWorks.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => onSelectWork(w)}
                    aria-label={`Ouvrir ${w.title} (${w.year})`}
                    className="group overflow-hidden rounded-sm border border-white/[0.08] transition-colors hover:border-[#D4A359]"
                  >
                    <FilmPoster work={w} tmdb={tmdbMap[w.id]} lang={lang} size="sm" />
                  </button>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>
    );
  };

  return (
    <div className="space-y-12">
      {renderSection(
        'Masters & Formats d’Archive',
        'Sélections classées selon la fidélité numérique, la résolution et les éditions disponibles dans le CSV.',
        technicalCols,
      )}
      {renderSection(
        'Traversées Historiques & Éditoriales',
        'Parcours chronologiques et thématiques couvrant plus d’un siècle de cinéma mondial.',
        editorialCols,
      )}
      {genreCols.length > 0 ? (
        renderSection(
          'Rayons par Genre TMDB',
          'Catégories générées dynamiquement à partir des métadonnées TMDB en cache.',
          genreCols,
        )
      ) : (
        <section className="rounded-md border border-white/[0.08] bg-[#111113] p-6">
          <h2 className="font-serif text-2xl font-medium text-[#F3EFE6]">
            Rayons par Genre TMDB
          </h2>
          <p className="mt-1.5 text-sm text-[#A39F97]">
            Dès que des films seront enrichis via votre clé TMDB (ou un fichier{' '}
            <span className="font-mono text-[#F3EFE6]">tmdb-cache.json</span>), les rayons
            par genres (Drame, Documentaire, Crime, Science-Fiction, Animation, etc.)
            apparaîtront automatiquement ici.
          </p>
        </section>
      )}
    </div>
  );
}
