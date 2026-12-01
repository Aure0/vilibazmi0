import {useMemo, useState} from 'react';
import {ChevronDown, ChevronUp, RotateCcw} from 'lucide-react';
import type {
  AudioFormat,
  CatalogFacets,
  EditionTag,
  FilterState,
  ResolutionTier,
  RuntimeBucket,
  SourceType,
  SubtitleStatus,
  VideoCodec,
} from '../types/film';
import {countActiveFilters} from '../utils/filterEngine';
import {normalizeForKey} from '../utils/csvParser';
import {formatCountryName, formatLanguageName} from '../utils/format';

interface FilterSidebarProps {
  filter: FilterState;
  facets: CatalogFacets;
  onChange: (patch: Partial<FilterState>) => void;
  onReset: () => void;
}

const RESOLUTION_LABELS: Record<ResolutionTier, string> = {
  '4K': '4K / 2160p',
  '1080p': 'Full HD 1080p',
  '720p': 'HD 720p–864p',
  SD: 'SD ≤ 576p',
  Unknown: 'Non précisée',
};

function toggleArrayValue<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((x) => x !== value) : [...list, value];
}

interface FilterGroupProps {
  title: string;
  defaultOpen?: boolean;
  activeCount?: number;
  children: React.ReactNode;
}

function FilterGroup({
  title,
  defaultOpen = true,
  activeCount = 0,
  children,
}: FilterGroupProps) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-white/[0.07] py-3.5">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 text-left text-xs font-semibold text-[#F3EFE6] hover:text-[#D4A359]"
      >
        <span>
          {title}
          {activeCount > 0 ? (
            <span className="ml-1.5 font-mono text-[#D4A359] tabular-nums">
              ({activeCount})
            </span>
          ) : null}
        </span>
        {open ? (
          <ChevronUp className="h-3.5 w-3.5 text-[#8A867E]" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5 text-[#8A867E]" aria-hidden="true" />
        )}
      </button>
      {open && <div className="mt-3 space-y-2.5">{children}</div>}
    </div>
  );
}

export function FilterSidebar({
  filter,
  facets,
  onChange,
  onReset,
}: FilterSidebarProps) {
  const activeCount = countActiveFilters(filter);
  const [countrySearch, setCountrySearch] = useState('');
  const [showAllCountries, setShowAllCountries] = useState(false);
  const [langSearch, setLangSearch] = useState('');
  const [showAllLangs, setShowAllLangs] = useState(false);

  const visibleCountries = useMemo(() => {
    const q = countrySearch.trim() ? normalizeForKey(countrySearch) : '';
    const matches = q
      ? facets.countries.filter((c) => {
          const name = normalizeForKey(formatCountryName(c.value));
          return name.includes(q) || c.value.toLowerCase().includes(q);
        })
      : facets.countries;

    if (q || showAllCountries) return matches;
    const base = matches.slice(0, 18);
    const activeExtras = matches.filter(
      (c) => filter.countries.includes(c.value) && !base.some((b) => b.value === c.value),
    );
    return [...activeExtras, ...base];
  }, [facets.countries, countrySearch, showAllCountries, filter.countries]);

  const visibleLanguages = useMemo(() => {
    const q = langSearch.trim() ? normalizeForKey(langSearch) : '';
    const matches = q
      ? facets.languages.filter((l) => {
          const name = normalizeForKey(formatLanguageName(l.value));
          return name.includes(q) || l.value.toLowerCase().includes(q);
        })
      : facets.languages;

    if (q || showAllLangs) return matches;
    const base = matches.slice(0, 16);
    const activeExtras = matches.filter(
      (l) => filter.languages.includes(l.value) && !base.some((b) => b.value === l.value),
    );
    return [...activeExtras, ...base];
  }, [facets.languages, langSearch, showAllLangs, filter.languages]);

  return (
    <aside
      aria-label="Filtres avancés du catalogue"
      className="w-full rounded-md border border-white/[0.08] bg-[#111113] p-4"
    >
      <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
        <h2 className="font-serif text-lg font-medium text-[#F3EFE6]">
          Filtres multicritères
        </h2>
        {activeCount > 0 && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D4A359] hover:text-[#E2B671] whitespace-nowrap"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>Réinitialiser ({activeCount})</span>
          </button>
        )}
      </div>

      {/* SECTION 1: FICHIERS & QUALITÉ TECHNIQUE */}
      <FilterGroup
        title="Résolution & Qualité"
        defaultOpen={true}
        activeCount={filter.resolutions.length + (filter.hdrOnly ? 1 : 0)}
      >
        <div className="flex flex-wrap gap-1.5">
          {facets.resolutions.map((item) => {
            const active = filter.resolutions.includes(item.value);
            return (
              <button
                key={item.value}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  onChange({
                    resolutions: toggleArrayValue<ResolutionTier>(
                      filter.resolutions,
                      item.value,
                    ),
                  })
                }
                className={`rounded border px-2.5 py-1 text-xs transition-colors whitespace-nowrap ${
                  active
                    ? 'border-[#D4A359] bg-[#D4A359]/15 text-[#F3EFE6]'
                    : 'border-white/10 bg-[#17171A] text-[#A39F97] hover:border-white/25 hover:text-[#F3EFE6]'
                }`}
              >
                {RESOLUTION_LABELS[item.value]}{' '}
                <span className="font-mono text-[10px] opacity-70 tabular-nums">
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>

        <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs text-[#A39F97] hover:text-[#F3EFE6]">
          <input
            type="checkbox"
            checked={filter.hdrOnly}
            onChange={(e) => onChange({hdrOnly: e.target.checked})}
            className="h-3.5 w-3.5 rounded border-white/20 bg-[#17171A] accent-[#D4A359]"
          />
          <span>HDR / Dolby Vision uniquement</span>
        </label>
      </FilterGroup>

      <FilterGroup
        title="Source & Type de Master"
        defaultOpen={true}
        activeCount={filter.sources.length}
      >
        <div className="flex flex-wrap gap-1.5">
          {facets.sources.map((item) => {
            const active = filter.sources.includes(item.value);
            return (
              <button
                key={item.value}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  onChange({
                    sources: toggleArrayValue<SourceType>(filter.sources, item.value),
                  })
                }
                className={`rounded border px-2.5 py-1 text-xs transition-colors whitespace-nowrap ${
                  active
                    ? 'border-[#D4A359] bg-[#D4A359]/15 text-[#F3EFE6]'
                    : 'border-white/10 bg-[#17171A] text-[#A39F97] hover:border-white/25 hover:text-[#F3EFE6]'
                }`}
              >
                {item.value}{' '}
                <span className="font-mono text-[10px] opacity-70 tabular-nums">
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>
      </FilterGroup>

      <FilterGroup
        title="Taille, Versions & Sous-titres"
        defaultOpen={true}
        activeCount={
          (filter.sizeMinGb !== null || filter.sizeMaxGb !== null ? 1 : 0) +
          (filter.enSubs !== 'all' ? 1 : 0) +
          (filter.multiVersionOnly ? 1 : 0)
        }
      >
        <div>
          <span className="block text-[11px] text-[#8A867E]">Poids du fichier (Go)</span>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            <input
              type="number"
              min={0}
              step="0.5"
              aria-label="Taille minimale en Go"
              placeholder="Min (Go)"
              value={filter.sizeMinGb ?? ''}
              onChange={(e) =>
                onChange({
                  sizeMinGb: e.target.value === '' ? null : parseFloat(e.target.value),
                })
              }
              className="w-full rounded border border-white/10 bg-[#17171A] px-2.5 py-1.5 font-mono text-xs text-[#F3EFE6] placeholder:text-[#6E6B64]"
            />
            <input
              type="number"
              min={0}
              step="0.5"
              aria-label="Taille maximale en Go"
              placeholder="Max (Go)"
              value={filter.sizeMaxGb ?? ''}
              onChange={(e) =>
                onChange({
                  sizeMaxGb: e.target.value === '' ? null : parseFloat(e.target.value),
                })
              }
              className="w-full rounded border border-white/10 bg-[#17171A] px-2.5 py-1.5 font-mono text-xs text-[#F3EFE6] placeholder:text-[#6E6B64]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="filter-subs" className="block text-[11px] text-[#8A867E]">
            Sous-titres anglais
          </label>
          <select
            id="filter-subs"
            value={filter.enSubs}
            onChange={(e) => onChange({enSubs: e.target.value as 'all' | SubtitleStatus})}
            className="mt-1.5 w-full rounded border border-white/10 bg-[#17171A] px-2.5 py-1.5 text-xs text-[#F3EFE6]"
          >
            <option value="all">Tous</option>
            <option value="yes">Oui (ST EN inclus)</option>
            <option value="not_needed">Non requis (muet / sans dialogue)</option>
            <option value="no">Sans sous-titres EN</option>
          </select>
        </div>

        <label className="flex cursor-pointer items-center gap-2 pt-0.5 text-xs text-[#A39F97] hover:text-[#F3EFE6]">
          <input
            type="checkbox"
            checked={filter.multiVersionOnly}
            onChange={(e) => onChange({multiVersionOnly: e.target.checked})}
            className="h-3.5 w-3.5 rounded border-white/20 bg-[#17171A] accent-[#D4A359]"
          />
          <span>Films avec plusieurs versions uniquement</span>
        </label>
      </FilterGroup>

      <FilterGroup
        title="Codecs Vidéo, Audio & Éditions"
        defaultOpen={false}
        activeCount={
          filter.videoCodecs.length +
          filter.audioFormats.length +
          filter.editionTags.length
        }
      >
        {facets.videoCodecs.length > 0 && (
          <div>
            <span className="block text-[11px] text-[#8A867E]">Codec vidéo</span>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {facets.videoCodecs.map((item) => {
                const active = filter.videoCodecs.includes(item.value);
                return (
                  <button
                    key={item.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      onChange({
                        videoCodecs: toggleArrayValue<VideoCodec>(
                          filter.videoCodecs,
                          item.value,
                        ),
                      })
                    }
                    className={`rounded border px-2 py-1 font-mono text-[11px] transition-colors whitespace-nowrap ${
                      active
                        ? 'border-[#D4A359] bg-[#D4A359]/15 text-[#F3EFE6]'
                        : 'border-white/10 bg-[#17171A] text-[#A39F97] hover:border-white/25'
                    }`}
                  >
                    {item.value} ({item.count})
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {facets.audioFormats.length > 0 && (
          <div>
            <span className="block text-[11px] text-[#8A867E]">Format audio</span>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {facets.audioFormats.map((item) => {
                const active = filter.audioFormats.includes(item.value);
                return (
                  <button
                    key={item.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      onChange({
                        audioFormats: toggleArrayValue<AudioFormat>(
                          filter.audioFormats,
                          item.value,
                        ),
                      })
                    }
                    className={`rounded border px-2 py-1 font-mono text-[11px] transition-colors whitespace-nowrap ${
                      active
                        ? 'border-[#D4A359] bg-[#D4A359]/15 text-[#F3EFE6]'
                        : 'border-white/10 bg-[#17171A] text-[#A39F97] hover:border-white/25'
                    }`}
                  >
                    {item.value} ({item.count})
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {facets.editionTags.length > 0 && (
          <div>
            <span className="block text-[11px] text-[#8A867E]">Mentions &amp; Éditions</span>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {facets.editionTags.map((item) => {
                const active = filter.editionTags.includes(item.value);
                return (
                  <button
                    key={item.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      onChange({
                        editionTags: toggleArrayValue<EditionTag>(
                          filter.editionTags,
                          item.value,
                        ),
                      })
                    }
                    className={`rounded border px-2 py-1 text-[11px] transition-colors whitespace-nowrap ${
                      active
                        ? 'border-[#D4A359] bg-[#D4A359]/15 text-[#F3EFE6]'
                        : 'border-white/10 bg-[#17171A] text-[#A39F97] hover:border-white/25'
                    }`}
                  >
                    {item.value} ({item.count})
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </FilterGroup>

      {/* SECTION 2: CRITÈRES CINÉMATOGRAPHIQUES */}
      <FilterGroup
        title="Réalisateur & Époque"
        defaultOpen={true}
        activeCount={
          (filter.director.trim() ? 1 : 0) +
          filter.decades.length +
          (filter.yearMin !== null || filter.yearMax !== null ? 1 : 0)
        }
      >
        <div>
          <label htmlFor="filter-director" className="block text-[11px] text-[#8A867E]">
            Réalisateur
          </label>
          <input
            id="filter-director"
            type="text"
            list="directors-datalist"
            placeholder="Ex. Akira Kurosawa, John Ford..."
            value={filter.director}
            onChange={(e) => onChange({director: e.target.value})}
            className="mt-1.5 w-full rounded border border-white/10 bg-[#17171A] px-2.5 py-1.5 text-xs text-[#F3EFE6] placeholder:text-[#6E6B64]"
          />
          <datalist id="directors-datalist">
            {facets.directors.map((d) => (
              <option key={d.value} value={d.value} />
            ))}
          </datalist>
        </div>

        <div>
          <span className="block text-[11px] text-[#8A867E]">Plage d&apos;années</span>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            <input
              type="number"
              min={1900}
              max={2030}
              aria-label="Année minimale"
              placeholder="De (ex. 1950)"
              value={filter.yearMin ?? ''}
              onChange={(e) =>
                onChange({
                  yearMin: e.target.value === '' ? null : parseInt(e.target.value, 10),
                })
              }
              className="w-full rounded border border-white/10 bg-[#17171A] px-2.5 py-1.5 font-mono text-xs text-[#F3EFE6] placeholder:text-[#6E6B64]"
            />
            <input
              type="number"
              min={1900}
              max={2030}
              aria-label="Année maximale"
              placeholder="À (ex. 1990)"
              value={filter.yearMax ?? ''}
              onChange={(e) =>
                onChange({
                  yearMax: e.target.value === '' ? null : parseInt(e.target.value, 10),
                })
              }
              className="w-full rounded border border-white/10 bg-[#17171A] px-2.5 py-1.5 font-mono text-xs text-[#F3EFE6] placeholder:text-[#6E6B64]"
            />
          </div>
        </div>

        <div>
          <span className="block text-[11px] text-[#8A867E]">Décennies</span>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {facets.decades.map((d) => {
              const active = filter.decades.includes(d.value);
              return (
                <button
                  key={d.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    onChange({
                      decades: toggleArrayValue<number>(filter.decades, d.value),
                    })
                  }
                  className={`rounded border px-2 py-1 font-mono text-[11px] transition-colors whitespace-nowrap tabular-nums ${
                    active
                      ? 'border-[#D4A359] bg-[#D4A359]/15 text-[#F3EFE6]'
                      : 'border-white/10 bg-[#17171A] text-[#A39F97] hover:border-white/25'
                  }`}
                >
                  {d.value}s
                </button>
              );
            })}
          </div>
        </div>
      </FilterGroup>

      {/* SECTION 3: MÉTADONNÉES CINÉMATOGRAPHIQUES */}
      <FilterGroup
        title="Genres, Pays, Langue & Note"
        defaultOpen={true}
        activeCount={
          filter.genres.length +
          filter.countries.length +
          filter.languages.length +
          (filter.minRating !== null ? 1 : 0) +
          (filter.runtimeBucket !== 'all' ? 1 : 0)
        }
      >
        {facets.genres.length > 0 && (
          <div>
            <span className="block text-[11px] text-[#8A867E]">Genres</span>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {facets.genres.map((g) => {
                const active = filter.genres.includes(g.value);
                return (
                  <button
                    key={g.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      onChange({
                        genres: toggleArrayValue<string>(filter.genres, g.value),
                      })
                    }
                    className={`rounded border px-2 py-1 text-[11px] transition-colors whitespace-nowrap ${
                      active
                        ? 'border-[#D4A359] bg-[#D4A359]/15 text-[#F3EFE6]'
                        : 'border-white/10 bg-[#17171A] text-[#A39F97] hover:border-white/25'
                    }`}
                  >
                    {g.value}{' '}
                    <span className="font-mono text-[10px] opacity-70 tabular-nums">
                      {g.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="filter-rating" className="block text-[11px] text-[#8A867E]">
              Note min.
            </label>
            <select
              id="filter-rating"
              value={filter.minRating ?? ''}
              onChange={(e) =>
                onChange({
                  minRating: e.target.value === '' ? null : parseFloat(e.target.value),
                })
              }
              className="mt-1 w-full rounded border border-white/10 bg-[#17171A] px-2 py-1.5 font-mono text-xs text-[#F3EFE6]"
            >
              <option value="">Toutes</option>
              <option value="8">≥ 8.0 / 10</option>
              <option value="7.5">≥ 7.5 / 10</option>
              <option value="7">≥ 7.0 / 10</option>
              <option value="6">≥ 6.0 / 10</option>
            </select>
          </div>
          <div>
            <label htmlFor="filter-runtime" className="block text-[11px] text-[#8A867E]">
              Durée
            </label>
            <select
              id="filter-runtime"
              value={filter.runtimeBucket}
              onChange={(e) =>
                onChange({runtimeBucket: e.target.value as RuntimeBucket})
              }
              className="mt-1 w-full rounded border border-white/10 bg-[#17171A] px-2 py-1.5 text-xs text-[#F3EFE6]"
            >
              <option value="all">Toutes</option>
              <option value="short">Court (&lt; 60 min)</option>
              <option value="standard">Long (60–150 min)</option>
              <option value="epic">Fleuve (&gt; 2h30)</option>
            </select>
          </div>
        </div>

        {facets.countries.length > 0 && (
          <div>
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="filter-country-search" className="text-[11px] text-[#8A867E]">
                Pays d&apos;origine ({facets.countries.length})
              </label>
              {!countrySearch.trim() && facets.countries.length > 18 && (
                <button
                  type="button"
                  onClick={() => setShowAllCountries((v) => !v)}
                  className="text-[11px] text-[#D4A359] hover:text-[#E2B671]"
                >
                  {showAllCountries ? 'Réduire' : 'Tout afficher'}
                </button>
              )}
            </div>
            <input
              id="filter-country-search"
              type="search"
              value={countrySearch}
              onChange={(e) => setCountrySearch(e.target.value)}
              placeholder="Filtrer un pays (ex. Japon, URSS...)"
              className="mt-1.5 w-full rounded border border-white/10 bg-[#17171A] px-2.5 py-1 text-xs text-[#F3EFE6] placeholder:text-[#6E6B64]"
            />
            <div className="mt-1.5 flex max-h-36 flex-wrap gap-1 overflow-y-auto pr-1">
              {visibleCountries.map((c) => {
                const active = filter.countries.includes(c.value);
                const label = formatCountryName(c.value);
                return (
                  <button
                    key={c.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      onChange({
                        countries: toggleArrayValue<string>(filter.countries, c.value),
                      })
                    }
                    className={`rounded border px-2 py-0.5 text-[11px] transition-colors ${
                      active
                        ? 'border-[#D4A359] bg-[#D4A359]/15 text-[#F3EFE6]'
                        : 'border-white/10 bg-[#17171A] text-[#A39F97] hover:border-white/25'
                    }`}
                  >
                    {label}{' '}
                    <span className="font-mono text-[10px] opacity-70 tabular-nums">
                      {c.count}
                    </span>
                  </button>
                );
              })}
              {visibleCountries.length === 0 && (
                <span className="text-[11px] text-[#6E6B64]">Aucun pays trouvé</span>
              )}
            </div>
          </div>
        )}

        {facets.languages.length > 0 && (
          <div>
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="filter-language-search" className="text-[11px] text-[#8A867E]">
                Langue originale ({facets.languages.length})
              </label>
              {!langSearch.trim() && facets.languages.length > 16 && (
                <button
                  type="button"
                  onClick={() => setShowAllLangs((v) => !v)}
                  className="text-[11px] text-[#D4A359] hover:text-[#E2B671]"
                >
                  {showAllLangs ? 'Réduire' : 'Tout afficher'}
                </button>
              )}
            </div>
            <input
              id="filter-language-search"
              type="search"
              value={langSearch}
              onChange={(e) => setLangSearch(e.target.value)}
              placeholder="Filtrer une langue (ex. Japonais, Cantonais...)"
              className="mt-1.5 w-full rounded border border-white/10 bg-[#17171A] px-2.5 py-1 text-xs text-[#F3EFE6] placeholder:text-[#6E6B64]"
            />
            <div className="mt-1.5 flex max-h-32 flex-wrap gap-1 overflow-y-auto pr-1">
              {visibleLanguages.map((l) => {
                const active = filter.languages.includes(l.value);
                const label = formatLanguageName(l.value);
                return (
                  <button
                    key={l.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      onChange({
                        languages: toggleArrayValue<string>(filter.languages, l.value),
                      })
                    }
                    className={`rounded border px-2 py-0.5 text-[11px] transition-colors ${
                      active
                        ? 'border-[#D4A359] bg-[#D4A359]/15 text-[#F3EFE6]'
                        : 'border-white/10 bg-[#17171A] text-[#A39F97] hover:border-white/25'
                    }`}
                  >
                    {label}{' '}
                    <span className="font-mono text-[10px] opacity-70 tabular-nums">
                      {l.count}
                    </span>
                  </button>
                );
              })}
              {visibleLanguages.length === 0 && (
                <span className="text-[11px] text-[#6E6B64]">Aucune langue trouvée</span>
              )}
            </div>
          </div>
        )}
      </FilterGroup>
    </aside>
  );
}
