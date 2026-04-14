"use client";
import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import api from "@/lib/api";
import styles from "./page.module.css";

const SORT_OPTIONS = [
  { key: "priority", label: "⭐ Top Picks" },
  { key: "rating",   label: "🏆 Highest Rated" },
  { key: "newest",   label: "🕐 Newest" },
];

const CAT_META = {
  "food-dining":      { emoji: "🍽", label: "Food & Dining" },
  "beauty-grooming":  { emoji: "💅", label: "Beauty & Grooming" },
  "beauty-wellness":  { emoji: "💅", label: "Beauty & Wellness" },
  "wellness-fitness": { emoji: "💪", label: "Wellness & Fitness" },
  "real-estate":      { emoji: "🏠", label: "Real Estate" },
  "home-services":    { emoji: "🔧", label: "Home Services" },
  "hotels-stays":     { emoji: "🏨", label: "Hotels & Stays" },
  "health-medical":   { emoji: "🏥", label: "Health & Medical" },
  "education":        { emoji: "📚", label: "Education" },
  "auto-vehicles":    { emoji: "🚗", label: "Auto & Vehicles" },
  "it-tech":          { emoji: "💻", label: "IT & Tech" },
  "events-media":     { emoji: "🎉", label: "Events & Media" },
  "shopping-retail":  { emoji: "🛍", label: "Shopping & Retail" },
};

export default function OffersPage() {
  const [offers, setOffers]       = useState([]);
  const [loading, setLoading]     = useState(true);
  const [sort, setSort]           = useState("priority");
  const [search, setSearch]       = useState("");
  const [activeCat, setActiveCat] = useState("all");
  const [activeSub, setActiveSub] = useState("all");

  useEffect(() => {
    api.get("/listings/offers?limit=100")
      .then(d => setOffers(d.offers || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // Derive unique categories from loaded offers
  const categories = useMemo(() => {
    const seen = new Set();
    offers.forEach(b => seen.add(b.category));
    return [...seen].filter(Boolean);
  }, [offers]);

  // Derive subcategories for selected category
  const subcategories = useMemo(() => {
    if (activeCat === "all") return [];
    const seen = new Set();
    offers.filter(b => b.category === activeCat).forEach(b => {
      if (b.subcategory) seen.add(b.subcategory);
    });
    return [...seen];
  }, [offers, activeCat]);

  const filtered = useMemo(() => {
    return [...offers]
      .filter(b => {
        if (activeCat !== "all" && b.category !== activeCat) return false;
        if (activeSub !== "all" && b.subcategory !== activeSub) return false;
        if (search) {
          const q = search.toLowerCase();
          return b.name?.toLowerCase().includes(q) ||
                 b.offer?.text?.toLowerCase().includes(q) ||
                 b.subcategory?.toLowerCase().includes(q);
        }
        return true;
      })
      .sort((a, b) => {
        if (sort === "rating") return (b.rating || 0) - (a.rating || 0);
        if (sort === "newest") return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
        return (b.offer?.priority || 0) - (a.offer?.priority || 0);
      });
  }, [offers, activeCat, activeSub, search, sort]);

  const handleCatChange = (cat) => {
    setActiveCat(cat);
    setActiveSub("all");
  };

  return (
    <div className={styles.page}>
      {/* ── Header ── */}
      <div className={styles.header}>
        <div className={styles.headerInner}>
          <Link href="/" className={styles.back}>← Home</Link>
          <h1 className={styles.title}>🏷 Exclusive Offers & Deals</h1>
          <p className={styles.sub}>Best deals from top businesses in Jaipur</p>

          <div className={styles.controls}>
            <input
              className={styles.searchInput}
              placeholder="Search by business name, offer or service…"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
            <div className={styles.sortPills}>
              {SORT_OPTIONS.map(s => (
                <button key={s.key}
                  className={`${styles.sortPill} ${sort === s.key ? styles.sortPillActive : ''}`}
                  onClick={() => setSort(s.key)}>
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className={styles.main}>
        {/* ── Category filter strip ── */}
        {!loading && categories.length > 0 && (
          <div className={styles.catStrip}>
            <button
              className={`${styles.catChip} ${activeCat === "all" ? styles.catChipActive : ""}`}
              onClick={() => handleCatChange("all")}
            >
              All
            </button>
            {categories.map(cat => (
              <button key={cat}
                className={`${styles.catChip} ${activeCat === cat ? styles.catChipActive : ""}`}
                onClick={() => handleCatChange(cat)}
              >
                {CAT_META[cat]?.emoji || "🏢"} {CAT_META[cat]?.label || cat.replace(/-/g, " ")}
              </button>
            ))}
          </div>
        )}

        {/* ── Subcategory filter strip (only when category selected) ── */}
        {!loading && activeCat !== "all" && subcategories.length > 1 && (
          <div className={styles.subStrip}>
            <button
              className={`${styles.subChip} ${activeSub === "all" ? styles.subChipActive : ""}`}
              onClick={() => setActiveSub("all")}
            >
              All in {CAT_META[activeCat]?.label || activeCat}
            </button>
            {subcategories.map(sub => (
              <button key={sub}
                className={`${styles.subChip} ${activeSub === sub ? styles.subChipActive : ""}`}
                onClick={() => setActiveSub(sub)}
              >
                {sub}
              </button>
            ))}
          </div>
        )}

        {/* ── Grid ── */}
        {loading ? (
          <div className={styles.grid}>
            {[1,2,3,4,5,6].map(i => <div key={i} className={styles.skel} />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className={styles.empty}>
            <div style={{ fontSize: 48, marginBottom: 12 }}>🏷</div>
            <p style={{ fontWeight: 700, color: "var(--navy)" }}>
              {offers.length === 0 ? "No offers yet" : "No offers match your filter"}
            </p>
            <p style={{ fontSize: 13, color: "var(--muted)", marginBottom: 12 }}>
              {offers.length === 0 ? "Businesses can add offers from their dashboard" : "Try a different category or clear filters"}
            </p>
            {offers.length > 0 && (
              <button className={styles.clearBtn} onClick={() => { setActiveCat("all"); setActiveSub("all"); setSearch(""); }}>
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <>
            <p className={styles.count}>
              {filtered.length} offer{filtered.length !== 1 ? "s" : ""}
              {activeCat !== "all" && ` in ${CAT_META[activeCat]?.label || activeCat}`}
              {activeSub !== "all" && ` · ${activeSub}`}
            </p>
            <div className={styles.grid}>
              {filtered.map(b => {
                const img   = b.offer?.image;
                const emoji = CAT_META[b.category]?.emoji || "🏢";
                const grad  = b.category === "food-dining" ? "#ff6b35,#f7931e"
                            : b.category === "wellness-fitness" ? "#0F6E56,#10b981"
                            : b.category === "beauty-grooming" || b.category === "beauty-wellness" ? "#C026D3,#a855f7"
                            : b.category === "real-estate" ? "#1B3A6B,#2a5298"
                            : "#E8763A,#f97316";
                return (
                  <Link key={b._id} href={`/listing/${b._id}`} className={styles.card}>
                    <div className={styles.cardImg}>
                      {img
                        ? <img src={img} alt={b.name} style={{ width:"100%", height:"100%", objectFit:"cover" }} loading="lazy" />
                        : <div style={{ width:"100%", height:"100%", background:`linear-gradient(135deg,${grad})`, display:"flex", alignItems:"center", justifyContent:"center", fontSize: 52 }}>{emoji}</div>
                      }
                      <div className={styles.cardBadge}>🏷 {b.offer?.text}</div>
                      {b.isApproved && <div className={styles.cardVerified}>✓ Verified</div>}
                      {(b.offer?.priority || 0) > 0 && <div className={styles.cardPinned}>📌 Featured</div>}
                    </div>
                    <div className={styles.cardBody}>
                      <p className={styles.cardName}>{b.name}</p>
                      <p className={styles.cardSub}>{b.subcategory || b.category?.replace(/-/g," ")}</p>
                      {b.address?.city && (
                        <p className={styles.cardLoc}>📍 {[b.address.area, b.address.city].filter(Boolean).join(", ")}</p>
                      )}
                      <div className={styles.cardMeta}>
                        {b.rating > 0 && <span className={styles.cardRating}>★ {b.rating?.toFixed(1)}</span>}
                        {b.reviewCount > 0 && <span className={styles.cardRevs}>{b.reviewCount} reviews</span>}
                      </div>
                      <div className={styles.cardActions}>
                        {b.phone && (
                          <a href={`tel:${b.phone}`} className={styles.cardCall}
                            onClick={e => { e.preventDefault(); e.stopPropagation(); window.open(`tel:${b.phone}`); }}>
                            📞 Call
                          </a>
                        )}
                        <span className={styles.cardView}>View Details →</span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
