const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates a single field answer on the client and returns a standardized errorCategory
 * so analytics events never expose raw user input.
 */
export function validateFieldValue(field, value) {
  const v = field.validation || {};
  const isEmpty =
    value === undefined ||
    value === null ||
    (typeof value === 'string' && value.trim() === '') ||
    (Array.isArray(value) && value.length === 0);

  if (field.required && isEmpty) {
    return {
      valid: false,
      category: 'required',
      message: `${field.label} is required.`,
    };
  }

  if (isEmpty) {
    return { valid: true, category: null, message: null };
  }

  switch (field.type) {
    case 'short_text':
    case 'long_text': {
      const trimmed = String(value).trim();
      if (v.minLength != null && trimmed.length < v.minLength) {
        return {
          valid: false,
          category: 'min_length',
          message: `Minimum ${v.minLength} characters required.`,
        };
      }
      if (v.maxLength != null && trimmed.length > v.maxLength) {
        return {
          valid: false,
          category: 'max_length',
          message: `Maximum ${v.maxLength} characters allowed.`,
        };
      }
      return { valid: true, category: null, message: null };
    }

    case 'email': {
      if (!EMAIL_REGEX.test(String(value).trim())) {
        return {
          valid: false,
          category: 'invalid_format',
          message: 'Enter a valid email address (e.g., name@domain.com).',
        };
      }
      return { valid: true, category: null, message: null };
    }

    case 'number': {
      const num = Number(value);
      if (Number.isNaN(num) || !Number.isFinite(num)) {
        return {
          valid: false,
          category: 'invalid_format',
          message: 'Enter a valid number.',
        };
      }
      if (v.min != null && num < v.min) {
        return {
          valid: false,
          category: 'min_value',
          message: `Value must be at least ${v.min}.`,
        };
      }
      if (v.max != null && num > v.max) {
        return {
          valid: false,
          category: 'max_value',
          message: `Value must be at most ${v.max}.`,
        };
      }
      return { valid: true, category: null, message: null };
    }

    case 'dropdown':
    case 'radio': {
      if (!field.options.includes(value)) {
        return {
          valid: false,
          category: 'invalid_option',
          message: 'Please select a valid option.',
        };
      }
      return { valid: true, category: null, message: null };
    }

    case 'checkbox': {
      const arr = Array.isArray(value) ? value : [];
      if (v.minSelections != null && arr.length < v.minSelections) {
        return {
          valid: false,
          category: 'min_selections',
          message: `Select at least ${v.minSelections} option(s).`,
        };
      }
      if (v.maxSelections != null && arr.length > v.maxSelections) {
        return {
          valid: false,
          category: 'max_selections',
          message: `Select at most ${v.maxSelections} option(s).`,
        };
      }
      return { valid: true, category: null, message: null };
    }

    case 'date': {
      if (!DATE_REGEX.test(String(value))) {
        return {
          valid: false,
          category: 'invalid_format',
          message: 'Select a valid date.',
        };
      }
      if (v.minDate && value < v.minDate) {
        return {
          valid: false,
          category: 'min_date',
          message: `Date must be on or after ${v.minDate}.`,
        };
      }
      if (v.maxDate && value > v.maxDate) {
        return {
          valid: false,
          category: 'max_date',
          message: `Date must be on or before ${v.maxDate}.`,
        };
      }
      return { valid: true, category: null, message: null };
    }

    case 'rating': {
      const rating = Number(value);
      const maxScale = v.scaleMax || 5;
      if (!Number.isInteger(rating) || rating < 1 || rating > maxScale) {
        return {
          valid: false,
          category: 'invalid_range',
          message: `Select a rating from 1 to ${maxScale}.`,
        };
      }
      return { valid: true, category: null, message: null };
    }

    default:
      return { valid: true, category: null, message: null };
  }
}

export function formatDuration(seconds) {
  if (seconds === null || seconds === undefined) return '—';
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const mins = Math.floor(seconds / 60);
  const remSec = Math.round(seconds % 60);
  return `${mins}m ${remSec}s`;
}

export function formatPercent(value) {
  if (value === null || value === undefined) return '—';
  return `${value}%`;
}
