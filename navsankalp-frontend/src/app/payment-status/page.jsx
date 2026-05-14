"use client";
import { useEffect, useRef, useState, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import api from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import styles from "./page.module.css";

// Poll fast for first 15 attempts (45s), then slow down to every 10s indefinitely
const FAST_POLLS  = 15;
const FAST_MS     = 3000;
const SLOW_MS     = 10000;

export default function PaymentStatusPage() {
  const params     = useSearchParams();
  const router     = useRouter();
  const txnId      = params.get("txn");
  const { refreshUser } = useAuth();
  const [status, setStatus]   = useState("pending");
  const [slow,   setSlow]     = useState(false);   // true after fast phase ends
  const [manualChecking, setManualChecking] = useState(false);
  const [countdown, setCountdown] = useState(4);
  const pollRef    = useRef(0);
  const timerRef   = useRef(null);
  const stoppedRef = useRef(false);

  const handlePaid = useCallback(async () => {
    ["ns_pending_id","ns_pending_step","ns_selected_plan","ns_coupon_result","ns_form","ns_user_id"]
      .forEach(k => sessionStorage.removeItem(k));
    try { await refreshUser(); } catch (_) {}
  }, [refreshUser]);

  useEffect(() => {
    if (!txnId) return;

    const poll = async () => {
      if (stoppedRef.current) return;
      try {
        const data = await api.get(`/payments/status/${txnId}`);
        setStatus(data.status);

        if (data.status === "paid")    { stoppedRef.current = true; await handlePaid(); return; }
        if (data.status === "failed")  { stoppedRef.current = true; return; }

        pollRef.current += 1;
        if (pollRef.current >= FAST_POLLS) setSlow(true);
        const delay = pollRef.current >= FAST_POLLS ? SLOW_MS : FAST_MS;
        timerRef.current = setTimeout(poll, delay);
      } catch (_) {
        // Network error — retry after slow interval, never stop
        timerRef.current = setTimeout(poll, SLOW_MS);
      }
    };

    poll();
    return () => { stoppedRef.current = true; clearTimeout(timerRef.current); };
  }, [txnId, handlePaid]);

  const checkNow = async () => {
    setManualChecking(true);
    try {
      const data = await api.get(`/payments/status/${txnId}`);
      setStatus(data.status);
      if (data.status === "paid") { stoppedRef.current = true; await handlePaid(); }
    } catch (_) {}
    setManualChecking(false);
  };

  // Auto-redirect countdown once paid
  useEffect(() => {
    if (status !== "paid") return;
    if (countdown <= 0) { router.push("/owner/dashboard"); return; }
    const t = setTimeout(() => setCountdown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [status, countdown, router]);

  if (!txnId) {
    return (
      <div className={styles.page}>
        <div className={styles.card}>
          <div className={styles.icon}>⚠️</div>
          <h1 className={styles.title}>No Transaction Found</h1>
          <p className={styles.sub}>Transaction ID is missing. Please contact support if any amount was deducted.</p>
          <button className={styles.btnPrimary} onClick={() => router.push("/")}>Go Home</button>
        </div>
      </div>
    );
  }

  if (status === "pending") {
    return (
      <div className={styles.page}>
        <div className={styles.card}>
          <div className={styles.spinner} />
          <h1 className={styles.title}>Verifying Payment…</h1>
          {slow ? (
            <>
              <p className={styles.sub}>
                This is taking longer than usual. Your payment is safe — we keep checking automatically.
                If money was deducted, it will be confirmed shortly.
              </p>
              <p className={styles.txn}>Transaction ID: <code>{txnId}</code></p>
              <button
                className={styles.btnPrimary}
                onClick={checkNow}
                disabled={manualChecking}
                style={{ marginTop: 12 }}
              >
                {manualChecking ? "Checking…" : "Check Now"}
              </button>
              <p className={styles.hint}>Still checking every 10s. Do not close this page.</p>
            </>
          ) : (
            <>
              <p className={styles.sub}>Please wait while we confirm your payment with Razorpay.</p>
              <p className={styles.txn}>Transaction ID: <code>{txnId}</code></p>
              <p className={styles.hint}>Do not refresh or close this page.</p>
            </>
          )}
        </div>
      </div>
    );
  }

  if (status === "paid") {
    return (
      <div className={styles.page}>
        <div className={styles.card}>
          <div className={styles.icon}>🎉</div>
          <h1 className={styles.title}>Payment Successful!</h1>
          <p className={styles.sub}>
            Your listing has been submitted. Our team will review and approve it within 24 hours.
            You'll receive a confirmation email once it's live.
          </p>
          <div className={styles.steps}>
            {[
              { icon:"✅", label:"Payment confirmed" },
              { icon:"🔍", label:"Admin review (within 24h)" },
              { icon:"🚀", label:"Your listing goes live!" },
            ].map(s => (
              <div key={s.label} className={styles.stepItem}>
                <span className={styles.stepItemIcon}>{s.icon}</span>
                <span>{s.label}</span>
              </div>
            ))}
          </div>
          <p className={styles.txn}>Ref: <code>{txnId}</code></p>
          <p className={styles.hint}>Redirecting to dashboard in {countdown}s…</p>
          <div className={styles.btnRow}>
            <button className={styles.btnPrimary} onClick={() => router.push("/owner/dashboard")}>
              Go to My Dashboard →
            </button>
            <button className={styles.btnSecondary} onClick={() => router.push("/")}>
              Explore Listings
            </button>
          </div>
        </div>
      </div>
    );
  }

  // failed
  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <div className={styles.icon}>❌</div>
        <h1 className={styles.title}>Payment Failed</h1>
        <p className={styles.sub}>
          Your payment was not completed. No amount has been deducted. Please try again.
        </p>
        <p className={styles.txn}>Transaction ID: <code>{txnId}</code></p>
        <div className={styles.btnRow}>
          <button className={styles.btnPrimary} onClick={() => router.push("/list-your-business")}>
            Try Again →
          </button>
          <button className={styles.btnSecondary} onClick={() => router.push("/")}>
            Go Home
          </button>
        </div>
      </div>
    </div>
  );
}
