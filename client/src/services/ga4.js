/**
 * Optional Google Analytics 4 browser integration (Section 14).
 * Sends ONLY non-sensitive event names and category/ID parameters—never raw answers or PII.
 */

let initializedMeasurementId = null;

export function initGa4Tag(measurementId) {
  const id = measurementId || import.meta.env.VITE_GA4_MEASUREMENT_ID;
  if (!id || typeof window === 'undefined') return false;
  if (initializedMeasurementId === id) return true;

  if (!window.dataLayer) {
    window.dataLayer = [];
  }
  if (!window.gtag) {
    window.gtag = function gtag() {
      window.dataLayer.push(arguments);
    };
  }

  const scriptId = 'formflow-ga4-script';
  if (!document.getElementById(scriptId)) {
    const script = document.createElement('script');
    script.id = scriptId;
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
    document.head.appendChild(script);
  }

  window.gtag('js', new Date());
  window.gtag('config', id, { send_page_view: false });
  initializedMeasurementId = id;
  return true;
}

export function trackGa4Event(eventName, { formId, formType = 'general', measurementId = null } = {}) {
  if (typeof window === 'undefined') return;
  const id = measurementId || import.meta.env.VITE_GA4_MEASUREMENT_ID;
  if (!id) return;

  initGa4Tag(id);
  window.gtag?.('event', eventName, {
    form_id: formId,
    form_type: formType,
  });
}
