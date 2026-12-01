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
