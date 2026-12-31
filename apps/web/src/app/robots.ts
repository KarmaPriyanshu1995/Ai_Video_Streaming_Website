import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/site';

// /auth and /creator say "noindex" on the page itself, which only works if they may be read.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: '/api/' },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
