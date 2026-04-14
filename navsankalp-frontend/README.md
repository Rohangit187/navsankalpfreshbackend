# Nav Sankalp — Frontend v2

JustDial-style local business directory built with Next.js 14 App Router.
Design: Navy `#1B3A6B` + Orange `#E8763A` — your exact brand colors.

---

## Quick Setup (5 minutes)

```bash
# 1. Install dependencies
cd navsankalp-frontend
npm install

# 2. Create env file
cp .env.local.example .env.local
# Fill in your Firebase + API keys (see below)

# 3. Start development
npm run dev
# Opens at http://localhost:3000
```

---

## Environment Variables

Create `.env.local` with these values:

```env
# Backend API (run justdial-backend-v2 first)
NEXT_PUBLIC_API_URL=http://localhost:5000/api

# Firebase — get from Firebase Console → Project Settings → Web App
NEXT_PUBLIC_FIREBASE_API_KEY=your_api_key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your-project-id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=123456789
NEXT_PUBLIC_FIREBASE_APP_ID=1:123456789:web:abcdef
```

---

## Pages

| Route | Description | Auth |
|-------|-------------|------|
| `/` | Home — hero, categories, nearby, CTA | None |
| `/search` | Search results + map panel + filters | None |
| `/listing/[id]` | Business detail + reviews + booking | None |
| `/category/[slug]` | Category page with subcategory pills | None |
| `/nearby` | GPS-based nearby businesses | None |
| `/login` | Phone OTP + Google login (Firebase) | None |
| `/register` | Free listing registration form | Any |
| `/my-bookings` | User's booking history | Logged in |
| `/owner/dashboard` | Leads + bookings + analytics | Owner/Admin |
| `/owner/listings/new` | Create new listing | Owner/Admin |
| `/admin` | Admin panel — approve, hide, delete | Admin only |

---

## Key Features

### For Users (Searchers)
- Search by name, city, category
- Browse 15 categories with subcategory filters
- GPS-based nearby search with radius slider
- Business detail with photos, hours, reviews
- One-tap Call, WhatsApp, Book, Get Quote
- Star rating + review system
- My Bookings — view and cancel bookings

### For Business Owners
- Free listing registration (2-step form)
- Owner Dashboard with 4 tabs:
  - **Leads** — all enquiries with type badges
  - **Bookings** — accept/reject with WhatsApp notification
  - **My Listings** — edit, view, toggle booking
  - **Analytics** — views, calls, WA clicks, bookings
- Add listing with hours, photos, booking toggle

### For Admin
- Pending approval table with search by name
- Approve → owner gets WhatsApp notification
- Reject with reason
- Hide listing (soft hide — not shown to public)
- Hide / delete reviews

---

## Role-Based Access

```
searcher → browse, search, book, review
owner    → above + dashboard, leads, bookings, listings
admin    → above + admin panel, approve/reject/hide all
```

After Firebase login:
- First-time users are auto-created as `searcher`
- Click "Free Listing" → upgrades to `owner`
- Admin role must be set manually in DB

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 14 App Router |
| Auth | Firebase (Phone OTP + Google) |
| API | Axios with auto-token interceptor |
| Styling | CSS Modules (no Tailwind) |
| Toasts | react-hot-toast |
| Icons | react-icons |
| Font | Plus Jakarta Sans |

---

## Backend

Run the backend first:
```bash
cd justdial-backend-v2
npm install
cp .env.example .env  # fill keys
npm run dev           # API on :5000
node src/worker.js    # notifications (separate terminal)
```

---

## Folder Structure

```
src/
├── app/                    # Next.js pages (App Router)
│   ├── page.jsx            # Home
│   ├── search/             # Search results
│   ├── listing/[id]/       # Business detail
│   ├── category/[slug]/    # Category page
│   ├── nearby/             # GPS nearby
│   ├── login/              # Login (Firebase)
│   ├── register/           # Free listing
│   ├── my-bookings/        # User bookings
│   ├── owner/dashboard/    # Owner panel
│   ├── owner/listings/new/ # Add listing
│   └── admin/              # Admin panel
├── components/
│   ├── layout/             # Navbar, CategoryStrip, MobileNav
│   ├── listing/            # BusinessCard
│   └── booking/            # BookingModal
├── context/
│   └── AuthContext.jsx     # Firebase auth + role state
├── lib/
│   ├── api.js              # Axios client with auto-token
│   └── firebase.js         # Firebase init
└── styles/
    └── globals.css         # Brand tokens + utilities
```

---

## Brand Colors

```css
--navy:   #1B3A6B  /* Primary — trust, structure */
--orange: #E8763A  /* Action — CTA, accents */
--green:  #16a34a  /* Success — ratings, open */
--wa:     #25D366  /* WhatsApp green */
```

---

## Demo Access (Dev Mode)

The app has dummy data fallback — if the backend is not running,
all pages still display with realistic fake data so you can review
the UI immediately.

To access owner dashboard: click Login → it redirects to dashboard (dev mode)
To access admin panel: navigate to `/admin` directly
