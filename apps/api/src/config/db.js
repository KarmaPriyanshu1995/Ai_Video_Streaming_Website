import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { env } from './env.js';
import { logger } from '../lib/logger.js';

// No query may run longer than this.
mongoose.set('maxTimeMS', 10000);

let memoryServer = null;

export async function connectDatabase() {
  if (mongoose.connection.readyState === 1) return;

  if (env.mongoUri) {
    try {
      await mongoose.connect(env.mongoUri, {
        maxPoolSize: 10,
        connectTimeoutMS: 10000,
        serverSelectionTimeoutMS: 10000,
        socketTimeoutMS: 45000,
      });
      logger.info('connected to MongoDB');
      return;
    } catch (err) {
      if (env.isProd) {
        throw new Error(`[db] Failed to connect to MONGODB_URI in production: ${err.message}`);
      }
      logger.warn({ err: err.message }, 'MONGODB_URI failed, using in-memory MongoDB');
    }
  } else if (env.isProd) {
    throw new Error('[db] MONGODB_URI is required in production');
  }

  memoryServer = await MongoMemoryServer.create();
  const uri = memoryServer.getUri();
  await mongoose.connect(uri);
  logger.info('connected to in-memory MongoDB');
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
