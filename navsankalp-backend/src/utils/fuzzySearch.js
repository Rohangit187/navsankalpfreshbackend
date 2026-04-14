/**
 * fuzzySearch.js
 * In-memory fuzzy search using Fuse.js.
 * Caches business names from MongoDB every 5 minutes.
 * Used as fallback when exact/regex search returns few results.
 */

const Fuse = require('fuse.js')
const { CATEGORIES } = require('../data/categories')

// ── In-memory cache ───────────────────────────────────────
let _cache = []          // [{ _id, name, category, subcategory, city }]
let _lastRefresh = 0
const REFRESH_MS = 5 * 60 * 1000  // 5 minutes

let _fuse = null

// ── Build/refresh cache ───────────────────────────────────
async function refreshCache() {
  const Listing = require('../models/Listing')
  const docs = await Listing.find(
    { isActive: true, isApproved: true, isHidden: false, isDeleted: false },
    { _id: 1, name: 1, category: 1, subcategory: 1, tags: 1, 'address.city': 1, slug: 1 }
  ).lean().limit(2000)

  _cache = docs.map(d => ({
    _id:        d._id,
    slug:       d.slug,
    name:       d.name,
    category:   d.category,
    subcategory: d.subcategory || '',
    tags:       (d.tags || []).join(' '),
    city:       d.address?.city || '',
    // Combined search text boosts category-type queries like "men saloon"
    combined:   [d.name, d.subcategory, (d.tags || []).join(' ')].filter(Boolean).join(' '),
  }))

  _fuse = new Fuse(_cache, {
    keys: [
      { name: 'name',        weight: 0.55 },
      { name: 'subcategory', weight: 0.30 },
      { name: 'combined',    weight: 0.10 },
      { name: 'tags',        weight: 0.05 },
    ],
    threshold:         0.45,  // slightly more lenient — handles "saloon"→"salon", "docter"→"doctor"
    distance:          150,
    minMatchCharLength: 2,
    includeScore:      true,
    useExtendedSearch: false,
  })

  _lastRefresh = Date.now()
}

async function ensureCache() {
  if (_fuse && Date.now() - _lastRefresh < REFRESH_MS) {
    // Also check if another process invalidated the cache via Redis
    try {
      const { redisClient } = require('../config/redis')
      const ts = await redisClient.get('fuzzy:invalidated_at')
      if (ts && Number(ts) > _lastRefresh) {
        await refreshCache(); return
      }
    } catch (_) {}
    return
  }
  await refreshCache()
}

// ── Category fuzzy index (rebuilt from active categories) ─
// Populated lazily on first fuzzySearchCategories() call
let _catItems = []
let _catFuse = null

async function ensureCatFuse() {
  if (_catFuse) return
  const { getActiveCategories } = require('./activeCategories')
  const activeCats = await getActiveCategories()
  _catItems = activeCats.flatMap(c => [
    { slug: c.slug, label: c.label, emoji: c.emoji, searchText: c.label },
    ...c.subcategories.map(s => ({
      slug: c.slug, label: c.label, emoji: c.emoji, searchText: s,
    })),
  ])
  _catFuse = new Fuse(_catItems, {
    keys: [{ name: 'searchText', weight: 1 }],
    threshold: 0.45,
    minMatchCharLength: 2,
    includeScore: true,
  })
}

// ── Public API ────────────────────────────────────────────

/**
 * Fuzzy-search businesses by name/subcategory/tags.
 * Returns up to `limit` results sorted by score.
 */
async function fuzzySearchBusinesses(q, limit = 6) {
  await ensureCache()
  const results = _fuse.search(q, { limit })
  return results.map(r => r.item)
}

/**
 * Fuzzy-search categories by label or subcategory name.
 * Only searches admin-active categories.
 * Returns up to `limit` unique categories.
 */
async function fuzzySearchCategories(q, limit = 3) {
  await ensureCatFuse()
  const results = _catFuse.search(q, { limit: limit * 3 })
  const seen = new Set()
  const unique = []
  for (const r of results) {
    if (!seen.has(r.item.slug)) {
      seen.add(r.item.slug)
      unique.push(r.item)
    }
    if (unique.length >= limit) break
  }
  return unique
}

/**
 * Given a query that returned 0 results, try to find the closest
 * matching business name — useful for "did you mean?" correction.
 */
async function didYouMean(q) {
  await ensureCache()
  const results = _fuse.search(q, { limit: 1 })
  // Strict threshold: only suggest when very confident (avoids "gym" → "Gym & Spa" style noise)
  if (!results.length || results[0].score > 0.35) return null
  // Don't suggest if it's basically the same word (typo-free match)
  const suggestion = results[0].item.name
  if (suggestion.toLowerCase().startsWith(q.toLowerCase())) return null
  return suggestion
}

/**
 * Force refresh the business cache (call after a listing is created/updated).
 * Also writes a Redis timestamp so other processes know to refresh.
 */
async function invalidateFuzzyCache() {
  _lastRefresh = 0
  try {
    const { redisClient } = require('../config/redis')
    await redisClient.set('fuzzy:invalidated_at', String(Date.now()))
  } catch (_) {}
}

/**
 * Force rebuild the category fuse index (call after admin changes category settings).
 */
function invalidateCatFuseCache() {
  _catFuse = null
}

module.exports = { fuzzySearchBusinesses, fuzzySearchCategories, didYouMean, invalidateFuzzyCache, invalidateCatFuseCache }
