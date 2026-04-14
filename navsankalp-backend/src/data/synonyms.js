/**
 * synonyms.js
 * Maps common search words → category slug or subcategory keywords.
 * When user types a synonym, we boost/filter results for that category.
 */

const SYNONYMS = {
  // Food
  meal:        'food-dining',
  meals:       'food-dining',
  food:        'food-dining',
  eat:         'food-dining',
  eating:      'food-dining',
  lunch:       'food-dining',
  dinner:      'food-dining',
  breakfast:   'food-dining',
  snack:       'food-dining',
  snacks:      'food-dining',
  restaurant:  'food-dining',
  cafe:        'food-dining',
  coffee:      'food-dining',
  pizza:       'food-dining',
  burger:      'food-dining',
  biryani:     'food-dining',
  chinese:     'food-dining',
  dhabha:      'food-dining',
  dhaba:       'food-dining',
  tiffin:      'food-dining',
  catering:    'food-dining',
  sweets:      'food-dining',
  bakery:      'food-dining',
  juice:       'food-dining',
  icecream:    'food-dining',
  'ice cream': 'food-dining',
  lassi:       'food-dining',
  chaat:       'food-dining',

  // Health
  doctor:      'health-medical',
  doctors:     'health-medical',
  medical:     'health-medical',
  hospital:    'health-medical',
  clinic:      'health-medical',
  dentist:     'health-medical',
  physician:   'health-medical',
  pharmacy:    'health-medical',
  medicine:    'health-medical',
  lab:         'health-medical',
  pathology:   'health-medical',
  xray:        'health-medical',
  'x-ray':     'health-medical',
  physiotherapy: 'health-medical',
  eye:         'health-medical',
  skin:        'health-medical',
  heart:       'health-medical',
  bone:        'health-medical',

  // Beauty
  salon:       'beauty-wellness',
  saloon:      'beauty-wellness',
  parlour:     'beauty-wellness',
  parlor:      'beauty-wellness',
  beauty:      'beauty-wellness',
  haircut:     'beauty-wellness',
  hair:        'beauty-wellness',
  makeup:      'beauty-wellness',
  spa:         'beauty-wellness',
  facial:      'beauty-wellness',
  waxing:      'beauty-wellness',
  nails:       'beauty-wellness',
  tattoo:      'beauty-wellness',
  bridal:      'beauty-wellness',

  // Fitness
  gym:         'wellness-fitness',
  yoga:        'wellness-fitness',
  fitness:     'wellness-fitness',
  workout:     'wellness-fitness',
  exercise:    'wellness-fitness',
  dance:       'wellness-fitness',
  swimming:    'wellness-fitness',
  zumba:       'wellness-fitness',
  pilates:     'wellness-fitness',
  meditation:  'wellness-fitness',
  trainer:     'wellness-fitness',
  dietitian:   'wellness-fitness',
  nutrition:   'wellness-fitness',

  // Home Services
  plumber:     'home-services',
  plumbing:    'home-services',
  electrician: 'home-services',
  electric:    'home-services',
  carpenter:   'home-services',
  painter:     'home-services',
  painting:    'home-services',
  cleaning:    'home-services',
  housekeeping:'home-services',
  pest:        'home-services',
  ac:          'home-services',
  repair:      'home-services',
  cctv:        'home-services',
  appliance:   'home-services',

  // Education
  school:      'education',
  tutor:       'education',
  tutoring:    'education',
  coaching:    'education',
  class:       'education',
  classes:     'education',
  college:     'education',
  institute:   'education',
  academy:     'education',
  course:      'education',
  courses:     'education',
  training:    'education',
  computer:    'education',

  // Travel
  taxi:        'travel-transport',
  cab:         'travel-transport',
  auto:        'travel-transport',
  travel:      'travel-transport',
  tour:        'travel-transport',
  hotel:       'travel-transport',
  transport:   'travel-transport',
  bus:         'travel-transport',
  car:         'travel-transport',
  rental:      'travel-transport',

  // Finance
  bank:        'finance-legal',
  loan:        'finance-legal',
  insurance:   'finance-legal',
  ca:          'finance-legal',
  accountant:  'finance-legal',
  tax:         'finance-legal',
  lawyer:      'finance-legal',
  advocate:    'finance-legal',
  legal:       'finance-legal',
  atm:         'finance-legal',

  // Shopping
  shop:        'shopping',
  store:       'shopping',
  clothes:     'shopping',
  clothing:    'shopping',
  fashion:     'shopping',
  jewellery:   'shopping',
  jewelry:     'shopping',
  grocery:     'shopping',
  electronics: 'shopping',
  mobile:      'shopping',
  furniture:   'shopping',
  shoes:       'shopping',
  bags:        'shopping',
}

/**
 * Given a query string, return the category slug if a synonym matches.
 *
 * Rules:
 * - Single word: check exact match (e.g. "meal" → food-dining)
 * - Multi-word: ONLY match if the FULL phrase is a synonym (e.g. "ice cream")
 *   Never split multi-word queries — "sharma dhaba" should find the business,
 *   not get hijacked by the word "dhaba" matching food-dining.
 */
function getSynonymCategory(q) {
  if (!q) return null
  const lower = q.trim().toLowerCase()

  // Always check full phrase first (handles "ice cream" etc.)
  if (SYNONYMS[lower]) return SYNONYMS[lower]

  // Only check individual words if it's a single-word query
  const words = lower.split(/\s+/)
  if (words.length === 1 && SYNONYMS[words[0]]) return SYNONYMS[words[0]]

  return null
}

module.exports = { SYNONYMS, getSynonymCategory }
