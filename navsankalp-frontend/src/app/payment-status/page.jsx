"use client";
import { useEffect, useRef, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import api from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import styles from "./page.module.css";

const MAX_POLLS = 15;
const POLL_MS   = 3000;

export default function PaymentStatusPage() {
  const params     = useSearchParams();
  const router     = useRouter();
  const txnId      = params.get("txn");
  const initStatus = params.get("status"); // "success" when redirected after Razorpay callback

  const { refreshUser } = useAuth();
  const [status, setStatus] = useState(initStatus === "success" ? "paid" : "pending");
  const [error,  setError]  = useState(null);
  const [countdown, setCountdown] = useState(4);
  const pollRef = useRef(0);

  useEffect(() => {
    if (!txnId) { setError("No transaction ID found."); return; }

    let timer;

    const poll = async () => {
      try {
        const data = await api.get(`/payments/status/${txnId}`);
        setStatus(data.status);

        if (data.status === "paid") {
          // Clear ALL listing flow session keys
          ["ns_pending_id","ns_pending_step","ns_selected_plan","ns_coupon_result","ns_form","ns_user_id"]
            .forEach(k => sessionStorage.removeItem(k));
          // Refresh auth so role updates from searcher → owner
          try { await refreshUser(); } catch (_) {}
          return;
        }
        if (data.status === "failed") return;

        pollRef.current += 1;
        if (pollRef.current < MAX_POLLS) {
          timer = setTimeout(poll, POLL_MS);
        } else {
          setError("Payment is taking longer than expected. If any amount was deducted, please contact support with your Transaction ID.");
        }
      } catch (err) {
        setError(err.message || "Failed to check payment status.");
      }
    };

    poll();
    return () => clearTimeout(timer);
  }, [txnId]);

  // Auto-redirect countdown once paid
  useEffect(() => {
    if (status !== "paid") return;
    if (countdown <= 0) { router.push("/owner/dashboard"); return; }
    const t = setTimeout(() => setCountdown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [status, countdown, router]);

  if (error) {
    return (
      <div className={styles.page}>
        <div className={styles.card}>
          <div className={styles.icon}>⚠️</div>
          <h1 className={styles.title}>Something went wrong</h1>
          <p className={styles.sub}>{error}</p>
          <p className={styles.txn}>Transaction ID: <code>{txnId}</code></p>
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
          <p className={styles.sub}>Please wait while we confirm your payment with Razorpay.</p>
          <p className={styles.txn}>Transaction ID: <code>{txnId}</code></p>
          <p className={styles.hint}>Do not refresh or close this page.</p>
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
