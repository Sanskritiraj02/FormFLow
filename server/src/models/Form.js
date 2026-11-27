import mongoose from 'mongoose';

export const ALLOWED_FIELD_TYPES = [
  'short_text',
  'long_text',
  'email',
  'number',
  'dropdown',
  'radio',
  'checkbox',
  'date',
  'rating',
];

const fieldValidationSchema = new mongoose.Schema(
  {
    minLength: { type: Number, default: null },
    maxLength: { type: Number, default: null },
    min: { type: Number, default: null },
    max: { type: Number, default: null },
    minDate: { type: String, default: null },
    maxDate: { type: String, default: null },
    minSelections: { type: Number, default: null },
    maxSelections: { type: Number, default: null },
    scaleMax: { type: Number, default: 5 },
    lowLabel: { type: String, default: 'Poor' },
    highLabel: { type: String, default: 'Excellent' },
    patternName: { type: String, default: null },
  },
  { _id: false }
);

const formFieldSchema = new mongoose.Schema(
  {
    fieldId: { type: String, required: true },
    type: {
      type: String,
      required: true,
      enum: ALLOWED_FIELD_TYPES,
    },
    label: { type: String, required: true, trim: true, maxlength: 200 },
    required: { type: Boolean, default: false },
    placeholder: { type: String, default: '', maxlength: 200 },
    helpText: { type: String, default: '', maxlength: 300 },
    options: { type: [String], default: [] },
    validation: { type: fieldValidationSchema, default: () => ({}) },
    order: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const formSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, default: '', maxlength: 1000 },
    domainTag: { type: String, default: 'General', maxlength: 60 },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ['draft', 'published', 'paused', 'archived'],
      default: 'draft',
    },
    version: { type: Number, default: 1, min: 1 },
    fields: { type: [formFieldSchema], default: [] },
    publishedSnapshot: {
      version: { type: Number, default: null },
      title: { type: String, default: null },
      description: { type: String, default: null },
      fields: { type: [formFieldSchema], default: undefined },
    },
    settings: {
      thankYouMessage: {
        type: String,
        default: 'Thank you! Your response has been recorded.',
        maxlength: 500,
      },
      allowMultipleSubmissions: { type: Boolean, default: true },
      closeAt: { type: Date, default: null },
      theme: {
        type: String,
        enum: ['indigo', 'emerald', 'slate', 'amber'],
        default: 'indigo',
      },
      inactivityWindowMinutes: { type: Number, default: 30, min: 1, max: 1440 },
    },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

formSchema.index({ ownerId: 1, updatedAt: -1 });

export const Form = mongoose.model('Form', formSchema);
