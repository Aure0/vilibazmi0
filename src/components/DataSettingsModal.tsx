import {useEffect, useRef, useState} from 'react';
import {
  Check,
  Database,
  Download,
  FileSpreadsheet,
  KeyRound,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {TmdbLanguage} from '../types/film';
import {verifyTmdbApiKey} from '../services/tmdb';
import {formatBytesCompact} from '../utils/format';

export interface BatchSyncProgress {
  running: boolean;
  total: number;
  done: number;
  found: number;
  failed: number;
  currentTitle: string;
}

interface DataSettingsModalProps {
  apiKey: string;
  tmdbLang: TmdbLanguage;
  autoEnrichVisible: boolean;
  totalWorks: number;
  enrichedCount: number;
  notFoundCount: number;
  estimatedCacheBytes: number;
  filteredUnenrichedCount: number;
  totalUnenrichedCount: number;
  csvSourceLabel: string;
  isCustomCsv: boolean;
  syncProgress: BatchSyncProgress;
  onClose: () => void;
  onSaveApiKey: (key: string) => void;
  onChangeTmdbLang: (lang: TmdbLanguage) => void;
  onChangeAutoEnrich: (enabled: boolean) => void;
  onStartBatchSync: (scope: 'filtered' | 'all') => void;
  onRetryNotFound: () => void;
  onStopBatchSync: () => void;
  onExportCacheJson: () => Promise<{bytes: number; tmdbCount: number; archiveCount: number}>;
  onImportCacheJson: (
    jsonText: string,
  ) => Promise<{imported: number; archiveImported?: number; error?: string}>;
  onClearCache: () => Promise<void>;
  onImportCsvText: (csvText: string, label: string) => {worksCount: number; filesCount: number};
  onResetCsv: () => void;
}

export function DataSettingsModal({
  apiKey,
  tmdbLang,
  autoEnrichVisible,
  totalWorks,
  enrichedCount,
  notFoundCount,
  estimatedCacheBytes,
  filteredUnenrichedCount,
  totalUnenrichedCount,
  csvSourceLabel,
  isCustomCsv,
  syncProgress,
  onClose,
  onSaveApiKey,
  onChangeTmdbLang,
  onChangeAutoEnrich,
  onStartBatchSync,
  onRetryNotFound,
  onStopBatchSync,
  onExportCacheJson,
  onImportCacheJson,
  onClearCache,
  onImportCsvText,
  onResetCsv,
}: DataSettingsModalProps) {
  const [keyInput, setKeyInput] = useState(apiKey);
  const [keyCheckState, setKeyCheckState] = useState<{
    checking: boolean;
    ok?: boolean;
    message?: string;
  }>({checking: false});
  const [cacheMessage, setCacheMessage] = useState<string | null>(null);
  const [csvMessage, setCsvMessage] = useState<string | null>(null);
  const [sheetsUrl, setSheetsUrl] = useState('');
  const [sheetsLoading, setSheetsLoading] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const jsonInputRef = useRef<HTMLInputElement>(null);
  const csvInputRef = useRef<HTMLInputElement>(null);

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

  const handleSaveAndTestKey = async (e: React.FormEvent) => {
    e.preventDefault();
    onSaveApiKey(keyInput.trim());
    if (!keyInput.trim()) {
      setKeyCheckState({
        checking: false,
        ok: true,
        message: 'Clé supprimée du stockage local.',
      });
      return;
    }
    setKeyCheckState({checking: true});
    const res = await verifyTmdbApiKey(keyInput.trim());
    setKeyCheckState({checking: false, ok: res.ok, message: res.message});
  };

  const handleExportClick = async () => {
    const res = await onExportCacheJson();
    setCacheMessage(
      `Exporté : ${res.tmdbCount.toLocaleString('fr-FR')} fiches TMDB${
        res.archiveCount > 0 ? ` + ${res.archiveCount} inventaires Archive.org` : ''
      } dans un fichier compact de ${formatBytesCompact(res.bytes)}.`,
    );
  };

  const handleJsonFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = await onImportCacheJson(text);
      if (res.error) {
        setCacheMessage(`Erreur : ${res.error}`);
      } else {
        setCacheMessage(
          `${res.imported.toLocaleString('fr-FR')} fiches TMDB${
            res.archiveImported ? ` et ${res.archiveImported} inventaires Archive.org` : ''
          } importés et mis en cache localement.`,
        );
      }
    } catch {
      setCacheMessage('Impossible de lire le fichier JSON sélectionné.');
    }
    e.target.value = '';
  };

  const handleCsvFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = onImportCsvText(text, file.name);
      setCsvMessage(
        `${res.filesCount.toLocaleString('fr-FR')} fichiers chargés (${res.worksCount.toLocaleString('fr-FR')} œuvres uniques) depuis ${file.name}.`,
      );
    } catch {
      setCsvMessage('Erreur lors de la lecture du fichier CSV.');
    }
    e.target.value = '';
  };

  const handleFetchGoogleSheets = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = sheetsUrl.trim();
    if (!trimmed) return;
    setSheetsLoading(true);
    setCsvMessage(null);
    try {
      // Auto-convert standard Google Sheets URL into direct CSV export URL
      let targetUrl = trimmed;
      const sheetMatch = trimmed.match(/docs\.google\.com\/spreadsheets\/d\/([^/]+)/i);
      if (sheetMatch && !trimmed.includes('output=csv') && !trimmed.includes('format=csv')) {
        const gidMatch = trimmed.match(/gid=(\d+)/i);
        targetUrl = `https://docs.google.com/spreadsheets/d/${sheetMatch[1]}/export?format=csv${
          gidMatch ? `&gid=${gidMatch[1]}` : ''
        }`;
      }
      const res = await fetch(targetUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      const parsed = onImportCsvText(text, 'Google Sheets (distant)');
      setCsvMessage(
        `${parsed.filesCount.toLocaleString('fr-FR')} fichiers synchronisés (${parsed.worksCount.toLocaleString('fr-FR')} œuvres) depuis Google Sheets.`,
      );
      setSheetsUrl('');
    } catch (err) {
      setCsvMessage(
        `Impossible de charger cette URL (${err instanceof Error ? err.message : 'CORS ou accès restreint'}). Assurez-vous que la feuille est publiée en CSV ou importez le fichier .csv localement.`,
      );
    } finally {
      setSheetsLoading(false);
    }
  };

  const pct =
    totalWorks > 0 ? Math.min(100, Math.round((enrichedCount / totalWorks) * 100)) : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/80 p-3 backdrop-blur-sm sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative my-4 w-full max-w-3xl overflow-hidden rounded-lg border border-white/[0.12] bg-[#111113] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4">
          <div>
            <h2
              id="settings-modal-title"
              className="font-serif text-2xl font-medium text-[#F3EFE6]"
            >
              TMDB, Cache GitHub Pages &amp; Source CSV
            </h2>
            <p className="mt-0.5 text-xs text-[#8A867E]">
              Tout est stocké localement dans votre navigateur — aucune clé n&apos;est
              envoyée vers un serveur tiers.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer les paramètres"
            className="flex h-9 w-9 items-center justify-center rounded-md border border-white/15 bg-[#17171A] text-[#F3EFE6] hover:border-[#D4A359] hover:text-[#D4A359]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-7 p-6">
          {/* 1. TMDB API Key & Language */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#F3EFE6]">
              <KeyRound className="h-4 w-4 text-[#D4A359]" aria-hidden="true" />
              <h3>1. Connexion TMDB &amp; Langue des métadonnées</h3>
            </div>

            <form onSubmit={handleSaveAndTestKey} className="space-y-3">
              <div>
                <label
                  htmlFor="tmdb-api-key-input"
                  className="block text-xs text-[#A39F97]"
                >
                  Clé API TMDB v3 ou jeton Read Access v4 (compte gratuit sur{' '}
                  <a
                    href="https://www.themoviedb.org/settings/api"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#D4A359] underline underline-offset-4"
                  >
                    themoviedb.org/settings/api
                  </a>
                  )
                </label>
                <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
                  <input
                    id="tmdb-api-key-input"
                    type="password"
                    autoComplete="off"
                    value={keyInput}
                    onChange={(e) => setKeyInput(e.target.value)}
                    placeholder="Collez votre clé TMDB ici..."
                    className="flex-1 rounded-md border border-white/15 bg-[#0B0B0C] px-3 py-2 font-mono text-xs text-[#F3EFE6] placeholder:text-[#6E6B64]"
                  />
                  <button
                    type="submit"
                    disabled={keyCheckState.checking}
                    className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#D4A359] px-4 py-2 text-xs font-semibold text-[#0B0B0C] hover:bg-[#E2B671] whitespace-nowrap"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {keyCheckState.checking ? 'Vérification…' : 'Enregistrer & tester'}
                    </span>
                  </button>
                </div>
                {keyCheckState.message && (
                  <p
                    className={`mt-1.5 text-xs ${
                      keyCheckState.ok ? 'text-[#9AB8A6]' : 'text-[#E5989B]'
                    }`}
                  >
                    {keyCheckState.message}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.06] pt-3">
                <div>
                  <span className="block text-xs font-medium text-[#F3EFE6]">
                    Langue d&apos;affichage TMDB
                  </span>
                  <span className="text-[11px] text-[#8A867E]">
                    Les deux langues FR &amp; EN sont mises en cache simultanément.
                  </span>
                </div>
                <div
                  role="group"
                  aria-label="Langue des fiches TMDB"
                  className="flex items-center rounded-md border border-white/10 bg-[#17171A] p-0.5 text-xs"
                >
                  <button
                    type="button"
                    aria-pressed={tmdbLang === 'fr-FR'}
                    onClick={() => onChangeTmdbLang('fr-FR')}
                    className={`rounded px-3 py-1.5 transition-colors ${
                      tmdbLang === 'fr-FR'
                        ? 'bg-[#D4A359] font-semibold text-[#0B0B0C]'
                        : 'text-[#A39F97] hover:text-[#F3EFE6]'
                    }`}
                  >
                    Français (FR)
                  </button>
                  <button
                    type="button"
                    aria-pressed={tmdbLang === 'en-US'}
                    onClick={() => onChangeTmdbLang('en-US')}
                    className={`rounded px-3 py-1.5 transition-colors ${
                      tmdbLang === 'en-US'
                        ? 'bg-[#D4A359] font-semibold text-[#0B0B0C]'
                        : 'text-[#A39F97] hover:text-[#F3EFE6]'
                    }`}
                  >
                    English (EN)
                  </button>
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-xs text-[#A39F97] hover:text-[#F3EFE6]">
                <input
                  type="checkbox"
                  checked={autoEnrichVisible}
                  onChange={(e) => onChangeAutoEnrich(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-white/20 bg-[#17171A] accent-[#D4A359]"
                />
                <span>
                  Enrichir automatiquement les films affichés sur la page courante (si une
                  clé TMDB est enregistrée)
                </span>
              </label>
            </form>
          </section>

          {/* 2. Batch Enrichment & GitHub Pages JSON Cache */}
          <section className="space-y-4 border-t border-white/[0.08] pt-6">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#F3EFE6]">
                <Database className="h-4 w-4 text-[#D4A359]" aria-hidden="true" />
                <h3>2. Synchronisation TMDB &amp; Export JSON pour GitHub Pages</h3>
              </div>
              <span className="font-mono text-xs text-[#D4A359] tabular-nums">
                {enrichedCount.toLocaleString('fr-FR')} / {totalWorks.toLocaleString('fr-FR')}{' '}
                ({pct}%)
              </span>
            </div>

            {/* Coverage bar */}
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-[#D4A359] transition-all duration-300"
                style={{width: `${pct}%`}}
              />
            </div>

            {syncProgress.running ? (
              <div className="rounded-md border border-[#D4A359]/40 bg-[#161619] p-4">
                <div className="flex items-center justify-between gap-3 text-xs">
                  <span className="font-medium text-[#F3EFE6]">
                    Synchronisation en cours :{' '}
                    <span className="text-[#D4A359]">{syncProgress.currentTitle}</span>
                  </span>
                  <button
                    type="button"
                    onClick={onStopBatchSync}
                    className="inline-flex items-center gap-1.5 rounded border border-white/15 px-3 py-1 text-xs font-medium text-[#F3EFE6] hover:border-[#D4A359]"
                  >
                    <Pause className="h-3 w-3" aria-hidden="true" />
                    <span>Mettre en pause</span>
                  </button>
                </div>
                <div className="mt-2 font-mono text-[11px] text-[#A39F97] tabular-nums">
                  Traités : {syncProgress.done} / {syncProgress.total} · Trouvés :{' '}
                  {syncProgress.found} · Introuvables/Erreurs : {syncProgress.failed}
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={!apiKey || filteredUnenrichedCount === 0}
                  onClick={() => onStartBatchSync('filtered')}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#D4A359]/60 bg-[#D4A359]/10 px-3.5 py-2 text-xs font-medium text-[#D4A359] transition-colors hover:bg-[#D4A359] hover:text-[#0B0B0C] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Enrichir la sélection ({filteredUnenrichedCount})</span>
                </button>
                <button
                  type="button"
                  disabled={!apiKey || totalUnenrichedCount === 0}
                  onClick={() => onStartBatchSync('all')}
                  className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-[#17171A] px-3.5 py-2 text-xs font-medium text-[#F3EFE6] transition-colors hover:border-[#D4A359] hover:text-[#D4A359] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Enrichir tout le catalogue ({totalUnenrichedCount})</span>
                </button>
                {notFoundCount > 0 && apiKey && (
                  <button
                    type="button"
                    onClick={onRetryNotFound}
                    className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-[#17171A] px-3 py-2 text-xs font-medium text-[#A39F97] transition-colors hover:border-[#D4A359] hover:text-[#D4A359] whitespace-nowrap"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Réessayer les introuvables ({notFoundCount})</span>
                  </button>
                )}
              </div>
            )}

            <div className="rounded-md border border-white/[0.07] bg-[#141416] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#F3EFE6]">
                  Hébergement 100 % autonome sur GitHub Pages (format compact v2)
                </p>
                {enrichedCount > 0 && (
                  <span className="font-mono text-[11px] text-[#D4A359] tabular-nums">
                    Poids estimé : {formatBytesCompact(estimatedCacheBytes)}
                  </span>
                )}
              </div>
              <p className="text-xs leading-relaxed text-[#A39F97]">
                Exportez <span className="font-mono text-[#F3EFE6]">tmdb-cache.json</span>{' '}
                (format minifié incluant FR/EN et vos inventaires Archive.org, sans aucune clé
                API) et placez-le dans{' '}
                <span className="font-mono text-[#F3EFE6]">public/tmdb-cache.json</span> de
                votre dépôt GitHub (ou lancez{' '}
                <span className="font-mono text-[#F3EFE6]">npm run sync-tmdb</span>). Dans{' '}
                <span className="font-mono text-[#F3EFE6]">Settings → Pages</span>, vérifiez
                que la source est réglée sur{' '}
                <span className="font-mono text-[#F3EFE6]">GitHub Actions</span>.
              </p>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={enrichedCount === 0}
                  onClick={handleExportClick}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#F3EFE6] px-3.5 py-2 text-xs font-semibold text-[#0B0B0C] transition-colors hover:bg-[#D4A359] disabled:cursor-not-allowed disabled:border disabled:border-white/10 disabled:bg-[#1A1A1E] disabled:text-[#6E6B64] whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Exporter tmdb-cache.json</span>
                </button>

                <input
                  ref={jsonInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleJsonFilePick}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => jsonInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-[#17171A] px-3.5 py-2 text-xs font-medium text-[#F3EFE6] hover:border-white/35 whitespace-nowrap"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Importer un cache JSON</span>
                </button>

                {enrichedCount > 0 && !confirmClear && (
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs text-[#8A867E] hover:text-[#E5989B] whitespace-nowrap"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Vider le cache</span>
                  </button>
                )}

                {confirmClear && (
                  <div className="inline-flex items-center gap-2 text-xs">
                    <span className="text-[#E5989B]">Confirmer ?</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await onClearCache();
                        setConfirmClear(false);
                        setCacheMessage('Cache TMDB local effacé.');
                      }}
                      className="rounded border border-[#E5989B]/60 px-2.5 py-1 text-[#E5989B] hover:bg-[#E5989B]/10"
                    >
                      Oui, vider
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="text-[#A39F97] hover:text-[#F3EFE6]"
                    >
                      Annuler
                    </button>
                  </div>
                )}
              </div>

              {cacheMessage && (
                <p className="text-xs text-[#D4A359]" role="status">
                  {cacheMessage}
                </p>
              )}
            </div>
          </section>

          {/* 3. CSV & Google Sheets Source */}
          <section className="space-y-4 border-t border-white/[0.08] pt-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#F3EFE6]">
                <FileSpreadsheet className="h-4 w-4 text-[#D4A359]" aria-hidden="true" />
                <h3>3. Source CSV / Google Sheets</h3>
              </div>
              <span className="font-mono text-xs text-[#8A867E]">
                Actif : {csvSourceLabel}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <input
                ref={csvInputRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleCsvFilePick}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => csvInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-[#17171A] px-3.5 py-2 text-xs font-medium text-[#F3EFE6] hover:border-[#D4A359] hover:text-[#D4A359] whitespace-nowrap"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Importer un fichier .csv</span>
              </button>

              {isCustomCsv && (
                <button
                  type="button"
                  onClick={() => {
                    onResetCsv();
                    setCsvMessage('CSV embarqué d’origine restauré.');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md border border-white/15 px-3 py-2 text-xs text-[#A39F97] hover:text-[#F3EFE6] whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Restaurer le CSV embarqué</span>
                </button>
              )}
            </div>

            <form onSubmit={handleFetchGoogleSheets} className="flex flex-col gap-2 sm:flex-row">
              <input
                type="url"
                value={sheetsUrl}
                onChange={(e) => setSheetsUrl(e.target.value)}
                placeholder="Ou coller l'URL d'un Google Sheets public / CSV..."
                className="flex-1 rounded-md border border-white/15 bg-[#0B0B0C] px-3 py-2 text-xs text-[#F3EFE6] placeholder:text-[#6E6B64]"
              />
              <button
                type="submit"
                disabled={sheetsLoading || !sheetsUrl.trim()}
                className="rounded-md border border-white/15 bg-[#17171A] px-4 py-2 text-xs font-medium text-[#F3EFE6] hover:border-[#D4A359] hover:text-[#D4A359] disabled:opacity-40 whitespace-nowrap"
              >
                {sheetsLoading ? 'Chargement…' : 'Charger URL'}
              </button>
            </form>

            {csvMessage && (
              <p className="text-xs text-[#D4A359]" role="status">
                {csvMessage}
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
