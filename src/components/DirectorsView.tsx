import {useDeferredValue, useEffect, useMemo, useState} from 'react';
import {ArrowRight, Search} from 'lucide-react';
import type {DirectorSummary} from '../types/film';
import {normalizeForKey} from '../utils/csvParser';
import {formatSizeGb} from '../utils/format';

interface DirectorsViewProps {
  directors: DirectorSummary[];
  onSelectDirector: (directorName: string) => void;
}

const DIRECTORS_BATCH_SIZE = 60;

export function DirectorsView({directors, onSelectDirector}: DirectorsViewProps) {
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [sortMode, setSortMode] = useState<'count' | 'alpha' | 'size'>('count');
  const [visibleLimit, setVisibleLimit] = useState(DIRECTORS_BATCH_SIZE);

  useEffect(() => {
    setVisibleLimit(DIRECTORS_BATCH_SIZE);
  }, [deferredSearch, sortMode]);

  const filtered = useMemo(() => {
    const norm = deferredSearch.trim() ? normalizeForKey(deferredSearch) : '';
    const list = norm
      ? directors.filter((d) => normalizeForKey(d.name).includes(norm))
      : [...directors];

    return list.sort((a, b) => {
      if (sortMode === 'alpha') {
        return a.name.localeCompare(b.name, 'fr', {sensitivity: 'base'});
      }
      if (sortMode === 'size') {
        return b.totalSizeGb - a.totalSizeGb;
      }
      if (b.workCount !== a.workCount) return b.workCount - a.workCount;
      return a.name.localeCompare(b.name, 'fr', {sensitivity: 'base'});
    });
  }, [directors, deferredSearch, sortMode]);

  const visibleDirectors = useMemo(
    () => filtered.slice(0, visibleLimit),
    [filtered, visibleLimit],
  );
  const remaining = filtered.length - visibleDirectors.length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-4">
        <div>
          <h2 className="font-serif text-3xl font-medium text-[#F3EFE6]">
            Index des Réalisateurs ({directors.length.toLocaleString('fr-FR')})
          </h2>
          <p className="mt-1 text-sm text-[#8A867E]">
            Sélectionnez un cinéaste pour afficher l&apos;intégralité de sa rétrospective
            archivée.
          </p>
        </div>

        <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
          <div className="relative flex-1 sm:flex-initial">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6E6B64]"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Rechercher un réalisateur"
              placeholder="Filtrer un réalisateur..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-md border border-white/15 bg-[#141416] py-2 pl-9 pr-3 text-xs text-[#F3EFE6] placeholder:text-[#6E6B64] sm:w-60"
            />
          </div>

          <div
            role="group"
            aria-label="Trier les réalisateurs"
            className="flex items-center rounded-md border border-white/10 bg-[#141416] p-0.5 text-xs"
          >
            {(
              [
                {id: 'count', label: 'Nb films'},
                {id: 'size', label: 'Volume Go'},
                {id: 'alpha', label: 'A–Z'},
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={sortMode === opt.id}
                onClick={() => setSortMode(opt.id)}
                className={`rounded px-2.5 py-1.5 transition-colors whitespace-nowrap ${
                  sortMode === opt.id
                    ? 'bg-[#242428] text-[#F3EFE6]'
                    : 'text-[#8A867E] hover:text-[#F3EFE6]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-md border border-white/[0.08] bg-[#111113] p-10 text-center text-sm text-[#8A867E]">
          Aucun réalisateur ne correspond à « {search} ».
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {visibleDirectors.map((dir) => (
              <button
                key={dir.name}
                type="button"
                onClick={() => onSelectDirector(dir.name)}
                className="group flex flex-col justify-between rounded-md border border-white/[0.08] bg-[#111113] p-4 text-left transition-colors hover:border-[#D4A359]/60 hover:bg-[#151518]"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-serif text-xl font-medium text-[#F3EFE6] group-hover:text-[#D4A359]">
                      {dir.name}
                    </h3>
                    <ArrowRight
                      className="mt-1 h-4 w-4 shrink-0 text-[#6E6B64] transition-transform group-hover:translate-x-0.5 group-hover:text-[#D4A359]"
                      aria-hidden="true"
                    />
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 font-mono text-xs text-[#8A867E] tabular-nums">
                    <span className="text-[#F3EFE6]">
                      {dir.workCount} œuvre{dir.workCount > 1 ? 's' : ''}
                    </span>
                    {dir.fileCount !== dir.workCount && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{dir.fileCount} fichiers</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>
                      {dir.minYear === dir.maxYear
                        ? dir.minYear || '—'
                        : `${dir.minYear}–${dir.maxYear}`}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatSizeGb(dir.totalSizeGb, 1)}</span>
                  </div>

                  {(dir.uhd4kCount > 0 || dir.remuxCount > 0) && (
                    <div className="mt-1 font-mono text-[11px] text-[#D4A359] tabular-nums">
                      {[
                        dir.uhd4kCount > 0 ? `${dir.uhd4kCount}× 4K` : null,
                        dir.remuxCount > 0 ? `${dir.remuxCount}× BluRay REMUX` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                  )}
                </div>

                <p className="mt-3 line-clamp-2 border-t border-white/[0.06] pt-2.5 text-xs text-[#A39F97]">
                  {dir.sampleWorks.map((w) => `${w.title} (${w.year})`).join(' · ')}
                </p>
              </button>
            ))}
          </div>

          {remaining > 0 && (
            <div className="flex flex-col items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setVisibleLimit((n) => n + DIRECTORS_BATCH_SIZE)}
                className="rounded-md border border-white/15 bg-[#141416] px-5 py-2.5 text-xs font-medium text-[#F3EFE6] transition-colors hover:border-[#D4A359] hover:text-[#D4A359]"
              >
                Afficher {Math.min(DIRECTORS_BATCH_SIZE, remaining)} réalisateurs supplémentaires (
                {remaining.toLocaleString('fr-FR')} restants)
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
