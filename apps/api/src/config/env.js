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
  // Optional: a Redis shared by all instances for the cache and the rate limits.
  redisUrl: (process.env.REDIS_URL || '').trim(),
  // The website sends sign-up codes, password reset codes and alerts over SMTP (see lib/email.js).
  // Left empty, it is the first address in CLIENT_ORIGIN.
  websiteUrl: (process.env.WEBSITE_URL || (process.env.CLIENT_ORIGIN || '').split(',')[0]).trim(),
  // For testing: these exact addresses sign up with the code 123456 and get no email.
  signupTestEmails: (process.env.SIGNUP_TEST_EMAILS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),
  // Optional: resend.com instead, which needs its key, EMAIL_FROM and your own domain.
  resendApiKey: (process.env.RESEND_API_KEY || '').trim(),
  emailFrom: (process.env.EMAIL_FROM || '').trim(),
  // "off" when a separate worker service (npm run worker) does the background jobs.
  runWorker: process.env.RUN_WORKER !== 'off',
  // Sign-ins, sign-ups and reset requests from one IP address.
  accountRequestsPer15Min: isProd ? 60 : 10000,
  version: (process.env.RAILWAY_GIT_COMMIT_SHA || 'dev').trim(),
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:3000,http://localhost:3001')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  // Set ADMOB_SSV_ENABLED=true only after wiring real ECDSA key verification in the SSV route
  admobSsvEnabled: process.env.ADMOB_SSV_ENABLED === 'true',
  sentryDsn: process.env.SENTRY_DSN || '',
  logLevel: process.env.LOG_LEVEL || 'info',
};
