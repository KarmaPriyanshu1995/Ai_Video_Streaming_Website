import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { env } from './env.js';

let memoryServer = null;

export async function connectDatabase() {
  if (mongoose.connection.readyState === 1) return;

  if (env.mongoUri) {
    try {
      await mongoose.connect(env.mongoUri, { maxPoolSize: 10 });
      console.log('[db] Connected to MongoDB');
      return;
    } catch (err) {
      if (env.isProd) {
        throw new Error(`[db] Failed to connect to MONGODB_URI in production: ${err.message}`);
      }
      console.warn('[db] Failed to connect to MONGODB_URI, falling back to in-memory MongoDB:', err.message);
    }
  } else if (env.isProd) {
    throw new Error('[db] MONGODB_URI is required in production');
  }

  memoryServer = await MongoMemoryServer.create();
  const uri = memoryServer.getUri();
  await mongoose.connect(uri);
  console.log('[db] Connected to in-memory MongoDB (MVP mode)');
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
