"use client";
import { useEffect, useRef } from "react";
import AuthForm from "./AuthForm";
import styles from "./LoginModal.module.css";

export default function LoginModal({ onClose, onSuccess, title }) {
  const overlayRef = useRef(null);

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className={styles.overlay}
      ref={overlayRef}
      onClick={(e) => { if (e.target === overlayRef.current) onClose(); }}
    >
      <AuthForm onSuccess={onSuccess} title={title} onClose={onClose} />
    </div>
  );
}
