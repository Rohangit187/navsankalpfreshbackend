# JustDial Backend v2 — Full API Reference

Base URL: `http://localhost:5000/api`
Auth header: `Authorization: Bearer <firebase_id_token>`

---

## Auth
| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| GET | `/auth/me` | Any | Get current user + role |
| PUT | `/auth/me` | Any | Update name / email |
| POST | `/auth/register-owner` | Any | Upgrade to owner role |

---

## Categories
| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| GET | `/categories` | None | All 15 categories + subcategories |
| GET | `/categories/:slug` | None | Single category detail |

---

## Listings (Public)
| Method | Route | Query params | Description |
|--------|-------|-------------|-------------|
| GET | `/listings/search` | q, city, lat, lng, category, subcategory, sort, page, limit | Search + geo search |
| GET | `/listings/nearby` | lat, lng, radius, category, limit | Within radius (meters) |
| GET | `/listings/:id` | — | Full listing detail |
| GET | `/listings/slug/:slug` | — | Get by URL slug |
| POST | `/listings/:id/track` | body: {event} | Track call/whatsapp/share |
| POST | `/listings/:id/save` | — | Save/unsave (auth required) |

---

## Listings (Owner)
| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| GET | `/listings/owner/my` | owner/admin | My listings |
| GET | `/listings/owner/listings/:id/stats` | owner/admin | View/lead/booking stats |
| POST | `/listings` | owner/admin | Create listing (multipart) |
| PUT | `/listings/:id` | owner/admin | Update listing |
| DELETE | `/listings/:id/photo` | owner/admin | Delete a photo |
| DELETE | `/listings/:id` | owner/admin | Soft delete listing |

---

## Reviews
| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| GET | `/listings/:id/reviews` | None | Get reviews |
| POST | `/listings/:id/reviews` | Any | Post review (multipart) |
| PUT | `/reviews/:id/reply` | owner/admin | Reply to review |
| POST | `/reviews/:id/report` | Any | Report a review |
| DELETE | `/reviews/:id` | Any (own) | Delete own review |

---

## Leads
| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| POST | `/listings/:id/leads` | Any | Create lead |
| GET | `/owner/leads` | owner/admin | All leads for my listings |
| PUT | `/owner/leads/:id` | owner/admin | Update lead status |
| GET | `/owner/analytics` | owner/admin | Full analytics dashboard |

Lead types: `call` `quote` `whatsapp` `save` `website` `share`

---

## Bookings
| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| POST | `/listings/:id/bookings` | Any | Create booking |
| GET | `/user/bookings` | Any | My bookings (as user) |
| DELETE | `/user/bookings/:id` | Any | Cancel my booking |
| GET | `/owner/bookings` | owner/admin | Bookings for my listings |
| PUT | `/owner/bookings/:id` | owner/admin | Accept or reject booking |

Booking status flow: `pending` → `confirmed` or `rejected` or `cancelled`

---

## Admin (all require role: admin)

### Listings
| Method | Route | Query | Description |
|--------|-------|-------|-------------|
| GET | `/admin/listings` | name, city, category, approved, hidden | Search any listing by name |
| GET | `/admin/listings/:id` | — | Full listing detail |
| PUT | `/admin/listings/:id/approve` | body: {approved, verified, reason} | Approve/reject + notify owner |
| PUT | `/admin/listings/:id/feature` | body: {featured} | Feature/unfeature |
| PUT | `/admin/listings/:id/hide` | body: {hide, reason} | Hide/unhide from public |
| PUT | `/admin/listings/:id/notes` | body: {notes} | Add internal admin notes |
| DELETE | `/admin/listings/:id` | — | Soft delete |

### Users
| Method | Route | Query | Description |
|--------|-------|-------|-------------|
| GET | `/admin/users` | role, name, phone | Search users |
| PUT | `/admin/users/:id` | body: {role, isActive} | Change role / suspend |
| DELETE | `/admin/users/:id` | — | Soft delete |

### Reviews
| Method | Route | Query | Description |
|--------|-------|-------|-------------|
| GET | `/admin/reviews` | reported, hidden, listingId | List reviews |
| PUT | `/admin/reviews/:id/hide` | body: {hide, reason} | Hide/unhide review |
| DELETE | `/admin/reviews/:id` | — | Soft delete review |

### Bookings
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/admin/bookings` | All bookings |
| DELETE | `/admin/bookings/:id` | Soft delete |

### Analytics
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/admin/analytics` | Platform-wide stats |

---

## Soft delete vs Hide

| Action | isHidden | isDeleted | Visible to public | Visible to admin |
|--------|----------|-----------|-------------------|------------------|
| Normal | false | false | Yes | Yes |
| Hidden | true | false | No | Yes (with filter) |
| Deleted | true | true | No | Only with ?deleted=true |

---

## New in v2
- Booking system (create, accept, reject, cancel)
- 15 categories + 100+ subcategories
- Admin: search listing by name
- Admin: hide/unhide listing (soft hide)
- Admin: hide/unhide review (soft hide)
- Admin: soft delete users, listings, reviews, bookings
- Admin: add internal notes to listing
- Admin: approve listing notifies owner via WhatsApp
- Owner: full stats per listing (views, leads, calls, whatsapp clicks, bookings)
- WhatsApp notifications for all booking events
- Event tracking (call, whatsapp, share clicks)
- Payment model kept (commented) for future Razorpay integration
