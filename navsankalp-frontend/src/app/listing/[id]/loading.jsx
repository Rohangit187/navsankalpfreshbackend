import styles from './loading.module.css'

export default function ListingLoading() {
  return (
    <div className={styles.page}>
      <div className={styles.photos}>
        <div className={`${styles.skel} ${styles.mainPhoto}`} />
        <div className={styles.sidePhotos}>
          <div className={`${styles.skel} ${styles.sidePhoto}`} />
          <div className={`${styles.skel} ${styles.sidePhoto}`} />
        </div>
      </div>
      <div className={styles.grid}>
        <div>
          <div className={`${styles.skel} ${styles.card}`} />
          <div className={`${styles.skel} ${styles.cardSm}`} />
        </div>
        <div className={`${styles.skel} ${styles.sidebar}`} />
      </div>
    </div>
  )
}
