"use client";
import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import { trackSearch, trackClick } from "@/lib/analytics";
import styles from "./page.module.css";
import Loader from "@/components/ui/Loader";
import CalIcon from "@/components/ui/CalIcon";
import LoginModal from "@/components/auth/LoginModal";
import { useUserLocation } from "@/context/UserLocationContext";
import { useAuth } from "@/context/AuthContext";
import toast from "react-hot-toast";

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const COLORS = [
  "#1B3A6B",
  "#0F6E56",
  "#7C3AED",
  "#C026D3",
  "#E8763A",
  "#0284C7",
];

const JAIPUR_LOCALITIES = [
  { label: "Malviya Nagar", lat: 26.8518, lng: 75.8033 },
  { label: "Vaishali Nagar", lat: 26.9124, lng: 75.7382 },
  { label: "C-Scheme", lat: 26.9124, lng: 75.8005 },
  { label: "Raja Park", lat: 26.9056, lng: 75.8199 },
  { label: "Mansarovar", lat: 26.8504, lng: 75.7573 },
  { label: "Jagatpura", lat: 26.81, lng: 75.8466 },
  { label: "Sikar Road", lat: 26.95, lng: 75.78 },
  { label: "Tonk Road", lat: 26.876, lng: 75.813 },
  { label: "Ajmer Road", lat: 26.93, lng: 75.74 },
  { label: "Gopalpura Bypass", lat: 26.862, lng: 75.776 },
  { label: "Sanganer", lat: 26.806, lng: 75.8008 },
  { label: "Nirman Nagar", lat: 26.922, lng: 75.767 },
];

export default function HomePage() {
  const [nearby, setNearby] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cats, setCats] = useState([]);
  const [offers, setOffers] = useState([]);
  const [offerSort, setOfferSort] = useState("priority");
  const [featured, setFeatured] = useState([]);
  const [dining, setDining] = useState([]);
  const [wellness, setWellness] = useState([]);
  const [beauty, setBeauty] = useState([]);
  const [properties, setProperties] = useState([]);
  const [lifestyleTab, setLifestyleTab] = useState("dining");
  const [bookingModal, setBookingModal] = useState(null);
  const [bookingForm, setBookingForm] = useState({
    date: "",
    time: "",
    contactName: "",
    contactPhone: "",
    notes: "",
  });
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingDone, setBookingDone] = useState(false);
  const [city, setCity] = useState("Jaipur");
  const [heroQuery, setHeroQuery] = useState("");
  const [showCityDrop, setShowCityDrop] = useState(false);
  const [nearbyLocalities, setNearbyLocalities] = useState([]);
  const [cityDisplay, setCityDisplay] = useState("Jaipur");
  const [showLoginPrompt, setShowLoginPrompt] = useState(false);
  const [loginReason, setLoginReason] = useState("");
  const router = useRouter();
  const searchRef = useRef(null);
  const cityDropRef = useRef(null);
  const { referenceCoords, setReferenceCoords, areaLabel, gpsLoading } =
    useUserLocation() || {};
  const { user } = useAuth() || {};

  const gateAction = (reason, fn) => (e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (!user) {
      setLoginReason(reason);
      setShowLoginPrompt(true);
      return;
    }
    fn(e);
  };

  const getNearestLocality = (coords) => {
    if (!coords || coords.length < 2) return null;
    const [lng, lat] = coords;
    let best = null,
      bestDist = Infinity;
    for (const loc of JAIPUR_LOCALITIES) {
      const d = haversineKm(lat, lng, loc.lat, loc.lng);
      if (d < bestDist) {
        bestDist = d;
        best = loc.label;
      }
    }
    return bestDist <= 6 ? best : null; // only use if within 6km
  };

  const getCardLocation = (b) => {
    const locality = getNearestLocality(b.location?.coordinates);
    if (locality) return `${locality}, ${b.address?.city || "Jaipur"}`;
    if (b.address?.line2)
      return `${b.address.line2}, ${b.address?.city || "Jaipur"}`;
    return b.address?.city || "";
  };

  const openBooking = (e, b) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      setLoginReason("Login to book an appointment with this business");
      setShowLoginPrompt(true);
      return;
    }
    setBookingDone(false);
    setBookingForm({
      date: "",
      time: "",
      contactName: "",
      contactPhone: "",
      notes: "",
    });
    setBookingModal(b);
  };

  const handleBookSubmit = async () => {
    if (!bookingForm.date)         { toast.error("Please select a date"); return; }
    if (!bookingForm.time)         { toast.error("Please select a time"); return; }
    if (!bookingForm.contactName.trim()) { toast.error("Name is required"); return; }
    if (!bookingForm.contactPhone) { toast.error("Phone number is required"); return; }
    if (!/^\d{10}$/.test(bookingForm.contactPhone)) { toast.error("Enter a valid 10-digit phone number"); return; }
    setBookingLoading(true);
    try {
      await api.post(`/listings/${bookingModal._id}/bookings`, bookingForm);
      setBookingDone(true);
    } catch (err) {
      toast.error(err.message || "Booking failed. Please try again.");
    } finally {
      setBookingLoading(false);
    }
  };

  const handleShare = (e, b) => {
    e.preventDefault();
    e.stopPropagation();
    const url = `${window.location.origin}/listing/${b._id}`;
    if (navigator.share) {
      navigator.share({ title: b.name, text: b.offer?.text || b.name, url });
    } else {
      navigator.clipboard?.writeText(url);
    }
  };

  const handleHeroSearch = (q = heroQuery) => {
    const trimmed = q.trim();
    setSuggest({ businesses: [], categories: [] });
    setShowSuggest(false);
    trackSearch({ query: trimmed, city, source: "hero", resultsCount: null });
    if (trimmed)
      router.push(
        `/search?q=${encodeURIComponent(trimmed)}&city=${encodeURIComponent(city)}`,
      );
    else router.push(`/search?city=${encodeURIComponent(city)}`);
  };

  // ── Hero search autocomplete (150ms debounce) ─────────────
  const [suggest, setSuggest] = useState({
    businesses: [],
    categories: [],
    total: 0,
  });
  const [showSuggest, setShowSuggest] = useState(false);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const suggestTimer = useRef(null);

  const handleHeroInput = (val) => {
    setHeroQuery(val);
    clearTimeout(suggestTimer.current);
    if (val.trim().length < 2) {
      setSuggest({ businesses: [], categories: [] });
      setShowSuggest(false);
      return;
    }
    setSuggestLoading(true);
    suggestTimer.current = setTimeout(async () => {
      try {
        const data = await api.get(
          `/listings/suggest?q=${encodeURIComponent(val)}&city=${encodeURIComponent(city)}`,
        );
        setSuggest(data);
        setShowSuggest(true);
      } catch (_) {}
      setSuggestLoading(false);
    }, 150); // 150ms — fast enough to feel instant
  };

  // Close city dropdown + suggest on outside click
  useEffect(() => {
    const handler = (e) => {
      if (cityDropRef.current && !cityDropRef.current.contains(e.target))
        setShowCityDrop(false);
      if (searchRef.current && !searchRef.current.contains(e.target))
        setShowSuggest(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const [detectingHero, setDetectingHero] = useState(false);

  const resolveNearbyFromCoords = async (lat, lng) => {
    if (setReferenceCoords) setReferenceCoords({ lat, lng });
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&zoom=16&addressdetails=1`,
        { headers: { "Accept-Language": "en" } },
      );
      if (!res.ok) return;
      const data = await res.json();
      // Extended field list — covers more Jaipur area types
      const areas = [
        data.address?.neighbourhood,
        data.address?.suburb,
        data.address?.quarter,
        data.address?.residential,
        data.address?.village,
        data.address?.city_district,
        data.address?.locality,
      ].filter(Boolean);
      // Deduplicate in case multiple fields return the same string
      const unique = [...new Set(areas)];
      if (unique.length > 0)
        setNearbyLocalities(unique.map((a) => ({ label: a, lat, lng })));
    } catch (err) {
      console.warn("[Hero] resolveNearby failed:", err);
    }
  };

  // Fetch nearby localities via GPS when dropdown opened (silent if already granted)
  // Uses maximumAge so it won't re-prompt — just uses cached fix if available.
  // navigator.permissions is NOT used because Safari doesn't support it.
  const openCityDrop = () => {
    setShowCityDrop(true);
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          await resolveNearbyFromCoords(
            pos.coords.latitude,
            pos.coords.longitude,
          );
        } catch (_) {}
      },
      () => {}, // silently ignore if denied/unavailable
      { maximumAge: 120000, timeout: 8000, enableHighAccuracy: false },
    );
  };

  const detectHeroLocation = () => {
    if (!navigator.geolocation) return;
    setDetectingHero(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        await resolveNearbyFromCoords(
          pos.coords.latitude,
          pos.coords.longitude,
        );
        setDetectingHero(false);
      },
      (err) => {
        console.warn("[Hero] detectHero GPS error:", err.code);
        setDetectingHero(false);
      },
      { maximumAge: 60000, timeout: 15000, enableHighAccuracy: false },
    );
  };

  const applyHeroCity = (label, lat, lng) => {
    // Show locality name in search bar but keep city as Jaipur for search/API
    setCityDisplay(label);
    setShowCityDrop(false);
    if (lat && lng && setReferenceCoords) setReferenceCoords({ lat, lng });
  };

  useEffect(() => {
    api
      .get("/categories/settings")
      .then((d) => setCats(d.categories || []))
      .catch(() => {});
  }, []);

  // Fetch section data
  useEffect(() => {
    const c = encodeURIComponent("Jaipur");
    Promise.all([
      api.get(`/listings/featured?city=${c}&limit=8`),
      api.get(`/listings/search?category=food-dining&city=${c}&limit=10`),
      api.get(`/listings/search?category=wellness-fitness&city=${c}&limit=10`),
      api.get(`/listings/search?category=real-estate&city=${c}&limit=6`),
      api.get(`/listings/offers?limit=20`),
      api.get(`/listings/search?category=beauty-wellness&city=${c}&limit=10`),
    ])
      .then(([f, d, w, p, o, b]) => {
        setFeatured(f.listings || []);
        setDining(d.listings || []);
        setWellness(w.listings || []);
        setProperties(p.listings || []);
        setOffers(o.offers || []);
        setBeauty(b.listings || []);
      })
      .catch(() => {});
  }, []);

  // Hydrate city from localStorage and listen for Navbar changes
  useEffect(() => {
    const saved = localStorage.getItem("selectedCity") || "Jaipur";
    setCity(saved);
    setCityDisplay(saved);
    const onStorage = (e) => {
      if (e.key === "selectedCity" && e.newValue) {
        setCity(e.newValue);
        setCityDisplay(e.newValue);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // When GPS resolves an area name, show it in the hero city pill too
  useEffect(() => {
    if (areaLabel) setCityDisplay(areaLabel);
  }, [areaLabel]);

  const isJaipur = !city || city.toLowerCase() === "jaipur";

  useEffect(() => {
    if (!isJaipur) {
      setNearby([]);
      setLoading(false);
      return;
    }
    const fetchNearby = async () => {
      setLoading(true);
      try {
        // Use referenceCoords (set to GPS when available, city center otherwise)
        if (referenceCoords) {
          const data = await api.get("/listings/nearby", {
            params: {
              lat: referenceCoords.lat,
              lng: referenceCoords.lng,
              radius: 10000,
              limit: 3,
            },
          });
          const listings = data.listings || [];
          if (listings.length > 0) {
            setNearby(listings);
            return;
          }
        }
        // Default: city-based search
        const data = await api.get("/listings/search", {
          params: { city, limit: 3 },
        });
        setNearby(data.listings || []);
      } catch {
        setNearby([]);
      } finally {
        setLoading(false);
      }
    };
    fetchNearby();
  }, [referenceCoords, city, isJaipur]);

  return (
    <>
      <div>
        {/* ── HERO ── */}
        <section className={styles.hero}>
          {/* background blobs — clipped here so hero needs no overflow:hidden */}
          <div className={styles.heroBlobLayer}>
            <div className={styles.blob1} />
            <div className={styles.blob2} />
          </div>

          <div className={styles.heroInner}>
            <div className={styles.heroBadge}>
              🏙 Jaipur&apos;s Trusted Business Platform
            </div>

            <h1 className={styles.heroTitle}>
              Jaipur&apos;s Premium <span>Businesses</span>
              <br />
              &amp; Booking App
            </h1>
            <p className={styles.heroSub}>
              Doctors · Salons · Gyms · Restaurants · and more — book instantly
            </p>

            {/* ── Merged Search ── */}
            {/* cityDropRef on heroSearchBox so city dropdown + mobile pill are both inside it */}
            <div
              className={styles.heroSearchBox}
              ref={(el) => {
                searchRef.current = el;
                cityDropRef.current = el;
              }}
            >
              {/* Mobile location pill — shown above search bar on small screens, hidden on desktop */}
              <button
                className={styles.heroMobileLocation}
                onClick={openCityDrop}
              >
                <span
                  className={styles.heroMobileLocationDot}
                  style={
                    gpsLoading
                      ? {
                          background: "#f59e0b",
                          animation: "pulse 1s infinite",
                        }
                      : {}
                  }
                />
                <span>
                  {gpsLoading ? "Locating…" : cityDisplay || "Jaipur"}
                </span>
                <span className={styles.heroMobileLocationChevron}>▾</span>
              </button>
              <div className={styles.heroSearchInner}>
                {/* Clickable city pill — desktop only (on mobile it's the pill button above) */}
                <div className={styles.heroSearchCity}>
                  <button
                    className={styles.heroSearchCityBtn}
                    onClick={openCityDrop}
                  >
                    <span className={styles.heroSearchCityDot} />
                    <span className={styles.heroSearchCityLabel}>
                      {cityDisplay || "Jaipur"}
                    </span>
                    <span className={styles.heroSearchCityChevron}>▾</span>
                  </button>
                </div>
                {/* Search */}
                <span className={styles.heroSearchIcon}>🔍</span>
                <input
                  className={styles.heroSearchInput}
                  placeholder="Search businesses, services…"
                  value={heroQuery}
                  onChange={(e) => handleHeroInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleHeroSearch()}
                  onFocus={() =>
                    heroQuery.trim().length >= 2 && setShowSuggest(true)
                  }
                  autoComplete="off"
                />
                <button
                  className={styles.heroSearchBtn}
                  onClick={() => handleHeroSearch()}
                >
                  Search
                </button>
              </div>

              {/* Autocomplete dropdown */}
              {showSuggest &&
                (suggest.businesses.length > 0 ||
                  suggest.categories.length > 0) && (
                  <div className={styles.heroSugDrop}>
                    {suggest.categories.length > 0 && (
                      <>
                        <div className={styles.heroSugLabel}>Categories</div>
                        {suggest.categories.map((c) => (
                          <button
                            key={c.slug}
                            className={styles.heroSugItem}
                            onMouseDown={() => {
                              setShowSuggest(false);
                              trackClick({
                                query: heroQuery,
                                city,
                                source: "hero",
                                category: c.slug,
                              });
                              router.push(
                                `/search?category=${c.slug}&city=${encodeURIComponent(city)}`,
                              );
                            }}
                          >
                            <span>{c.emoji}</span>
                            <span>{c.label}</span>
                          </button>
                        ))}
                      </>
                    )}
                    {suggest.businesses.length > 0 && (
                      <>
                        <div className={styles.heroSugLabel}>Businesses</div>
                        {suggest.businesses.map((b) => (
                          <button
                            key={b._id}
                            className={styles.heroSugItem}
                            onMouseDown={() => {
                              setShowSuggest(false);
                              trackClick({
                                query: heroQuery,
                                city,
                                source: "hero",
                                listingId: b._id,
                                listingName: b.name,
                              });
                              router.push(`/listing/${b._id}`);
                            }}
                          >
                            <span>🏢</span>
                            <span className={styles.heroSugBizName}>
                              {b.name}
                              <small>
                                {b.subcategory} · {b.address?.city}
                              </small>
                            </span>
                          </button>
                        ))}
                      </>
                    )}
                    <button
                      className={styles.heroSugAll}
                      onMouseDown={() => handleHeroSearch()}
                    >
                      See all {suggest.total > 0 ? `${suggest.total} ` : ""}
                      results for "{heroQuery}" →
                    </button>
                  </div>
                )}

              {/* City dropdown — at heroSearchBox level so it aligns correctly on both mobile and desktop */}
              {showCityDrop && (
                <div className={styles.heroCityDrop}>
                  <button
                    className={styles.heroCityDetectBtn}
                    onMouseDown={detectHeroLocation}
                    disabled={detectingHero}
                  >
                    <span>{detectingHero ? "⏳" : "📍"}</span>
                    <span>
                      {detectingHero ? "Detecting…" : "Detect my location"}
                    </span>
                  </button>
                  <div className={styles.heroCityDropDivider} />
                  {nearbyLocalities.length > 0 && (
                    <>
                      <div className={styles.heroCityDropSec}>
                        📍 Nearby You
                      </div>
                      {nearbyLocalities.map((loc) => (
                        <button
                          key={loc.label}
                          className={styles.heroCityDropItem}
                          onMouseDown={() =>
                            applyHeroCity(loc.label, loc.lat, loc.lng)
                          }
                        >
                          {loc.label}
                        </button>
                      ))}
                      <div className={styles.heroCityDropDivider} />
                    </>
                  )}
                  <div className={styles.heroCityDropSec}>
                    🏙 Jaipur Localities
                  </div>
                  {JAIPUR_LOCALITIES.map((loc) => (
                    <button
                      key={loc.label}
                      className={styles.heroCityDropItem}
                      onMouseDown={() =>
                        applyHeroCity(loc.label, loc.lat, loc.lng)
                      }
                    >
                      {loc.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* ── City skyline ── */}
          <div className={styles.heroSkyline}>
            <svg
              viewBox="0 0 1440 160"
              preserveAspectRatio="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <g fill="rgba(255,255,255,0.07)">
                {/* left cluster */}
                <rect x="0" y="110" width="30" height="50" />
                <rect x="5" y="95" width="18" height="15" />
                <rect x="35" y="70" width="50" height="90" />
                <rect x="45" y="55" width="8" height="16" />
                <rect x="90" y="90" width="35" height="70" />
                <rect x="92" y="78" width="6" height="14" />
                <rect x="130" y="60" width="55" height="100" />
                <rect x="148" y="45" width="10" height="16" />
                <rect x="190" y="85" width="38" height="75" />
                <rect x="233" y="100" width="28" height="60" />
                {/* center cluster */}
                <rect x="265" y="50" width="65" height="110" />
                <rect x="282" y="35" width="12" height="16" />
                <rect x="335" y="75" width="45" height="85" />
                <rect x="385" y="55" width="70" height="105" />
                <rect x="408" y="40" width="10" height="16" />
                <rect x="460" y="80" width="40" height="80" />
                <rect x="505" y="65" width="55" height="95" />
                <rect x="565" y="40" width="75" height="120" />
                <rect x="590" y="25" width="12" height="16" />
                <rect x="645" y="70" width="42" height="90" />
                <rect x="692" y="55" width="60" height="105" />
                <rect x="710" y="40" width="8" height="16" />
                {/* right cluster */}
                <rect x="758" y="80" width="38" height="80" />
                <rect x="800" y="60" width="55" height="100" />
                <rect x="820" y="45" width="10" height="16" />
                <rect x="860" y="90" width="32" height="70" />
                <rect x="896" y="65" width="60" height="95" />
                <rect x="913" y="50" width="8" height="16" />
                <rect x="960" y="75" width="45" height="85" />
                <rect x="1010" y="50" width="70" height="110" />
                <rect x="1035" y="35" width="12" height="16" />
                <rect x="1085" y="80" width="40" height="80" />
                <rect x="1130" y="60" width="55" height="100" />
                <rect x="1190" y="45" width="65" height="115" />
                <rect x="1210" y="30" width="10" height="16" />
                <rect x="1260" y="75" width="42" height="85" />
                <rect x="1307" y="90" width="35" height="70" />
                <rect x="1347" y="65" width="50" height="95" />
                <rect x="1400" y="85" width="40" height="75" />
              </g>
              {/* ground line */}
              <rect
                x="0"
                y="158"
                width="1440"
                height="2"
                fill="rgba(255,255,255,0.1)"
              />
            </svg>
          </div>
        </section>

        {/* ── Category cards (float below hero) ── */}
        <div className={styles.heroCatsWrap}>
          <div className={styles.heroCatsRow}>
            {cats.slice(0, 5).map((cat) => (
              <Link
                key={cat.slug}
                href={`/category/${cat.slug}?city=${encodeURIComponent(city)}`}
                className={styles.heroCatCard}
              >
                <div
                  className={styles.heroCatCardIcon}
                  style={{ background: cat.bg }}
                >
                  {cat.emoji}
                </div>
                <span className={styles.heroCatCardLabel}>{cat.label}</span>
              </Link>
            ))}
            <Link
              href="/search"
              className={`${styles.heroCatCard} ${styles.heroCatCardViewAll}`}
            >
              <div
                className={styles.heroCatCardIcon}
                style={{
                  background: "linear-gradient(135deg,#E8763A,#f97316)",
                }}
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M4 6h16M4 10h10M4 14h13M4 18h7"
                    stroke="white"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
              <span className={styles.heroCatCardLabel}>View all</span>
            </Link>
          </div>
        </div>

        {/* Stats bar — commented out
      <div className={styles.statsBar}>
        {[
          { num: "500+", label: "Businesses", icon: "🏢" },
          { num: "15+",  label: "Categories", icon: "📂" },
          { num: "4.8★", label: "Avg Rating",  icon: "⭐" },
          { num: "₹1999", label: "Premium Listing", icon: "💎" },
        ].map((s, i, arr) => (
          <div key={s.label} className={styles.statsBarGroup}>
            <div className={styles.statsBarItem}>
              <span className={styles.statsBarIcon}>{s.icon}</span>
              <span className={styles.statsBarNum}>{s.num}</span>
              <span className={styles.statsBarLabel}>{s.label}</span>
            </div>
            {i < arr.length - 1 && <div className={styles.statsBarDiv} />}
          </div>
        ))}
      </div>
      */}

        <div className={styles.main}>
          {/* ── TRUST STRIP ── */}
          <div className={styles.trustStrip}>
            {[
              {
                icon: "✅",
                title: "Verified Businesses",
                sub: "100% verified  premium listings you can trust",
              },
              {
                icon: "🚀",
                title: "Instant Booking",
                sub: "Instatnt & hassle-free booking",
              },
              {
                icon: "🏷",
                title: "Exclusive Deals",
                sub: "Exclusive deals on verified bookings",
              },
              {
                icon: "⭐",
                title: "Genuine Reviews",
                sub: "Authentic review for confident booking",
              },
            ].map((t) => (
              <div key={t.title} className={styles.trustCard}>
                <div className={styles.trustIconWrap}>{t.icon}</div>
                <div style={{ minWidth: 0 }}>
                  <p className={styles.trustTitle}>{t.title}</p>
                  <p className={styles.trustSub}>{t.sub}</p>
                </div>
              </div>
            ))}
          </div>

          {/* ── FEATURED BUSINESSES ── */}
          <div className={styles.homeSection}>
            <div className={styles.secHeader}>
              <div className={styles.secTitleWrap}>
                <span
                  className={styles.secBadge}
                  style={{
                    background: "linear-gradient(135deg,#f59e0b,#f97316)",
                  }}
                >
                  ⭐ Featured
                </span>
                <span className="section-title">Featured Businesses</span>
              </div>
              <Link href="/search" className="see-all">
                Browse all →
              </Link>
            </div>
            <div className={styles.hScroll}>
              {(featured.length > 0
                ? featured
                : [
                    {
                      _id: null,
                      name: "AC Repair Pro",
                      subcategory: "AC Repair",
                      grad: "#1B3A6B,#2a5298",
                      emoji: "❄️",
                      category: "home-services",
                    },
                    {
                      _id: null,
                      name: "Glow Spa & Massage",
                      subcategory: "Spa",
                      grad: "#C026D3,#9333ea",
                      emoji: "💆",
                      category: "beauty-wellness",
                    },
                    {
                      _id: null,
                      name: "QuickFix Garage",
                      subcategory: "Car Service",
                      grad: "#E8763A,#f59e0b",
                      emoji: "🚗",
                      category: "auto-vehicles",
                    },
                    {
                      _id: null,
                      name: "Zen Yoga Studio",
                      subcategory: "Yoga Class",
                      grad: "#0F6E56,#10b981",
                      emoji: "🧘",
                      category: "wellness-fitness",
                    },
                    {
                      _id: null,
                      name: "The Pizza Corner",
                      subcategory: "Pizza Place",
                      grad: "#ff6b35,#f7931e",
                      emoji: "🍕",
                      category: "food-dining",
                    },
                    {
                      _id: null,
                      name: "Elite Interiors",
                      subcategory: "Interior Design",
                      grad: "#7C3AED,#a855f7",
                      emoji: "🛋",
                      category: "real-estate",
                    },
                    {
                      _id: null,
                      name: "PowerGrid Electric",
                      subcategory: "Electrician",
                      grad: "#f59e0b,#f97316",
                      emoji: "⚡",
                      category: "home-services",
                    },
                    {
                      _id: null,
                      name: "Dream Weddings",
                      subcategory: "Wedding Planner",
                      grad: "#C026D3,#ec4899",
                      emoji: "💒",
                      category: "events-media",
                    },
                  ]
              ).map((b, i) => {
                const isReal = !!b._id;
                const photo = b.photos?.[0]?.url;
                const areaCity = isReal ? getCardLocation(b) : "";
                const grad = b.grad || "#1B3A6B,#2a5298";
                return (
                  <div
                    key={b._id || i}
                    className={`${styles.lifestyleCard} ${!isReal ? styles.lifestyleCardPlaceholder : ""}`}
                  >
                    <Link
                      href={isReal ? `/listing/${b._id}` : "#"}
                      style={{ textDecoration: "none", display: "block" }}
                    >
                      <div className={styles.lifestyleCardImg}>
                        {photo ? (
                          <img
                            src={photo}
                            alt={b.name}
                            style={{
                              width: "100%",
                              height: "100%",
                              objectFit: "cover",
                            }}
                            loading="lazy"
                          />
                        ) : (
                          <div
                            style={{
                              width: "100%",
                              height: "100%",
                              background: `linear-gradient(135deg,${grad})`,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              fontSize: 36,
                            }}
                          >
                            {b.emoji || "🏢"}
                          </div>
                        )}
                        {b.featured && (
                          <div className={styles.featuredBadge}>
                            ⭐ Featured
                          </div>
                        )}
                        {(b.rating || 0) > 0 && (
                          <div className={styles.lifestyleRatingBadge}>
                            ★ {b.rating?.toFixed(1)}
                          </div>
                        )}
                        {b.isApproved && (
                          <div className={styles.lifestyleVerifiedBadge}>
                            ✓ Verified
                          </div>
                        )}
                      </div>
                      <div className={styles.lifestyleCardBody}>
                        <p className={styles.lifestyleCardName}>{b.name}</p>
                        <p className={styles.lifestyleCardSub}>
                          {b.subcategory}
                        </p>
                        {areaCity && (
                          <p className={styles.lifestyleCardLoc}>
                            📍 {areaCity}
                          </p>
                        )}
                      </div>
                    </Link>
                    {isReal && (
                      <div className={styles.cardActions}>
                        {b.phone && (
                          <button
                            className={styles.cardActionCall}
                            onClick={gateAction(
                              "Login to view the contact number and call this business",
                              () => window.open(`tel:${b.phone}`),
                            )}
                          >
                            📞 Call
                          </button>
                        )}
                        {b.bookingEnabled && (
                          <button
                            className={styles.cardActionBook}
                            onClick={(e) => openBooking(e, b)}
                          >
                            <CalIcon size={13} style={{ marginRight: 4 }} /> Book
                          </button>
                        )}
                        <button
                          className={styles.cardActionShare}
                          onClick={(e) => handleShare(e, b)}
                        >
                          ⤴ Share
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* ── EXCLUSIVE OFFERS ── */}
          {(() => {
            const PLACEHOLDER_OFFERS = [
              {
                label: "City Restaurant",
                sub: "Multi Cuisine · Jaipur",
                emoji: "🍽",
                grad: "#ff6b35,#f7931e",
                offer: "20% off today",
                rating: 4.5,
              },
              {
                label: "Glow Salon",
                sub: "Beauty & Grooming",
                emoji: "💅",
                grad: "#C026D3,#a855f7",
                offer: "Buy 1 Get 1 Free",
                rating: 4.2,
              },
              {
                label: "Gold's Gym",
                sub: "Wellness & Fitness",
                emoji: "💪",
                grad: "#0F6E56,#10b981",
                offer: "Free trial week",
                rating: 4.7,
              },
              {
                label: "QuickFix Home",
                sub: "Home Services",
                emoji: "🔧",
                grad: "#1B3A6B,#2a5298",
                offer: "Flat ₹100 off",
                rating: 4.3,
              },
              {
                label: "Hotel Grand",
                sub: "Hotels & Stays",
                emoji: "🏨",
                grad: "#7C3AED,#6d28d9",
                offer: "15% weekend deal",
                rating: 4.6,
              },
            ];
            const sorted =
              offerSort === "rating"
                ? [...offers].sort((a, b) => (b.rating || 0) - (a.rating || 0))
                : offers; // priority sort comes from API already
            const displayOffers = sorted.slice(0, 5);
            const hasReal = displayOffers.length > 0;
            const items = hasReal ? displayOffers : PLACEHOLDER_OFFERS;

            return (
              <div className={styles.homeSection}>
                <div className={styles.secHeader}>
                  <div className={styles.secTitleWrap}>
                    <span
                      className={styles.secBadge}
                      style={{
                        background: "linear-gradient(135deg,#E8763A,#f97316)",
                      }}
                    >
                      🏷 Exclusive
                    </span>
                    <span className="section-title">Offers &amp; Deals</span>
                  </div>
                  <Link href="/offers" className="see-all">
                    See all {offers.length > 0 ? `(${offers.length})` : ""} →
                  </Link>
                </div>

                {/* Sort pills */}
                <div className={styles.offerSortRow}>
                  {[
                    { key: "priority", label: "⭐ Top Picks" },
                    { key: "rating", label: "🏆 Highest Rated" },
                  ].map((s) => (
                    <button
                      key={s.key}
                      className={`${styles.offerSortPill} ${offerSort === s.key ? styles.offerSortPillActive : ""}`}
                      onClick={() => setOfferSort(s.key)}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>

                <div className={styles.hScroll}>
                  {items.map((b, i) => {
                    const isReal = !!b._id;
                    const img = b.offer?.image || b.photos?.[0]?.url;
                    const catEmoji =
                      b.category === "food-dining"
                        ? "🍽"
                        : b.category === "beauty-wellness"
                          ? "💅"
                          : b.category === "wellness-fitness"
                            ? "💪"
                            : b.category === "real-estate"
                              ? "🏠"
                              : b.emoji || "🏢";
                    const grad =
                      b.grad ||
                      (b.category === "food-dining"
                        ? "#ff6b35,#f7931e"
                        : b.category === "wellness-fitness"
                          ? "#0F6E56,#10b981"
                          : "#7C3AED,#a855f7");
                    const offerText = b.offer?.text || b.offer;
                    const areaCity = isReal ? getCardLocation(b) : b.loc || "";
                    return (
                      <div
                        className={`${styles.offerCardLg} ${!isReal ? styles.offerCardPlaceholder : ""}`}
                        key={b._id || i}
                      >
                        <Link
                          href={isReal ? `/listing/${b._id}` : "#"}
                          style={{ textDecoration: "none", display: "block" }}
                        >
                          <div className={styles.offerCardLgImg}>
                            {img ? (
                              <img
                                src={img}
                                alt={b.name || b.label}
                                style={{
                                  width: "100%",
                                  height: "100%",
                                  objectFit: "cover",
                                }}
                                loading="lazy"
                              />
                            ) : (
                              <div
                                style={{
                                  width: "100%",
                                  height: "100%",
                                  background: `linear-gradient(135deg,${grad})`,
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  fontSize: 44,
                                }}
                              >
                                {catEmoji}
                              </div>
                            )}
                            {(b.rating || 0) > 0 && (
                              <div className={styles.offerCardRatingBadge}>
                                ★ {b.rating?.toFixed(1)}
                              </div>
                            )}
                            {b.isApproved && (
                              <div className={styles.offerCardVerified}>
                                ✓ Verified
                              </div>
                            )}
                            <div className={styles.offerCardLgBadge}>
                              🏷 {offerText}
                            </div>
                          </div>
                          <div className={styles.offerCardLgBody}>
                            <p className={styles.offerCardLgName}>
                              {b.name || b.label}
                            </p>
                            <p className={styles.offerCardLgSub}>
                              {b.subcategory ||
                                b.sub ||
                                b.category?.replace(/-/g, " ")}
                            </p>
                            {areaCity && (
                              <p className={styles.offerCardLgLoc}>
                                📍 {areaCity}
                              </p>
                            )}
                          </div>
                        </Link>
                        {isReal && (
                          <div className={styles.cardActions}>
                            {b.phone && (
                              <button
                                className={styles.cardActionCall}
                                onClick={gateAction(
                                  "Login to view the contact number and call this business",
                                  () => window.open(`tel:${b.phone}`),
                                )}
                              >
                                📞 Call
                              </button>
                            )}
                            {b.bookingEnabled && (
                              <button
                                className={styles.cardActionBook}
                                onClick={(e) => openBooking(e, b)}
                              >
                                <CalIcon size={13} style={{ marginRight: 4 }} /> Book
                              </button>
                            )}
                            <button
                              className={styles.cardActionShare}
                              onClick={(e) => handleShare(e, b)}
                            >
                              ⤴ Share
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {offers.length > 5 && (
                  <div style={{ textAlign: "center", marginTop: 12 }}>
                    <Link href="/offers" className={styles.offerSeeMore}>
                      View all {offers.length} offers →
                    </Link>
                  </div>
                )}
              </div>
            );
          })()}

          {/* ── LIFESTYLE ── */}
          {true && (
            <div className={styles.homeSection}>
              <div className={styles.secHeader}>
                <div className={styles.secTitleWrap}>
                  <span
                    className={styles.secBadge}
                    style={{
                      background: "linear-gradient(135deg,#0F6E56,#10b981)",
                    }}
                  >
                    ✨ Explore
                  </span>
                  <span className="section-title">Lifestyle</span>
                </div>
              </div>
              <div className={styles.lifestyleTabs}>
                {[
                  { key: "dining", label: "🍽 Dining", slug: "food-dining" },
                  {
                    key: "wellness",
                    label: "💪 Gym & Wellness",
                    slug: "wellness-fitness",
                  },
                  {
                    key: "beauty",
                    label: "💅 Beauty & Grooming",
                    slug: "beauty-wellness",
                  },
                  {
                    key: "nightlife",
                    label: "🌙 Nightlife",
                    slug: "food-dining",
                  },
                ].map((t) => (
                  <button
                    key={t.key}
                    className={`${styles.lifestyleTab} ${lifestyleTab === t.key ? styles.lifestyleTabActive : ""}`}
                    onClick={() => setLifestyleTab(t.key)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              {(() => {
                const NIGHTLIFE_SUBS = [
                  "bar-lounge",
                  "pub",
                  "night-club",
                  "restro-bar",
                  "Bar & Lounge",
                  "Pub",
                  "Night Club",
                  "Restro-Bar",
                ];
                const PLACEHOLDERS = {
                  dining: [
                    {
                      name: "City Restaurant",
                      bg: "#E8763A,#f97316",
                      emoji: "🍽",
                      sub: "Multi Cuisine",
                      city: "Jaipur",
                    },
                    {
                      name: "Spice Garden",
                      bg: "#ff6b35,#f7931e",
                      emoji: "🍛",
                      sub: "North Indian",
                      city: "Jaipur",
                    },
                    {
                      name: "The Pizza Co.",
                      bg: "#C026D3,#a855f7",
                      emoji: "🍕",
                      sub: "Pizza Place",
                      city: "Jaipur",
                    },
                    {
                      name: "Cafe Mocha",
                      bg: "#0F6E56,#10b981",
                      emoji: "☕",
                      sub: "Cafe",
                      city: "Jaipur",
                    },
                    {
                      name: "Biryani House",
                      bg: "#E8763A,#f97316",
                      emoji: "🍲",
                      sub: "Biryani House",
                      city: "Jaipur",
                    },
                  ],
                  wellness: [
                    {
                      name: "Gold's Gym",
                      bg: "#0F6E56,#10b981",
                      emoji: "💪",
                      sub: "Gym",
                      city: "Jaipur",
                    },
                    {
                      name: "Yoga Studio",
                      bg: "#7C3AED,#a855f7",
                      emoji: "🧘",
                      sub: "Yoga Class",
                      city: "Jaipur",
                    },
                    {
                      name: "Zumba Zone",
                      bg: "#C026D3,#ec4899",
                      emoji: "💃",
                      sub: "Dance Studio",
                      city: "Jaipur",
                    },
                    {
                      name: "CrossFit Hub",
                      bg: "#1B3A6B,#2a5298",
                      emoji: "🏋️",
                      sub: "CrossFit",
                      city: "Jaipur",
                    },
                    {
                      name: "Pilates Plus",
                      bg: "#0F6E56,#10b981",
                      emoji: "🤸",
                      sub: "Pilates",
                      city: "Jaipur",
                    },
                  ],
                  beauty: [
                    {
                      name: "Glow Salon",
                      bg: "#C026D3,#ec4899",
                      emoji: "💅",
                      sub: "Ladies Salon",
                      city: "Jaipur",
                    },
                    {
                      name: "The Spa House",
                      bg: "#7C3AED,#a855f7",
                      emoji: "🧖",
                      sub: "Spa",
                      city: "Jaipur",
                    },
                    {
                      name: "Men's Grooming",
                      bg: "#1B3A6B,#2a5298",
                      emoji: "✂️",
                      sub: "Men's Salon",
                      city: "Jaipur",
                    },
                    {
                      name: "Nail Studio",
                      bg: "#C026D3,#ec4899",
                      emoji: "💅",
                      sub: "Nail Studio",
                      city: "Jaipur",
                    },
                    {
                      name: "Bridal Studio",
                      bg: "#E8763A,#f97316",
                      emoji: "👰",
                      sub: "Bridal Makeup",
                      city: "Jaipur",
                    },
                  ],
                  nightlife: [
                    {
                      name: "The Rooftop Bar",
                      bg: "#1a0533,#6d28d9",
                      emoji: "🍸",
                      sub: "Bar & Lounge",
                      city: "Jaipur",
                    },
                    {
                      name: "Club Velocity",
                      bg: "#0d0d2b,#4a1fa8",
                      emoji: "🎵",
                      sub: "Night Club",
                      city: "Jaipur",
                    },
                    {
                      name: "Pub Republic",
                      bg: "#1a0533,#7C3AED",
                      emoji: "🍺",
                      sub: "Pub",
                      city: "Jaipur",
                    },
                    {
                      name: "Restro Vibes",
                      bg: "#2d1060,#E8763A",
                      emoji: "🌙",
                      sub: "Restro-Bar",
                      city: "Jaipur",
                    },
                  ],
                };
                const TAB_CONFIG = {
                  dining: {
                    data: dining,
                    bg: "#E8763A,#f97316",
                    emoji: "🍽",
                    slug: "food-dining",
                    label: "Dining",
                  },
                  wellness: {
                    data: wellness,
                    bg: "#0F6E56,#10b981",
                    emoji: "💪",
                    slug: "wellness-fitness",
                    label: "Gym & Wellness",
                  },
                  beauty: {
                    data: beauty,
                    bg: "#C026D3,#ec4899",
                    emoji: "💅",
                    slug: "beauty-wellness",
                    label: "Beauty & Grooming",
                  },
                  nightlife: {
                    data: dining.filter((b) =>
                      NIGHTLIFE_SUBS.includes(b.subcategory),
                    ),
                    bg: "#1a0533,#6d28d9",
                    emoji: "🌙",
                    slug: "food-dining",
                    label: "Nightlife",
                  },
                };
                const {
                  data: activeData,
                  bg,
                  emoji,
                  slug,
                  label,
                } = TAB_CONFIG[lifestyleTab];
                const items =
                  activeData.length > 0
                    ? activeData
                    : PLACEHOLDERS[lifestyleTab];
                return (
                  <>
                    <div className={styles.hScroll}>
                      {items.map((b, i) => {
                        const isReal = !!b._id;
                        const photo = b.photos?.[0]?.url;
                        const areaCity = isReal
                          ? getCardLocation(b)
                          : b.city || "";
                        return (
                          <div
                            key={b._id || i}
                            className={`${styles.lifestyleCard} ${!isReal ? styles.lifestyleCardPlaceholder : ""}`}
                          >
                            <Link
                              href={isReal ? `/listing/${b._id}` : "#"}
                              style={{
                                textDecoration: "none",
                                display: "block",
                              }}
                            >
                              <div className={styles.lifestyleCardImg}>
                                {photo ? (
                                  <img
                                    src={photo}
                                    alt={b.name}
                                    style={{
                                      width: "100%",
                                      height: "100%",
                                      objectFit: "cover",
                                    }}
                                    loading="lazy"
                                  />
                                ) : (
                                  <div
                                    style={{
                                      width: "100%",
                                      height: "100%",
                                      background: `linear-gradient(135deg,${b.bg || bg})`,
                                      display: "flex",
                                      alignItems: "center",
                                      justifyContent: "center",
                                      fontSize: 38,
                                    }}
                                  >
                                    {b.emoji || emoji}
                                  </div>
                                )}
                                {(b.rating || 0) > 0 && (
                                  <div className={styles.lifestyleRatingBadge}>
                                    ★ {b.rating?.toFixed(1)}
                                  </div>
                                )}
                                {b.isApproved && (
                                  <div
                                    className={styles.lifestyleVerifiedBadge}
                                  >
                                    ✓ Verified
                                  </div>
                                )}
                              </div>
                              <div className={styles.lifestyleCardBody}>
                                <p className={styles.lifestyleCardName}>
                                  {b.name}
                                </p>
                                <p className={styles.lifestyleCardSub}>
                                  {b.subcategory || b.sub}
                                </p>
                                {areaCity && (
                                  <p className={styles.lifestyleCardLoc}>
                                    📍 {areaCity}
                                  </p>
                                )}
                              </div>
                            </Link>
                            {isReal && (
                              <div className={styles.cardActions}>
                                {b.phone && (
                                  <button
                                    className={styles.cardActionCall}
                                    onClick={gateAction(
                                      "Login to view the contact number and call this business",
                                      () => window.open(`tel:${b.phone}`),
                                    )}
                                  >
                                    📞 Call
                                  </button>
                                )}
                                {b.bookingEnabled && (
                                  <button
                                    className={styles.cardActionBook}
                                    onClick={(e) => openBooking(e, b)}
                                  >
                                    <CalIcon size={13} style={{ marginRight: 4 }} /> Book
                                  </button>
                                )}
                                <button
                                  className={styles.cardActionShare}
                                  onClick={(e) => handleShare(e, b)}
                                >
                                  ⤴ Share
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    <div style={{ textAlign: "right", marginTop: 8 }}>
                      <Link href={`/category/${slug}`} className="see-all">
                        View all {label} →
                      </Link>
                    </div>
                  </>
                );
              })()}
            </div>
          )}

          {/* ── PROPERTIES ── */}
          {true && (
            <div className={styles.homeSection}>
              <div className={styles.secHeader}>
                <div className={styles.secTitleWrap}>
                  <span
                    className={styles.secBadge}
                    style={{
                      background: "linear-gradient(135deg,#1B3A6B,#2a5298)",
                    }}
                  >
                    🏠 Real Estate
                  </span>
                  <span className="section-title">Properties in Jaipur</span>
                </div>
                <Link href="/category/real-estate" className="see-all">
                  See all →
                </Link>
              </div>
              <div className={styles.hScroll}>
                {(properties.length > 0
                  ? properties
                  : [
                      {
                        _id: null,
                        name: "Luxury Villa, Malviya Nagar",
                        subcategory: "Villa / Bungalow",
                        loc: "Malviya Nagar",
                        grad: "#1B3A6B,#2a5298",
                        emoji: "🏡",
                      },
                      {
                        _id: null,
                        name: "2BHK Flat, Vaishali Nagar",
                        subcategory: "Flat / Apartment",
                        loc: "Vaishali Nagar",
                        grad: "#0F6E56,#10b981",
                        emoji: "🏢",
                      },
                      {
                        _id: null,
                        name: "Commercial Space, C-Scheme",
                        subcategory: "Office Space",
                        loc: "C-Scheme",
                        grad: "#7C3AED,#a855f7",
                        emoji: "🏬",
                      },
                      {
                        _id: null,
                        name: "Plot for Sale, Jagatpura",
                        subcategory: "Plot / Land",
                        loc: "Jagatpura",
                        grad: "#E8763A,#f97316",
                        emoji: "🌍",
                      },
                      {
                        _id: null,
                        name: "PG / Hostel, Mansarovar",
                        subcategory: "PG / Hostel",
                        loc: "Mansarovar",
                        grad: "#C026D3,#ec4899",
                        emoji: "🛏",
                      },
                    ]
                ).map((b, i) => {
                  const isReal = !!b._id;
                  const photo = b.photos?.[0]?.url;
                  const areaCity = isReal
                    ? getCardLocation(b)
                    : b.loc
                      ? `${b.loc}, Jaipur`
                      : "";
                  return (
                    <div
                      key={b._id || i}
                      className={`${styles.propCard} ${!isReal ? styles.propCardPlaceholder : ""}`}
                    >
                      <Link
                        href={isReal ? `/listing/${b._id}` : "#"}
                        style={{ textDecoration: "none", display: "block" }}
                      >
                        <div className={styles.propCardImg}>
                          {photo ? (
                            <img
                              src={photo}
                              alt={b.name}
                              style={{
                                width: "100%",
                                height: "100%",
                                objectFit: "cover",
                              }}
                              loading="lazy"
                            />
                          ) : (
                            <div
                              style={{
                                width: "100%",
                                height: "100%",
                                background: `linear-gradient(135deg,${b.grad || "#1B3A6B,#2a5298"})`,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontSize: 36,
                              }}
                            >
                              {b.emoji || "🏢"}
                            </div>
                          )}
                          {(b.rating || 0) > 0 && (
                            <div className={styles.lifestyleRatingBadge}>
                              ★ {b.rating?.toFixed(1)}
                            </div>
                          )}
                          {b.isApproved && (
                            <div className={styles.lifestyleVerifiedBadge}>
                              ✓ Verified
                            </div>
                          )}
                        </div>
                        <div className={styles.propCardBody}>
                          <p className={styles.propCardName}>{b.name}</p>
                          <p className={styles.propCardType}>
                            {b.subcategory || "Property"}
                          </p>
                          {areaCity && (
                            <p className={styles.propCardLoc}>📍 {areaCity}</p>
                          )}
                        </div>
                      </Link>
                      {isReal && (
                        <div className={styles.cardActions}>
                          {b.phone && (
                            <button
                              className={styles.cardActionCall}
                              onClick={gateAction(
                                "Login to view the contact number and call this business",
                                () => window.open(`tel:${b.phone}`),
                              )}
                            >
                              📞 Call
                            </button>
                          )}
                          {b.bookingEnabled && (
                            <button
                              className={styles.cardActionBook}
                              onClick={(e) => openBooking(e, b)}
                            >
                              <CalIcon size={13} style={{ marginRight: 4 }} /> Book
                            </button>
                          )}
                          <button
                            className={styles.cardActionShare}
                            onClick={(e) => handleShare(e, b)}
                          >
                            ⤴ Share
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* CATEGORIES */}
          {/* <div className={styles.catsSection}>
          <div className={styles.secHeader}>
            <span className="section-title">Browse All Categories</span>
            <Link href="/search" className="see-all">
              View all →
            </Link>
          </div>
          <div className={styles.catsGrid}>
            {cats.map((cat) => (
              <Link
                key={cat.slug}
                href={`/category/${cat.slug}`}
                className={styles.catCard}
              >
                <div className={styles.catIcon} style={{ background: cat.bg }}>
                  {cat.emoji}
                </div>
                <span className={styles.catLabel}>{cat.label}</span>
              </Link>
            ))}
          </div>
        </div> */}

          {/* NEARBY — real API */}
          <div className={styles.nearbySection}>
            <div className={styles.secHeader}>
              <div className={styles.nearbyTitle}>
                <span className={styles.liveGreen} />
                <span className="section-title">Businesses Near You</span>
                {!loading && nearby.length > 0 && (
                  <span className={styles.liveBadge}>Live</span>
                )}
              </div>
              <Link href="/nearby" className="see-all">
                See all →
              </Link>
            </div>

            {!isJaipur ? (
              <div
                className={styles.nearbyEmpty}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                  background: "linear-gradient(135deg,#fff7ed,#fff3e0)",
                  border: "1.5px solid #f5c97a",
                  borderRadius: 14,
                  padding: "16px 20px",
                }}
              >
                <span style={{ fontSize: 28 }}>🚀</span>
                <div>
                  <strong style={{ color: "var(--navy)", fontSize: 14 }}>
                    Coming soon to {city}!
                  </strong>
                  <p
                    style={{
                      fontSize: 12,
                      color: "var(--muted)",
                      marginTop: 2,
                    }}
                  >
                    We're working hard to serve your city. Currently live in{" "}
                    <strong>Jaipur</strong>.
                  </p>
                  <button
                    style={{
                      marginTop: 8,
                      background: "var(--orange)",
                      color: "white",
                      border: "none",
                      padding: "6px 14px",
                      borderRadius: 7,
                      fontWeight: 700,
                      fontSize: 11,
                      cursor: "pointer",
                      fontFamily: "inherit",
                    }}
                    onClick={() => {
                      localStorage.setItem("selectedCity", "Jaipur");
                      window.dispatchEvent(
                        new StorageEvent("storage", {
                          key: "selectedCity",
                          newValue: "Jaipur",
                        }),
                      );
                    }}
                  >
                    Browse Jaipur businesses →
                  </button>
                </div>
              </div>
            ) : loading ? (
              <div className={styles.nearbyList}>
                {[1, 2, 3].map((i) => (
                  <div key={i} className={styles.nearbySkel} />
                ))}
              </div>
            ) : nearby.length === 0 ? (
              <div className={styles.nearbyEmpty}>
                <p>No businesses found near you yet.</p>
                <Link href="/search">Browse all businesses →</Link>
              </div>
            ) : (
              <div className={styles.nearbyList}>
                {nearby.map((b, i) => (
                  <Link
                    key={b._id}
                    href={`/listing/${b._id}`}
                    className={styles.nearbyCard}
                  >
                    <div
                      className={styles.nearbyPhoto}
                      style={{ background: COLORS[i % COLORS.length] }}
                    >
                      {b.photos?.[0]?.url ? (
                        <img
                          src={b.photos[0].url}
                          alt={b.name}
                          loading="lazy"
                          style={{
                            width: "100%",
                            height: "100%",
                            objectFit: "cover",
                            borderRadius: 10,
                          }}
                        />
                      ) : (
                        b.name?.charAt(0).toUpperCase()
                      )}
                    </div>
                    <div className={styles.nearbyInfo}>
                      <div className={styles.nearbyName}>{b.name}</div>
                      <div className={styles.nearbySub}>
                        {b.subcategory || b.category} · {b.address?.city}
                      </div>
                      <div className={styles.nearbyBadges}>
                        {b.verified && (
                          <span className="badge badge-green">✓ Verified</span>
                        )}
                        {(() => {
                          const km =
                            b.distance != null
                              ? b.distance / 1000
                              : referenceCoords &&
                                  b.location?.coordinates?.length === 2
                                ? haversineKm(
                                    referenceCoords.lat,
                                    referenceCoords.lng,
                                    b.location.coordinates[1],
                                    b.location.coordinates[0],
                                  )
                                : null;
                          return km != null && km < 100 ? (
                            <span className="badge badge-orange">
                              📍 {km.toFixed(1)} km away
                            </span>
                          ) : null;
                        })()}
                        {b.offer?.text && (
                          <span
                            style={{
                              display: "inline-block",
                              background:
                                "linear-gradient(90deg,#fff4e0,#ffe8c0)",
                              color: "#92550A",
                              fontSize: "9px",
                              fontWeight: 800,
                              padding: "2px 7px",
                              borderRadius: 5,
                              border: "1px solid #f5c97a",
                              whiteSpace: "nowrap",
                              maxWidth: 140,
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            }}
                          >
                            🏷 {b.offer.text}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className={styles.nearbyRating}>
                      {b.reviewCount > 0 && (
                        <>
                          <div
                            className={styles.rBadge}
                            style={{
                              background:
                                b.rating >= 4.5 ? "#16a34a" : "#E8763A",
                            }}
                          >
                            ★ {b.rating?.toFixed(1)}
                          </div>
                          <div className={styles.rCount}>
                            {b.reviewCount} reviews
                          </div>
                        </>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* CTA */}
          <div className={styles.ctaBanner}>
            <div>
              <p className={styles.ctaLabel}>For Business Owners</p>
              <h2 className={styles.ctaTitle}>
                Get a Premium Listing on Navsankalp
              </h2>
              <p className={styles.ctaSub}>
                Join businesses already getting calls, bookings &amp; leads
                daily.
              </p>
            </div>
            <Link href="/list-your-business" className={styles.ctaBtn}>
              💎 List Your Business →
            </Link>
          </div>
        </div>
      </div>

      {/* ── BOOKING MODAL ── */}
      {bookingModal && (
        <div
          className={styles.bookingOverlay}
          onClick={() => setBookingModal(null)}
        >
          <div
            className={styles.bookingModal}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.bookingModalHead}>
              <p className={styles.bookingModalTitle}>
                Book at {bookingModal.name}
              </p>
              <p className={styles.bookingModalSub}>
                {bookingModal.subcategory} ·{" "}
                {bookingModal.address?.city || "Jaipur"}
              </p>
            </div>
            {bookingDone ? (
              <div className={styles.bookingSuccess}>
                <div className={styles.bookingSuccessIcon}>✅</div>
                <p className={styles.bookingSuccessTitle}>Booking Confirmed!</p>
                <p className={styles.bookingSuccessSub}>
                  The business will contact you to confirm your slot.
                </p>
                <button
                  className={styles.bookingModalSubmit}
                  style={{ marginTop: 16, width: "100%" }}
                  onClick={() => setBookingModal(null)}
                >
                  Done
                </button>
              </div>
            ) : (
              <>
                <div className={styles.bookingModalBody}>
                  <div className={styles.bookingModalRow}>
                    <div style={{ flex: 1 }}>
                      <p className={styles.bookingModalLabel}>Date *</p>
                      <input
                        type="date"
                        className={styles.bookingModalInput}
                        min={new Date().toISOString().split("T")[0]}
                        value={bookingForm.date}
                        onChange={(e) =>
                          setBookingForm((p) => ({
                            ...p,
                            date: e.target.value,
                          }))
                        }
                      />
                    </div>
                    <div style={{ flex: 1 }}>
                      <p className={styles.bookingModalLabel}>Time *</p>
                      <input
                        type="time"
                        className={styles.bookingModalInput}
                        value={bookingForm.time}
                        onChange={(e) =>
                          setBookingForm((p) => ({
                            ...p,
                            time: e.target.value,
                          }))
                        }
                      />
                    </div>
                  </div>
                  <div>
                    <p className={styles.bookingModalLabel}>Your Name *</p>
                    <input
                      className={styles.bookingModalInput}
                      placeholder="Full name"
                      value={bookingForm.contactName}
                      onChange={(e) =>
                        setBookingForm((p) => ({
                          ...p,
                          contactName: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div>
                    <p className={styles.bookingModalLabel}>Phone *</p>
                    <input
                      className={styles.bookingModalInput}
                      placeholder="10-digit mobile number"
                      type="tel"
                      value={bookingForm.contactPhone}
                      onChange={(e) =>
                        setBookingForm((p) => ({
                          ...p,
                          contactPhone: e.target.value
                            .replace(/\D/g, "")
                            .slice(0, 10),
                        }))
                      }
                    />
                  </div>
                  <div>
                    <p className={styles.bookingModalLabel}>Notes (optional)</p>
                    <input
                      className={styles.bookingModalInput}
                      placeholder="Any specific request..."
                      value={bookingForm.notes}
                      onChange={(e) =>
                        setBookingForm((p) => ({ ...p, notes: e.target.value }))
                      }
                    />
                  </div>
                </div>
                <div className={styles.bookingModalFoot}>
                  <button
                    className={styles.bookingModalCancel}
                    onClick={() => setBookingModal(null)}
                  >
                    Cancel
                  </button>
                  <button
                    className={styles.bookingModalSubmit}
                    disabled={
                      bookingLoading ||
                      !bookingForm.date ||
                      !bookingForm.time ||
                      !bookingForm.contactName ||
                      !bookingForm.contactPhone
                    }
                    onClick={handleBookSubmit}
                  >
                    {bookingLoading ? (
                      <Loader inline size="sm" />
                    ) : (
                      "Confirm Booking"
                    )}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {showLoginPrompt && (
        <LoginModal
          title={loginReason}
          onClose={() => setShowLoginPrompt(false)}
          onSuccess={() => setShowLoginPrompt(false)}
        />
      )}
    </>
  );
}
