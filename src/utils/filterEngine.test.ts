import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {parseCsvToCatalog} from './csvParser';
import {
  buildCuratedCollections,
  buildDirectorIndex,
  computeCatalogStats,
  DEFAULT_FILTER_STATE,
  filterAndSortWorks,
} from './filterEngine';
import type {TmdbMetadata} from '../types/film';

const csvPath = path.resolve(
  process.cwd(),
  'public/assets/aistudio/vilibazmio_archive.xlsx_-_Films_ef59c7e6.csv',
);
const {works} = parseCsvToCatalog(fs.readFileSync(csvPath, 'utf8'));

test('filters by text search, resolution tier, size range, and multi-version flag', () => {
  const kurosawa = filterAndSortWorks(
    works,
    {...DEFAULT_FILTER_STATE, query: 'Akira Kurosawa'},
    {},
    new Set(),
    'fr-FR',
  );
  assert.ok(kurosawa.length >= 15, 'Should match Akira Kurosawa filmography');

  const kurosawa4k = filterAndSortWorks(
    works,
    {...DEFAULT_FILTER_STATE, query: 'Akira Kurosawa', resolutions: ['4K']},
    {},
    new Set(),
    'fr-FR',
  );
  assert.ok(kurosawa4k.length >= 5, 'Should find Kurosawa 4K masters');
  assert.ok(kurosawa4k.every((w) => w.resolutionTiers.includes('4K')));

  const multiOnly = filterAndSortWorks(
    works,
    {...DEFAULT_FILTER_STATE, multiVersionOnly: true},
    {},
    new Set(),
    'fr-FR',
  );
  assert.ok(multiOnly.length >= 15);
  assert.ok(multiOnly.every((w) => w.versionCount >= 2));

  const largeFiles = filterAndSortWorks(
    works,
    {...DEFAULT_FILTER_STATE, sizeMinGb: 70, sortBy: 'size', sortOrder: 'desc'},
    {},
    new Set(),
    'fr-FR',
  );
  assert.ok(largeFiles.length > 0);
  assert.ok(largeFiles[0].maxSizeGb >= largeFiles[largeFiles.length - 1].maxSizeGb);
});

test('filters by TMDB metadata (genres, rating, runtime, country) when enriched', () => {
  const sample = works[0];
  const fakeTmdb: Record<string, TmdbMetadata> = {
    [sample.id]: {
      workId: sample.id,
      tmdbId: 999999,
      mediaType: 'movie',
      imdbId: 'tt0000001',
      titleFr: 'Titre Français Test',
      titleEn: 'Test English Title',
      originalTitle: 'Original',
      taglineFr: null,
      taglineEn: null,
      overviewFr: 'Un drame poétique sur la mémoire.',
      overviewEn: 'A poetic drama about memory.',
      posterPath: '/poster.jpg',
      backdropPath: '/backdrop.jpg',
      releaseDate: '2016-01-01',
      runtime: 185,
      voteAverage: 8.4,
      voteCount: 120,
      genresFr: ['Documentaire', 'Drame'],
      genresEn: ['Documentary', 'Drama'],
      originCountries: ['IQ', 'FR'],
      originalLanguage: 'ar',
      cast: [{name: 'Acteur Exemple', character: 'Lui-même', profilePath: null}],
      keywords: ['histoire'],
      fetchedAt: Date.now(),
    },
  };

  const byGenre = filterAndSortWorks(
    works,
    {
      ...DEFAULT_FILTER_STATE,
      genres: ['Documentaire'],
      minRating: 8,
      runtimeBucket: 'epic',
      countries: ['IQ'],
    },
    fakeTmdb,
    new Set(),
    'fr-FR',
  );

  assert.equal(byGenre.length, 1);
  assert.equal(byGenre[0].id, sample.id);

  // Also searchable by French TMDB title & cast
  const byCast = filterAndSortWorks(
    works,
    {...DEFAULT_FILTER_STATE, query: 'Acteur Exemple'},
    fakeTmdb,
    new Set(),
    'fr-FR',
  );
  assert.equal(byCast.length, 1);
});

test('computes catalog stats, director index, and curated collections accurately', () => {
  const stats = computeCatalogStats(works, {});
  assert.equal(stats.totalFiles, 1737);
  assert.ok(stats.totalWorks > 1500);
  assert.ok(stats.totalSizeTb > 10);

  const directors = buildDirectorIndex(works);
  assert.ok(directors.length > 250);
  assert.ok(directors[0].workCount >= 20, 'Top director should have a large retrospective');

  const collections = buildCuratedCollections(works, {}, 'fr-FR');
  assert.ok(collections.some((c) => c.id === 'col-4k'));
  assert.ok(collections.some((c) => c.id === 'col-remux'));
  assert.ok(collections.some((c) => c.id === 'col-multi'));
});
