export default function robots() {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin', '/owner', '/my-bookings', '/payment-status'],
      },
    ],
    sitemap: 'https://navsankalp.com/sitemap.xml',
  }
}
