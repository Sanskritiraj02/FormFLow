/**
 * Strips dangerous HTML/script markup from creator-authored form strings
 * so stored XSS cannot execute even if rendered outside React's JSX escaping.
 */
export function sanitizeText(value) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .trim();
}

export function sanitizeStringArray(arr) {
  if (!Array.isArray(arr)) return [];
  return arr.map((item) => sanitizeText(String(item))).filter(Boolean);
}

export function slugify(text) {
  const base = sanitizeText(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return base || 'form';
}
