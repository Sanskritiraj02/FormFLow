export const FIELD_TYPE_CATALOG = [
  {
    type: 'short_text',
    label: 'Short Text',
    description: 'Single-line text input with length rules',
    defaultConfig: {
      label: 'Short Answer',
      placeholder: 'Type your answer...',
      required: false,
      validation: { minLength: null, maxLength: 120 },
    },
  },
  {
    type: 'long_text',
    label: 'Long Text',
    description: 'Multi-line textarea for detailed answers',
    defaultConfig: {
      label: 'Detailed Response',
      placeholder: 'Share more context...',
      required: false,
      validation: { minLength: null, maxLength: 1000 },
    },
  },
  {
    type: 'email',
    label: 'Email',
    description: 'Email address with format validation',
    defaultConfig: {
      label: 'Email Address',
      placeholder: 'you@example.com',
      required: true,
      validation: {},
    },
  },
  {
    type: 'number',
    label: 'Number',
    description: 'Numeric field with min/max bounds',
    defaultConfig: {
      label: 'Number',
      placeholder: '0',
      required: false,
      validation: { min: null, max: null },
    },
  },
  {
    type: 'dropdown',
    label: 'Dropdown',
    description: 'Select one option from a list',
    defaultConfig: {
      label: 'Select Option',
      placeholder: 'Choose one...',
      required: true,
      options: ['Option A', 'Option B', 'Option C'],
      validation: {},
    },
  },
  {
    type: 'radio',
    label: 'Radio Choice',
    description: 'Single-choice radio buttons',
    defaultConfig: {
      label: 'Choose One',
      placeholder: '',
      required: true,
      options: ['Choice 1', 'Choice 2'],
      validation: {},
    },
  },
  {
    type: 'checkbox',
    label: 'Checkboxes',
    description: 'Multi-select options with min/max count',
    defaultConfig: {
      label: 'Select All That Apply',
      placeholder: '',
      required: false,
      options: ['Item 1', 'Item 2', 'Item 3'],
      validation: { minSelections: null, maxSelections: null },
    },
  },
  {
    type: 'date',
    label: 'Date',
    description: 'Calendar date picker with min/max date',
    defaultConfig: {
      label: 'Date',
      placeholder: '',
      required: false,
      validation: { minDate: null, maxDate: null },
    },
  },
  {
    type: 'rating',
    label: 'Rating Scale',
    description: 'Numeric rating scale with custom labels',
    defaultConfig: {
      label: 'Rate Your Experience',
      placeholder: '',
      required: true,
      validation: { scaleMax: 5, lowLabel: 'Poor', highLabel: 'Excellent' },
    },
  },
];

export const FORM_TEMPLATES = [
  {
    id: 'workshop',
    name: 'Workshop Registration',
    domainTag: 'Events & Workshops',
    description: 'Matches the Section 18.1 & 21 demo scenario: Name, Email, Department, and Attendance Preference.',
    title: 'Workshop Registration',
    formDescription: 'Register for our upcoming interactive session.',
    fields: [
      { fieldId: 'name_field', type: 'short_text', label: 'Full Name', required: true, placeholder: 'Enter your name', options: [], validation: { minLength: 2, maxLength: 80 }, order: 0 },
      { fieldId: 'email_field', type: 'email', label: 'Email Address', required: true, placeholder: 'you@example.com', options: [], validation: {}, order: 1 },
      { fieldId: 'department_field', type: 'dropdown', label: 'Department', required: true, placeholder: 'Select department', options: ['Engineering', 'Product', 'Design', 'Operations'], validation: {}, order: 2 },
      { fieldId: 'attendance_field', type: 'radio', label: 'Attendance Preference', required: true, placeholder: '', options: ['In-Person', 'Virtual'], validation: {}, order: 3 },
    ],
  },
  {
    id: 'feedback',
    name: 'Product Feedback Survey',
    domainTag: 'Feedback & Surveys',
    description: 'Collect structured satisfaction ratings, NPS score, and improvement notes.',
    title: 'Product Experience Feedback',
    formDescription: 'Tell us how your experience went—takes under 60 seconds.',
    fields: [
      { fieldId: 'satisfaction_rating', type: 'rating', label: 'Overall Satisfaction', required: true, placeholder: '', options: [], validation: { scaleMax: 5, lowLabel: 'Frustrated', highLabel: 'Delighted' }, order: 0 },
      { fieldId: 'used_features', type: 'checkbox', label: 'Which features did you use?', required: false, placeholder: '', options: ['Form Builder', 'Funnel Analytics', 'Field Friction Report', 'CSV Export'], validation: { minSelections: 0, maxSelections: 4 }, order: 1 },
      { fieldId: 'improvement_notes', type: 'long_text', label: 'What should we improve?', required: false, placeholder: 'Your suggestions...', options: [], validation: { maxLength: 1000 }, order: 2 },
    ],
  },
  {
    id: 'blank',
    name: 'Blank Form',
    domainTag: 'General',
    description: 'Start from an empty canvas and add fields from the palette.',
    title: 'Untitled Form',
    formDescription: '',
    fields: [],
  },
];
