import mongoose from 'mongoose';
import { env } from './env.js';

let memoryServer = null;

export async function connectDatabase(overrideUri = null) {
  if (mongoose.connection.readyState === 1) {
    return {
      uri: mongoose.connection.client?.s?.url || 'connected',
      inMemory: Boolean(memoryServer),
    };
  }

  let targetUri = overrideUri || env.mongodbUri;
  let inMemory = false;

  if (!targetUri || env.useInMemoryDb) {
    if (env.isProd) {
      throw new Error(
        'Cannot start production server without MONGODB_URI. Connect MongoDB Atlas via MONGODB_URI.'
      );
    }
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create({
      instance: {
        dbName: 'formflow',
      },
    });
    targetUri = memoryServer.getUri();
    inMemory = true;
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(targetUri, {
    maxPoolSize: 20,
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000,
  });

  return { uri: targetUri, inMemory };
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
