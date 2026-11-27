import mongoose from 'mongoose';

const answerSchema = new mongoose.Schema(
  {
    fieldId: { type: String, required: true },
    labelSnapshot: { type: String, default: '' },
    fieldType: { type: String, default: '' },
    value: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { _id: false }
);

const responseSchema = new mongoose.Schema(
  {
    formId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Form',
      required: true,
    },
    formVersion: {
      type: Number,
      default: 1,
    },
    submissionId: {
      type: String,
      required: true,
    },
    answers: {
      type: [answerSchema],
      default: [],
    },
    submittedAt: {
      type: Date,
      default: Date.now,
    },
    status: {
      type: String,
      enum: ['valid', 'flagged'],
      default: 'valid',
    },
    isDemo: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

responseSchema.index({ formId: 1, submittedAt: -1 });
responseSchema.index({ formId: 1, submissionId: 1 }, { unique: true });

export const Response = mongoose.model('Response', responseSchema);
