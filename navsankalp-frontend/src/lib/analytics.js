/**
 * analytics.js — fire-and-forget intent tracking.
 * Never throws, never blocks the user.
 */

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api'

const SESSION_MAX_MS = 4 * 60 * 60 * 1000  // 4 hours

// Session ID resets on tab close (sessionStorage) AND after 4 hours of same-tab use
function getSessionId() {
  if (typeof window === 'undefined') return 'ssr'
  const now = Date.now()
  const ts  = Number(sessionStorage.getItem('ns_sid_ts') || 0)
  let sid   = sessionStorage.getItem('ns_sid')
  if (!sid || now - ts > SESSION_MAX_MS) {
    sid = Math.random().toString(36).slice(2) + now.toString(36)
    sessionStorage.setItem('ns_sid', sid)
    sessionStorage.setItem('ns_sid_ts', String(now))
  }
  return sid
}

function getToken() {
  if (typeof window === 'undefined') return null
  return localStorage.getItem('ns_token') || sessionStorage.getItem('ns_token') || null
}

async function post(path, body) {
  try {
    const token = getToken()
    await fetch(`${API}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ ...body, sessionId: getSessionId() }),
      keepalive: true,  // survives page navigation
    })
  } catch (_) {}
}

/**
 * Track a search query.
 * Call after fetching results so you know resultsCount.
 */
export function trackSearch({ query, city, category, subcategory, resultsCount, suggestion, source = 'hero' }) {
  post('/analytics/search', {
    query, city, category, subcategory,
    resultsCount: resultsCount ?? 0,
    hadResults: (resultsCount ?? 0) > 0,
    suggestion,
    source,
  })
}

/**
 * Track a click on a listing or category from search results.
 */
export function trackClick({ query, city, source, listingId, listingName, category }) {
  post('/analytics/click', {
    query, city, source,
    clickedListingId:   listingId || null,
    clickedListingName: listingName || '',
    clickedCategory:    category || '',
  })
}
