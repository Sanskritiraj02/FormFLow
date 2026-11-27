import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const isProd = process.env.NODE_ENV === 'production';

if (isProd) {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET must be set to at least 32 characters in production.');
  }
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI (e.g., MongoDB Atlas connection string) is required in production.');
  }
}

const cookieSecure =
  process.env.COOKIE_SECURE !== undefined
    ? process.env.COOKIE_SECURE === 'true'
    : isProd;

const cookieSameSite =
  process.env.COOKIE_SAME_SITE || (cookieSecure ? 'none' : 'lax');

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd,
  port: Number(process.env.PORT) || 5000,
  mongodbUri: process.env.MONGODB_URI || '',
  useInMemoryDb:
    !isProd && (process.env.USE_IN_MEMORY_DB === 'true' || !process.env.MONGODB_URI),
  jwtSecret:
    process.env.JWT_SECRET || 'formflow-dev-secret-change-in-production-2026',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  cookieSecure,
  cookieSameSite,
  serveClient: process.env.SERVE_CLIENT !== 'false',
  inactivityWindowMinutes: Number(process.env.INACTIVITY_WINDOW_MINUTES) || 30,
  seedDemoData: isProd
    ? process.env.SEED_DEMO_DATA === 'true'
    : process.env.SEED_DEMO_DATA !== 'false',
  ga4PropertyId: process.env.GA4_PROPERTY_ID || '',
  googleApplicationCredentials: process.env.GOOGLE_APPLICATION_CREDENTIALS || '',
  googleApplicationCredentialsJson: process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON || '',
  ga4MeasurementId: process.env.GA4_MEASUREMENT_ID || '',
};
