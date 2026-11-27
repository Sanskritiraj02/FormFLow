import { z } from 'zod';
import { ALLOWED_EVENT_NAMES } from '../models/AnalyticsEvent.js';
import { ALLOWED_FIELD_TYPES } from '../models/Form.js';

// Client-emittable events (form_submit & form_abandon are server-recorded/derived)
export const CLIENT_EVENT_NAMES = ALLOWED_EVENT_NAMES.filter(
  (name) => name !== 'form_abandon'
);

const FORBIDDEN_PII_KEYS = new Set([
  'value',
  'answer',
  'answers',
  'email',
  'phone',
  'password',
  'text',
  'input',
  'keystroke',
  'keystrokes',
  'rawvalue',
  'ip',
]);

const allowedMetadataSchema = z
  .object({
    errorCategory: z.string().trim().max(64).nullable().optional(),
    deviceCategory: z.enum(['desktop', 'mobile', 'tablet', 'unknown']).nullable().optional(),
    pagePath: z.string().trim().max(120).nullable().optional(),
    consentState: z.enum(['accepted', 'essential_only', 'unknown']).optional(),
    sourceHint: z.string().trim().max(64).optional(),
    referrer: z.string().trim().max(256).optional(),
  })
  .strict();

export const trackEventSchema = z
  .object({
    eventId: z.string().trim().min(6).max(128),
    eventName: z.enum(CLIENT_EVENT_NAMES),
    formId: z.string().trim().min(12).max(64),
    sessionId: z.string().trim().min(6).max(128),
    fieldId: z.string().trim().max(64).nullable().optional().default(null),
    fieldType: z.enum(ALLOWED_FIELD_TYPES).nullable().optional().default(null),
    eventTime: z.string().datetime().optional(),
    metadata: allowedMetadataSchema.optional().default({}),
    schemaVersion: z.number().int().min(1).max(10).optional().default(1),
  })
  .strict()
  .superRefine((payload, ctx) => {
    // Defense-in-depth: ensure sessionId never looks like an email address
    if (payload.sessionId.includes('@')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'sessionId must be a random non-identifying identifier.',
        path: ['sessionId'],
      });
    }

    const fieldEvents = new Set(['field_focus', 'field_blur', 'field_complete', 'field_error']);
    if (fieldEvents.has(payload.eventName) && (!payload.fieldId || !payload.fieldType)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `${payload.eventName} requires fieldId and fieldType.`,
        path: ['fieldId'],
      });
    }

    if (payload.eventName === 'field_error' && !payload.metadata?.errorCategory) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'field_error requires metadata.errorCategory.',
        path: ['metadata', 'errorCategory'],
      });
    }
  });

export function containsForbiddenPiiKey(obj) {
  if (!obj || typeof obj !== 'object') return false;
  for (const key of Object.keys(obj)) {
    if (FORBIDDEN_PII_KEYS.has(key.toLowerCase())) {
      return key;
    }
    if (typeof obj[key] === 'object' && obj[key] !== null) {
      const nested = containsForbiddenPiiKey(obj[key]);
      if (nested) return nested;
    }
  }
  return false;
}
