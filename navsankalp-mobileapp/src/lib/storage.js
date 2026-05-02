import AsyncStorage from '@react-native-async-storage/async-storage';

const KEYS = {
  SEARCH_HISTORY:  'ns_search_history',
  RECENTLY_VIEWED: 'ns_recently_viewed',
};

/* ── Search history ─────────────────────────────────── */

export async function getSearchHistory() {
  try {
    const raw = await AsyncStorage.getItem(KEYS.SEARCH_HISTORY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

export async function addSearchHistory(query) {
  if (!query?.trim()) return;
  try {
    const prev = await getSearchHistory();
    const next = [query.trim(), ...prev.filter(q => q !== query.trim())].slice(0, 8);
    await AsyncStorage.setItem(KEYS.SEARCH_HISTORY, JSON.stringify(next));
  } catch {}
}

export async function clearSearchHistory() {
  try { await AsyncStorage.removeItem(KEYS.SEARCH_HISTORY); } catch {}
}

/* ── Recently viewed ─────────────────────────────────── */

export async function getRecentlyViewed() {
  try {
    const raw = await AsyncStorage.getItem(KEYS.RECENTLY_VIEWED);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

export async function addRecentlyViewed(listing) {
  if (!listing?._id) return;
  try {
    const prev = await getRecentlyViewed();
    const entry = {
      _id:         listing._id,
      name:        listing.name,
      subcategory: listing.subcategory || listing.category,
      address:     listing.address,
      rating:      listing.rating,
      reviewCount: listing.reviewCount,
      photos:      listing.photos,
      isApproved:  listing.isApproved,
    };
    const next = [entry, ...prev.filter(v => v._id !== listing._id)].slice(0, 10);
    await AsyncStorage.setItem(KEYS.RECENTLY_VIEWED, JSON.stringify(next));
  } catch {}
}
