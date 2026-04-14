/**
 * activeCategories.js
 * Returns only the categories the admin has enabled (visible: true).
 * Cached for 60 seconds — invalidated when admin saves settings.
 */

const { CATEGORIES } = require('../data/categories')

const PRIORITY_SLUGS = ['health-medical', 'food-dining', 'beauty-wellness', 'home-services', 'real-estate', 'wellness-fitness']

let _cache = null
let _lastFetch = 0
const TTL = 60 * 1000  // 1 minute

async function getActiveCategories() {
  if (_cache && Date.now() - _lastFetch < TTL) return _cache

  // Lazy-require to avoid circular deps at module load time
  const Settings = require('../models/Settings')
  const setting = await Settings.findOne({ key: 'home_categories' })

  if (!setting) {
    // No saved config — use priority defaults
    _cache = CATEGORIES.filter(c => PRIORITY_SLUGS.includes(c.slug))
    _lastFetch = Date.now()
    return _cache
  }

  // Merge Settings config with CATEGORIES base data
  _cache = setting.value
    .filter(c => c.visible)
    .sort((a, b) => a.order - b.order)
    .map(conf => {
      const base = CATEGORIES.find(c => c.slug === conf.slug) || {}
      return {
        slug:          conf.slug,
        label:         conf.label || base.label || conf.slug,
        emoji:         conf.emoji || base.emoji || '',
        subcategories: (conf.subcategories || [])
          .filter(s => s.visible)
          .map(s => s.name),
      }
    })

  _lastFetch = Date.now()
  return _cache
}

/** Call this whenever admin saves category settings */
function invalidateActiveCategoriesCache() {
  _cache = null
}

/** Sync check: is a category slug currently active? (uses cache, falls back to priority list) */
function isCategoryActive(slug) {
  if (!_cache) return PRIORITY_SLUGS.includes(slug)  // not yet loaded — optimistic
  return _cache.some(c => c.slug === slug)
}

module.exports = { getActiveCategories, invalidateActiveCategoriesCache, isCategoryActive }
