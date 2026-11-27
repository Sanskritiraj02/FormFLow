import { api } from './api';

const RETRY_QUEUE_KEY = 'formflow_event_retry_queue_v1';

function generateId(prefix) {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function getOrCreateFormSessionId(formId) {
  const storageKey = `ff_sess_${formId}`;
  try {
    let existing = sessionStorage.getItem(storageKey);
    if (!existing) {
      existing = generateId('sess');
      sessionStorage.setItem(storageKey, existing);
    }
    return existing;
  } catch {
    return generateId('sess');
  }
}

export function detectClientDeviceCategory() {
  if (typeof navigator === 'undefined') return 'unknown';
  const ua = navigator.userAgent.toLowerCase();
  if (/(ipad|tablet|(android(?!.*mobile)))/i.test(ua)) return 'tablet';
  if (/(mobi|iphone|ipod|android.*mobile)/i.test(ua)) return 'mobile';
  return 'desktop';
}

function enqueueFailedEvent(payload) {
  try {
    const raw = localStorage.getItem(RETRY_QUEUE_KEY);
    const queue = raw ? JSON.parse(raw) : [];
    if (queue.length < 50) {
      queue.push(payload);
      localStorage.setItem(RETRY_QUEUE_KEY, JSON.stringify(queue));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export async function flushEventRetryQueue() {
  try {
    const raw = localStorage.getItem(RETRY_QUEUE_KEY);
    if (!raw) return;
    const queue = JSON.parse(raw);
    if (!Array.isArray(queue) || queue.length === 0) return;

    const remaining = [];
    for (const payload of queue) {
      try {
        await api.post('/events/track', payload);
      } catch (err) {
        if (!err?.response) {
          remaining.push(payload);
        }
      }
    }
    localStorage.setItem(RETRY_QUEUE_KEY, JSON.stringify(remaining));
  } catch {
    // Non-blocking
  }
}

/**
 * Creates a non-blocking, privacy-conscious first-party event tracker for a single form session.
 * Never transmits raw field values, free-text answers, or personal identifiers.
 */
export function createFormTracker({ formId, slug, consentState = 'accepted' }) {
  const sessionId = getOrCreateFormSessionId(formId);
  let hasViewed = false;
  let hasStarted = false;
  let activeFieldId = null;
  const completedFields = new Set();

  async function sendEvent({ eventName, fieldId = null, fieldType = null, errorCategory = null }) {
    if (consentState === 'essential_only' && eventName !== 'form_view') {
      return;
    }

    const payload = {
      eventId: generateId('evt'),
      eventName,
      formId,
      sessionId,
      fieldId,
      fieldType,
      eventTime: new Date().toISOString(),
      metadata: {
        errorCategory: errorCategory || null,
        deviceCategory: detectClientDeviceCategory(),
        pagePath: `/forms/${slug}`,
        consentState,
        referrer: typeof document !== 'undefined' ? document.referrer?.slice(0, 200) || '' : '',
      },
      schemaVersion: 1,
    };

    try {
      await api.post('/events/track', payload);
    } catch (err) {
      // Non-blocking: queue network failures for retry; never block respondent UI
      if (!err?.response) {
        enqueueFailedEvent(payload);
      }
    }
  }

  return {
    sessionId,

    trackView() {
      if (hasViewed) return;
      hasViewed = true;
      flushEventRetryQueue();
      sendEvent({ eventName: 'form_view' });
    },

    trackStart() {
      if (hasStarted) return;
      hasStarted = true;
      sendEvent({ eventName: 'form_start' });
    },

    trackFieldFocus(fieldId, fieldType) {
      if (!hasStarted) {
        this.trackStart();
      }
      if (activeFieldId === fieldId) return;
      activeFieldId = fieldId;
      sendEvent({ eventName: 'field_focus', fieldId, fieldType });
    },

    trackFieldBlur(fieldId, fieldType) {
      if (activeFieldId !== fieldId) return;
      activeFieldId = null;
      sendEvent({ eventName: 'field_blur', fieldId, fieldType });
    },

    trackFieldComplete(fieldId, fieldType) {
      if (completedFields.has(fieldId)) return;
      completedFields.add(fieldId);
      sendEvent({ eventName: 'field_complete', fieldId, fieldType });
    },

    resetFieldCompletion(fieldId) {
      completedFields.delete(fieldId);
    },

    trackFieldError(fieldId, fieldType, errorCategory) {
      sendEvent({
        eventName: 'field_error',
        fieldId,
        fieldType,
        errorCategory: errorCategory || 'validation_error',
      });
    },

    trackSubmitAttempt() {
      sendEvent({ eventName: 'form_submit_attempt' });
    },
  };
}
