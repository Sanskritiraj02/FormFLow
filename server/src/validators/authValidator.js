import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Please provide a valid email address').toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must not exceed 128 characters'),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  preferences: z
    .object({
      timezone: z.string().trim().min(2).max(60).optional(),
      inactivityWindowMinutes: z.number().int().min(1).max(1440).optional(),
      retentionDays: z.number().int().min(7).max(3650).optional(),
    })
    .optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters').max(128),
});

export const updateGa4SettingsSchema = z.object({
  ga4PropertyId: z.string().trim().max(64).regex(/^(\d+)?$/, 'GA4 Property ID should contain digits only').optional().default(''),
  ga4MeasurementId: z
    .string()
    .trim()
    .max(32)
    .regex(/^(G-[A-Z0-9]+)?$/i, 'Measurement ID must match G-XXXXXXXXXX format')
    .optional()
    .default(''),
});
