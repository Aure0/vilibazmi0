import type {
  ArchiveRelease,
  AudioFormat,
  EditionTag,
  FilmWork,
  HdrFormat,
  ResolutionTier,
  SourceType,
  SubtitleStatus,
  TechnicalSpecs,
  VideoCodec,
} from '../types/film';

/**
 * RFC-4180 compliant CSV parser supporting quoted fields, escaped quotes,
 * CRLF/LF line endings, and multi-line quoted cells.
 */
export function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let current = '';
  let inQuotes = false;

  const cleanText = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;

  for (let i = 0; i < cleanText.length; i++) {
    const ch = cleanText[i];

    if (inQuotes) {
      if (ch === '"' && cleanText[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(current);
        current = '';
      } else if (ch === '\r' && cleanText[i + 1] === '\n') {
        row.push(current);
        rows.push(row);
        row = [];
        current = '';
        i++;
      } else if (ch === '\n') {
        row.push(current);
        rows.push(row);
        row = [];
        current = '';
      } else {
        current += ch;
      }
    }
  }

  if (current.length > 0 || row.length > 0) {
    row.push(current);
    rows.push(row);
  }

  return rows;
}

export function normalizeForKey(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[’'`]/g, "'")
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function extractArchiveId(url: string): string {
  const trimmed = url.trim();
  const match = trimmed.match(/archive\.org\/(?:details|download)\/([^/?#]+)/i);
  if (match) return decodeURIComponent(match[1]);
  return trimmed.replace(/^https?:\/\//i, '');
}

export function parseDirectors(raw: string): string[] {
  const cleaned = raw.trim();
  if (!cleaned) return ['Inconnu'];
  // Split on semicolons or commas, trim whitespace, normalize casing glitches (e.g. "toshiaki toyoda")
  const parts = cleaned
    .split(/[;,]/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((name) => {
      if (name === name.toLowerCase() && name.length > 3) {
        return name.replace(/\b\w/g, (c) => c.toUpperCase());
      }
      return name;
    });
  return parts.length > 0 ? parts : [cleaned];
}

export function parseSubtitleStatus(raw: string): SubtitleStatus {
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'no' || normalized === 'false' || normalized === 'non') return 'no';
  if (normalized.includes('not needed') || normalized === 'n/a' || normalized === 'none') {
    return 'not_needed';
  }
  return 'yes';
}

function classifyResolutionTier(res: string | null): ResolutionTier {
  if (!res) return 'Unknown';
  const num = parseInt(res, 10);
  if (Number.isNaN(num)) return 'Unknown';
  if (num >= 1900) return '4K';
  if (num >= 960) return '1080p';
  if (num >= 680) return '720p';
  return 'SD';
}

/**
 * Extracts a clean display title and rich technical specs from both the CSV release name
 * and the Archive.org identifier slug.
 */
export function parseReleaseTitleAndSpecs(
  rawName: string,
  archiveId: string,
  year: number,
  sizeGb: number,
): {cleanTitle: string; specs: TechnicalSpecs} {
  const trimmed = rawName.trim();
  const combined = `${trimmed} ${archiveId}`;
  const notes: string[] = [];

  // Extract parenthetical technical notes like "(hardcoded japanese subs)"
  const hardcodedMatch = trimmed.match(/\(([^)]*hardcoded[^)]*)\)/i);
  if (hardcodedMatch) {
    notes.push(hardcodedMatch[1].trim());
  }

  // 1. Detect resolution (prefer explicit height in rawName, fallback to archiveId)
  let resolution: string | null = null;
  const resInName = trimmed.match(/\b(2160p|2076p|1080[pi]|1078p|1076p|1072p|1040p|1038p|1036p|960p|864p|820p|818p|816p|806p|804p|802p|800p|788p|752p|720p|710p|708p|694p|576p|572p|570p|568p|564p|560p|558p|544p|542p|540p|528p|526p|480[pi]|478p|476p|474p|472p|470p|464p|462p|460p|452p|436p|434p|416p|410p|408p|406p|400p|384p|376p|374p|368p|364p|360p|356p|288p|256p|240p)\b/i);
  if (resInName) {
    resolution = resInName[1].toLowerCase();
  } else if (/\b4K\b|\bUHD\b/i.test(trimmed)) {
    resolution = '2160p';
  } else {
    const resInSlug = archiveId.match(/(?:^|[-_.])(2160p|1080[pi]|720p|576p|480[pi]|4k)(?:$|[-_.])/i);
    if (resInSlug) {
      resolution = resInSlug[1].toLowerCase() === '4k' ? '2160p' : resInSlug[1].toLowerCase();
    }
  }

  // 2. Detect source type
  let source: SourceType = 'Archive';
  const hasRemux = /\bREMUX\b/i.test(combined);
  const hasBluRay = /\bBlu[-.]?Ray\b/i.test(combined);
  const hasUhd = /\bUHD\b|\b4K\b|\b2160p\b/i.test(combined);
  const hasDvd = /\bDVD\b|\bDVDRip\b/i.test(combined);
  const hasWeb = /\bWEB[-.]?DL\b|\bWEBRip\b/i.test(combined);
  const hasHdtv = /\bHDTV\b|\bDVB\b/i.test(combined);
  const hasVhs = /\bVHSRip\b/i.test(combined);

  if (hasRemux && hasDvd) {
    source = 'DVD REMUX';
  } else if (hasRemux && hasUhd) {
    source = 'UHD BluRay REMUX';
  } else if (hasRemux) {
    source = 'BluRay REMUX';
  } else if (hasBluRay) {
    source = 'BluRay';
  } else if (hasWeb) {
    source = 'WEB-DL / WEBRip';
  } else if (hasDvd) {
    source = 'DVDRip';
  } else if (hasHdtv) {
    source = 'HDTV / DVB';
  } else if (hasVhs) {
    source = 'VHSRip';
  }

  // Infer 1080p for BluRay REMUX when height wasn't explicitly stated
  if (!resolution && (source === 'BluRay REMUX' || source === 'BluRay')) {
    resolution = '1080p';
  } else if (!resolution && source === 'UHD BluRay REMUX') {
    resolution = '2160p';
  } else if (!resolution && (source === 'DVD REMUX' || source === 'DVDRip')) {
    resolution = '480p';
  }

  const resolutionTier = classifyResolutionTier(resolution);

  // 3. Video codec
  let videoCodec: VideoCodec | null = null;
  if (/\b(?:HEVC|H\.?265|x265)\b/i.test(combined)) {
    videoCodec = 'HEVC / H.265';
  } else if (/\b(?:AVC|H\.?264|x264)\b/i.test(combined)) {
    videoCodec = 'AVC / H.264';
  } else if (/\bMPEG[-.]?2\b/i.test(combined)) {
    videoCodec = 'MPEG-2';
  } else if (/\bXviD\b/i.test(combined)) {
    videoCodec = 'XviD';
  }

  // 4. Audio format & channels
  let audioFormat: AudioFormat | null = null;
  if (/\bTrueHD\b.*\bAtmos\b|\bAtmos\b/i.test(combined)) {
    audioFormat = 'TrueHD Atmos';
  } else if (/\bTrueHD\b/i.test(combined)) {
    audioFormat = 'TrueHD';
  } else if (/\bDTS[-.]?HD(?:[-.]?MA)?\b/i.test(combined)) {
    audioFormat = 'DTS-HD MA';
  } else if (/\bFLAC\b/i.test(combined)) {
    audioFormat = 'FLAC';
  } else if (/\bL?PCM\b/i.test(combined)) {
    audioFormat = 'LPCM / PCM';
  } else if (/\b(?:DDP|DD\+|EAC3)\b/i.test(combined)) {
    audioFormat = 'DDP / EAC3';
  } else if (/\b(?:AC3|DD(?=[.\s-]?(?:1|2|5)\.\d)|DD[125]\.\d)\b/i.test(combined)) {
    audioFormat = 'AC3 / DD';
  } else if (/\bAAC\b/i.test(combined)) {
    audioFormat = 'AAC';
  } else if (/\bMP2\b/i.test(combined)) {
    audioFormat = 'MP2';
  }

  let audioChannels: string | null = null;
  const channelMatch = combined.match(/(?:TrueHD|Atmos|DTS[-.]?HD[-.]?MA|FLAC|L?PCM|DDP|DD\+|DD|AC3|AAC)[.\s-]*([12357]\.[01])\b/i);
  if (channelMatch) {
    audioChannels = channelMatch[1];
  }

  // 5. HDR / Dynamic range
  let hdr: HdrFormat | null = null;
  const hasDv = /\bDV\b|\bDoVi\b|\bDolby\.?Vision\b/i.test(trimmed);
  const hasHdr = /\bHDR(?:10\+?)?\b/i.test(trimmed);
  const hasSdr = /\bSDR\b/i.test(trimmed);
  if (hasDv && hasHdr) hdr = 'Dolby Vision + HDR';
  else if (hasDv) hdr = 'Dolby Vision';
  else if (hasHdr) hdr = 'HDR';
  else if (hasSdr) hdr = 'SDR';

  // 6. Edition & platform tags
  const editionTags: EditionTag[] = [];
  if (/\bCriterion\b/i.test(combined)) editionTags.push('Criterion');
  if (/\bUncut\b/i.test(combined)) editionTags.push('Uncut');
  if (/\bDirector'?s[-.\s]?Cut\b|\bdirectors-cut\b/i.test(combined)) {
    editionTags.push("Director's Cut");
  }
  if (/\bTheatrical[-.\s]?Cut\b/i.test(combined)) editionTags.push('Theatrical Cut');
  if (/\bJPN\b/i.test(trimmed)) editionTags.push('Édition JPN');
  if (/\bhardcoded\b|\bhardsub\b|\bHC\b(?=\.WEB)/i.test(combined)) {
    editionTags.push('Sous-titres incrustés');
  }
  if (/\bTV\s?SHOW\b/i.test(trimmed)) editionTags.push('Série / TV');
  if (/\bCollection\b/i.test(trimmed)) editionTags.push('Coffret / Collection');
  if (/\bAMZN\b/i.test(combined)) editionTags.push('Amazon');
  if (/\bNF\b(?=[.-]WEB)/i.test(combined)) editionTags.push('Netflix');
  if (/\bMUBI\b/i.test(combined)) editionTags.push('MUBI');

  // 7. Release group / curator provenance
  let releaseGroup: string | null = null;
  if (/VILIBAZMIO/i.test(combined)) releaseGroup = 'VILIBAZMIO';
  else if (/[-.]pvca$/i.test(archiveId)) releaseGroup = 'PVCA';

  // 8. Clean title extraction
  let cleanTitle = trimmed;

  // Handle scene-dotted names: e.g. "All.That.Jazz.1979.1080p.BluRay..REMUX.AVC.DTS-HD.MA.3.0"
  const isSceneDotted =
    /^[^ ]+\.(?:19\d{2}|20\d{2})\./.test(cleanTitle) ||
    (cleanTitle.includes('.') && !cleanTitle.includes(' ') && /\.(?:19\d{2}|20\d{2})\./.test(cleanTitle));

  if (isSceneDotted) {
    const yearIdx = cleanTitle.search(/\.(?:19\d{2}|20\d{2})(?:\.|$)/);
    if (yearIdx > 0) {
      cleanTitle = cleanTitle.slice(0, yearIdx).replace(/\./g, ' ');
    }
  } else {
    // Handle space-separated scene releases like "Di Jiu Tian Chang 2019 1080p Blu-ray Remux..." or "Drive 2002 480p DVD Remux..."
    const spaceSceneMatch = cleanTitle.match(
      /^(.+?)\s+(?:19\d{2}|20\d{2})\s+(?:\d{3,4}[pi]|4K|UHD|Blu[- ]?Ray|DVD|WEB|HDTV|VHSRip)\b/i,
    );
    if (spaceSceneMatch && !cleanTitle.includes(`(${year})`)) {
      cleanTitle = spaceSceneMatch[1];
    } else {
      // Remove leading "(1995) " pattern like "(1995) Midnight Train"
      cleanTitle = cleanTitle.replace(/^\(\d{4}\)\s*/, '');

      // Remove trailing "(hardcoded ...)"
      cleanTitle = cleanTitle.replace(/\s*\([^)]*hardcoded[^)]*\)\s*/gi, ' ');

      // Strip trailing year + everything technical after "(YYYY)" or "(YYYY-YYYY)"
      const parenYearMatch = cleanTitle.match(/^(.+?)\s*\((?:19\d{2}|20\d{2})(?:-\d{4})?\)(.*)$/);
      if (parenYearMatch) {
        const before = parenYearMatch[1].trim();
        const after = parenYearMatch[2].trim();
        // Only keep `after` if it's clearly NOT purely technical tags
        const isAfterTechnical =
          !after ||
          /^(?:4K|UHD|Blu[- ]?Ray|REMUX|DVD|WEB[- ]?DL|WEBRip|HDTV|JPN|TV SHOW|\d{3,4}[pi]|\s|-)+$/i.test(
            after,
          );
        cleanTitle = isAfterTechnical ? before : `${before} ${after}`;
      }

      // Remove residual technical suffixes (e.g. "Ryuichi Sakamoto | Opus 1036p")
      cleanTitle = cleanTitle
        .replace(/\b(?:4K\s+)?(?:UHD\s+)?Blu[- ]?Ray\s+REMUX\b/gi, '')
        .replace(/\bDVD\s+REMUX\b/gi, '')
        .replace(/\b\d{3,4}[pi]\b/gi, '')
        .replace(/\bWEB[- ]?DL\b/gi, '')
        .replace(/\bTV\s+SHOW\b/gi, '');
    }
  }

  cleanTitle = cleanTitle.replace(/\s{2,}/g, ' ').replace(/[-–—:\s]+$/, '').trim();
  if (!cleanTitle) cleanTitle = trimmed;

  // 9. Compute quality score for ranking editions within a work and global quality sort
  let qualityScore = 0;
  if (resolutionTier === '4K') qualityScore += 400;
  else if (resolutionTier === '1080p') qualityScore += 300;
  else if (resolutionTier === '720p') qualityScore += 200;
  else if (resolutionTier === 'SD') qualityScore += 100;
  else qualityScore += 120;

  switch (source) {
    case 'UHD BluRay REMUX':
      qualityScore += 95;
      break;
    case 'BluRay REMUX':
      qualityScore += 85;
      break;
    case 'BluRay':
      qualityScore += 65;
      break;
    case 'WEB-DL / WEBRip':
      qualityScore += 50;
      break;
    case 'DVD REMUX':
      qualityScore += 35;
      break;
    case 'HDTV / DVB':
      qualityScore += 30;
      break;
    case 'DVDRip':
      qualityScore += 20;
      break;
    case 'VHSRip':
      qualityScore += 10;
      break;
    default:
      qualityScore += 25;
  }

  if (hdr && hdr !== 'SDR') qualityScore += 15;
  if (audioFormat === 'TrueHD Atmos' || audioFormat === 'TrueHD' || audioFormat === 'DTS-HD MA' || audioFormat === 'FLAC' || audioFormat === 'LPCM / PCM') {
    qualityScore += 10;
  }
  // Tie-breaker by bitrate / file size (capped)
  qualityScore += Math.min(sizeGb / 10, 9);

  // Build concise editorial summary label
  const summaryParts: string[] = [];
  if (resolutionTier === '4K') {
    summaryParts.push(source === 'UHD BluRay REMUX' ? '4K UHD REMUX' : '4K 2160p');
  } else if (source === 'BluRay REMUX') {
    summaryParts.push('BluRay REMUX');
  } else if (source === 'DVD REMUX') {
    summaryParts.push('DVD REMUX');
  } else if (resolution) {
    summaryParts.push(source !== 'Archive' ? `${resolution} ${source}` : resolution);
  } else if (source !== 'Archive') {
    summaryParts.push(source);
  } else {
    summaryParts.push('Archive');
  }

  if (hdr && hdr !== 'SDR') {
    summaryParts.push(hdr === 'Dolby Vision + HDR' ? 'DV/HDR' : hdr);
  }

  const summaryLabel = summaryParts.join(' · ');

  return {
    cleanTitle,
    specs: {
      resolution,
      resolutionTier,
      source,
      videoCodec,
      audioFormat,
      audioChannels,
      hdr,
      editionTags,
      releaseGroup,
      notes,
      qualityScore: Math.round(qualityScore * 10) / 10,
      summaryLabel,
    },
  };
}

export interface ParsedCatalogResult {
  notice: string | null;
  releases: ArchiveRelease[];
  works: FilmWork[];
}

export function parseCsvToCatalog(csvText: string): ParsedCatalogResult {
  const rows = parseCsvRows(csvText);
  let notice: string | null = null;
  let headerRowIdx = -1;

  for (let i = 0; i < Math.min(rows.length, 10); i++) {
    const firstCell = (rows[i][0] || '').trim();
    if (/^IMPORTANT:/i.test(firstCell)) {
      notice = firstCell.replace(/\s+/g, ' ').trim();
    }
    const lowerCells = rows[i].map((c) => c.trim().toLowerCase());
    if (lowerCells.includes('film name') && lowerCells.includes('director')) {
      headerRowIdx = i;
      break;
    }
  }

  const startRow = headerRowIdx >= 0 ? headerRowIdx + 1 : 0;
  const header = headerRowIdx >= 0 ? rows[headerRowIdx].map((c) => c.trim().toLowerCase()) : [];

  const idxName = header.length ? Math.max(0, header.findIndex((h) => h.includes('film') || h.includes('title'))) : 0;
  const idxDir = header.length ? Math.max(1, header.findIndex((h) => h.includes('director') || h.includes('réalisateur'))) : 1;
  const idxYear = header.length ? Math.max(2, header.findIndex((h) => h.includes('year') || h.includes('année'))) : 2;
  const idxSize = header.length ? Math.max(3, header.findIndex((h) => h.includes('size') || h.includes('taille'))) : 3;
  const idxSubs = header.length ? Math.max(4, header.findIndex((h) => h.includes('sub') || h.includes('sous'))) : 4;
  const idxLink = header.length ? Math.max(5, header.findIndex((h) => h.includes('link') || h.includes('archive') || h.includes('url'))) : 5;

  const releases: ArchiveRelease[] = [];

  for (let i = startRow; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.every((c) => !c.trim())) continue;

    const rawName = (row[idxName] || '').trim();
    const directorRaw = (row[idxDir] || '').trim();
    const yearRaw = (row[idxYear] || '').trim();
    const sizeRaw = (row[idxSize] || '').trim();
    const subsRaw = (row[idxSubs] || '').trim();
    const archiveUrl = (row[idxLink] || '').trim();

    if (!rawName && !archiveUrl) continue;

    const parsedYear = parseInt(yearRaw, 10);
    const year = Number.isFinite(parsedYear) ? parsedYear : 0;
    const parsedSize = parseFloat(sizeRaw.replace(',', '.'));
    const sizeGb = Number.isFinite(parsedSize) ? parsedSize : 0;
    const archiveId = extractArchiveId(archiveUrl);
    const directors = parseDirectors(directorRaw);
    const enSubs = parseSubtitleStatus(subsRaw);

    const {cleanTitle, specs} = parseReleaseTitleAndSpecs(rawName, archiveId, year, sizeGb);

    releases.push({
      id: `rel-${i}-${archiveId.slice(0, 32)}`,
      rowIndex: i + 1,
      rawName,
      cleanTitle,
      directors,
      directorRaw,
      year,
      sizeGb,
      enSubs,
      archiveUrl,
      archiveId,
      specs,
    });
  }

  const works = groupReleasesIntoWorks(releases);

  return {notice, releases, works};
}

/**
 * Groups multiple editions/versions of the same film into a single FilmWork.
 * Preserves 100% of CSV releases without dropping any entry.
 */
export function groupReleasesIntoWorks(releases: ArchiveRelease[]): FilmWork[] {
  const groups = new Map<string, ArchiveRelease[]>();
  const keyLookupByTitleDir = new Map<string, {key: string; year: number}[]>();

  for (const rel of releases) {
    const titleKey = normalizeForKey(rel.cleanTitle);
    const primaryDirectorKey = normalizeForKey(rel.directors[0] || '');
    const titleDirKey = `${titleKey}::${primaryDirectorKey}`;

    let matchedKey: string | null = null;
    const candidates = keyLookupByTitleDir.get(titleDirKey);

    if (candidates) {
      // Match exact year or ±1 year (e.g. Café Lumière 2003/2004, Mysteries of Lisbon 2010/2011)
      const hit = candidates.find(
        (c) => Math.abs(c.year - rel.year) <= 1 || c.year === 0 || rel.year === 0,
      );
      if (hit) {
        matchedKey = hit.key;
      }
    }

    if (!matchedKey) {
      matchedKey = `${titleKey}__${primaryDirectorKey}__${rel.year}`;
      const list = candidates || [];
      list.push({key: matchedKey, year: rel.year});
      keyLookupByTitleDir.set(titleDirKey, list);
    }

    const bucket = groups.get(matchedKey) || [];
    bucket.push(rel);
    groups.set(matchedKey, bucket);
  }

  const works: FilmWork[] = [];

  for (const [key, groupReleases] of groups.entries()) {
    // Sort editions inside a work: highest quality first, then largest size
    const sorted = [...groupReleases].sort((a, b) => {
      if (b.specs.qualityScore !== a.specs.qualityScore) {
        return b.specs.qualityScore - a.specs.qualityScore;
      }
      return b.sizeGb - a.sizeGb;
    });

    const primary = sorted[0];

    // Pick canonical display title (prefer cleanest non-dotted title, avoiding raw suffixes)
    const bestTitleRelease =
      sorted.find((r) => !/\.[0-9]{4}\./.test(r.rawName)) || primary;
    const displayTitle = bestTitleRelease.cleanTitle;

    // Pick earliest valid year (often feature release year before TV cut)
    const validYears = sorted.map((r) => r.year).filter((y) => y >= 1888 && y <= 2035);
    const year = validYears.length > 0 ? Math.min(...validYears) : primary.year;
    const decade = year > 0 ? Math.floor(year / 10) * 10 : 0;

    // Merge unique directors across editions while keeping order
    const directorSet = new Set<string>();
    for (const r of sorted) {
      for (const d of r.directors) directorSet.add(d);
    }
    const directors = Array.from(directorSet);

    const sizes = sorted.map((r) => r.sizeGb);
    const maxSizeGb = Math.max(...sizes);
    const minSizeGb = Math.min(...sizes);
    const totalSizeGb = Math.round(sizes.reduce((acc, s) => acc + s, 0) * 100) / 100;

    const resolutionTiers = Array.from(new Set(sorted.map((r) => r.specs.resolutionTier)));
    const sources = Array.from(new Set(sorted.map((r) => r.specs.source)));
    const videoCodecs = Array.from(
      new Set(sorted.map((r) => r.specs.videoCodec).filter((v): v is VideoCodec => v !== null)),
    );
    const audioFormats = Array.from(
      new Set(sorted.map((r) => r.specs.audioFormat).filter((a): a is AudioFormat => a !== null)),
    );
    const editionTags = Array.from(new Set(sorted.flatMap((r) => r.specs.editionTags)));
    const enSubsStatuses = Array.from(new Set(sorted.map((r) => r.enSubs)));

    const bestResolutionTier: ResolutionTier = resolutionTiers.includes('4K')
      ? '4K'
      : resolutionTiers.includes('1080p')
        ? '1080p'
        : resolutionTiers.includes('720p')
          ? '720p'
          : resolutionTiers.includes('SD')
            ? 'SD'
            : 'Unknown';

    const searchIndex = normalizeForKey(
      [
        displayTitle,
        ...sorted.map((r) => r.rawName),
        ...directors,
        String(year),
        ...sorted.map((r) => r.archiveId),
        ...sources,
        ...videoCodecs,
        ...audioFormats,
        ...editionTags,
      ].join(' '),
    );

    works.push({
      id: key,
      title: displayTitle,
      directors,
      directorDisplay: directors.join(', '),
      year,
      decade,
      releases: sorted,
      primaryRelease: primary,
      versionCount: sorted.length,
      maxSizeGb,
      minSizeGb,
      totalSizeGb,
      bestResolutionTier,
      bestQualityScore: primary.specs.qualityScore,
      hasEnSubs: enSubsStatuses.includes('yes'),
      enSubsStatuses,
      resolutionTiers,
      sources,
      videoCodecs,
      audioFormats,
      hasHdr: sorted.some((r) => r.specs.hdr !== null && r.specs.hdr !== 'SDR'),
      editionTags,
      searchIndex,
    });
  }

  return works;
}
