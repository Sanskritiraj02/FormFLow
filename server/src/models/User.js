import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
    },
    role: {
      type: String,
      enum: ['creator', 'admin'],
      default: 'creator',
    },
    isVerified: {
      type: Boolean,
      default: true,
    },
    isSuspended: {
      type: Boolean,
      default: false,
    },
    preferences: {
      timezone: { type: String, default: 'Asia/Kolkata' },
      inactivityWindowMinutes: { type: Number, default: 30, min: 1, max: 1440 },
      ga4PropertyId: { type: String, default: '', trim: true },
      ga4MeasurementId: { type: String, default: '', trim: true },
      retentionDays: { type: Number, default: 365, min: 7, max: 3650 },
    },
  },
  { timestamps: true }
);

userSchema.methods.toSafeJSON = function () {
  return {
    id: this._id.toString(),
    name: this.name,
    email: this.email,
    role: this.role,
    isVerified: this.isVerified,
    isSuspended: this.isSuspended,
    preferences: this.preferences,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const User = mongoose.model('User', userSchema);
