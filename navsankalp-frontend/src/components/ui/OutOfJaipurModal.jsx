"use client";
import { useUserLocation } from "@/context/UserLocationContext";
import styles from "./OutOfJaipurModal.module.css";

export default function OutOfJaipurModal() {
  const ctx = useUserLocation();
  if (!ctx) return null;
  const { outOfJaipur, outDismissed, switchToJaipur, useCurrentLocation, userCoords } = ctx;

  if (!outOfJaipur || outDismissed) return null;

  return (
    <div className={styles.backdrop}>
      <div className={styles.card}>
        <div className={styles.icon}>📍</div>
        <h2 className={styles.title}>You're outside Jaipur</h2>
        <p className={styles.body}>
          Nav Sankalp currently serves <strong>Jaipur</strong> and surrounding areas within 100&nbsp;km.
          Your location appears to be outside this zone.
        </p>
        <div className={styles.actions}>
          <button className={styles.btnPrimary} onClick={switchToJaipur}>
            Switch to Jaipur
          </button>
          <button className={styles.btnSecondary} onClick={() => useCurrentLocation(userCoords)}>
            Continue with my location
          </button>
        </div>
      </div>
    </div>
  );
}
