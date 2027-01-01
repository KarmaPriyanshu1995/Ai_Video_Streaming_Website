/**
 * The brand name, in one place. To rename the site, set NEXT_PUBLIC_SITE_NAME on the
 * website's host and redeploy, or change the word here.
 */
export const SITE_NAME = process.env.NEXT_PUBLIC_SITE_NAME || 'StoryLoom';

export const SITE_DESCRIPTION =
  'Watch original AI videos and get the exact prompts that made them. Creators upload their videos and earn from every prompt they sell.';

/**
 * The address search engines and link previews are given. On Vercel it is the project's
 * production domain, so it follows a new custom domain after the next deploy. SITE_URL
 * overrides it. Only the server can read it.
 */
export function siteUrl(): string {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const url = process.env.SITE_URL || (host ? `https://${host}` : 'http://localhost:3000');
  return url.replace(/\/+$/, '');
}
