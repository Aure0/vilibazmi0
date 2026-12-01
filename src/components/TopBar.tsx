import {Settings} from 'lucide-react';
import type {NavTab} from '../types/film';

interface TopBarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  watchlistCount: number;
  onOpenSettings: () => void;
}

const NAV_ITEMS: {id: NavTab; label: string}[] = [
  {id: 'catalogue', label: 'Catalogue'},
  {id: 'collections', label: 'Collections'},
  {id: 'realisateurs', label: 'Réalisateurs'},
  {id: 'maliste', label: 'Ma liste'},
];

export function TopBar({
  activeTab,
  onSelectTab,
  watchlistCount,
  onOpenSettings,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#0B0B0C]/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-3 px-3 sm:px-8 md:h-16 md:gap-8">
        {/* Zone 1: Single-element serif wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('catalogue')}
          className="font-serif text-lg font-semibold tracking-tight text-[#F3EFE6] transition-colors hover:text-[#D4A359] whitespace-nowrap shrink-0 sm:text-2xl"
        >
          Cinémathèque Vilibazmio
        </button>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav
          aria-label="Navigation principale"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            const label =
              item.id === 'maliste' && watchlistCount > 0
                ? `${item.label} (${watchlistCount})`
                : item.label;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-2 transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'text-[#F3EFE6]'
                    : 'text-[#A39F97] hover:text-[#F3EFE6]'
                }`}
              >
                {label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[17px] h-[2px] bg-[#D4A359]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Discreet end-user settings trigger */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Paramètres"
            className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-[#141416] px-3 py-1.5 text-xs font-medium text-[#F3EFE6] transition-colors hover:border-[#D4A359]/70 hover:text-[#D4A359] whitespace-nowrap shrink-0 sm:px-3.5 sm:py-2"
          >
            <Settings className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Paramètres</span>
          </button>
        </div>
      </div>

      {/* Mobile navigation strip (keeps total sticky height compact) */}
      <nav
        aria-label="Navigation mobile"
        className="flex md:hidden items-center justify-around border-t border-white/[0.06] px-2 py-1.5 text-xs font-medium"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`px-2 py-1.5 transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'text-[#D4A359] underline underline-offset-4'
                  : 'text-[#A39F97]'
              }`}
            >
              {item.id === 'maliste' && watchlistCount > 0
                ? `${item.label} (${watchlistCount})`
                : item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
