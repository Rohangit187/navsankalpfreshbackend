"use client";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import api from "@/lib/api";
import toast from "react-hot-toast";
import styles from "./page.module.css";

const COLORS = ["#1B3A6B", "#C026D3", "#0F6E56", "#7C3AED", "#E8763A"];

export default function MyBookingsPage() {
  const { user, loading: authLoading, toggleSave } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [tab, setTab] = useState(searchParams.get("tab") === "saved" ? "saved" : "bookings");
  const [bookings, setBookings] = useState([]);
  const [savedListings, setSavedListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [cancelling, setCancelling] = useState(null);
  const [unsaving, setUnsaving] = useState(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login?redirect=/my-bookings");
      return;
    }
    if (authLoading) return;
    const fetchAll = async () => {
      setLoading(true);
      try {
        const [bData, sData] = await Promise.all([
          api.get("/user/bookings"),
          api.get("/listings/user/saved"),
        ]);
        setBookings(bData.bookings || []);
        setSavedListings(sData.listings || []);
      } catch (err) {
        console.error("Fetch error:", err.message);
        toast.error("Failed to load data");
        setBookings([]);
      } finally {
        setLoading(false);
      }
    };
    fetchAll();
  }, [authLoading, user]);

  const cancel = async (id) => {
    setCancelling(id);
    try {
      await api.delete(`/user/bookings/${id}`);
      toast.success("Booking cancelled.");
      setBookings((prev) =>
        prev.map((b) => (b._id === id ? { ...b, status: "cancelled" } : b)),
      );
    } catch (err) {
      toast.error(err.message || "Could not cancel");
    } finally {
      setCancelling(null);
    }
  };

  const filtered =
    filter === "all" ? bookings : bookings.filter((b) => b.status === filter);

  const handleUnsave = async (id) => {
    setUnsaving(id);
    await toggleSave(id);
    setSavedListings((prev) => prev.filter((l) => String(l._id) !== String(id)));
    setUnsaving(null);
  }

  if (authLoading || loading)
    return (
      <div className={styles.page}>
        <div className={styles.header}>
          <div className={styles.skelTitle} />
        </div>
        <div className={styles.list}>
          {[1, 2, 3].map((i) => <div key={i} className={styles.skelCard} />)}
        </div>
      </div>
    );

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1 className={styles.title}>My Activity</h1>
        <div className={styles.filters}>
          <button
            className={`${styles.fpill} ${tab === "bookings" ? styles.fpillOn : ""}`}
            onClick={() => setTab("bookings")}
          >
            📅 Bookings {bookings.length > 0 && `(${bookings.length})`}
          </button>
          <button
            className={`${styles.fpill} ${tab === "saved" ? styles.fpillOn : ""}`}
            onClick={() => setTab("saved")}
          >
            🔖 Saved {savedListings.length > 0 && `(${savedListings.length})`}
          </button>
        </div>
      </div>

      {/* ── Bookings tab ── */}
      {tab === "bookings" && (
        <>
          <div className={styles.filters} style={{ marginBottom: 12 }}>
            {["all", "pending", "confirmed", "cancelled"].map((f) => (
              <button
                key={f}
                className={`${styles.fpill} ${filter === f ? styles.fpillOn : ""}`}
                onClick={() => setFilter(f)}
              >
                {f.charAt(0).toUpperCase() + f.slice(1)}
              </button>
            ))}
          </div>
          {filtered.length === 0 ? (
            <div className={styles.empty}>
              <div style={{ fontSize: 48, marginBottom: 12 }}>📋</div>
              <p style={{ fontWeight: 700, color: "var(--navy)", marginBottom: 6 }}>
                {filter === "all" ? "No bookings yet" : `No ${filter} bookings`}
              </p>
              <p style={{ fontSize: 12, color: "var(--muted)", marginBottom: 16 }}>
                {filter === "all"
                  ? "Book a service and your appointments will appear here"
                  : `You have no ${filter} bookings`}
              </p>
              {filter === "all" && (
                <button className={styles.browseBtn} onClick={() => router.push("/")}>
                  Browse Businesses
                </button>
              )}
            </div>
          ) : (
            <div className={styles.list}>
              {filtered.map((b, i) => (
                <div
                  key={b._id}
                  className={styles.card}
                  style={{
                    borderLeftColor:
                      b.status === "confirmed" ? "var(--green)"
                        : b.status === "cancelled" ? "#888"
                        : "var(--orange)",
                  }}
                >
                  <div className={styles.cardTop}>
                    <div className={styles.bizRow}>
                      <div className={styles.photo} style={{ background: COLORS[i % COLORS.length] }}>
                        {b.listing?.photos?.[0]?.url ? (
                          <img src={b.listing.photos[0].url} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 10 }} />
                        ) : (b.listing?.name || "B").charAt(0)}
                      </div>
                      <div>
                        <div className={styles.bizName}>{b.listing?.name || "Business"}</div>
                        <div className={styles.bizSub}>{b.listing?.address?.city}</div>
                      </div>
                    </div>
                    <span className={`${styles.status} ${styles[`st_${b.status}`]}`}>
                      {b.status.charAt(0).toUpperCase() + b.status.slice(1)}
                    </span>
                  </div>
                  <div className={styles.dateBox}>
                    <span className={styles.dateIcon}>📅</span>
                    <div>
                      <div className={styles.dateVal}>{b.date} · {b.time}</div>
                      {b.notes && <div className={styles.dateSub}>{b.notes}</div>}
                    </div>
                  </div>
                  <div className={styles.actions}>
                    <button className={styles.callBtn} onClick={() => { if (b.listing?.phone) window.open(`tel:${b.listing.phone}`); else toast.error("No phone number available"); }}>📞 Call</button>
                    <button className={styles.waBtn} onClick={() => { const num = b.listing?.whatsapp || b.listing?.phone; if (num) window.open(`https://wa.me/91${num.replace(/\D/g, "")}`); }}>💬 WhatsApp</button>
                    {b.status === "pending" && (
                      <button className={styles.cancelBtn} disabled={cancelling === b._id} onClick={() => cancel(b._id)}>
                        {cancelling === b._id ? "Cancelling…" : "✗ Cancel"}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* ── Saved tab ── */}
      {tab === "saved" && (
        <>
          {savedListings.length === 0 ? (
            <div className={styles.empty}>
              <div style={{ fontSize: 48, marginBottom: 12 }}>🔖</div>
              <p style={{ fontWeight: 700, color: "var(--navy)", marginBottom: 6 }}>No saved businesses</p>
              <p style={{ fontSize: 12, color: "var(--muted)", marginBottom: 16 }}>Tap the bookmark icon on any business card to save it here</p>
              <button className={styles.browseBtn} onClick={() => router.push("/")}>Browse Businesses</button>
            </div>
          ) : (
            <div className={styles.list}>
              {savedListings.map((l, i) => (
                <div key={l._id} className={styles.card} style={{ borderLeftColor: "var(--orange)", cursor: "pointer" }} onClick={() => router.push(`/listing/${l._id}`)}>
                  <div className={styles.cardTop}>
                    <div className={styles.bizRow}>
                      <div className={styles.photo} style={{ background: COLORS[i % COLORS.length] }}>
                        {l.photos?.[0]?.url ? (
                          <img src={l.photos[0].url} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 10 }} />
                        ) : (l.name || "B").charAt(0)}
                      </div>
                      <div>
                        <div className={styles.bizName}>{l.name}</div>
                        <div className={styles.bizSub}>{l.subcategory} · {l.address?.city}</div>
                        {l.rating > 0 && (
                          <div style={{ fontSize: 10, color: "#E8763A", fontWeight: 700, marginTop: 2 }}>★ {l.rating?.toFixed(1)} ({l.reviewCount})</div>
                        )}
                      </div>
                    </div>
                    <button
                      className={styles.cancelBtn}
                      style={{ flexShrink: 0 }}
                      disabled={unsaving === l._id}
                      onClick={(e) => { e.stopPropagation(); handleUnsave(l._id); }}
                    >
                      {unsaving === l._id ? "Removing…" : "🗑 Remove"}
                    </button>
                  </div>
                  <div className={styles.actions} onClick={(e) => e.stopPropagation()}>
                    <button className={styles.callBtn} onClick={() => { if (l.phone) window.open(`tel:${l.phone}`); else toast.error("No phone number available"); }}>📞 Call</button>
                    <button className={styles.waBtn} onClick={() => { const num = (l.whatsapp || l.phone || "").replace(/\D/g, ""); if (num) window.open(`https://wa.me/91${num}`); else toast.error("No phone number available"); }}>💬 WhatsApp</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
