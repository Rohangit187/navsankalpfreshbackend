# Navsankalp — Claude Context

JustDial-style business directory, Jaipur. Mono-repo.

## Rules for Claude
- NEVER re-read files already summarised here — trust this file
- Use Grep+offset reads, never read whole files unless editing
- No agents for simple searches — Grep/Glob directly
- Responses: terse. No summaries after edits. State result only.
- Soft-delete queries: always `{ isDeleted: { $ne: true } }` never `=== false`
- After `await login()` in mobile screens always `return` immediately (unmount safe)
- Payment checksum mismatch → `return res.status(200).send("ok")` without processing

## Structure
```
d:\nav2\
├── navsankalp-backend/     Node/Express/MongoDB API  (port 5000)
├── navsankalp-frontend/    Next.js 14 App Router     (port 3000)
└── navsankalp-mobileapp/   Expo SDK 54 / RN 0.81.5
```

## Run Commands
```bash
cd navsankalp-backend  && npm run dev
cd navsankalp-frontend && npm run dev
cd navsankalp-mobileapp && npx expo start   # then press 'a'
node navsankalp-backend/test-email.js       # test email, delete after
```

## Backend
- Auth: own JWT `ns_token` + Firebase Admin (Google)
- Email: Brevo SMTP (`smtp-relay.brevo.com:587`) via Nodemailer
- Payment: Razorpay v2 (active) · PhonePe v1 (legacy)
- Upload: Google Cloud Storage via multer
- Queue: BullMQ + Redis

### Key files
| File | Purpose |
|------|---------|
| `src/server.js` | Express entry, all routes |
| `src/models/User.js` | role, pushToken, isDeleted, savedListings |
| `src/models/Listing.js` | isApproved, isEdited, offer, closedDates, hours |
| `src/controllers/auth.controller.js` | OTP, login, soft-delete. Queries use `$ne:true` |
| `src/controllers/listing.controller.js` | CRUD + auto-upgrade searcher→owner on create |
| `src/controllers/booking.controller.js` | Booking + Expo push on status change |
| `src/controllers/payment.v2.controller.js` | Razorpay (active) |
| `src/controllers/payment.controller.js` | PhonePe (legacy) |
| `src/config/email.js` | All mail senders — `mail.welcome()`, `mail.otpEmail()` etc |
| `src/config/mailer.js` | Nodemailer transport from SMTP_* env vars |
| `src/middleware/verifyToken.js` | JWT guard |
| `src/middleware/verifyRole.js` | Role guard |

### API routes (all `/api/...`)
```
POST /auth/send-otp · /auth/verify-otp · /auth/login-email · /auth/register-email
GET  /auth/me          PUT /auth/me (name/phone/pushToken)    DELETE /auth/me (soft-delete)
GET  /listings/search · /listings/nearby · /listings/featured · /listings/:id
POST /listings         (any authed user — auto-upgrades searcher→owner)
PUT  /listings/:id     (verifyToken only, controller checks ownership)
GET  /listings/owner/my
POST /listings/:id/leads · GET /owner/leads · PUT /owner/leads/:id
GET  /user/bookings · POST /listings/:id/bookings · PUT /owner/bookings/:id · DELETE /user/bookings/:id
GET/POST /listings/:id/reviews
GET /plans · POST /payments/initiate · POST /payments/callback · GET /payments/status/:txnId
```

## Frontend (Next.js)
- JWT in `localStorage` key `ns_token`
- API client: `src/lib/api.js` (axios, attaches token, fires `auth:expired` on 401)
- Auth: `src/context/AuthContext.jsx` — exports `user, token, saveToken, isOwner, isAdmin, savedIds, toggleSave`

### Key pages
| File | Purpose |
|------|---------|
| `src/app/list-your-business/page.jsx` | 3-step flow. Reads `?ns_token=` on mount → `saveToken()` auto-login |
| `src/app/admin/page.jsx` | Approve listings, manage users, coupons |
| `src/app/search/page.jsx` | Search results |
| `src/app/payment-status/page.jsx` | Polls payment status |

## Mobile (Expo)
- JWT in `expo-secure-store` key `ns_token`
- API: `src/lib/api.js` → `https://navsankalp.com/api` (hardcoded)
- Auth: `src/context/AuthContext.js` — exports `user, token, login, logout, refreshUser, isOwner, isAdmin`
- Push: `src/lib/pushNotifications.js` — registers Expo token, saves via `PUT /auth/me`

### Navigation (`src/navigation/index.js`)
Stack + Bottom Tabs. Business tab: only renders when `isOwner || isAdmin`.
After searcher creates listing → `refreshUser()` → Business tab appears instantly.

### Screens
| Screen | Notes |
|--------|-------|
| `HomeScreen` | Category tabs, offers, featured. Some "See All" pass `{}` instead of category — known bug |
| `SearchScreen` | Filters, sort, Near Me, city search |
| `NearbyScreen` | Map + nearby listings |
| `ListingDetailScreen` | Full detail, book, write review, share |
| `BookingScreen` | Form → on success `navigation.replace('BookingSuccess', {...})` |
| `BookingSuccessScreen` | Spring animation + StoreReview prompt |
| `MyBookingsScreen` | Bookings + saved listings tab. Supports `{ tab:'saved' }` param |
| `OwnerDashboardScreen` | Leads, bookings, listings, analytics. Photo/offer/closedDates modals |
| `ListingFormScreen` | Create/edit listing, ImagePicker, hours, plan select. On create: `refreshUser()` then navigate Business tab |
| `ProfileScreen` | View-only profile, menu, logout, delete account. Owners see Business Dashboard + Add Listing. Searchers see List Your Business → opens web with `?ns_token=JWT` |
| `LoginScreen` | OTP + email/password. After `await login()` always `return` |
| `PolicyScreen` | T&C + Privacy — accessible pre-login |

### Components
| Component | Notes |
|-----------|-------|
| `BusinessCard` | Vertical (Search/Nearby): flex action row — Call+WA flex:1, View compact, Book full-width below. Horizontal (Home): 172px wide |
| `SkeletonCard` | Loading placeholder |

### Theme (`src/theme.js`)
`COLORS.navy=#1B3A6B`, `COLORS.orange=#E8763A`, `RADIUS.*`, `SHADOW`, `SHADOW_MD`

## Auth Flows
**Roles:** `searcher → owner → admin`

**Mobile:** SecureStore `ns_token` → api.js interceptor → 401 calls `logout()`

**Web:** `localStorage` `ns_token` → axios header → 401 fires `auth:expired` event

**Mobile→Web handoff:** ProfileScreen opens `https://navsankalp.com/list-your-business?ns_token=JWT`. Web reads param, calls `GET /auth/me`, then `saveToken()`, cleans URL.

## Listing Status (OwnerDashboard)
```js
!isApproved && rejectionReason  → Rejected
!isApproved                     → Pending Review
isApproved && isEdited          → Live · Edit Pending
isApproved                      → Live
```

## Pending
- Edit profile screen (mobile) — `PUT /auth/me` ready, no UI
- Home category tiles — some pass `{}` instead of `{ category: cat.slug }`
- SMS/WhatsApp — `config/notify.js` all no-ops, email only works
- Input sanitization — booking notes, leads, reviews not sanitized

## Brand
Navy `#1B3A6B` · Orange `#E8763A` · City: Jaipur · Package: `com.navsankalp.app` · Web: `navsankalp.com`
