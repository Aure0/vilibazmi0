/**
 * Resolves a public static asset path against Vite's configured BASE_URL.
 * Works seamlessly for local builds ('./'), root domains ('/'), and
 * GitHub Pages project subpaths ('/vilibazmi0/').
 */
export function resolveAssetUrl(relativePath: string, baseUrl?: string): string {
  const rawBase =
    baseUrl ??
    (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL
      ? import.meta.env.BASE_URL
      : './');
  const cleanPath = relativePath.replace(/^(\.\/|\/)+/, '');
  const trimmedBase = rawBase.trim();
  if (!trimmedBase || trimmedBase === '.') {
    return `./${cleanPath}`;
  }
  const normalizedBase = trimmedBase.endsWith('/') ? trimmedBase : `${trimmedBase}/`;
  return `${normalizedBase}${cleanPath}`;
}
