import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { createApp } from './app.js';
import { seedInitialDemoData } from './utils/seedData.js';

async function start() {
  const dbInfo = await connectDatabase();
  console.log(
    `[FormFlow] MongoDB connected (${dbInfo.inMemory ? 'in-memory local instance' : 'external URI'})`
  );

  if (env.seedDemoData) {
    const seedRes = await seedInitialDemoData();
    if (seedRes.seeded) {
      console.log('[FormFlow] Demo workspace seeded (creator@formflow.dev / FormFlow123!)');
    }
  }

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`[FormFlow] API server listening on http://localhost:${env.port}`);
  });

  const shutdown = async () => {
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('[FormFlow] Failed to start server:', err);
  process.exit(1);
});
