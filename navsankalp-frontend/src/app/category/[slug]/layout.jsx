const CAT_LABELS = {
  'food-dining':        'Food & Dining',
  'health-medical':     'Health & Medical',
  'beauty-wellness':    'Beauty & Wellness',
  'beauty-grooming':    'Beauty & Grooming',
  'wellness-fitness':   'Wellness & Fitness',
  'home-services':      'Home Services',
  'education':          'Education',
  'travel-transport':   'Travel & Transport',
  'hotels-stays':       'Hotels & Stays',
  'finance-legal':      'Finance & Legal',
  'real-estate':        'Real Estate',
  'events-media':       'Events & Media',
  'shopping-retail':    'Shopping & Retail',
  'auto-vehicles':      'Auto & Vehicles',
  'it-tech':            'IT & Technology',
  'pets':               'Pets',
  'other-services':     'Other Services',
}

export async function generateMetadata({ params }) {
  const label = CAT_LABELS[params.slug] || params.slug?.replace(/-/g, ' ')
  return {
    title: `${label} | Local Businesses | Navsankalp`,
    description: `Find the best ${label} businesses near you. Read reviews, compare ratings, and book appointments on Navsankalp.`,
    openGraph: {
      title: `${label} | Navsankalp`,
      description: `Find top-rated ${label} businesses near you on Navsankalp.`,
    },
  }
}

export default function CategoryLayout({ children }) {
  return children
}
