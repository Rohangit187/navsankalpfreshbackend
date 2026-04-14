const BASE = 'https://navsankalp.com'
const API  = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api'

// Static pages
const STATIC = [
  { url: BASE,                       priority: 1.0,  changeFrequency: 'daily'   },
  { url: `${BASE}/search`,           priority: 0.9,  changeFrequency: 'daily'   },
  { url: `${BASE}/nearby`,           priority: 0.7,  changeFrequency: 'weekly'  },
  { url: `${BASE}/about-us`,         priority: 0.5,  changeFrequency: 'monthly' },
  { url: `${BASE}/privacy-policy`,   priority: 0.3,  changeFrequency: 'monthly' },
  { url: `${BASE}/terms-and-conditions`, priority: 0.3, changeFrequency: 'monthly' },
]

// Category pages
const CATEGORY_SLUGS = [
  'food-dining', 'health-medical', 'beauty-wellness', 'wellness-fitness',
  'home-services', 'education', 'travel-transport', 'hotels-stays',
  'finance-legal', 'real-estate', 'events-media', 'shopping-retail',
  'auto-vehicles', 'it-tech', 'pets', 'other-services',
]

export default async function sitemap() {
  const entries = [...STATIC]

  // Category pages
  CATEGORY_SLUGS.forEach((slug) => {
    entries.push({ url: `${BASE}/category/${slug}`, priority: 0.8, changeFrequency: 'weekly' })
  })

  // Dynamic listing pages — fetch all active listing IDs
  try {
    const res  = await fetch(`${API}/listings/search?limit=500&sort=newest`, { next: { revalidate: 3600 } })
    const data = await res.json()
    const listings = data.listings || []
    listings.forEach((l) => {
      entries.push({
        url:             `${BASE}/listing/${l._id}`,
        lastModified:    l.updatedAt || l.createdAt,
        priority:        0.7,
        changeFrequency: 'weekly',
      })
    })
  } catch (_) {
    // Sitemap still works with just static entries on build error
  }

  return entries
}
