import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { seedInitialDemoData } from './seedData.js';

async function run() {
  await connectDatabase();
  const result = await seedInitialDemoData();
  console.log('Seed result:', result);
  await disconnectDatabase();
}

run().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
