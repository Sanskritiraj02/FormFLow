import mongoose from 'mongoose';

export const ALLOWED_EVENT_NAMES = [
  'form_view',
  'form_start',
  'field_focus',
  'field_blur',
  'field_complete',
  'field_error',
  'form_submit_attempt',
  'form_submit',
  'form_abandon',
];

const analyticsEventSchema = new mongoose.Schema(
  {
    eventId: {
      type: String,
      required: true,
      unique: true,
    },
    formId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Form',
      required: true,
    },
    sessionId: {
      type: String,
      required: true,
    },
    eventName: {
      type: String,
      required: true,
      enum: ALLOWED_EVENT_NAMES,
    },
    fieldId: {
      type: String,
      default: null,
    },
    fieldType: {
      type: String,
      default: null,
    },
    eventTime: {
      type: Date,
      required: true,
      default: Date.now,
    },
    metadata: {
      errorCategory: { type: String, default: null },
      deviceCategory: { type: String, default: null },
      pagePath: { type: String, default: null },
      submissionId: { type: String, default: null },
      derivationWindow: { type: Number, default: null },
    },
    schemaVersion: {
      type: Number,
      default: 1,
    },
    isDemo: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

analyticsEventSchema.index({ formId: 1, eventTime: 1 });
analyticsEventSchema.index({ sessionId: 1, eventTime: 1 });

export const AnalyticsEvent = mongoose.model(
  'AnalyticsEvent',
  analyticsEventSchema
);
