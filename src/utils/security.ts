const ALLOWED_DATA_MEDIA_RE =
  /^data:(?:image\/(?:png|jpeg|jpg|gif|webp)|application\/pdf);base64,[A-Za-z0-9+/=]+$/i;

const CONTROL_CHARS_RE = /[\x00-\x1F\x7F]/;

export interface SanitizeUrlOptions {
  allowBlob?: boolean;
  allowDataMedia?: boolean;
}

export function sanitizeSafeUrl(
  raw: string,
  opts?: SanitizeUrlOptions
): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed || CONTROL_CHARS_RE.test(trimmed)) return '';

  const lower = trimmed.toLowerCase();
  if (lower.startsWith('blob:')) {
    return opts?.allowBlob === false ? '' : trimmed;
  }

  if (lower.startsWith('data:')) {
    if (opts?.allowDataMedia === false) return '';
    return ALLOWED_DATA_MEDIA_RE.test(trimmed) ? trimmed : '';
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function sanitizeEmbedPdfUrl(raw: string): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed || CONTROL_CHARS_RE.test(trimmed)) return '';

  if (trimmed.toLowerCase().startsWith('blob:')) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'drive.google.com' ||
        parsed.hostname === 'docs.google.com')
    ) {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function sanitizeSpreadsheetFormulaCell(raw: string): string {
  const str = String(raw ?? '');
  const trimmedStart = str.replace(/^ +/, '');
  if (!trimmedStart) return str;

  if (/^-?\d+(\.\d+)?$/.test(trimmedStart.trim())) {
    return str;
  }

  const firstChar = trimmedStart.charAt(0);
  if (
    firstChar === '=' ||
    firstChar === '+' ||
    firstChar === '-' ||
    firstChar === '@' ||
    firstChar === '\t' ||
    firstChar === '\r'
  ) {
    return `'${str}`;
  }
  return str;
}
