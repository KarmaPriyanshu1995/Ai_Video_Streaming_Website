import dotenv from 'dotenv';
dotenv.config();

const isProd = process.env.NODE_ENV === 'production';

if (isProd && !process.env.JWT_SECRET) {
  throw new Error('[env] JWT_SECRET is required in production');
}

export const env = {
  isProd,
  port: Number(process.env.PORT || 5001),
  jwtSecret: process.env.JWT_SECRET || 'storyloom_dev_secret_change_in_production',
  mongoUri: process.env.MONGODB_URI || '',
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:3000,http://localhost:3001')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
};
