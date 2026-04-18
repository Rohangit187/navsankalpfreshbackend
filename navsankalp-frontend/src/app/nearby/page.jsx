"use client";
import { useEffect, useState } from "react";
import api from "@/lib/api";
import BusinessCard from "@/components/listing/BusinessCard";
import { useUserLocation } from "@/context/UserLocationContext";
import styles from "./page.module.css";

export default function NearbyPage() {
  const { referenceCoords, setReferenceCoords } = useUserLocation() || {};
  const [listings, setListings] = useState([]);
  const [loading, setLoading]   = useState(false);
  const [radius, setRadius]     = useState(5);
  const [locLabel, setLocLabel] = useState("");
  const [locErr, setLocErr]     = useState("");

  // Fetch using referenceCoords whenever it or radius changes
  useEffect(() => {
    if (!referenceCoords) return;
    fetchNearby(referenceCoords.lat, referenceCoords.lng, radius);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [referenceCoords, radius]);

  // Set label from saved city/area on mount
  useEffect(() => {
    const saved = localStorage.getItem("selectedCity") || "Jaipur";
    setLocLabel(saved);
  }, []);

  const fetchNearby = async (lat, lng, r) => {
    setLoading(true);
    try {
      const data = await api.get("/listings/nearby", {
        params: { lat, lng, radius: r * 1000, limit: 20 },
      });
      setListings(data.listings || []);
    } catch (err) {
      console.error("Nearby error:", err.message);
      setListings([]);
    } finally {
      setLoading(false);
    }
  };

  // Detect real GPS — updates referenceCoords so Navbar + distance are consistent
  const detectGPS = () => {
    setLocErr("");
    if (!navigator.geolocation) {
      setLocErr("Geolocation not supported by your browser");
      return;
    }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude: lat, longitude: lng } = pos.coords;
        // Reverse geocode to get area name
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&zoom=16&addressdetails=1`,
            { headers: { "Accept-Language": "en" } }
          );
          if (!res.ok) throw new Error('nominatim error');
          const data = await res.json();
          const area =
            data.address?.neighbourhood ||
            data.address?.suburb        ||
            data.address?.quarter       ||
            data.address?.residential   ||
            data.address?.village       ||
            data.address?.city_district ||
            data.address?.locality      ||
            data.address?.city          ||
            "Your Location";
          setLocLabel(area);
          if (setReferenceCoords) setReferenceCoords({ lat, lng });
        } catch (err) {
          console.warn('[Nearby] geocode failed:', err);
          if (setReferenceCoords) setReferenceCoords({ lat, lng });
          setLocLabel("Your GPS Location");
        }
      },
      (err) => {
        console.warn('[Nearby] GPS error:', err.code, err.message);
        setLocErr(err.code === 1
          ? "Location access denied. Please allow location or select your city from the top bar."
          : "Location timed out. Please try again.");
        setLoading(false);
      },
      { maximumAge: 60000, timeout: 15000, enableHighAccuracy: false }
    );
  };

  const hasCoords = !!referenceCoords;

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div className={styles.titleRow}>
          <div className={styles.liveGreen} />
          <h1 className={styles.title}>Businesses Near You</h1>
          {hasCoords && <span className={styles.liveBadge}>Live</span>}
        </div>

        {locLabel && (
          <div className={styles.locInfo}>
            📍 Searching near <strong>{locLabel}</strong>
            <span className={styles.locHint}> — change from the city bar above</span>
          </div>
        )}

        <div className={styles.radiusRow}>
          <span className={styles.radiusLabel}>Radius: <strong>{radius} km</strong></span>
          <input
            type="range"
            min={1} max={25} step={1}
            value={radius}
            className={styles.slider}
            onChange={(e) => setRadius(Number(e.target.value))}
          />
          <button className={styles.refreshBtn} onClick={detectGPS}>
            📍 Use My GPS
          </button>
        </div>
        {locErr && <p className={styles.locErr}>{locErr}</p>}
      </div>

      {!hasCoords && !loading ? (
        <div className={styles.empty}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>🗺️</div>
          <p style={{ fontWeight: 700, color: "var(--navy)", marginBottom: 6 }}>
            Select your city first
          </p>
          <p style={{ fontSize: 12, color: "var(--muted)", marginBottom: 16 }}>
            Use the location bar at the top or click "Use My GPS"
          </p>
          <button className={styles.refreshBtn} onClick={detectGPS}>📍 Use My GPS</button>
        </div>
      ) : loading ? (
        <div className={styles.list}>
          {[1, 2, 3, 4].map((i) => <div key={i} className={styles.skel} />)}
        </div>
      ) : listings.length === 0 ? (
        <div className={styles.empty}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>📍</div>
          <p style={{ fontWeight: 700, color: "var(--navy)", marginBottom: 6 }}>
            No businesses found within {radius} km
          </p>
          <p style={{ fontSize: 12, color: "var(--muted)", marginBottom: 12 }}>
            Try increasing the radius slider above
          </p>
        </div>
      ) : (
        <>
          <p className={styles.resultCount}>{listings.length} businesses found within {radius} km of {locLabel}</p>
          <div className={styles.list}>
            {listings.map((l) => <BusinessCard key={l._id} listing={l} />)}
          </div>
        </>
      )}
    </div>
  );
}
