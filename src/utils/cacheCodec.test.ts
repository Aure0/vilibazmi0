import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decodeCacheJson,
  encodeCompactCache,
  estimateCompactCacheBytes,
} from './cacheCodec';
import type {ArchiveOrgInspection, TmdbMetadata} from '../types/film';

const SAMPLE_ENTRY: TmdbMetadata = {
  workId: 'seven-samurai__akira-kurosawa__1954',
  tmdbId: 346,
  mediaType: 'movie',
  imdbId: 'tt0047478',
  titleFr: 'Les Sept Samouraïs',
  titleEn: 'Seven Samurai',
  originalTitle: '七人の侍',
  taglineFr: 'Un chef-d’œuvre intemporel',
  taglineEn: 'The Mighty Warriors Who Became the Seven National Heroes of a Small Town',
  overviewFr: 'Au XVIe siècle au Japon, un village de paysans engage sept samouraïs.',
  overviewEn: 'A samurai answers a village request for protection.',
  posterPath: '/8OKmBV5BUFzmozIC3pPWKHy17kx.jpg',
  backdropPath: '/qvZ91FwMq6O47VViAr8vZNQz3WI.jpg',
  releaseDate: '1954-04-26',
  runtime: 207,
  voteAverage: 8.5,
  voteCount: 3600,
  genresFr: ['Action', 'Drame'],
  genresEn: ['Action', 'Drama'],
  originCountries: ['JP'],
  originalLanguage: 'ja',
  cast: [
    {name: 'Toshiro Mifune', character: 'Kikuchiyo', profilePath: '/ignored.jpg'},
    {name: 'Takashi Shimura', character: 'Kambei Shimada', profilePath: '/ignored2.jpg'},
  ],
  keywords: ['samurai', 'village'],
  fetchedAt: 1700000000000,
  manualMatch: true,
  notFound: false,
};

const NOT_FOUND_ENTRY: TmdbMetadata = {
  workId: 'obscure-film__unknown__1960',
  tmdbId: 0,
  mediaType: 'movie',
  imdbId: null,
  titleFr: null,
  titleEn: null,
  originalTitle: null,
  taglineFr: null,
  taglineEn: null,
  overviewFr: null,
  overviewEn: null,
  posterPath: null,
  backdropPath: null,
  releaseDate: null,
  runtime: null,
  voteAverage: null,
  voteCount: null,
  genresFr: [],
  genresEn: [],
  originCountries: [],
  originalLanguage: null,
  cast: [],
  keywords: [],
  fetchedAt: 1700000000000,
  notFound: true,
};

const SAMPLE_ARCHIVE: ArchiveOrgInspection = {
  archiveId: 'seven-samurai-1954-4k',
  title: 'Seven Samurai (1954) 4K',
  uploader: 'vilibazmio',
  addedDate: '2024-02-10T10:00:00Z',
  description: 'Restored 4K copy',
  files: [
    {
      name: 'Seven.Samurai.1954.2160p.mkv',
      format: 'Matroska',
      sizeBytes: 87585118617,
      length: '3h 27m',
      category: 'video',
      downloadUrl:
        'https://archive.org/download/seven-samurai-1954-4k/Seven.Samurai.1954.2160p.mkv',
    },
    {
      name: 'Seven.Samurai.1954.en.srt',
      format: 'SubRip',
      sizeBytes: 94210,
      length: null,
      category: 'subtitle',
      downloadUrl:
        'https://archive.org/download/seven-samurai-1954-4k/Seven.Samurai.1954.en.srt',
    },
  ],
  totalSizeBytes: 87585212827,
  fetchedAt: 1700000000000,
};

test('compact v2 codec round-trips TMDB & Archive.org data while stripping notFound bloat', () => {
  const tmdbMap = {
    [SAMPLE_ENTRY.workId]: SAMPLE_ENTRY,
    [NOT_FOUND_ENTRY.workId]: NOT_FOUND_ENTRY,
  };
  const archiveMap = {[SAMPLE_ARCHIVE.archiveId]: SAMPLE_ARCHIVE};

  const compactJson = encodeCompactCache(tmdbMap, archiveMap);
  const verboseJson = JSON.stringify({schemaVersion: 1, entries: tmdbMap}, null, 2);

  // Compact bundle is significantly smaller than pretty-printed v1
  assert.ok(compactJson.length < verboseJson.length);

  const decoded = decodeCacheJson(JSON.parse(compactJson));
  assert.ok(decoded);
  assert.equal(decoded.schemaVersion, 2);
  assert.equal(Object.keys(decoded.tmdb).length, 1);
  assert.equal(decoded.tmdb[NOT_FOUND_ENTRY.workId], undefined);

  const item = decoded.tmdb[SAMPLE_ENTRY.workId];
  assert.equal(item.tmdbId, 346);
  assert.equal(item.titleFr, 'Les Sept Samouraïs');
  assert.equal(item.titleEn, 'Seven Samurai');
  assert.equal(item.originalTitle, '七人の侍');
  assert.equal(item.runtime, 207);
  assert.equal(item.voteAverage, 8.5);
  assert.equal(item.manualMatch, true);
  assert.deepEqual(item.genresFr, ['Action', 'Drame']);
  assert.deepEqual(item.genresEn, ['Action', 'Drama']);
  assert.equal(item.cast[0].name, 'Toshiro Mifune');
  assert.equal(item.cast[0].character, 'Kikuchiyo');

  const arch = decoded.archive[SAMPLE_ARCHIVE.archiveId];
  assert.ok(arch);
  assert.equal(arch.files.length, 2);
  assert.equal(arch.files[0].category, 'video');
  assert.equal(arch.files[1].category, 'subtitle');
  assert.equal(
    arch.files[0].downloadUrl,
    'https://archive.org/download/seven-samurai-1954-4k/Seven.Samurai.1954.2160p.mkv',
  );
});

test('decodeCacheJson remains 100% backward-compatible with v1 cache exports', () => {
  const v1Payload = {
    schemaVersion: 1,
    exportedAt: '2026-12-01T10:00:00.000Z',
    count: 1,
    entries: {[SAMPLE_ENTRY.workId]: SAMPLE_ENTRY},
  };
  const decoded = decodeCacheJson(v1Payload);
  assert.ok(decoded);
  assert.equal(decoded.schemaVersion, 1);
  assert.equal(decoded.tmdb[SAMPLE_ENTRY.workId].tmdbId, 346);
  assert.ok(estimateCompactCacheBytes({[SAMPLE_ENTRY.workId]: SAMPLE_ENTRY}) > 100);
});
