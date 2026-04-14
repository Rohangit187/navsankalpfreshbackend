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
      title: `${l.name}${city} | Nav Sankalp`,
      description: l.description
        ? l.description.slice(0, 155)
        : `${l.name} — ${cat}${city}. Find contact, reviews, timings and book appointments on Nav Sankalp.`,
      openGraph: {
        title: `${l.name} | Nav Sankalp`,
        description: l.description?.slice(0, 155) || `${cat}${city}`,
        images: l.photos?.[0]?.url ? [{ url: l.photos[0].url }] : [],
      },
    }
  } catch {
    return {
      title: 'Business Listing | Nav Sankalp',
      description: 'Find local businesses, read reviews, and book appointments on Nav Sankalp.',
    }
  }
}

export default function ListingLayout({ children }) {
  return children
}
