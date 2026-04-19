const BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api'

export async function generateMetadata({ params }) {
  try {
    const res = await fetch(`${BASE}/listings/${params.id}`, { next: { revalidate: 3600 } })
    if (!res.ok) throw new Error()
    const data = await res.json()
    const l = data.listing || data
    const city = l.address?.city ? ` in ${l.address.city}` : ''
    const cat  = l.subcategory || l.category?.replace(/-/g, ' ') || ''
    return {
      title: `${l.name}${city} | Navsankalp`,
      description: l.description
        ? l.description.slice(0, 155)
        : `${l.name} — ${cat}${city}. Find contact, reviews, timings and book appointments on Navsankalp.`,
      openGraph: {
        title: `${l.name} | Navsankalp`,
        description: l.description?.slice(0, 155) || `${cat}${city}`,
        images: l.photos?.[0]?.url ? [{ url: l.photos[0].url }] : [],
      },
    }
  } catch {
    return {
      title: 'Business Listing | Navsankalp',
      description: 'Find local businesses, read reviews, and book appointments on Navsankalp.',
    }
  }
}

export default function ListingLayout({ children }) {
  return children
}
