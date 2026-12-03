import type { NextConfig } from 'next';

// Next.js hydration injects inline scripts, so script-src needs 'unsafe-inline'; everything else is same-origin only.
const policy = [
  "default-src 'self'", "script-src 'self' 'unsafe-inline'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:",
  "font-src 'self'", "connect-src 'self'", "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'", "object-src 'none'"
].join('; ');
const config: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  async headers() {
    return process.env.NODE_ENV === 'production' ? [{ source: '/:path*', headers: [
      { key: 'Content-Security-Policy', value: policy },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' }
    ] }] : [];
  },
  async rewrites() {
    return process.env.API_ORIGIN ? [{ source: '/api/v1/:path*', destination: process.env.API_ORIGIN + '/api/v1/:path*' }] : [];
  }
};
export default config;
