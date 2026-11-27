import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { env } from './config/env.js';
import { csrfProtect } from './middleware/csrfMiddleware.js';
import { errorHandler, notFoundHandler } from './middleware/errorMiddleware.js';
import { sendSuccess } from './utils/apiResponse.js';

import authRoutes from './routes/authRoutes.js';
import formRoutes from './routes/formRoutes.js';
import publicRoutes from './routes/publicRoutes.js';
import eventRoutes from './routes/eventRoutes.js';
import integrationRoutes from './routes/integrationRoutes.js';
import adminRoutes from './routes/adminRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: false,
    })
  );

  const allowedOrigins = env.clientOrigin.split(',').map((o) => o.trim()).filter(Boolean);
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin) || !env.isProd) {
          return callback(null, true);
        }
        return callback(new Error('CORS origin not allowed'));
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  // Health endpoint for Render/Railway/Docker readiness probes
  app.get('/api/health', (_req, res) => {
    const dbReady = mongoose.connection.readyState === 1;
    const statusCode = dbReady ? 200 : 503;
    return res.status(statusCode).json({
      success: dbReady,
      data: {
        status: dbReady ? 'ok' : 'degraded',
        service: 'formflow-api',
        database: dbReady ? 'connected' : 'disconnected',
        environment: env.nodeEnv,
      },
      message: dbReady ? 'FormFlow API is running.' : 'Database unavailable.',
    });
  });

  const mountApiRoutes = (prefix) => {
    app.use(`${prefix}/public`, publicRoutes);
    app.use(`${prefix}/events`, eventRoutes);

    app.use(`${prefix}/auth`, csrfProtect, authRoutes);
    app.use(`${prefix}/forms`, csrfProtect, formRoutes);
    app.use(`${prefix}/integrations`, csrfProtect, integrationRoutes);
    app.use(`${prefix}/admin`, csrfProtect, adminRoutes);
  };

  mountApiRoutes('/api');
  mountApiRoutes('/api/v1');

  // Optional single-origin static serving (when SERVE_CLIENT=true in Render/Docker)
  if (env.serveClient) {
    const clientDistDir = path.resolve(__dirname, '../../../client/dist');
    if (fs.existsSync(clientDistDir)) {
      app.use(express.static(clientDistDir));
      app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api')) return next();
        return res.sendFile(path.join(clientDistDir, 'index.html'));
      });
    }
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
