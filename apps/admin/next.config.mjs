/** @type {import('next').NextConfig} */
const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001';

const nextConfig = {
  poweredByHeader: false,
  // Signed-in calls use this site's own address, so the browser treats the session
  // cookie as first-party and scripts never see the token.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${API_BASE}/api/:path*` }];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          // Lets the release check see which version is live.
          { key: 'X-App-Version', value: process.env.VERCEL_GIT_COMMIT_SHA || 'dev' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
