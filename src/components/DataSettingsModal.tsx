import {useEffect, useState} from 'react';
import {Check, Globe, KeyRound, Trash2, X} from 'lucide-react';
import type {TmdbLanguage} from '../types/film';
import {verifyTmdbApiKey} from '../services/tmdb';

interface DataSettingsModalProps {
  apiKey: string;
  tmdbLang: TmdbLanguage;
  onClose: () => void;
  onSaveApiKey: (key: string) => void;
  onChangeTmdbLang: (lang: TmdbLanguage) => void;
}

export function DataSettingsModal({
  apiKey,
  tmdbLang,
  onClose,
  onSaveApiKey,
  onChangeTmdbLang,
}: DataSettingsModalProps) {
  const [keyInput, setKeyInput] = useState(apiKey);
  const [keyCheckState, setKeyCheckState] = useState<{
    checking: boolean;
    ok?: boolean;
    message?: string;
  }>({checking: false});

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
    const trimmed = keyInput.trim();
    onSaveApiKey(trimmed);
    if (!trimmed) {
      setKeyCheckState({
        checking: false,
        ok: true,
        message: 'Clé API supprimée.',
      });
      return;
    }
    setKeyCheckState({checking: true});
    const res = await verifyTmdbApiKey(trimmed);
    setKeyCheckState({checking: false, ok: res.ok, message: res.message});
  };

  const handleClearKey = () => {
    setKeyInput('');
    onSaveApiKey('');
    setKeyCheckState({
      checking: false,
      ok: true,
      message: 'Clé API supprimée.',
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-3 backdrop-blur-sm sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative my-4 w-full max-w-lg overflow-hidden rounded-lg border border-white/[0.12] bg-[#111113] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4">
          <h2
            id="settings-modal-title"
            className="font-serif text-2xl font-medium text-[#F3EFE6]"
          >
            Paramètres
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer les paramètres"
            className="flex h-9 w-9 items-center justify-center rounded-md border border-white/15 bg-[#17171A] text-[#F3EFE6] transition-colors hover:border-[#D4A359] hover:text-[#D4A359]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-6 p-6">
          {/* 1. Language */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#F3EFE6]">
              <Globe className="h-4 w-4 text-[#D4A359]" aria-hidden="true" />
              <h3>Langue des fiches cinéma</h3>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#8A867E]">
                Titres, synopsis et genres affichés en français ou en anglais.
              </p>
              <div
                role="group"
                aria-label="Langue des fiches cinéma"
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
          </section>

          {/* 2. Optional TMDB API key */}
          <section className="space-y-3 border-t border-white/[0.08] pt-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#F3EFE6]">
              <KeyRound className="h-4 w-4 text-[#D4A359]" aria-hidden="true" />
              <h3>Clé API TMDB personnelle (optionnel)</h3>
            </div>
            <p className="text-xs leading-relaxed text-[#8A867E]">
              Les fiches du catalogue sont déjà intégrées. Ajoutez votre clé{' '}
              <a
                href="https://www.themoviedb.org/settings/api"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#D4A359] underline underline-offset-4"
              >
                TMDB
              </a>{' '}
              uniquement si vous souhaitez compléter ou corriger une fiche manuellement. Elle
              reste stockée uniquement dans votre navigateur.
            </p>

            <form onSubmit={handleSaveAndTestKey} className="space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row">
                <label htmlFor="tmdb-api-key-input" className="sr-only">
                  Clé API TMDB
                </label>
                <input
                  id="tmdb-api-key-input"
                  type="password"
                  autoComplete="off"
                  value={keyInput}
                  onChange={(e) => setKeyInput(e.target.value)}
                  placeholder="Clé API v3 ou jeton Read Access v4..."
                  className="flex-1 rounded-md border border-white/15 bg-[#0B0B0C] px-3 py-2 font-mono text-xs text-[#F3EFE6] placeholder:text-[#6E6B64]"
                />
                <button
                  type="submit"
                  disabled={keyCheckState.checking}
                  className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#D4A359] px-4 py-2 text-xs font-semibold text-[#0B0B0C] transition-colors hover:bg-[#E2B671] disabled:opacity-60 whitespace-nowrap"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{keyCheckState.checking ? 'Vérification…' : 'Enregistrer'}</span>
                </button>
              </div>

              <div className="flex items-center justify-between gap-3">
                {keyCheckState.message ? (
                  <p
                    className={`text-xs ${
                      keyCheckState.ok ? 'text-[#9AB8A6]' : 'text-[#E5989B]'
                    }`}
                    role="status"
                  >
                    {keyCheckState.message}
                  </p>
                ) : (
                  <span />
                )}

                {apiKey && (
                  <button
                    type="button"
                    onClick={handleClearKey}
                    className="inline-flex items-center gap-1 text-xs text-[#8A867E] transition-colors hover:text-[#E5989B]"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                    <span>Supprimer la clé</span>
                  </button>
                )}
              </div>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
