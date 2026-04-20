"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function GlobalError({ error, reset }) {
  useEffect(() => { console.error(error) }, [error]);
  const router = useRouter();
  return (
    <div style={{ minHeight: "60vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "40px 24px", textAlign: "center" }}>
      <div style={{ maxWidth: 400 }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>⚠️</div>
        <h2 style={{ fontSize: 20, fontWeight: 800, color: "var(--navy)", marginBottom: 8 }}>Something went wrong</h2>
        <p style={{ fontSize: 13, color: "var(--muted)", marginBottom: 24, lineHeight: 1.6 }}>
          An unexpected error occurred. Please try again or go back to the home page.
        </p>
        <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
          <button
            onClick={reset}
            style={{ background: "var(--navy)", color: "white", border: "none", padding: "11px 24px", borderRadius: 10, fontSize: 13, fontWeight: 700, cursor: "pointer" }}
          >
            Try Again
          </button>
          <button
            onClick={() => router.push("/")}
            style={{ background: "white", color: "var(--orange)", border: "2px solid var(--orange)", padding: "11px 24px", borderRadius: 10, fontSize: 13, fontWeight: 700, cursor: "pointer" }}
          >
            Go Home
          </button>
        </div>
      </div>
    </div>
  );
}
