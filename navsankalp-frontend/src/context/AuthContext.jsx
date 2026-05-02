"use client";
import { createContext, useContext, useEffect, useState } from "react";
import {
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import { auth } from "@/lib/firebase";
import api from "@/lib/api";

const AuthContext = createContext(null);

const TOKEN_KEY = "ns_token";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState(null);
  const [savedIds, setSavedIds] = useState(new Set());

  // ── Clear state when token expires (401 from api.js) ─
  useEffect(() => {
    const handleExpired = () => { setUser(null); setToken(null); setSavedIds(new Set()); }
    window.addEventListener('auth:expired', handleExpired)
    return () => window.removeEventListener('auth:expired', handleExpired)
  }, [])

  // ── Load user on mount ────────────────────────────────
  useEffect(() => {
    const initAuth = async () => {
      // Check our own JWT first
      const savedToken = localStorage.getItem(TOKEN_KEY);
      if (savedToken) {
        try {
          api.defaults.headers.common["Authorization"] = `Bearer ${savedToken}`;
          const data = await api.get("/auth/me");
          setUser(data.user);
          setToken(savedToken);
          setLoading(false);
          return;
        } catch {
          localStorage.removeItem(TOKEN_KEY);
          delete api.defaults.headers.common["Authorization"];
        }
      }

      // Check Firebase session
      const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
        if (firebaseUser) {
          try {
            const fbToken = await firebaseUser.getIdToken();
            api.defaults.headers.common["Authorization"] = `Bearer ${fbToken}`;
            const data = await api.get("/auth/me");
            setUser(data.user);
          } catch {
            setUser(null);
          }
        } else {
          setUser(null);
        }
        setLoading(false);
      });
      return () => unsub();
    };
    initAuth();
  }, []);

  // ── Save JWT token ─────────────────────────────────────
  const saveToken = (tok, userData) => {
    localStorage.setItem(TOKEN_KEY, tok);
    api.defaults.headers.common["Authorization"] = `Bearer ${tok}`;
    setToken(tok);
    setUser(userData);
  };

  // ── Email OTP ─────────────────────────────────────────
  const sendOTP = async (email) => {
    const data = await api.post("/auth/send-otp", { email });
    return data;
  };

  const verifyOTP = async (email, otp, name) => {
    const data = await api.post("/auth/verify-otp", { email, otp, name });
    if (data.token) {
      saveToken(data.token, data.user);
    }
    return data;
  };

  const completeProfile = async (email, name, phone) => {
    const data = await api.post("/auth/complete-profile", { email, name, ...(phone && { phone }) });
    if (data.token) {
      saveToken(data.token, data.user);
    }
    return data;
  };

  // ── Email login (own bcrypt — no Firebase) ───────────
  const loginWithEmail = async (email, password) => {
    const data = await api.post("/auth/login-email", { email, password });
    saveToken(data.token, data.user);
    return data;
  };

  // ── Email signup (own bcrypt — no Firebase) ───────────
  const signupWithEmail = async (email, password, name, phone) => {
    const data = await api.post("/auth/register-email", { email, password, name, ...(phone && { phone }) });
    saveToken(data.token, data.user);
    return data;
  };

  const updatePhone = async (phone) => {
    const data = await api.put("/auth/me", { phone });
    setUser(data.user);
    return data.user;
  };

  // ── Forgot / reset password ───────────────────────────
  const checkEmailOTP = async (email, otp) => {
    return await api.post("/auth/check-otp", { email, otp });
  };

  const forgotPassword = async (email) => {
    return await api.post("/auth/forgot-password", { email });
  };

  const resetPassword = async (token, password) => {
    return await api.post("/auth/reset-password", { token, password });
  };

  // ── Google login ──────────────────────────────────────
  const loginWithGoogle = async () => {
    const result = await signInWithPopup(auth, new GoogleAuthProvider());
    const fbToken = await result.user.getIdToken(true); // force refresh to avoid stale token 500 on re-login
    api.defaults.headers.common["Authorization"] = `Bearer ${fbToken}`;
    const data = await api.get("/auth/me");
    setUser(data.user);
    return data.user;
  };

  // ── Logout ────────────────────────────────────────────
  const logout = async () => {
    localStorage.removeItem(TOKEN_KEY);
    delete api.defaults.headers.common["Authorization"];
    // Clear listing flow session so next user gets a fresh start
    ["ns_pending_id","ns_pending_step","ns_selected_plan","ns_coupon_result","ns_form","ns_user_id"]
      .forEach(k => { try { sessionStorage.removeItem(k); } catch {} });
    setToken(null);
    setUser(null);
    try {
      await signOut(auth);
    } catch (_) {}
  };

  // ── Become owner ──────────────────────────────────────
  const becomeOwner = async () => {
    const data = await api.post("/auth/register-owner");
    setUser(data.user);
    return data.user;
  };

  const isOwner = user?.role === "owner" || user?.role === "admin";
  const isAdmin = user?.role === "admin";

  // Load saved listing IDs whenever user changes
  useEffect(() => {
    if (!user) { setSavedIds(new Set()); return; }
    api.get("/listings/user/saved")
      .then((d) => setSavedIds(new Set((d.listings || []).map((l) => String(l._id)))))
      .catch(() => {});
  }, [user?._id]);

  // Toggle save — updates Set in-place, returns new saved state
  const toggleSave = async (listingId) => {
    const id = String(listingId);
    const res = await api.post(`/listings/${id}/save`);
    setSavedIds((prev) => {
      const next = new Set(prev);
      res.saved ? next.add(id) : next.delete(id);
      return next;
    });
    return res.saved;
  };

  const refreshUser = async () => {
    try {
      const data = await api.get("/auth/me");
      setUser(data.user);
      return data.user;
    } catch (_) {}
  };

  // ── Add email to phone-only account ──────────────────────
  const addEmail = async (email) => {
    const data = await api.post("/auth/add-email", { email });
    setUser(data.user);
    return data.user;
  };

  // ── Add phone to email/Google account ────────────────────
  const sendPhoneOTP = async (phone) => {
    return await api.post("/auth/add-phone/send", { phone });
  };

  const verifyPhoneOTP = async (otp) => {
    const data = await api.post("/auth/add-phone/verify", { otp });
    setUser(data.user);
    return data.user;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        token,
        saveToken,
        sendOTP,
        verifyOTP,
        completeProfile,
        loginWithEmail,
        signupWithEmail,
        forgotPassword,
        resetPassword,
        loginWithGoogle,
        logout,
        becomeOwner,
        refreshUser,
        isOwner,
        isAdmin,
        savedIds,
        toggleSave,
        addEmail,
        checkEmailOTP,
        updatePhone,
        sendPhoneOTP,
        verifyPhoneOTP,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};
