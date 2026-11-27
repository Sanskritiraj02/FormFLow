import mongoose from 'mongoose';

const analyticsSessionSchema = new mongoose.Schema(
  {
    sessionId: {
      type: String,
      required: true,
    },
    formId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Form',
      required: true,
    },
    startedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    firstInteractionAt: {
      type: Date,
      default: null,
    },
    lastActivityAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    submittedAt: {
      type: Date,
      default: null,
    },
    deviceCategory: {
      type: String,
      enum: ['desktop', 'mobile', 'tablet', 'unknown'],
      default: 'unknown',
    },
    sourceCategory: {
      type: String,
      enum: ['direct', 'search', 'social', 'referral', 'unknown'],
      default: 'direct',
    },
    consentState: {
      type: String,
      enum: ['accepted', 'essential_only', 'unknown'],
      default: 'accepted',
    },
    eventCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    isDemo: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

analyticsSessionSchema.index({ formId: 1, startedAt: -1 });
analyticsSessionSchema.index({ sessionId: 1, formId: 1 }, { unique: true });

export const AnalyticsSession = mongoose.model(
  'AnalyticsSession',
  analyticsSessionSchema
);
