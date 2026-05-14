"use client";
import { useEffect, useState, useCallback, useRef } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import api from "@/lib/api";
import { trackSearch, trackClick } from "@/lib/analytics";
import BusinessCard from "@/components/listing/BusinessCard";
import { useUserLocation } from "@/context/UserLocationContext";
import styles from "./page.module.css";
import Loader from "@/components/ui/Loader";

// close any open dropdown when clicking outside
function useOutsideClick(ref, cb) {
  useEffect(() => {
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) cb(); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [ref, cb]);
}

const FILTER_PILLS = [
  { label: "Open Now",   icon: "🟢", param: "openNow",       value: "true" },
  { label: "Verified",   icon: "🛡",  param: "verified",      value: "true" },
  { label: "Bookings",   icon: "📅", param: "bookingEnabled", value: "true" },
  { label: "Home Visit", icon: "🏠", param: "homeVisit",      value: "true" },
  { label: "Near Me",    icon: "📍", param: "nearMe",         value: "true" },
];

const SORT_OPTIONS = [
  { label: "Relevance", value: "relevance" },
  { label: "⭐ Rating",  value: "rating"   },
  { label: "📏 Distance",value: "distance" },
  { label: "🕒 Newest",  value: "newest"   },
];

const RATING_OPTIONS = [
  { label: "All",   value: "" },
  { label: "★ 4.5+", value: "4.5" },
  { label: "★ 4.0+", value: "4.0" },
];

export default function SearchPage() {
  const params   = useSearchParams();
  const router   = useRouter();
  const q        = params.get("q") || "";
  const urlCity  = params.get("city") || "";
  const urlCat   = params.get("category") || "";
  const urlSub   = params.get("subcategory") || "";

  const [city, setCity] = useState(urlCity || "Jaipur");
  useEffect(() => {
    setCity(urlCity || localStorage.getItem("selectedCity") || "Jaipur");
  }, [urlCity]);
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === "selectedCity" && e.newValue && !urlCity) setCity(e.newValue);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [urlCity]);

  const { userCoords, setUserCoords, referenceCoords } = useUserLocation() || {};
  const isJaipur = !city || city.toLowerCase() === "jaipur";

  const [listings, setListings]           = useState([]);
  const [total, setTotal]                 = useState(0);
  const [suggestion, setSuggestion]       = useState(null);
  const [loading, setLoading]             = useState(true);
  const [activeFilters, setActiveFilters] = useState([]);
  const [minRating, setMinRating]         = useState("");
  const [sortBy, setSortBy]               = useState("relevance");
  const [page, setPage]                   = useState(1);
  const [geoError, setGeoError]           = useState("");
  const [geoCoords, setGeoCoords]         = useState(null);

  // Category / subcategory filter
  const [categories, setCategories]         = useState([]);
  const [selCategory, setSelCategory]       = useState(urlCat);   // slug
  const [selSubcategory, setSelSubcategory] = useState(urlSub);
  const [showAllSubs, setShowAllSubs]       = useState(false);

  // Area search
  const [areaInput, setAreaInput]             = useState("");
  const [searchCoords, setSearchCoords]       = useState(null);
  const [areaSearching, setAreaSearching]     = useState(false);
  const [areaSuggestions, setAreaSuggestions] = useState([]);
  const [showAreaSug, setShowAreaSug]         = useState(false);
  const areaTimer = useRef(null);

  // Filter dropdown state
  const [filterOpen, setFilterOpen] = useState(false);
  const [sortOpen,   setSortOpen]   = useState(false);
  const [ratingOpen, setRatingOpen] = useState(false);
  const filterRef = useRef(null);
  const sortRef   = useRef(null);
  const ratingRef = useRef(null);
  useOutsideClick(filterRef, () => setFilterOpen(false));
  useOutsideClick(sortRef,   () => setSortOpen(false));
  useOutsideClick(ratingRef, () => setRatingOpen(false));

  const nearMeActive    = activeFilters.includes("Near Me");
  // effectiveCoords: explicit Near Me GPS > area search coords > GPS reference from context (auto-set on load)
  const effectiveCoords = geoCoords || searchCoords || referenceCoords;
  const canSortDistance = !!effectiveCoords;

  // Fetch admin categories once
  useEffect(() => {
    api.get("/categories/settings").then((d) => setCategories(d.categories || [])).catch(() => {});
  }, []);

  // Sync url category/subcategory params on mount
  useEffect(() => { setSelCategory(urlCat); }, [urlCat]);
  useEffect(() => { setSelSubcategory(urlSub); }, [urlSub]);

  const currentCatObj = categories.find((c) => c.slug === selCategory);
  const subcategories = currentCatObj?.subcategories || [];
  const visibleSubs   = showAllSubs ? subcategories : subcategories.slice(0, 12);

  // ── Near Me ──────────────────────────────────────────────
  const activateNearMe = useCallback(() => {
    if (!navigator.geolocation) {
      setGeoError("Geolocation not supported by your browser."); return;
    }
    const apply = (coords) => {
      setUserCoords(coords);
      setGeoCoords(coords);
      setActiveFilters((prev) => [...prev.filter((f) => f !== "Near Me"), "Near Me"]);
      setSortBy("distance");
    };
    if (userCoords) { apply(userCoords); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => apply({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) => {
        console.warn('[Search] Near Me GPS error:', err.code, err.message);
        setGeoError(err.code === 1
          ? "Location access denied. Please allow location to use Near Me."
          : "Location timed out. Please try again.");
      },
      { maximumAge: 60000, timeout: 15000, enableHighAccuracy: false }
    );
  }, [userCoords, setUserCoords]);

  const toggleFilter = (label) => {
    setGeoError("");
    if (label === "Near Me") {
      if (nearMeActive) {
        setActiveFilters((prev) => prev.filter((f) => f !== "Near Me"));
        setGeoCoords(null);
        if (sortBy === "distance") setSortBy("relevance");
      } else {
        activateNearMe();
      }
      return;
    }
    setActiveFilters((prev) =>
      prev.includes(label) ? prev.filter((x) => x !== label) : [...prev, label]
    );
  };

  const handleSortChange = (val) => {
    if (val === "distance" && !canSortDistance) { activateNearMe(); return; }
    setSortBy(val);
  };

  const handleCategoryClick = (slug) => {
    setSelSubcategory("");
    setShowAllSubs(false);
    setSelCategory((prev) => (prev === slug ? "" : slug));
  };

  const clearAll = () => {
    setActiveFilters([]);
    setMinRating("");
    setSortBy("relevance");
    setGeoCoords(null);
    setSearchCoords(null);
    setAreaInput("");
    setGeoError("");
    setSelCategory(urlCat);
    setSelSubcategory("");
    setShowAllSubs(false);
  };

  // ── Area search ──────────────────────────────────────────
  const fetchAreaSuggestions = useCallback(async (text) => {
    if (!text.trim()) { setAreaSuggestions([]); setShowAreaSug(false); return; }
    setAreaSearching(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(text)}&format=json&limit=5&countrycodes=in`,
        { headers: { "Accept-Language": "en" } }
      );
      const data = await res.json();
      setAreaSuggestions(data);
      setShowAreaSug(data.length > 0);
    } catch (_) {}
    setAreaSearching(false);
  }, []);

  const pickAreaSuggestion = (s) => {
    setAreaInput(s.display_name.split(",").slice(0, 3).join(", "));
    setAreaSuggestions([]);
    setShowAreaSug(false);
    setSearchCoords({ lat: parseFloat(s.lat), lng: parseFloat(s.lon) });
  };

  const handleAreaInput = (val) => {
    setAreaInput(val);
    if (!val.trim()) { setSearchCoords(null); setAreaSuggestions([]); setShowAreaSug(false); return; }
    clearTimeout(areaTimer.current);
    areaTimer.current = setTimeout(() => fetchAreaSuggestions(val), 500);
  };

  // ── Fetch listings ────────────────────────────────────────
  const buildParams = useCallback(() => {
    const fp = {};
    activeFilters.forEach((f) => {
      const def = FILTER_PILLS.find((x) => x.label === f);
      if (!def || def.label === "Near Me") return;
      fp[def.param] = def.value;
    });
    if (minRating) fp.minRating = minRating;
    if (selCategory)    fp.category    = selCategory;
    if (selSubcategory) fp.subcategory = selSubcategory;
    const apiSort = (sortBy === "relevance" || sortBy === "distance") ? undefined : sortBy;
    if (apiSort) fp.sort = apiSort;
    return fp;
  }, [activeFilters, minRating, sortBy, selCategory, selSubcategory]);

  const fetchListings = useCallback(async () => {
    setLoading(true);
    try {
      const fp = buildParams();
      // Always send coords when available so backend can compute distances.
      // Priority: explicit Near Me / area pick > GPS reference from context
      const coordsToUse = nearMeActive ? effectiveCoords : (searchCoords || referenceCoords);
      const geoParams   = coordsToUse
        ? { lat: coordsToUse.lat, lng: coordsToUse.lng, sort: sortBy === "distance" ? "distance" : fp.sort }
        : {};
      const data = await api.get("/listings/search", {
        params: { q, city, page, limit: 10, ...fp, ...geoParams },
      });
      let received = data.listings || [];
      if (sortBy === "distance" && effectiveCoords) {
        received = [...received].sort((a, b) => (a.distance ?? 999999) - (b.distance ?? 999999));
      }
      if (page === 1) setListings(received);
      else setListings((prev) => [...prev, ...received]);
      setTotal(data.total || 0);
      if (data.suggestion) setSuggestion(data.suggestion);
      else setSuggestion(null);
      // Auto-select category tab when backend resolved a synonym (e.g. "dhaba" → food-dining)
      if (page === 1 && data.resolvedCategory && !selCategory && !urlCat) {
        setSelCategory(data.resolvedCategory);
      }
      // Track search intent (only on first page load, not load-more)
      if (page === 1) {
        trackSearch({
          query: q, city,
          category: fp.category || selCategory,
          subcategory: fp.subcategory || selSubcategory,
          resultsCount: data.total || 0,
          suggestion: data.suggestion,
          source: 'search_page',
        });
      }
    } catch (err) {
      console.error("Search error:", err.message);
      if (page === 1) { setListings([]); setTotal(0); }
    } finally {
      setLoading(false);
    }
  }, [q, city, page, buildParams, nearMeActive, effectiveCoords, searchCoords, sortBy]);

  useEffect(() => {
    setPage(1); setListings([]);
  }, [q, city, activeFilters, minRating, sortBy, searchCoords, selCategory, selSubcategory]);

  useEffect(() => { fetchListings(); }, [fetchListings]);

  const activeCount = activeFilters.length + (minRating ? 1 : 0) + (sortBy !== "relevance" ? 1 : 0) + (selSubcategory ? 1 : 0) + (selCategory && selCategory !== urlCat ? 1 : 0);

  const title = q
    ? `${total} result${total !== 1 ? "s" : ""} for "${q}"${city ? ` in ${city}` : ""}`
    : selSubcategory
      ? `${total} ${selSubcategory} in ${city || "Jaipur"}`
      : selCategory
        ? `${total} ${currentCatObj?.label || selCategory.replace(/-/g," ")} in ${city || "Jaipur"}`
        : `All Businesses${city ? ` in ${city}` : ""}`;

  return (
    <div className={styles.page}>
      {!isJaipur && city ? (
        <div className={styles.comingSoonBanner}>
          <span style={{ fontSize: 40 }}>🚀</span>
          <div>
            <strong style={{ fontSize: 18 }}>Coming soon to {city}!</strong>
            <p style={{ marginTop: 6 }}>We&apos;re working hard to serve your city. Currently live in <strong>Jaipur</strong>.</p>
            <button
              style={{ marginTop: 12, background: "var(--orange)", color: "white", border: "none", padding: "8px 18px", borderRadius: 8, fontWeight: 700, fontSize: 12, cursor: "pointer", fontFamily: "inherit" }}
              onClick={() => {
                localStorage.setItem("selectedCity", "Jaipur");
                window.dispatchEvent(new StorageEvent("storage", { key: "selectedCity", newValue: "Jaipur" }));
                router.push("/search?city=Jaipur");
              }}
            >Browse Jaipur businesses →</button>
          </div>
        </div>
      ) : (
        <div className={styles.left}>

          {/* ── Result header ── */}
          <div className={styles.resultHdr}>
            <h2 className={styles.resultTitle}>
              {loading && page === 1 ? "Searching…" : title}
            </h2>
            {activeCount > 0 && (
              <button className={styles.clearAll} onClick={clearAll}>
                ✕ Clear {activeCount > 1 ? `${activeCount} filters` : "filter"}
              </button>
            )}
          </div>

          {/* ── Area search ── */}
          <div className={styles.areaBar}>
            <div className={styles.areaInputWrap} style={{ position: "relative" }}>
              <span className={styles.areaIcon}>📍</span>
              <input
                className={styles.areaInput}
                placeholder="Search by area or locality…"
                value={areaInput}
                onChange={(e) => handleAreaInput(e.target.value)}
                onFocus={() => areaSuggestions.length > 0 && setShowAreaSug(true)}
                onBlur={() => setTimeout(() => setShowAreaSug(false), 150)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && areaSuggestions.length > 0) { pickAreaSuggestion(areaSuggestions[0]); e.preventDefault(); }
                  if (e.key === "Escape") setShowAreaSug(false);
                }}
                autoComplete="off"
              />
              {areaSearching && <span className={styles.areaSpin}>⏳</span>}
              {searchCoords && !areaSearching && <span className={styles.areaLocated}>✓ Located</span>}
              {areaInput && (
                <button className={styles.areaClear} onClick={() => { setAreaInput(""); setSearchCoords(null); setAreaSuggestions([]); setShowAreaSug(false); }}>✕</button>
              )}
              {showAreaSug && areaSuggestions.length > 0 && (
                <div style={{ position: "absolute", top: "100%", left: 0, right: 0, background: "white", border: "1.5px solid var(--border)", borderRadius: 10, boxShadow: "0 4px 16px rgba(0,0,0,.10)", zIndex: 200, marginTop: 4, overflow: "hidden" }}>
                  {areaSuggestions.map((s, i) => (
                    <button key={i} type="button" onMouseDown={() => pickAreaSuggestion(s)}
                      style={{ display: "flex", alignItems: "flex-start", gap: 8, width: "100%", padding: "10px 14px", background: "none", border: "none", cursor: "pointer", textAlign: "left", borderBottom: i < areaSuggestions.length - 1 ? "1px solid var(--border)" : "none", fontFamily: "inherit" }}
                    >
                      <span style={{ fontSize: 14, flexShrink: 0, marginTop: 1 }}>📍</span>
                      <span style={{ fontSize: 12, color: "var(--navy)", lineHeight: 1.4 }}>{s.display_name.split(",").slice(0, 4).join(", ")}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* ── Category chips (horizontal scroll) ── */}
          {categories.length > 0 && (
            <div className={styles.catScroll}>
              <button
                className={`${styles.catChip} ${!selCategory ? styles.catChipOn : ""}`}
                onClick={() => handleCategoryClick("")}
              >
                🔍 All
              </button>
              {categories.map((c) => (
                <button
                  key={c.slug}
                  className={`${styles.catChip} ${selCategory === c.slug ? styles.catChipOn : ""}`}
                  onClick={() => handleCategoryClick(c.slug)}
                >
                  {c.emoji} {c.label}
                </button>
              ))}
            </div>
          )}

          {/* ── Subcategory chips — horizontal scroll strip ── */}
          {selCategory && subcategories.length > 0 && (
            <div className={styles.subSection}>
              <div className={styles.subRow}>
                <button
                  className={`${styles.subChip} ${!selSubcategory ? styles.subChipOn : ""}`}
                  onClick={() => setSelSubcategory("")}
                >
                  All
                </button>
                {subcategories.map((s) => (
                  <button
                    key={s}
                    className={`${styles.subChip} ${selSubcategory === s ? styles.subChipOn : ""}`}
                    onClick={() => setSelSubcategory((prev) => (prev === s ? "" : s))}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* ── Filter bar (sticky, compact dropdowns) ── */}
          <div className={styles.filterBar}>
            {/* Rating dropdown */}
            <div className={styles.fdropWrap} ref={ratingRef}>
              <button
                className={`${styles.fdropBtn} ${minRating ? styles.fdropBtnOn : ""}`}
                onClick={() => { setRatingOpen(v => !v); setFilterOpen(false); setSortOpen(false); }}
              >
                ⭐ {minRating ? `${minRating}+` : "Rating"}
                <span className={styles.fdropChev}>{ratingOpen ? "▲" : "▼"}</span>
              </button>
              {ratingOpen && (
                <div className={styles.fdropPanel}>
                  {RATING_OPTIONS.map((r) => (
                    <button key={r.value}
                      className={`${styles.fdropItem} ${minRating === r.value ? styles.fdropItemOn : ""}`}
                      onClick={() => { setMinRating(r.value); setRatingOpen(false); }}
                    >
                      {r.label} {minRating === r.value && "✓"}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Filters dropdown */}
            <div className={styles.fdropWrap} ref={filterRef}>
              <button
                className={`${styles.fdropBtn} ${activeFilters.length ? styles.fdropBtnOn : ""}`}
                onClick={() => { setFilterOpen(v => !v); setRatingOpen(false); setSortOpen(false); }}
              >
                Filters {activeFilters.length > 0 && <span className={styles.fdropCount}>{activeFilters.length}</span>}
                <span className={styles.fdropChev}>{filterOpen ? "▲" : "▼"}</span>
              </button>
              {filterOpen && (
                <div className={styles.fdropPanel}>
                  {FILTER_PILLS.map((f) => (
                    <button key={f.label}
                      className={`${styles.fdropItem} ${activeFilters.includes(f.label) ? styles.fdropItemOn : ""}`}
                      onClick={() => toggleFilter(f.label)}
                    >
                      {f.icon} {f.label} {activeFilters.includes(f.label) && "✓"}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Sort dropdown */}
            <div className={styles.fdropWrap} ref={sortRef}>
              <button
                className={`${styles.fdropBtn} ${sortBy !== "relevance" ? styles.fdropBtnOn : ""}`}
                onClick={() => { setSortOpen(v => !v); setFilterOpen(false); setRatingOpen(false); }}
              >
                {SORT_OPTIONS.find(s => s.value === sortBy)?.label || "Sort"}
                <span className={styles.fdropChev}>{sortOpen ? "▲" : "▼"}</span>
              </button>
              {sortOpen && (
                <div className={styles.fdropPanel}>
                  {SORT_OPTIONS.map((s) => (
                    <button key={s.value}
                      className={`${styles.fdropItem} ${sortBy === s.value ? styles.fdropItemOn : ""}`}
                      onClick={() => { handleSortChange(s.value); setSortOpen(false); }}
                    >
                      {s.label} {sortBy === s.value && "✓"}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {activeCount > 0 && (
              <button className={styles.clearAll} onClick={clearAll}>✕ Clear</button>
            )}
          </div>

          {/* ── Status messages ── */}
          {geoError && <div className={styles.geoError}>{geoError}</div>}
          {nearMeActive && sortBy === "distance" && !geoError && (
            <div className={styles.geoSuccess}>📍 Showing businesses near you · sorted by distance</div>
          )}

          {/* ── Results ── */}
          {loading && page === 1 ? (
            <div className={styles.blist}>
              {[1, 2, 3, 4].map((i) => <div key={i} className={`${styles.skeleton} ${styles.cardSkel}`} />)}
            </div>
          ) : (
            <div className={styles.blist}>
              {listings.map((l) => <BusinessCard key={l._id} listing={l} />)}
              {listings.length === 0 && (
                <div className={styles.empty}>
                  <div style={{ fontSize: 48, marginBottom: 12 }}>🔍</div>
                  <p style={{ fontWeight: 700, color: "var(--navy)", marginBottom: 6 }}>No results found</p>
                  {suggestion ? (
                    <p style={{ fontSize: 13, color: "var(--muted)" }}>
                      Did you mean{" "}
                      <a
                        href={`/search?q=${encodeURIComponent(suggestion)}&city=${encodeURIComponent(city)}`}
                        style={{ color: "var(--orange)", fontWeight: 700 }}
                      >
                        "{suggestion}"
                      </a>
                      ?
                    </p>
                  ) : (
                    <p style={{ fontSize: 12, color: "var(--muted)" }}>Try a different search or remove some filters</p>
                  )}
                  {activeCount > 0 && (
                    <button className={styles.clearAll} style={{ marginTop: 12 }} onClick={clearAll}>Clear all filters</button>
                  )}
                </div>
              )}
              {listings.length > 0 && listings.length < total && (
                <button className={styles.loadMore} onClick={() => setPage((p) => p + 1)} disabled={loading}>
                  {loading ? <Loader inline size="sm" /> : `Load more · ${total - listings.length} remaining`}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
