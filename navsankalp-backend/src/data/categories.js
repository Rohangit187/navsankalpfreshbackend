// Complete Indian business category tree
// Used by: listing form, search filters, home page grid, category pages

const CATEGORIES = [
  {
    slug: 'food-dining',
    label: 'Food & Dining',
    emoji: '🍽️',
    color: 'from-orange-400 to-red-400',
    subcategories: ['Restaurant', 'Multi-Cuisine', 'Cafe', 'Dhaba', 'Fast Food', 'Biryani House', 'Pizza Place', 'Chinese Restaurant', 'South Indian', 'North Indian', 'Mughlai', 'Continental', 'Buffet', 'Cloud Kitchen', 'Restro-Bar', 'Bar & Lounge', 'Pub', 'Night Club', 'Bakery', 'Sweet Shop', 'Juice Bar', 'Ice Cream', 'Chaat & Pani Puri', 'Sandwich Shop', 'Tiffin Service', 'Catering', 'Food Court', 'Lassi Shop'],
  },
  {
    slug: 'health-medical',
    label: 'Health & Medical',
    emoji: '🏥',
    color: 'from-blue-400 to-cyan-400',
    subcategories: ['General Physician', 'Dentist', 'Dermatologist', 'Gynaecologist', 'Paediatrician', 'Orthopaedic', 'Eye Specialist', 'ENT Specialist', 'Cardiologist', 'Neurologist', 'Urologist', 'Psychiatrist', 'Pathology Lab', 'Diagnostic Centre', 'Pharmacy', 'Hospital', 'Clinic', 'Physiotherapist', 'Homeopathy', 'Ayurveda', 'Naturopathy', 'Blood Bank', 'Ambulance'],
  },
  {
    slug: 'beauty-wellness',
    label: 'Beauty & Grooming',
    emoji: '💆',
    color: 'from-pink-400 to-rose-400',
    subcategories: ["Ladies Salon", "Men's Salon", "Unisex Salon", "Barber Shop", "Beauty Parlour", "Hair Studio", "Hair Extensions", "Nail Studio", "Eyelash Studio", "Threading & Waxing", "Facial & Skin Care", "Pedicure & Manicure", "Spa", "Massage Centre", "Body Piercing", "Tattoo Studio", "Bridal Makeup", "Makeup Artist"],
  },
  {
    slug: 'wellness-fitness',
    label: 'Wellness & Fitness',
    emoji: '🏋️',
    color: 'from-green-400 to-teal-400',
    subcategories: ['Gym', 'Yoga Studio', 'Yoga Class', 'Dance Studio', 'Dance Class', 'Zumba Class', 'Pilates Studio', 'CrossFit', 'Martial Arts', 'Kickboxing', 'Swimming Pool', 'Aerobics', 'Personal Trainer', 'Meditation Centre', 'Nutritionist', 'Dietitian', 'Weight Loss Clinic', 'Ayurveda Centre', 'Naturopathy Centre', 'Physiotherapy'],
  },
  {
    slug: 'home-services',
    label: 'Home Services',
    emoji: '🏠',
    color: 'from-green-400 to-emerald-400',
    subcategories: ['Plumber', 'Electrician', 'Carpenter', 'Painter', 'AC Repair', 'Appliance Repair', 'Pest Control', 'Housekeeping', 'Deep Cleaning', 'Water Purifier', 'CCTV Installation', 'Modular Kitchen', 'Glass & Aluminium', 'Sofa / Carpet Cleaning', 'Geyser Repair'],
  },
  {
    slug: 'education',
    label: 'Education',
    emoji: '📚',
    color: 'from-purple-400 to-violet-400',
    subcategories: ['Tutor', 'Coaching Centre', 'School', 'College', 'Play School', 'Music Classes', 'Dance Classes', 'Art Classes', 'Spoken English', 'Computer Classes', 'IIT/JEE Coaching', 'NEET Coaching', 'CA Coaching', 'UPSC Coaching', 'Language Classes', 'Skill Development'],
  },
  {
    slug: 'travel-transport',
    label: 'Travel & Transport',
    emoji: '🚗',
    color: 'from-yellow-400 to-amber-400',
    subcategories: ['Taxi', 'Auto', 'Car Rental', 'Bus Service', 'Travel Agent', 'Tour Operator', 'Cab Booking', 'Packers Movers', 'Courier', 'Logistics', 'Tempo / Truck', 'E-Rickshaw'],
  },
  {
    slug: 'hotels-stays',
    label: 'Hotels & Stays',
    emoji: '🏨',
    color: 'from-indigo-400 to-blue-400',
    subcategories: ['Hotel', 'Guest House', 'Hostel', 'Service Apartment', 'Resort', 'OYO Type', 'PG Accommodation', 'Homestay', 'Boutique Hotel', 'Dharamshala'],
  },
  {
    slug: 'finance-legal',
    label: 'Finance & Legal',
    emoji: '⚖️',
    color: 'from-gray-400 to-slate-400',
    subcategories: ['CA / Accountant', 'Lawyer', 'Tax Consultant', 'Insurance Agent', 'Loan Agent', 'Investment Advisor', 'Company Registration', 'GST Consultant', 'Property Lawyer', 'Notary', 'Income Tax Filing'],
  },
  {
    slug: 'real-estate',
    label: 'Real Estate',
    emoji: '🏗️',
    color: 'from-stone-400 to-amber-400',
    subcategories: ['Property Dealer', 'Flat / Apartment', 'Villa / Bungalow', 'Plot / Land', 'Commercial Property', 'Office Space', 'Shop for Rent/Sale', 'Co-working Space', 'Warehouse / Godown', 'Builder', 'Architect', 'Interior Designer', 'Rental Agent', 'PG / Hostel', 'Home Loan Advisor', 'RERA Consultant', 'Property Management', 'Vastu Consultant', 'Property Valuation', 'Land Survey'],
  },
  {
    slug: 'events-media',
    label: 'Events & Media',
    emoji: '🎉',
    color: 'from-fuchsia-400 to-pink-400',
    subcategories: ['Photographer', 'Videographer', 'Event Planner', 'Wedding Planner', 'DJ', 'Tent House', 'Flower Decoration', 'Mehendi Artist', 'Band & Baaja', 'Catering for Events', 'Sound System', 'Stage & Lighting', 'Birthday Planner'],
  },
  {
    slug: 'shopping-retail',
    label: 'Shopping & Retail',
    emoji: '🛍️',
    color: 'from-teal-400 to-cyan-400',
    subcategories: ['Clothing Store', 'Electronics Shop', 'Mobile Shop', 'Furniture Store', 'Jewellery Shop', 'Book Store', 'Supermarket', 'Medical Store', 'Hardware Store', 'Gift Shop', 'Optical Shop', 'Footwear Shop', 'Sports Shop', 'Baby Shop'],
  },
  {
    slug: 'auto-vehicles',
    label: 'Auto & Vehicles',
    emoji: '🔧',
    color: 'from-zinc-400 to-gray-400',
    subcategories: ['Car Service', 'Bike Service', 'Tyre Shop', 'Car Wash', 'Denting Painting', 'Car Accessories', 'Driving School', 'EV Charging', 'Second Hand Cars', 'Spare Parts', 'Puncture Shop', 'Bike Accessories'],
  },
  {
    slug: 'it-tech',
    label: 'IT & Technology',
    emoji: '💻',
    color: 'from-blue-500 to-indigo-400',
    subcategories: ['Web Developer', 'App Developer', 'Computer Repair', 'Laptop Repair', 'CCTV', 'Networking', 'Software Company', 'Digital Marketing', 'SEO Services', 'Graphic Designer', 'UI/UX Designer', 'Data Entry'],
  },
  {
    slug: 'pets',
    label: 'Pets',
    emoji: '🐾',
    color: 'from-amber-400 to-orange-400',
    subcategories: ['Veterinary', 'Pet Shop', 'Dog Grooming', 'Pet Boarding', 'Dog Training', 'Aquarium Shop', 'Pet Food Store'],
  },
  {
    slug: 'other-services',
    label: 'Other Services',
    emoji: '✂️',
    color: 'from-gray-400 to-gray-500',
    subcategories: ['Tailor', 'Laundry', 'Dry Cleaning', 'Printing', 'Xerox', 'Astrologer', 'Pandit', 'Security Services', 'Manpower Agency', 'Staffing', 'Cobbler / Shoe Repair', 'Watch Repair'],
  },
]

// Flat list of all category slugs (for validation)
const ALL_CATEGORY_SLUGS = CATEGORIES.map((c) => c.slug)

// Flat list of all subcategory names (for validation)
const ALL_SUBCATEGORIES = CATEGORIES.flatMap((c) => c.subcategories)

module.exports = { CATEGORIES, ALL_CATEGORY_SLUGS, ALL_SUBCATEGORIES }
