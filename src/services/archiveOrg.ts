import type {ArchiveOrgFile, ArchiveOrgInspection} from '../types/film';

const VIDEO_EXTENSIONS = /\.(mkv|mp4|avi|m4v|mov|mpg|mpeg|ts|m2ts|vob|iso|webm|ogv|flv|wmv)$/i;
const SUBTITLE_EXTENSIONS = /\.(srt|ass|ssa|sub|idx|vtt|sup|smi)$/i;

interface ArchiveMetadataRaw {
  metadata?: {
    title?: string | string[];
    uploader?: string;
    addeddate?: string;
    publicdate?: string;
    description?: string | string[];
  };
  files?: {
    name?: string;
    format?: string;
    size?: string | number;
    length?: string;
    source?: string;
  }[];
}

function classifyFileCategory(name: string, format: string): 'video' | 'subtitle' | 'other' {
  if (SUBTITLE_EXTENSIONS.test(name) || /subrip|subtitle/i.test(format)) {
    return 'subtitle';
  }
  if (VIDEO_EXTENSIONS.test(name) || /matroska|mpeg4|h\.264|h\.265|video|quicktime/i.test(format)) {
    return 'video';
  }
  return 'other';
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1) return `${gb.toFixed(2)} Go`;
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} Mo`;
  const kb = bytes / 1024;
  return `${Math.round(kb)} Ko`;
}

export function formatDuration(rawLength: string | null): string | null {
  if (!rawLength) return null;
  if (rawLength.includes(':')) return rawLength;
  const seconds = parseFloat(rawLength);
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  if (hrs > 0) {
    return `${hrs}h ${String(mins).padStart(2, '0')}m`;
  }
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}

export async function inspectArchiveOrgItem(
  archiveId: string,
  signal?: AbortSignal,
): Promise<ArchiveOrgInspection> {
  const safeId = encodeURIComponent(archiveId);
  const res = await fetch(`https://archive.org/metadata/${safeId}`, {signal});
  if (!res.ok) {
    throw new Error(`Archive.org HTTP ${res.status}`);
  }
  const data = (await res.json()) as ArchiveMetadataRaw;

  const rawFiles = data.files || [];
  const files: ArchiveOrgFile[] = [];
  let totalSizeBytes = 0;

  for (const f of rawFiles) {
    if (!f.name) continue;
    // Skip internal XML/SQLite/torrent derivative clutter except real user-useful files
    if (/_(?:meta|files)\.xml$|_archive\.torrent$|\.sqlite$/i.test(f.name)) {
      continue;
    }
    const sizeBytes = typeof f.size === 'number' ? f.size : parseInt(String(f.size || '0'), 10) || 0;
    const format = f.format || 'Fichier';
    const category = classifyFileCategory(f.name, format);

    // Filter out tiny generated thumbnail derivatives so the video/subtitle list stays clean
    if (category === 'other' && /\.(thumbs|jpg|jpeg|png|gif)$/i.test(f.name) && f.source === 'derivative') {
      continue;
    }

    if (category === 'video' || category === 'subtitle') {
      totalSizeBytes += sizeBytes;
    }

    const encodedPath = f.name
      .split('/')
      .map((seg) => encodeURIComponent(seg))
      .join('/');

    files.push({
      name: f.name,
      format,
      sizeBytes,
      length: formatDuration(f.length || null),
      category,
      downloadUrl: `https://archive.org/download/${safeId}/${encodedPath}`,
    });
  }

  // Sort: videos (largest first), then subtitles, then other
  const catOrder = {video: 0, subtitle: 1, other: 2};
  files.sort((a, b) => {
    if (catOrder[a.category] !== catOrder[b.category]) {
      return catOrder[a.category] - catOrder[b.category];
    }
    return b.sizeBytes - a.sizeBytes;
  });

  const meta = data.metadata || {};
  const titleVal = Array.isArray(meta.title) ? meta.title[0] : meta.title;
  const descVal = Array.isArray(meta.description) ? meta.description.join('\n') : meta.description;

  return {
    archiveId,
    title: titleVal || null,
    uploader: meta.uploader || null,
    addedDate: meta.addeddate || meta.publicdate || null,
    description: descVal ? descVal.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : null,
    files,
    totalSizeBytes,
    fetchedAt: Date.now(),
  };
}
