import dotenv from 'dotenv';
dotenv.config();

const isProd = process.env.NODE_ENV === 'production';

if (isProd && !process.env.JWT_SECRET) {
  throw new Error('[env] JWT_SECRET is required in production');
}

export const env = {
  isProd,
  port: Number(process.env.PORT || 5001),
  publicApiUrl: process.env.PUBLIC_API_URL || '',
  jwtSecret: process.env.JWT_SECRET || 'storyloom_dev_secret_change_in_production',
  adminEmail: (process.env.ADMIN_EMAIL || '').trim().toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD || '',
  // Lets the video-making tool publish as one creator account. Off while either is empty.
  publishKey: (process.env.PUBLISH_KEY || '').trim(),
  publishCreatorEmail: (process.env.PUBLISH_CREATOR_EMAIL || '').trim().toLowerCase(),
  mongoUri: process.env.MONGODB_URI || '',
  razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  r2AccountId: (process.env.R2_ACCOUNT_ID || '').trim(),
  r2AccessKeyId: (process.env.R2_ACCESS_KEY_ID || '').trim(),
  r2SecretAccessKey: (process.env.R2_SECRET_ACCESS_KEY || '').trim(),
  r2Bucket: (process.env.R2_BUCKET || '').trim(),
  // Only for tests or another S3-compatible service; R2 needs no value here.
  r2Endpoint: (process.env.R2_ENDPOINT || '').trim(),
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:3000,http://localhost:3001')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
};
