// Scripts only from this site (+ Cloudflare analytics); video/images/streams come
// from many CDNs, so those stay open to https. 'unsafe-inline' is needed for
// Next's inline bootstrap on static pages; 'unsafe-eval' only for dev reloads.
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''} https://static.cloudflareinsights.com`,
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: https:",
  "connect-src 'self' https:",
  "worker-src 'self' blob:",
  "frame-src 'self' https:", // Kodik redirects across its own mirror domains
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'"
].join('; ');

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false,
  devIndicators: false,
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'image.tmdb.org' },
      { protocol: 'https', hostname: 'wsrv.nl' },
      { protocol: 'https', hostname: 'images.unsplash.com' }
    ],
  },
  // Old "/?series=…" links -> clean, indexable URLs
  async redirects() {
    return [
      { source: '/dexter', destination: '/', permanent: true }, // the original series lives on "/"
      { source: '/', has: [{ type: 'query', key: 'series', value: 'new-blood' }], destination: '/new-blood', permanent: true },
      { source: '/', has: [{ type: 'query', key: 'series', value: 'original-sin' }], destination: '/original-sin', permanent: true },
      { source: '/', has: [{ type: 'query', key: 'series', value: 'resurrection' }], destination: '/resurrection', permanent: true },
    ];
  },
  async headers() {
    return [
      {
        // Not the sandboxed player page: it sets its own CSP (sandbox) and runs upstream scripts.
        source: '/((?!api/player/).*)',
        headers: [{ key: 'Content-Security-Policy', value: CSP }]
      },
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
          {
            key: 'Permissions-Policy',
            value: 'picture-in-picture=*, autoplay=*, encrypted-media=*, fullscreen=*'
          }
        ]
      }
    ];
  },
};

export default nextConfig;
