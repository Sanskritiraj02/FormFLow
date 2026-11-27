import { z } from 'zod';
import { ALLOWED_FIELD_TYPES } from '../models/Form.js';
import { sanitizeStringArray, sanitizeText } from '../utils/sanitize.js';

const CHOICE_TYPES = new Set(['dropdown', 'radio', 'checkbox']);

const validationRulesSchema = z
  .object({
    minLength: z.number().int().min(0).max(10000).nullable().optional(),
    maxLength: z.number().int().min(1).max(10000).nullable().optional(),
    min: z.number().nullable().optional(),
    max: z.number().nullable().optional(),
    minDate: z.string().nullable().optional(),
    maxDate: z.string().nullable().optional(),
    minSelections: z.number().int().min(0).max(50).nullable().optional(),
    maxSelections: z.number().int().min(1).max(50).nullable().optional(),
    scaleMax: z.number().int().min(3).max(10).optional().default(5),
    lowLabel: z.string().max(40).optional().default('Poor'),
    highLabel: z.string().max(40).optional().default('Excellent'),
    patternName: z.string().max(50).nullable().optional(),
  })
  .optional()
  .default({});

export const fieldSchema = z
  .object({
    fieldId: z
      .string()
      .trim()
      .min(1, 'Each field must have a stable fieldId')
      .max(64)
      .regex(/^[a-zA-Z0-9_-]+$/, 'fieldId may contain only letters, numbers, underscores, and hyphens'),
    type: z.enum(ALLOWED_FIELD_TYPES),
    label: z.string().trim().min(1, 'Field label is required').max(200),
    required: z.boolean().optional().default(false),
    placeholder: z.string().max(200).optional().default(''),
    helpText: z.string().max(300).optional().default(''),
    options: z.array(z.string().max(120)).max(50).optional().default([]),
    validation: validationRulesSchema,
    order: z.number().int().min(0),
  })
  .superRefine((field, ctx) => {
    if (CHOICE_TYPES.has(field.type)) {
      const cleanOpts = sanitizeStringArray(field.options);
      if (cleanOpts.length < 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Choice field "${field.label}" must have at least one option.`,
          path: ['options'],
        });
      }
    }

    const v = field.validation || {};
    if (v.min != null && v.max != null && v.min > v.max) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Min value (${v.min}) cannot exceed max value (${v.max}) on "${field.label}".`,
        path: ['validation', 'min'],
      });
    }
    if (v.minLength != null && v.maxLength != null && v.minLength > v.maxLength) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Min length (${v.minLength}) cannot exceed max length (${v.maxLength}) on "${field.label}".`,
        path: ['validation', 'minLength'],
      });
    }
    if (v.minSelections != null && v.maxSelections != null && v.minSelections > v.maxSelections) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Min selections cannot exceed max selections on "${field.label}".`,
        path: ['validation', 'minSelections'],
      });
    }
    if (v.minDate && v.maxDate && v.minDate > v.maxDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Min date cannot be later than max date on "${field.label}".`,
        path: ['validation', 'minDate'],
      });
    }
  });

const settingsSchema = z
  .object({
    thankYouMessage: z.string().max(500).optional(),
    allowMultipleSubmissions: z.boolean().optional(),
    closeAt: z.string().datetime().nullable().optional(),
    theme: z.enum(['indigo', 'emerald', 'slate', 'amber']).optional(),
    inactivityWindowMinutes: z.number().int().min(1).max(1440).optional(),
  })
  .optional();

function validateUniqueFieldIds(fields, ctx) {
  const seen = new Set();
  for (const f of fields) {
    if (seen.has(f.fieldId)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Duplicate fieldId "${f.fieldId}" is not allowed.`,
        path: ['fields'],
      });
      break;
    }
    seen.add(f.fieldId);
  }
}

export const createFormSchema = z
  .object({
    title: z.string().trim().min(2, 'Form title must be at least 2 characters').max(140),
    description: z.string().max(1000).optional().default(''),
    domainTag: z.string().max(60).optional().default('General'),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9-]+$/, 'Slug can contain only lowercase letters, numbers, and hyphens')
      .min(2)
      .max(64)
      .optional(),
    fields: z.array(fieldSchema).max(50, 'Maximum 50 fields per form').optional().default([]),
    settings: settingsSchema,
  })
  .superRefine((data, ctx) => validateUniqueFieldIds(data.fields, ctx));

export const updateFormSchema = z
  .object({
    title: z.string().trim().min(2).max(140).optional(),
    description: z.string().max(1000).optional(),
    domainTag: z.string().max(60).optional(),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9-]+$/)
      .min(2)
      .max(64)
      .optional(),
    fields: z.array(fieldSchema).max(50).optional(),
    settings: settingsSchema,
  })
  .superRefine((data, ctx) => {
    if (data.fields) {
      validateUniqueFieldIds(data.fields, ctx);
    }
  });

export function sanitizeFormPayload(payload) {
  const sanitized = { ...payload };
  if (sanitized.title !== undefined) sanitized.title = sanitizeText(sanitized.title);
  if (sanitized.description !== undefined) sanitized.description = sanitizeText(sanitized.description);
  if (sanitized.domainTag !== undefined) sanitized.domainTag = sanitizeText(sanitized.domainTag);
  if (sanitized.settings) {
    sanitized.settings = { ...sanitized.settings };
    if (sanitized.settings.thankYouMessage !== undefined) {
      sanitized.settings.thankYouMessage = sanitizeText(sanitized.settings.thankYouMessage);
    }
  }
  if (Array.isArray(sanitized.fields)) {
    sanitized.fields = sanitized.fields.map((f, index) => ({
      ...f,
      label: sanitizeText(f.label),
      placeholder: sanitizeText(f.placeholder || ''),
      helpText: sanitizeText(f.helpText || ''),
      options: sanitizeStringArray(f.options || []),
      validation: {
        ...(f.validation || {}),
        lowLabel: sanitizeText(f.validation?.lowLabel || 'Poor'),
        highLabel: sanitizeText(f.validation?.highLabel || 'Excellent'),
      },
      order: index,
    }));
  }
  return sanitized;
}
