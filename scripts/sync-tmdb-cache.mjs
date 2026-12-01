#!/usr/bin/env node
/**
 * Self-hosted TMDB cache builder for GitHub Pages / local repositories.
 * Usage:
 *   TMDB_API_KEY="your_v3_or_v4_key" npm run sync-tmdb
 *
 * Incrementally enriches missing works from the CSV using 4 concurrent workers,
 * writes ultra-compact Schema v2 JSON to public/tmdb-cache.json, and saves checkpoints every 25 films.
 */
import fs from 'node:fs';
import path from 'node:path';
import {parseCsvToCatalog} from '../src/utils/csvParser.ts';
import {decodeCacheJson, encodeCompactCache} from '../src/utils/cacheCodec.ts';
import {enrichFilmFromTmdb, verifyTmdbApiKey} from '../src/services/tmdb.ts';

const CSV_PATH = path.resolve(
  process.cwd(),
  'public/assets/aistudio/vilibazmio_archive.xlsx_-_Films_ef59c7e6.csv',
);
const CACHE_PATH = path.resolve(process.cwd(), 'public/tmdb-cache.json');
const CONCURRENCY = 4;

async function main() {
  const apiKey = (process.env.TMDB_API_KEY || '').trim();
  if (!apiKey) {
    console.error('Erreur : définissez la variable TMDB_API_KEY avant d’exécuter ce script.');
    console.error('Exemple : TMDB_API_KEY="votre_cle" npm run sync-tmdb');
    process.exit(1);
  }

  const check = await verifyTmdbApiKey(apiKey);
  if (!check.ok) {
    console.error(`Clé TMDB invalide : ${check.message}`);
    process.exit(1);
  }

  const csvText = fs.readFileSync(CSV_PATH, 'utf8');
  const {works} = parseCsvToCatalog(csvText);

  let tmdbMap = {};
  let archiveMap = {};
  if (fs.existsSync(CACHE_PATH)) {
    try {
      const existing = decodeCacheJson(JSON.parse(fs.readFileSync(CACHE_PATH, 'utf8')));
      if (existing) {
        tmdbMap = existing.tmdb;
        archiveMap = existing.archive;
      }
    } catch {
      // start fresh if corrupted
    }
  }

  const missing = works.filter((w) => !tmdbMap[w.id]);
  console.log(
    `Catalogue : ${works.length} œuvres · Déjà en cache : ${Object.keys(tmdbMap).length} · Restant : ${missing.length}`,
  );
  if (missing.length === 0) {
    console.log('Le cache public/tmdb-cache.json est déjà complet.');
    return;
  }

  let cursor = 0;
  let done = 0;
  let found = 0;
  let misses = 0;

  const flush = () => {
    const json = encodeCompactCache(tmdbMap, archiveMap);
    fs.writeFileSync(CACHE_PATH, json, 'utf8');
  };

  async function worker() {
    while (cursor < missing.length) {
      const work = missing[cursor++];
      try {
        const entry = await enrichFilmFromTmdb(work, apiKey);
        if (!entry.notFound && entry.tmdbId > 0) {
          tmdbMap[work.id] = entry;
          found++;
        } else {
          misses++;
        }
      } catch (err) {
        misses++;
        console.warn(`Échec pour "${work.title}" (${work.year}) :`, err instanceof Error ? err.message : err);
      }
      done++;
      if (done % 25 === 0 || done === missing.length) {
        flush();
        const sizeKb = Math.round(fs.statSync(CACHE_PATH).size / 1024);
        console.log(
          `[${done}/${missing.length}] Trouvés: ${found} · Non trouvés: ${misses} · Cache: ${sizeKb} Ko`,
        );
      }
    }
  }

  await Promise.all(Array.from({length: CONCURRENCY}, () => worker()));
  flush();
  const finalKb = Math.round(fs.statSync(CACHE_PATH).size / 1024);
  console.log(`Terminé ! public/tmdb-cache.json mis à jour (${Object.keys(tmdbMap).length} fiches, ${finalKb} Ko).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
