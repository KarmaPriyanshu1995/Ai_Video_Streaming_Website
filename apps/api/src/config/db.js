import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { env } from './env.js';

let memoryServer = null;

export async function connectDatabase() {
  if (mongoose.connection.readyState === 1) return;

  if (env.mongoUri) {
    try {
      await mongoose.connect(env.mongoUri);
      console.log('[db] Connected to MongoDB:', env.mongoUri);
      return;
    } catch (err) {
      console.warn('[db] Failed to connect to MONGODB_URI, falling back to in-memory MongoDB:', err.message);
    }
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
