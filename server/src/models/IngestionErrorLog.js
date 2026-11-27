import mongoose from 'mongoose';

const ingestionErrorLogSchema = new mongoose.Schema(
  {
    formId: { type: String, default: null },
    eventName: { type: String, default: null },
    reason: { type: String, required: true },
    statusCode: { type: Number, required: true },
  },
  { timestamps: true }
);

ingestionErrorLogSchema.index({ createdAt: -1 });

export const IngestionErrorLog = mongoose.model(
  'IngestionErrorLog',
  ingestionErrorLogSchema
);
