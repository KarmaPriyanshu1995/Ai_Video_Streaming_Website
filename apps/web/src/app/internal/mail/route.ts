import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import { SITE_NAME } from '@/lib/site';

// Sends the API's emails over SMTP, which Railway blocks and Vercel allows. Only the API can
// use it: every request carries a signature made with a key that only the API holds.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001';
const MAX_AGE_MS = 5 * 60 * 1000;
const KEY_RETRY_MS = 30 * 1000;
const MAX_BODY = 20_000;

let apiKey: crypto.KeyObject | null = null;
let keyFetchedAt = 0;
let fetching: Promise<void> | null = null;

async function fetchApiKey() {
  const res = await fetch(`${API_BASE}/api/mail-key`, {
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`API answered ${res.status}`);
  const { publicKey } = await res.json();
  apiKey = crypto.createPublicKey({
    key: Buffer.from(publicKey, 'base64'),
    format: 'der',
    type: 'spki',
  });
}

// Strangers' bad requests must not turn into a stream of requests to the API.
function refreshApiKey() {
  if (!fetching && Date.now() - keyFetchedAt >= KEY_RETRY_MS) {
    keyFetchedAt = Date.now();
    fetching = fetchApiKey().finally(() => {
      fetching = null;
    });
  }
  return fetching;
}

async function isFromApi(timestamp: string, signature: string, body: string) {
  const sentAt = Number(timestamp);
  if (!signature || !sentAt || Math.abs(Date.now() - sentAt) > MAX_AGE_MS) return false;
  const matches = () =>
    apiKey !== null &&
    crypto.verify(null, Buffer.from(`${timestamp}\n${body}`), apiKey, Buffer.from(signature, 'base64'));
  if (matches()) return true;
  // The API's key changes when its secret does.
  await refreshApiKey();
  return matches();
}

const settings = () => {
  const user = (process.env.SMTP_USER || '').trim();
  // Google shows app passwords with spaces between the letters.
  const pass = (process.env.SMTP_PASS || '').replace(/\s/g, '');
  return user && pass ? { user, pass } : null;
};

const isText = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= max;

export function GET() {
  return Response.json({ ready: settings() !== null });
}

export async function POST(req: Request) {
  const body = await req.text();
  if (body.length > MAX_BODY) return Response.json({ error: 'Too large' }, { status: 413 });

  let allowed: boolean;
  try {
    allowed = await isFromApi(
      req.headers.get('x-mail-timestamp') || '',
      req.headers.get('x-mail-signature') || '',
      body,
    );
  } catch (err) {
    console.error('mail: could not read the API key:', (err as Error).message);
    return Response.json({ error: 'Try again' }, { status: 503 });
  }
  if (!allowed) return Response.json({ error: 'Not allowed' }, { status: 401 });

  const { to, subject, text } = JSON.parse(body);
  // One plain address and plain text only.
  if (
    !isText(to, 254) ||
    !/^[^\s,;<>"]+@[^\s,;<>"]+$/.test(to) ||
    !isText(subject, 200) ||
    !isText(text, 10_000)
  ) {
    return Response.json({ error: 'Invalid message' }, { status: 400 });
  }
  const auth = settings();
  if (!auth) return Response.json({ error: 'Email is not set up' }, { status: 503 });

  const port = Number(process.env.SMTP_PORT || 465);
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port,
    secure: port === 465,
    requireTLS: port !== 465,
    auth,
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 15000,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
  try {
    await transport.sendMail({ from: { name: SITE_NAME, address: auth.user }, to, subject, text });
    return Response.json({ ok: true });
  } catch (err) {
    const { code, responseCode } = err as { code?: string; responseCode?: number };
    console.error('mail: SMTP failed:', code, responseCode);
    return Response.json({ error: 'Could not send' }, { status: 502 });
  } finally {
    transport.close();
  }
}
