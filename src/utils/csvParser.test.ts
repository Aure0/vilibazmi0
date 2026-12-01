import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  parseCsvToCatalog,
  parseReleaseTitleAndSpecs,
} from './csvParser';

test('parses real Vilibazmio CSV with zero dropped rows and detects warning notice', () => {
  const csvPath = path.resolve(
    process.cwd(),
    'public/assets/aistudio/vilibazmio_archive.xlsx_-_Films_ef59c7e6.csv',
  );
  const raw = fs.readFileSync(csvPath, 'utf8');
  const result = parseCsvToCatalog(raw);

  assert.ok(result.notice && result.notice.includes('Archive.org is NOT a streaming platform'));
  assert.equal(result.releases.length, 1737);

  // Verify 100% of releases are preserved across grouped works
  const groupedReleaseCount = result.works.reduce((sum, w) => sum + w.releases.length, 0);
  assert.equal(groupedReleaseCount, 1737);

  // Check multi-version grouping for Akira Kurosawa's Seven Samurai (1954)
  const sevenSamurai = result.works.find(
    (w) => w.title === 'Seven Samurai' && w.year === 1954,
  );
  assert.ok(sevenSamurai, 'Seven Samurai should exist in catalog');
  assert.equal(sevenSamurai.versionCount, 2);
  assert.equal(sevenSamurai.bestResolutionTier, '4K');
  assert.equal(sevenSamurai.primaryRelease.specs.resolution, '2160p');
  assert.ok(sevenSamurai.sources.includes('BluRay REMUX'));
});

test('extracts rich technical metadata from scene-dotted and UHD BluRay REMUX names', () => {
  const bona = parseReleaseTitleAndSpecs(
    'Bona.1980.2160p.UHD.BluRay.REMUX.DV.HDR.HEVC.FLAC.1.0 BluRay REMUX',
    'VILIBAZMIO-bona-1984',
    1984,
    49.04,
  );
  assert.equal(bona.cleanTitle, 'Bona');
  assert.equal(bona.specs.resolution, '2160p');
  assert.equal(bona.specs.resolutionTier, '4K');
  assert.equal(bona.specs.source, 'UHD BluRay REMUX');
  assert.equal(bona.specs.videoCodec, 'HEVC / H.265');
  assert.equal(bona.specs.audioFormat, 'FLAC');
  assert.equal(bona.specs.audioChannels, '1.0');
  assert.equal(bona.specs.hdr, 'Dolby Vision + HDR');
  assert.equal(bona.specs.releaseGroup, 'VILIBAZMIO');

  const criterion = parseReleaseTitleAndSpecs(
    'Love.Streams.1984.1080p.Criterion.BluRay.REMUX.AVC.PCM.1.0',
    'VILIBAZMIO-love-streams-1984',
    1984,
    24.45,
  );
  assert.equal(criterion.cleanTitle, 'Love Streams');
  assert.equal(criterion.specs.resolutionTier, '1080p');
  assert.equal(criterion.specs.source, 'BluRay REMUX');
  assert.equal(criterion.specs.videoCodec, 'AVC / H.264');
  assert.equal(criterion.specs.audioFormat, 'LPCM / PCM');
  assert.ok(criterion.specs.editionTags.includes('Criterion'));

  const slugFallback = parseReleaseTitleAndSpecs(
    'Aguirre, the Wrath of God (1972)',
    'aguirre-the-wrath-of-god-1972-4k-uhd-remux-pvca',
    1972,
    58.22,
  );
  assert.equal(slugFallback.cleanTitle, 'Aguirre, the Wrath of God');
  assert.equal(slugFallback.specs.resolutionTier, '4K');
  assert.equal(slugFallback.specs.source, 'UHD BluRay REMUX');
  assert.equal(slugFallback.specs.releaseGroup, 'PVCA');
});

test('extracts hardcoded subtitle notes and edition flags accurately', () => {
  const colossal = parseReleaseTitleAndSpecs(
    'Colossal Youth (2006) JPN BluRay REMUX (hardcoded japanese subs)',
    'VILIBAZMIO-colossal-youth-2006',
    2006,
    38,
  );
  assert.equal(colossal.cleanTitle, 'Colossal Youth');
  assert.ok(colossal.specs.editionTags.includes('Édition JPN'));
  assert.ok(colossal.specs.editionTags.includes('Sous-titres incrustés'));
  assert.equal(colossal.specs.notes[0], 'hardcoded japanese subs');
});
