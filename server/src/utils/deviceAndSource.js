/**
 * Derives coarse device category from User-Agent without storing the raw UA string.
 */
export function deriveDeviceCategory(userAgent = '') {
  if (!userAgent || typeof userAgent !== 'string') return 'unknown';
  const ua = userAgent.toLowerCase();
  if (/(ipad|tablet|(android(?!.*mobile))|(windows(?!.*phone)(.*touch))|kindle|playbook|silk)/i.test(ua)) {
    return 'tablet';
  }
  if (/(mobi|iphone|ipod|android.*mobile|blackberry|iemobile|opera mini|windows phone)/i.test(ua)) {
    return 'mobile';
  }
  if (/(mozilla|chrome|safari|firefox|edge|opr|windows|macintosh|linux)/i.test(ua)) {
    return 'desktop';
  }
  return 'unknown';
}

/**
 * Derives coarse traffic source category from referrer/utm_source without storing full URLs.
 */
export function deriveSourceCategory(referrer = '', utmSource = '') {
  const hint = `${utmSource} ${referrer}`.toLowerCase().trim();
  if (!hint) return 'direct';
  if (/(google|bing|duckduckgo|yahoo|baidu|yandex)/.test(hint)) return 'search';
  if (/(twitter|x\.com|linkedin|facebook|instagram|t\.co|reddit|youtube|whatsapp)/.test(hint)) return 'social';
  if (/^https?:\/\//.test(referrer.toLowerCase()) || utmSource) return 'referral';
  return 'unknown';
}
