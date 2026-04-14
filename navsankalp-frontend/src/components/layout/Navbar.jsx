"use client";
import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useUserLocation, CITY_CENTERS } from "@/context/UserLocationContext";
import toast from "react-hot-toast";
import styles from "./Navbar.module.css";
import LoginModal from "@/components/auth/LoginModal";
import api from "@/lib/api";

const CITIES = [
  "Mumbai",
  "Delhi",
  "Bengaluru",
  "Chennai",
  "Hyderabad",
  "Pune",
  "Kolkata",
  "Ahmedabad",
  "Jaipur",
  "Surat",
  "Lucknow",
  "Chandigarh",
  "Nagpur",
  "Indore",
  "Bhopal",
];

export default function Navbar() {
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("Jaipur");
  const [cityInput, setCityInput] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [sugLoading, setSugLoading] = useState(false);
  const [showSug, setShowSug] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, logout, isOwner, isAdmin } = useAuth();
  const { setReferenceCoords } = useUserLocation() || {};
  const router = useRouter();
  const [showLoginModal, setShowLoginModal] = useState(false);
  const menuRef = useRef(null);
  const cityRef = useRef(null);
  const sugTimer = useRef(null);

  useEffect(() => {
    const saved = localStorage.getItem("selectedCity") || "Jaipur";
    setCity(saved);
    setCityInput(saved);

    // Silently show area name if geolocation already permitted (no prompt)
    if (!navigator.geolocation || !navigator.permissions) return;
    navigator.permissions.query({ name: "geolocation" }).then((result) => {
      if (result.state !== "granted") return;
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          try {
            const { latitude: lat, longitude: lng } = pos.coords;
            const res = await fetch(
              `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`,
              { headers: { "Accept-Language": "en" } },
            );
            const data = await res.json();
            const area =
              data.address?.neighbourhood ||
              data.address?.suburb ||
              data.address?.quarter ||
              data.address?.residential;
            const detectedCity =
              data.address?.city ||
              data.address?.town ||
              data.address?.county ||
              "";
            const savedCity = localStorage.getItem("selectedCity") || "Jaipur";
            const sameCity =
              detectedCity.toLowerCase().includes(savedCity.toLowerCase()) ||
              savedCity.toLowerCase().includes(detectedCity.toLowerCase());
            // Only show area name + update reference if user is physically in the selected city
            if (area && sameCity) {
              setCityInput(area);
              if (setReferenceCoords) setReferenceCoords({ lat, lng });
            }
          } catch (_) {}
        },
        () => {},
        { maximumAge: 60000, timeout: 5000 },
      );
    });
  }, []);

  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === "selectedCity" && e.newValue) {
        setCity(e.newValue);
        setCityInput(e.newValue);
        // Reset reference coords to new city center so home/search use correct location
        const center = CITY_CENTERS[e.newValue];
        if (center && setReferenceCoords) setReferenceCoords(center);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [setReferenceCoords]);

  // Close suggestions on outside click
  useEffect(() => {
    const handleClick = (e) => {
      if (cityRef.current && !cityRef.current.contains(e.target))
        setShowSug(false);
      if (menuRef.current && !menuRef.current.contains(e.target))
        setMenuOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const applyCity = (name, coords) => {
    setCity(name);
    setCityInput(name);
    setSuggestions([]);
    setShowSug(false);
    localStorage.setItem("selectedCity", name);
    window.dispatchEvent(
      new StorageEvent("storage", { key: "selectedCity", newValue: name }),
    );
    // Set reference coords: picked area coords OR city center fallback
    const ref = coords || CITY_CENTERS[name];
    if (ref && setReferenceCoords) setReferenceCoords(ref);
  };

  const fetchSuggestions = async (text) => {
    if (!text.trim() || text.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    setSugLoading(true);
    try {
      // Bias search toward current city if text doesn't already include a city
      const currentCity = localStorage.getItem("selectedCity") || "Jaipur";
      const q = text.includes(",") ? text : `${text}, ${currentCity}, India`;
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&limit=6&addressdetails=1&countrycodes=in`,
        { headers: { "Accept-Language": "en" } },
      );
      const data = await res.json();
      setSuggestions(
        data.map((item) => {
          const parts = item.display_name.split(", ");
          // Short label: first 2–3 meaningful parts
          const label = parts.slice(0, 3).join(", ");
          // Extract city name from result for saving
          const cityName =
            item.address?.city ||
            item.address?.town ||
            item.address?.county ||
            currentCity;
          const matched =
            CITIES.find((c) => c.toLowerCase() === cityName.toLowerCase()) ||
            cityName;
          return {
            label,
            city: matched,
            lat: parseFloat(item.lat),
            lng: parseFloat(item.lon),
          };
        }),
      );
      setShowSug(true);
    } catch (_) {}
    setSugLoading(false);
  };

  const handleCityInput = (val) => {
    setCityInput(val);
    clearTimeout(sugTimer.current);
    sugTimer.current = setTimeout(() => fetchSuggestions(val), 500);
  };

  const detectCity = async () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation not supported");
      return;
    }
    setDetecting(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude: lat, longitude: lng } = pos.coords;
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`,
            { headers: { "Accept-Language": "en" } },
          );
          const data = await res.json();
          const raw =
            data.address?.city ||
            data.address?.town ||
            data.address?.county ||
            "";
          const matched =
            CITIES.find((c) => c.toLowerCase() === raw.toLowerCase()) ||
            CITIES.find((c) => raw.toLowerCase().includes(c.toLowerCase()));
          const finalCity = matched || raw;
          if (finalCity) {
            applyCity(finalCity, { lat, lng });
            toast.success(`Location set to ${finalCity}`);
          } else {
            toast.error("Could not detect city");
          }
        } catch {
          toast.error("Location detection failed");
        } finally {
          setDetecting(false);
        }
      },
      () => {
        toast.error("Location access denied");
        setDetecting(false);
      },
    );
  };

  // Close menu when clicking outside
  useEffect(() => {
    const handleClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const handleSearch = (q = query) => {
    setShowSearchSug(false);
    if (q.trim()) {
      router.push(
        `/search?q=${encodeURIComponent(q.trim())}&city=${encodeURIComponent(city)}`,
      );
    } else {
      router.push(`/search?city=${encodeURIComponent(city)}`);
    }
  };


  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    toast.success("Logged out successfully");
    router.push("/");
  };

  return (
    <nav className={styles.navbar}>
      <div className={styles.inner}>
        {/* Logo */}
        <Link href="/" className={styles.logo}>
          <Image
            src="/logo.jpeg"
            alt="Nav Sankalp"
            width={130}
            height={44}
            className={styles.logoImg}
            priority
            onError={(e) => {
              e.target.style.display = "none";
              e.target.nextSibling.style.display = "flex";
            }}
          />
          <div className={styles.logoFallback}>
            Nav <span>Sankalp</span>
          </div>
        </Link>

        {/* City selector */}
        <div className={styles.cityWrap} ref={cityRef}>
          <div className={styles.citySelect}>
            <div className={styles.cityDot} />
            <input
              className={styles.cityInput}
              value={cityInput}
              placeholder="Area or city"
              onChange={(e) => handleCityInput(e.target.value)}
              onFocus={() => cityInput.trim().length >= 2 && setShowSug(true)}
              onBlur={() => {
                if (!cityInput.trim()) applyCity("Jaipur", null);
              }}
            />
            {sugLoading && (
              <span style={{ fontSize: 10, color: "rgba(255,255,255,0.5)" }}>
                …
              </span>
            )}
            <button
              className={styles.detectBtn}
              onClick={detectCity}
              title="Use my location"
              disabled={detecting}
            >
              {detecting ? "⏳" : "📍"}
            </button>
          </div>
          {showSug && suggestions.length > 0 && (
            <div className={styles.sugDrop}>
              {suggestions.map((s, i) => (
                <button
                  key={i}
                  className={styles.sugItem}
                  onMouseDown={() =>
                    applyCity(s.city, { lat: s.lat, lng: s.lng })
                  }
                >
                  <span className={styles.sugPin}>📍</span>
                  <span className={styles.sugLabel}>{s.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div style={{ flex: 1 }} />

        {/* Right actions */}
        <div className={styles.actions}>
          {user && (
            <>
              {/* <Link href="/my-bookings?tab=saved" className={styles.iconLink} title="Saved businesses">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>
                </svg>
                <span>Saved</span>
              </Link> */}
              <Link href="/my-bookings" className={styles.bookingsLink}>
                <span>📋</span>
                <span>Bookings</span>
              </Link>
            </>
          )}

          {/* Premium Listing CTA */}
          {isAdmin ? (
            <Link
              href="/admin"
              className={styles.btnDash}
              style={{ background: "linear-gradient(135deg,#1B3A6B,#2a5298)" }}
            >
              🛡 Admin
            </Link>
          ) : isOwner ? (
            <Link href="/owner/dashboard" className={styles.btnDash}>
              Dashboard
            </Link>
          ) : user ? (
            <Link href="/list-your-business" className={styles.btnFree}>
              💎 List Business
            </Link>
          ) : (
            <button
              className={styles.btnFree}
              onClick={() => setShowLoginModal(true)}
            >
              💎 List Business
            </button>
          )}

          {/* User menu — click based, not hover */}
          {user ? (
            <div className={styles.userMenu} ref={menuRef}>
              <button
                className={styles.avatar}
                onClick={() => setMenuOpen((prev) => !prev)}
                title={user.name}
              >
                {user.name?.charAt(0).toUpperCase()}
              </button>

              {menuOpen && (
                <div className={styles.dropdown}>
                  <div className={styles.dropHeader}>
                    <div className={styles.dropName}>{user.name}</div>
                    <div className={styles.dropPhone}>
                      {user.phone ? `+91 ${user.phone}` : user.email}
                    </div>
                  </div>

                  <Link
                    href="/my-bookings"
                    className={styles.dropItem}
                    onClick={() => setMenuOpen(false)}
                  >
                    📋 My Bookings
                  </Link>
                  <Link
                    href="/my-bookings?tab=saved"
                    className={styles.dropItem}
                    onClick={() => setMenuOpen(false)}
                  >
                    🔖 Saved Businesses
                  </Link>

                  {isAdmin && (
                    <Link
                      href="/admin"
                      className={styles.dropItem}
                      onClick={() => setMenuOpen(false)}
                      style={{ color: "#1B3A6B", fontWeight: 800 }}
                    >
                      🛡 Admin Panel
                    </Link>
                  )}

                  {isOwner && (
                    <Link
                      href="/owner/dashboard"
                      className={styles.dropItem}
                      onClick={() => setMenuOpen(false)}
                    >
                      📊 Owner Dashboard
                    </Link>
                  )}

                  {!isOwner && !isAdmin && (
                    <Link
                      href="/list-your-business"
                      className={styles.dropItem}
                      onClick={() => setMenuOpen(false)}
                    >
                      💎 Premium Listing
                    </Link>
                  )}

                  {/* Help & Support — temporarily hidden
                  <Link
                    href="/help"
                    className={styles.dropItem}
                    onClick={() => setMenuOpen(false)}
                  >
                    🎫 Help & Support
                  </Link>
                  */}

                  <div className={styles.dropDivider} />

                  <button className={styles.dropLogout} onClick={handleLogout}>
                    🚪 Logout
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <Link href="/login" className={styles.btnLogin}>
                Login
              </Link>
              <Link href="/login" className={styles.btnSignup}>
                Sign Up
              </Link>
            </>
          )}
        </div>
      </div>

      {showLoginModal && (
        <LoginModal
          title="Login to Nav Sankalp"
          onClose={() => setShowLoginModal(false)}
          onSuccess={() => {
            setShowLoginModal(false);
          }}
        />
      )}
    </nav>
  );
}
