import { z } from 'zod';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const submissionRequestSchema = z.object({
  submissionId: z.string().trim().min(6, 'submissionId is required').max(128),
  sessionId: z.string().trim().min(4).max(128).optional(),
  answers: z.record(z.any()),
});

/**
 * Validates respondent answers against the published form schema.
 * Rejects unknown fieldIds and enforces required/type/constraint rules on the server.
 */
export function validateSubmissionAnswers(fields, rawAnswers) {
  const fieldMap = new Map(fields.map((f) => [f.fieldId, f]));
  const errors = [];

  for (const key of Object.keys(rawAnswers || {})) {
    if (!fieldMap.has(key)) {
      errors.push({
        fieldId: key,
        category: 'unknown_field',
        message: `Unexpected field "${key}" is not part of this form.`,
      });
    }
  }

  const normalizedAnswers = [];

  for (const field of fields) {
    const val = rawAnswers?.[field.fieldId];
    const v = field.validation || {};
    const isEmpty =
      val === undefined ||
      val === null ||
      (typeof val === 'string' && val.trim() === '') ||
      (Array.isArray(val) && val.length === 0);

    if (field.required && isEmpty) {
      errors.push({
        fieldId: field.fieldId,
        category: 'required',
        message: `${field.label} is required.`,
      });
      continue;
    }

    if (isEmpty) {
      normalizedAnswers.push({
        fieldId: field.fieldId,
        labelSnapshot: field.label,
        fieldType: field.type,
        value: field.type === 'checkbox' ? [] : null,
      });
      continue;
    }

    let cleanValue = val;

    switch (field.type) {
      case 'short_text':
      case 'long_text': {
        if (typeof val !== 'string') {
          errors.push({ fieldId: field.fieldId, category: 'invalid_type', message: `${field.label} must be text.` });
          break;
        }
        const trimmed = val.trim();
        if (v.minLength != null && trimmed.length < v.minLength) {
          errors.push({
            fieldId: field.fieldId,
            category: 'min_length',
            message: `${field.label} must be at least ${v.minLength} characters.`,
          });
        }
        if (v.maxLength != null && trimmed.length > v.maxLength) {
          errors.push({
            fieldId: field.fieldId,
            category: 'max_length',
            message: `${field.label} must be at most ${v.maxLength} characters.`,
          });
        }
        cleanValue = trimmed;
        break;
      }

      case 'email': {
        if (typeof val !== 'string' || !EMAIL_REGEX.test(val.trim())) {
          errors.push({
            fieldId: field.fieldId,
            category: 'invalid_format',
            message: `${field.label} must be a valid email address.`,
          });
          break;
        }
        cleanValue = val.trim().toLowerCase();
        break;
      }

      case 'number': {
        const num = typeof val === 'number' ? val : Number(val);
        if (Number.isNaN(num) || !Number.isFinite(num)) {
          errors.push({
            fieldId: field.fieldId,
            category: 'invalid_format',
            message: `${field.label} must be a valid number.`,
          });
          break;
        }
        if (v.min != null && num < v.min) {
          errors.push({
            fieldId: field.fieldId,
            category: 'min_value',
            message: `${field.label} must be at least ${v.min}.`,
          });
        }
        if (v.max != null && num > v.max) {
          errors.push({
            fieldId: field.fieldId,
            category: 'max_value',
            message: `${field.label} must be at most ${v.max}.`,
          });
        }
        cleanValue = num;
        break;
      }

      case 'dropdown':
      case 'radio': {
        if (typeof val !== 'string' || !field.options.includes(val)) {
          errors.push({
            fieldId: field.fieldId,
            category: 'invalid_option',
            message: `Please select a valid option for ${field.label}.`,
          });
          break;
        }
        cleanValue = val;
        break;
      }

      case 'checkbox': {
        if (!Array.isArray(val)) {
          errors.push({
            fieldId: field.fieldId,
            category: 'invalid_type',
            message: `${field.label} must be an array of selected options.`,
          });
          break;
        }
        const invalidOpt = val.find((item) => !field.options.includes(item));
        if (invalidOpt) {
          errors.push({
            fieldId: field.fieldId,
            category: 'invalid_option',
            message: `Invalid selection in ${field.label}.`,
          });
          break;
        }
        const uniqueSelected = [...new Set(val)];
        if (v.minSelections != null && uniqueSelected.length < v.minSelections) {
          errors.push({
            fieldId: field.fieldId,
            category: 'min_selections',
            message: `Select at least ${v.minSelections} option(s) for ${field.label}.`,
          });
        }
        if (v.maxSelections != null && uniqueSelected.length > v.maxSelections) {
          errors.push({
            fieldId: field.fieldId,
            category: 'max_selections',
            message: `Select at most ${v.maxSelections} option(s) for ${field.label}.`,
          });
        }
        cleanValue = uniqueSelected;
        break;
      }

      case 'date': {
        if (typeof val !== 'string' || !DATE_REGEX.test(val)) {
          errors.push({
            fieldId: field.fieldId,
            category: 'invalid_format',
            message: `${field.label} must be a valid YYYY-MM-DD date.`,
          });
          break;
        }
        if (v.minDate && val < v.minDate) {
          errors.push({
            fieldId: field.fieldId,
            category: 'min_date',
            message: `${field.label} must be on or after ${v.minDate}.`,
          });
        }
        if (v.maxDate && val > v.maxDate) {
          errors.push({
            fieldId: field.fieldId,
            category: 'max_date',
            message: `${field.label} must be on or before ${v.maxDate}.`,
          });
        }
        cleanValue = val;
        break;
      }

      case 'rating': {
        const rating = typeof val === 'number' ? val : Number(val);
        const maxScale = v.scaleMax || 5;
        if (!Number.isInteger(rating) || rating < 1 || rating > maxScale) {
          errors.push({
            fieldId: field.fieldId,
            category: 'invalid_range',
            message: `${field.label} must be an integer between 1 and ${maxScale}.`,
          });
          break;
        }
        cleanValue = rating;
        break;
      }

      default:
        break;
    }

    normalizedAnswers.push({
      fieldId: field.fieldId,
      labelSnapshot: field.label,
      fieldType: field.type,
      value: cleanValue,
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    normalizedAnswers,
  };
}
