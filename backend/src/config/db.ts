import mongoose from 'mongoose';
import { env } from './env';

let memoryServer: { stop: () => Promise<boolean | void> } | null = null;

export function isUsingMemoryDb(): boolean {
  return memoryServer !== null;
}

export async function connectDatabase(): Promise<void> {
  if (mongoose.connection.readyState === 1) return;

  if (env.useMemoryDb) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const mongod = await MongoMemoryServer.create();
    memoryServer = mongod;
    const uri = mongod.getUri();
    await mongoose.connect(uri);
    console.log('[DB] Connected to in-memory MongoDB');
    return;
  }

  try {
    await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log('[DB] Connected to MongoDB');
  } catch (err) {
    if (env.nodeEnv === 'development') {
      console.warn('[DB] Local MongoDB unavailable, falling back to in-memory MongoDB...');
      const { MongoMemoryServer } = await import('mongodb-memory-server');
      const mongod = await MongoMemoryServer.create();
      memoryServer = mongod;
      await mongoose.connect(mongod.getUri());
      console.log('[DB] Connected to in-memory MongoDB fallback');
    } else {
      throw err;
    }
  }
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
