const SearchEvent = require('../models/SearchEvent')

// ── Helpers ───────────────────────────────────────────────
// No IP stored — not even hashed. Only device type derived from UA.
const getDevice = (ua = '') => {
  if (/mobile|android|iphone|ipad/i.test(ua)) return /ipad|tablet/i.test(ua) ? 'tablet' : 'mobile'
  return 'desktop'
}

// ── POST /api/analytics/search ────────────────────────────
// Called by frontend after every search (fire-and-forget)
const trackSearch = async (req, res) => {
  try {
    const {
      query, city, category, subcategory,
      resultsCount, hadResults, suggestion,
      source, sessionId,
    } = req.body

    if (!query && !category) return res.json({ ok: true }) // nothing to track

    const ua = req.headers['user-agent'] || ''

    await SearchEvent.create({
      userId:      req.user?._id || null,
      userRole:    req.user?.role || 'guest',
      sessionId,
      query:       query || '',
      queryNorm:   (query || '').trim().toLowerCase(),
      city,
      category,
      subcategory,
      resultsCount: Number(resultsCount) || 0,
      hadResults:   hadResults !== false,
      suggestion,
      source:       source || 'hero',
      device:       getDevice(ua),
      action:       'search',
    })

    res.json({ ok: true })
  } catch (_) {
    res.json({ ok: true }) // never fail user-facing request
  }
}

// ── POST /api/analytics/click ─────────────────────────────
// Called when user clicks a search result or category suggestion
const trackClick = async (req, res) => {
  try {
    const {
      sessionId, query, city, source,
      clickedListingId, clickedListingName, clickedCategory,
    } = req.body

    const ua = req.headers['user-agent'] || ''

    await SearchEvent.create({
      userId:             req.user?._id || null,
      userRole:           req.user?.role || 'guest',
      sessionId,
      query:              query || '',
      queryNorm:          (query || '').trim().toLowerCase(),
      city,
      source:             source || 'hero',
      device:             getDevice(ua),
      clickedListingId:   clickedListingId || null,
      clickedListingName: clickedListingName || '',
      clickedCategory:    clickedCategory || '',
      action:             clickedListingId ? 'click_listing' : 'click_category',
      resultsCount:       0,
      hadResults:         true,
    })

    res.json({ ok: true })
  } catch (_) {
    res.json({ ok: true })
  }
}

// ── GET /api/analytics/overview (admin only) ──────────────
const getOverview = async (req, res) => {
  try {
    const { days = 30, city } = req.query
    const since = new Date(Date.now() - Number(days) * 24 * 3600 * 1000)
    const match = { createdAt: { $gte: since } }
    if (city) match.city = new RegExp(city, 'i')

    const [
      totalSearches,
      uniqueSessions,
      zeroResultSearches,
      topQueries,
      topZeroQueries,
      topCities,
      deviceBreakdown,
      sourceBreakdown,
      dailyTrend,
    ] = await Promise.all([
      // Total searches
      SearchEvent.countDocuments({ ...match, action: 'search' }),

      // Unique sessions (approx unique users)
      SearchEvent.distinct('sessionId', match).then(r => r.length),

      // Zero result searches (supply gaps)
      SearchEvent.countDocuments({ ...match, action: 'search', hadResults: false }),

      // Top searched queries
      SearchEvent.aggregate([
        { $match: { ...match, action: 'search', queryNorm: { $ne: '' } } },
        { $group: { _id: '$queryNorm', count: { $sum: 1 }, city: { $first: '$city' } } },
        { $sort: { count: -1 } },
        { $limit: 20 },
      ]),

      // Top queries with ZERO results — biggest business gaps
      SearchEvent.aggregate([
        { $match: { ...match, action: 'search', hadResults: false, queryNorm: { $ne: '' } } },
        { $group: { _id: '$queryNorm', count: { $sum: 1 }, cities: { $addToSet: '$city' } } },
        { $sort: { count: -1 } },
        { $limit: 20 },
      ]),

      // Top cities
      SearchEvent.aggregate([
        { $match: { ...match, city: { $exists: true, $ne: '' } } },
        { $group: { _id: '$city', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ]),

      // Device breakdown
      SearchEvent.aggregate([
        { $match: match },
        { $group: { _id: '$device', count: { $sum: 1 } } },
      ]),

      // Source breakdown
      SearchEvent.aggregate([
        { $match: match },
        { $group: { _id: '$source', count: { $sum: 1 } } },
      ]),

      // Daily search trend (last N days)
      SearchEvent.aggregate([
        { $match: { ...match, action: 'search' } },
        { $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 },
          unique: { $addToSet: '$sessionId' },
        }},
        { $project: { date: '$_id', count: 1, uniqueUsers: { $size: '$unique' } } },
        { $sort: { date: 1 } },
      ]),
    ])

    res.json({
      summary: {
        totalSearches,
        uniqueUsers: uniqueSessions,
        zeroResultSearches,
        zeroResultRate: totalSearches > 0
          ? Math.round((zeroResultSearches / totalSearches) * 100) + '%'
          : '0%',
      },
      topQueries,
      topZeroQueries,   // ← business gaps
      topCities,
      deviceBreakdown,
      sourceBreakdown,
      dailyTrend,
    })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// ── GET /api/analytics/user/:id (admin only) ──────────────
// Full intent history of a specific user
const getUserIntent = async (req, res) => {
  try {
    const { id } = req.params
    const events = await SearchEvent.find({ userId: id })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean()

    // Summarize their patterns
    const queries = [...new Set(events.map(e => e.queryNorm).filter(Boolean))]
    const categories = [...new Set(events.map(e => e.category || e.clickedCategory).filter(Boolean))]
    const cities = [...new Set(events.map(e => e.city).filter(Boolean))]

    res.json({ events, summary: { queries, categories, cities, totalEvents: events.length } })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

module.exports = { trackSearch, trackClick, getOverview, getUserIntent }
