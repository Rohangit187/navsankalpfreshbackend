const Settings = require('../models/Settings')
const { CATEGORIES } = require('../data/categories')
const { invalidateActiveCategoriesCache } = require('../utils/activeCategories')
const { invalidateCatFuseCache } = require('../utils/fuzzySearch')

// Priority categories — shown by default everywhere
const PRIORITY_SLUGS = ['health-medical', 'food-dining', 'beauty-wellness', 'home-services', 'real-estate', 'wellness-fitness']

// Default shape — seed from existing categories.js data
const buildDefault = () =>
  CATEGORIES.map((c, i) => ({
    slug:     c.slug,
    label:    c.label,
    emoji:    c.emoji,
    bg:       _bgFor(c.slug),
    visible:  PRIORITY_SLUGS.includes(c.slug),
    order:    PRIORITY_SLUGS.includes(c.slug) ? PRIORITY_SLUGS.indexOf(c.slug) : 100 + i,
    subcategories: c.subcategories.map(s => ({ name: s, visible: true })),
  }))

const _bgFor = (slug) => {
  const map = {
    'food-dining':      '#FFEDE0',
    'health-medical':   '#E0EAF8',
    'beauty-wellness':  '#F9E0F5',
    'wellness-fitness': '#E0F5EE',
    'home-services':    '#FFF3DC',
    'education':        '#EDE0FF',
    'travel-transport': '#FFFDE0',
    'hotels-stays':     '#E0F0FF',
    'finance-legal':    '#F5F5F0',
    'real-estate':      '#FFF3E0',
    'events-media':     '#FDE0F5',
    'shopping-retail':  '#E0F8FF',
    'auto-vehicles':    '#F0F0F0',
    'it-tech':          '#E0E8FF',
    'pets':             '#FFF3E0',
    'other-services':   '#F5F5F5',
  }
  return map[slug] || '#F5F5F5'
}

// GET /api/categories/settings  (public — only visible)
const getPublicCategories = async (req, res) => {
  try {
    const setting = await Settings.findOne({ key: 'home_categories' })
    const cats = setting ? setting.value : buildDefault()
    const visible = cats
      .filter(c => c.visible)
      .sort((a, b) => a.order - b.order)
      .map(c => ({
        ...c,
        subcategories: (c.subcategories || []).filter(s => s.visible).map(s => s.name),
      }))
    res.json({ categories: visible })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// GET /api/admin/settings/categories  (admin — all, with flags)
const getAdminCategories = async (req, res) => {
  try {
    const setting = await Settings.findOne({ key: 'home_categories' })
    const cats = setting ? setting.value : buildDefault()
    res.json({ categories: cats })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// PUT /api/admin/settings/categories  (admin — save full config)
// Send { reset: true } to wipe saved config and revert to code defaults
const updateCategories = async (req, res) => {
  try {
    if (req.body.reset) {
      await Settings.deleteOne({ key: 'home_categories' })
      invalidateActiveCategoriesCache(); invalidateCatFuseCache()
      return res.json({ success: true, categories: buildDefault() })
    }
    const { categories } = req.body
    if (!Array.isArray(categories) || categories.length === 0) {
      return res.status(400).json({ error: 'categories must be a non-empty array' })
    }
    await Settings.findOneAndUpdate(
      { key: 'home_categories' },
      { value: categories },
      { upsert: true, new: true }
    )
    invalidateActiveCategoriesCache(); invalidateCatFuseCache()
    res.json({ success: true })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// GET /api/categories/all  (public — all categories, ordered, for Browse All grid)
const getAllPublicCategories = async (req, res) => {
  try {
    const setting = await Settings.findOne({ key: 'home_categories' })
    const cats = setting ? setting.value : buildDefault()
    const all = [...cats]
      .sort((a, b) => a.order - b.order)
      .map(c => ({
        slug:          c.slug,
        label:         c.label,
        emoji:         c.emoji,
        bg:            c.bg,
        subcategories: (c.subcategories || []).filter(s => s.visible).map(s => s.name),
      }))
    res.json({ categories: all })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

module.exports = { getPublicCategories, getAllPublicCategories, getAdminCategories, updateCategories }
