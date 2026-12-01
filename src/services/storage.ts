import type {
  ArchiveOrgInspection,
  TmdbLanguage,
  TmdbMetadata,
} from '../types/film';
import {
  type DecodedCacheBundle,
  decodeCacheJson,
  encodeCompactCache,
} from '../utils/cacheCodec';
import {resolveAssetUrl} from '../utils/assetUrl';

const DB_NAME = 'vilibazmio_cinematheque_db';
const DB_VERSION = 1;
const STORE_TMDB = 'tmdb_cache';
const STORE_ARCHIVE = 'archive_cache';

const LS_API_KEY = 'vilibazmio_tmdb_api_key';
const LS_TMDB_LANG = 'vilibazmio_tmdb_lang';
const LS_WATCHLIST = 'vilibazmio_watchlist';
const LS_AUTO_ENRICH = 'vilibazmio_auto_enrich';
const LS_CUSTOM_CSV = 'vilibazmio_custom_csv';
const LS_CUSTOM_CSV_LABEL = 'vilibazmio_custom_csv_label';

// Singleton IndexedDB connection to avoid reopening DB handles on every read/write
let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_TMDB)) {
          db.createObjectStore(STORE_TMDB, {keyPath: 'workId'});
        }
        if (!db.objectStoreNames.contains(STORE_ARCHIVE)) {
          db.createObjectStore(STORE_ARCHIVE, {keyPath: 'archiveId'});
        }
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };
      request.onerror = () => {
        dbPromise = null;
        resolve(null);
      };
    } catch {
      dbPromise = null;
      resolve(null);
    }
  });

  return dbPromise;
}

export async function loadAllTmdbCache(): Promise<Record<string, TmdbMetadata>> {
  const db = await openDb();
  if (!db) return {};
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_TMDB, 'readonly');
      const req = tx.objectStore(STORE_TMDB).getAll();
      req.onsuccess = () => {
        const map: Record<string, TmdbMetadata> = {};
        for (const item of req.result as TmdbMetadata[]) {
          if (item && item.workId) map[item.workId] = item;
        }
        resolve(map);
      };
      req.onerror = () => resolve({});
    } catch {
      resolve({});
    }
  });
}

export async function saveTmdbEntry(entry: TmdbMetadata): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_TMDB, 'readwrite');
      tx.objectStore(STORE_TMDB).put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function saveTmdbBulk(entries: TmdbMetadata[]): Promise<void> {
  const db = await openDb();
  if (!db || entries.length === 0) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_TMDB, 'readwrite');
      const store = tx.objectStore(STORE_TMDB);
      for (const entry of entries) {
        if (entry && entry.workId) store.put(entry);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function deleteTmdbEntries(workIds: string[]): Promise<void> {
  const db = await openDb();
  if (!db || workIds.length === 0) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_TMDB, 'readwrite');
      const store = tx.objectStore(STORE_TMDB);
      for (const id of workIds) {
        store.delete(id);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function clearTmdbCacheStore(): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_TMDB, 'readwrite');
      tx.objectStore(STORE_TMDB).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function loadArchiveInspection(
  archiveId: string,
): Promise<ArchiveOrgInspection | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_ARCHIVE, 'readonly');
      const req = tx.objectStore(STORE_ARCHIVE).get(archiveId);
      req.onsuccess = () => resolve((req.result as ArchiveOrgInspection) || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadAllArchiveInspections(): Promise<Record<string, ArchiveOrgInspection>> {
  const db = await openDb();
  if (!db) return {};
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_ARCHIVE, 'readonly');
      const req = tx.objectStore(STORE_ARCHIVE).getAll();
      req.onsuccess = () => {
        const map: Record<string, ArchiveOrgInspection> = {};
        for (const item of req.result as ArchiveOrgInspection[]) {
          if (item && item.archiveId) map[item.archiveId] = item;
        }
        resolve(map);
      };
      req.onerror = () => resolve({});
    } catch {
      resolve({});
    }
  });
}

export async function saveArchiveInspection(
  inspection: ArchiveOrgInspection,
): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_ARCHIVE, 'readwrite');
      tx.objectStore(STORE_ARCHIVE).put(inspection);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function saveArchiveBulk(entries: ArchiveOrgInspection[]): Promise<void> {
  const db = await openDb();
  if (!db || entries.length === 0) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_ARCHIVE, 'readwrite');
      const store = tx.objectStore(STORE_ARCHIVE);
      for (const item of entries) {
        if (item && item.archiveId) store.put(item);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

/**
 * Loads the self-hosted ./tmdb-cache.json bundled in the GitHub Pages repo.
 * Supports both compact Schema v2 (TMDB + Archive.org manifests) and legacy v1 exports.
 */
export async function loadStaticTmdbCacheJson(): Promise<DecodedCacheBundle | null> {
  try {
    const res = await fetch(resolveAssetUrl('tmdb-cache.json'), {cache: 'no-cache'});
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('json') && !contentType.includes('text/plain')) return null;
    const parsed = await res.json();
    return decodeCacheJson(parsed);
  } catch {
    return null;
  }
}

export async function exportTmdbCacheToFile(
  tmdbMap: Record<string, TmdbMetadata>,
  includeArchiveManifests = true,
): Promise<{bytes: number; tmdbCount: number; archiveCount: number}> {
  const archiveMap = includeArchiveManifests
    ? await loadAllArchiveInspections()
    : undefined;
  const json = encodeCompactCache(tmdbMap, archiveMap);
  const bytes = new TextEncoder().encode(json).length;

  const blob = new Blob([json], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'tmdb-cache.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  const tmdbCount = Object.values(tmdbMap).filter((e) => e && !e.notFound && e.tmdbId > 0).length;
  const archiveCount = archiveMap ? Object.keys(archiveMap).length : 0;
  return {bytes, tmdbCount, archiveCount};
}

export function getSavedApiKey(): string {
  try {
    return localStorage.getItem(LS_API_KEY) || '';
  } catch {
    return '';
  }
}

export function setSavedApiKey(key: string): void {
  try {
    const trimmed = key.trim();
    if (trimmed) localStorage.setItem(LS_API_KEY, trimmed);
    else localStorage.removeItem(LS_API_KEY);
  } catch {
    // ignore storage quota errors
  }
}

export function getSavedTmdbLanguage(): TmdbLanguage {
  try {
    const val = localStorage.getItem(LS_TMDB_LANG);
    return val === 'en-US' ? 'en-US' : 'fr-FR';
  } catch {
    return 'fr-FR';
  }
}

export function setSavedTmdbLanguage(lang: TmdbLanguage): void {
  try {
    localStorage.setItem(LS_TMDB_LANG, lang);
  } catch {
    // ignore
  }
}

export function getSavedAutoEnrich(): boolean {
  try {
    const val = localStorage.getItem(LS_AUTO_ENRICH);
    return val === null ? true : val === 'true';
  } catch {
    return true;
  }
}

export function setSavedAutoEnrich(enabled: boolean): void {
  try {
    localStorage.setItem(LS_AUTO_ENRICH, String(enabled));
  } catch {
    // ignore
  }
}

export function getSavedWatchlist(): Set<string> {
  try {
    const raw = localStorage.getItem(LS_WATCHLIST);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

export function setSavedWatchlist(ids: Set<string>): void {
  try {
    localStorage.setItem(LS_WATCHLIST, JSON.stringify(Array.from(ids)));
  } catch {
    // ignore
  }
}

export function getSavedCustomCsv(): {text: string; label: string} | null {
  try {
    const text = localStorage.getItem(LS_CUSTOM_CSV);
    if (!text) return null;
    const label = localStorage.getItem(LS_CUSTOM_CSV_LABEL) || 'CSV importé';
    return {text, label};
  } catch {
    return null;
  }
}

export function setSavedCustomCsv(text: string | null, label?: string): void {
  try {
    if (!text) {
      localStorage.removeItem(LS_CUSTOM_CSV);
      localStorage.removeItem(LS_CUSTOM_CSV_LABEL);
    } else {
      localStorage.setItem(LS_CUSTOM_CSV, text);
      localStorage.setItem(LS_CUSTOM_CSV_LABEL, label || 'CSV personnalisé');
    }
  } catch {
    // ignore quota exceeded for very large CSVs
  }
}
