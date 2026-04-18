"use client";
import { useEffect, useState } from "react";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import api from "@/lib/api";
import BusinessCard from "@/components/listing/BusinessCard";
import styles from "./page.module.css";
import Loader from "@/components/ui/Loader";
import { useUserLocation } from "@/context/UserLocationContext";

export default function CategoryPage() {
  const { slug } = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { referenceCoords } = useUserLocation() || {};
  const urlCity = searchParams.get("city") || "";
  // Default to Jaipur so first fetch never runs without a city
  const [city, setCity] = useState(urlCity || 'Jaipur');
  useEffect(() => {
    setCity(urlCity || localStorage.getItem('selectedCity') || 'Jaipur');
  }, [urlCity]);
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === 'selectedCity' && e.newValue && !urlCity) {
        setCity(e.newValue);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [urlCity]);

  const isJaipur = !city || city.toLowerCase() === 'jaipur';

  const [meta, setMeta] = useState({ label: slug?.replace(/-/g, " "), emoji: "🔖", visible: true, subs: [] });
  const [listings, setListings] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [activeSub, setActiveSub] = useState("");

  useEffect(() => {
    api.get('/categories/settings').then(d => {
      const cat = (d.categories || []).find(c => c.slug === slug)
      if (cat) setMeta({ label: cat.label, emoji: cat.emoji, visible: true, subs: cat.subcategories || [] })
    }).catch(() => {})
  }, [slug]);

  useEffect(() => {
    const fetchListings = async () => {
      setLoading(true);
      try {
        const geoParams = referenceCoords
          ? { lat: referenceCoords.lat, lng: referenceCoords.lng }
          : {};
        const data = await api.get("/listings/search", {
          params: { category: slug, subcategory: activeSub, city, limit: 20, ...geoParams },
        });
        setListings(data.listings || []);
        setTotal(data.total || 0);
      } catch (err) {
        console.error("Category fetch error:", err.message);
        setListings([]);
        setTotal(0);
      } finally {
        setLoading(false);
      }
    };
    fetchListings();
  }, [slug, activeSub, city, referenceCoords]);

  // Category hidden by admin — show coming soon
  if (!meta.visible) {
    return (
      <div className={styles.page}>
        <div className={styles.catHeader}>
          <div className={styles.catIcon}>{meta.emoji}</div>
          <div>
            <h1 className={styles.catTitle}>{meta.label}</h1>
            <p className={styles.catSub}>Coming soon</p>
          </div>
        </div>
        <div className={styles.comingSoon}>
          <div className={styles.comingSoonEmoji}>{meta.emoji}</div>
          <h2 className={styles.comingSoonTitle}>Coming Soon!</h2>
          <p className={styles.comingSoonSub}>
            We're adding businesses in <strong>{meta.label}</strong> shortly.<br />
            Meanwhile, explore other categories or browse all businesses.
          </p>
          <a href="/search" className={styles.comingSoonBtn}>Browse All Businesses →</a>
        </div>
      </div>
    )
  }

  return (
    <div className={styles.page}>
      {!isJaipur && city ? (
        <div style={{ display:'flex', alignItems:'center', gap:16, background:'linear-gradient(135deg,#fff7ed,#fff3e0)', border:'1.5px solid #f5c97a', borderRadius:16, padding:'24px 28px', margin:'24px 0' }}>
          <span style={{ fontSize:40 }}>🚀</span>
          <div>
            <strong style={{ color:'var(--navy)', fontSize:18, display:'block' }}>Coming soon to {city}!</strong>
            <p style={{ fontSize:13, color:'var(--muted)', marginTop:6 }}>We're working hard to serve your city. Currently we're live in <strong>Jaipur</strong>.</p>
            <button
              style={{ marginTop:12, background:'var(--orange)', color:'white', border:'none', padding:'8px 18px', borderRadius:8, fontWeight:700, fontSize:12, cursor:'pointer', fontFamily:'inherit' }}
              onClick={() => {
                localStorage.setItem('selectedCity', 'Jaipur');
                window.dispatchEvent(new StorageEvent('storage', { key: 'selectedCity', newValue: 'Jaipur' }));
                router.push(`/category/${slug}?city=Jaipur`);
              }}
            >Browse Jaipur businesses →</button>
          </div>
        </div>
      ) : null}
      {(!isJaipur && city) ? null : (
        <>
          <div className={styles.catHeader}>
            <div className={styles.catIcon}>{meta.emoji}</div>
            <div>
              <h1 className={styles.catTitle}>{meta.label}</h1>
              <p className={styles.catSub}>
                {loading
                  ? <Loader inline size="sm" />
                  : `${total} businesses${city ? ` in ${city}` : ""}`}
              </p>
            </div>
          </div>

          {meta.subs.length > 0 && (
            <div className={styles.subCats}>
              <button
                className={`${styles.subPill} ${!activeSub ? styles.subActive : ""}`}
                onClick={() => setActiveSub("")}
              >
                All
              </button>
              {meta.subs.map((s) => (
                <button
                  key={s}
                  className={`${styles.subPill} ${activeSub === s ? styles.subActive : ""}`}
                  onClick={() => setActiveSub(s)}
                >
                  {s}
                </button>
              ))}
            </div>
          )}

          {loading ? (
            <div className={styles.list}>
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className={styles.skel} />
              ))}
            </div>
          ) : listings.length === 0 ? (
            <div className={styles.empty}>
              <div style={{ fontSize: 48, marginBottom: 12 }}>{meta.emoji}</div>
              <p style={{ fontWeight: 700, color: "var(--navy)", marginBottom: 6 }}>
                No businesses found
              </p>
              <p style={{ fontSize: 12, color: "var(--muted)" }}>
                {activeSub
                  ? `No ${activeSub} found. Try a different subcategory.`
                  : "Be the first to list in this category!"}
              </p>
            </div>
          ) : (
            <div className={styles.list}>
              {listings.map((l) => (
                <BusinessCard key={l._id} listing={l} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
