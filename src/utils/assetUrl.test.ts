import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveAssetUrl} from './assetUrl';

test('resolveAssetUrl handles relative base "./"', () => {
  assert.equal(resolveAssetUrl('tmdb-cache.json', './'), './tmdb-cache.json');
  assert.equal(resolveAssetUrl('./tmdb-cache.json', './'), './tmdb-cache.json');
  assert.equal(
    resolveAssetUrl('/assets/aistudio/films.csv', './'),
    './assets/aistudio/films.csv',
  );
});

test('resolveAssetUrl handles GitHub Pages subpath base "/vilibazmi0/"', () => {
  assert.equal(
    resolveAssetUrl('tmdb-cache.json', '/vilibazmi0/'),
    '/vilibazmi0/tmdb-cache.json',
  );
  assert.equal(
    resolveAssetUrl('tmdb-cache.json', '/vilibazmi0'),
    '/vilibazmi0/tmdb-cache.json',
  );
  assert.equal(
    resolveAssetUrl('./assets/aistudio/films.csv', '/vilibazmi0/'),
    '/vilibazmi0/assets/aistudio/films.csv',
  );
});

test('resolveAssetUrl handles root domain base "/" and empty base', () => {
  assert.equal(resolveAssetUrl('tmdb-cache.json', '/'), '/tmdb-cache.json');
  assert.equal(resolveAssetUrl('tmdb-cache.json', ''), './tmdb-cache.json');
});
