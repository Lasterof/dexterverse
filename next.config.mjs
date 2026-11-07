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
      { source: '/', has: [{ type: 'query', key: 'series', value: 'new-blood' }], destination: '/new-blood', permanent: true },
      { source: '/', has: [{ type: 'query', key: 'series', value: 'original-sin' }], destination: '/original-sin', permanent: true },
      { source: '/', has: [{ type: 'query', key: 'series', value: 'resurrection' }], destination: '/resurrection', permanent: true },
    ];
  },
  async headers() {
    return [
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
