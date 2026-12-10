export interface BriefingPreviewParts {
  headline: string;
  snippet: string;
}

export function extractBriefingPreview(materi: string): BriefingPreviewParts {
  const lines = String(materi || '')
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return { headline: '-', snippet: '' };
  }

  if (lines.length === 1) {
    return { headline: lines[0], snippet: '' };
  }

  return {
    headline: lines[0],
    snippet: lines.slice(1).join(' · '),
  };
}
