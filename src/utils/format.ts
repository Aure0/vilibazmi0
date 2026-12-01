export function formatSizeGb(gb: number, decimals?: number): string {
  if (!Number.isFinite(gb) || gb <= 0) return '0 Go';
  const digits = decimals ?? (gb >= 10 ? 1 : 2);
  return `${gb.toLocaleString('fr-FR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })} Go`;
}

export function formatSizeAuto(gb: number): string {
  if (!Number.isFinite(gb) || gb <= 0) return '0 Go';
  if (gb >= 1024) {
    return `${(gb / 1024).toLocaleString('fr-FR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} To`;
  }
  return formatSizeGb(gb, gb >= 100 ? 1 : 2);
}

export function formatBytesCompact(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 Ko';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) {
    return `${mb.toLocaleString('fr-FR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} Mo`;
  }
  const kb = Math.max(1, Math.round(bytes / 1024));
  return `${kb.toLocaleString('fr-FR')} Ko`;
}

export function formatRating(rating: number): string {
  return rating.toLocaleString('fr-FR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

const COUNTRY_OVERRIDES_FR: Record<string, string> = {
  SU: 'URSS',
  XC: 'Tchécoslovaquie',
  XG: 'RDA',
  YU: 'Yougoslavie',
  CS: 'Serbie-et-Monténégro',
  AN: 'Antilles néerlandaises',
  PS: 'Palestine',
  TW: 'Taïwan',
  HK: 'Hong Kong',
  KP: 'Corée du Nord',
  KR: 'Corée du Sud',
  US: 'États-Unis',
  GB: 'Royaume-Uni',
  CZ: 'Tchéquie',
};

const LANGUAGE_OVERRIDES_FR: Record<string, string> = {
  cn: 'Cantonais',
  zh: 'Chinois (Mandarin)',
  mo: 'Moldave',
  sh: 'Serbo-croate',
  xx: 'Sans dialogue',
  nb: 'Norvégien',
  no: 'Norvégien',
  he: 'Hébreu',
  iw: 'Hébreu',
  fa: 'Persan',
  el: 'Grec',
  bs: 'Bosniaque',
  sr: 'Serbe',
  hr: 'Croate',
};

let regionDisplayFr: Intl.DisplayNames | null = null;
let languageDisplayFr: Intl.DisplayNames | null = null;

try {
  if (typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function') {
    regionDisplayFr = new Intl.DisplayNames(['fr'], {type: 'region'});
    languageDisplayFr = new Intl.DisplayNames(['fr'], {type: 'language'});
  }
} catch {
  // Fallback safely if environment lacks Intl.DisplayNames
}

const countryCache = new Map<string, string>();
const languageCache = new Map<string, string>();

function capitalizeFirst(value: string): string {
  if (!value) return value;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function formatCountryName(code: string): string {
  const upper = code.trim().toUpperCase();
  if (!upper) return '';
  const cached = countryCache.get(upper);
  if (cached) return cached;

  let label = COUNTRY_OVERRIDES_FR[upper];
  if (!label && regionDisplayFr) {
    try {
      const resolved = regionDisplayFr.of(upper);
      if (resolved && resolved.toUpperCase() !== upper) {
        label = resolved;
      }
    } catch {
      // Ignore unrecognized ISO code
    }
  }
  const finalLabel = label || upper;
  countryCache.set(upper, finalLabel);
  return finalLabel;
}

export function formatLanguageName(code: string): string {
  const lower = code.trim().toLowerCase();
  if (!lower) return '';
  const cached = languageCache.get(lower);
  if (cached) return cached;

  let label = LANGUAGE_OVERRIDES_FR[lower];
  if (!label && languageDisplayFr) {
    try {
      const resolved = languageDisplayFr.of(lower);
      if (resolved && resolved.toLowerCase() !== lower) {
        label = capitalizeFirst(resolved);
      }
    } catch {
      // Ignore unrecognized language code
    }
  }
  const finalLabel = label || lower.toUpperCase();
  languageCache.set(lower, finalLabel);
  return finalLabel;
}
