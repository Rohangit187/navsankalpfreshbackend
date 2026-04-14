const router = require('express').Router()
const { CATEGORIES } = require('../data/categories')
const { getPublicCategories, getAllPublicCategories } = require('../controllers/settings.controller')

// GET /api/categories/settings — visible categories for home page (admin-controlled)
router.get('/settings', getPublicCategories)

// GET /api/categories/all — all categories ordered (for Browse All grid)
router.get('/all', getAllPublicCategories)

// GET /api/categories — admin-filtered categories (respects visibility settings)
router.get('/', getPublicCategories)

// GET /api/categories/:slug — single category with subcategories
router.get('/:slug', (req, res) => {
  const cat = CATEGORIES.find((c) => c.slug === req.params.slug)
  if (!cat) return res.status(404).json({ error: 'Category not found' })
  res.json({ category: cat })
})

module.exports = router
