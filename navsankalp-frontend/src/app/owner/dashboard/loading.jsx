import styles from './loading.module.css'

export default function DashboardLoading() {
  return (
    <div className={styles.layout}>
      <div className={`${styles.skel} ${styles.sidebar}`} />
      <div className={styles.main}>
        <div className={styles.statsRow}>
          {[1,2,3,4].map(i => <div key={i} className={`${styles.skel} ${styles.stat}`} />)}
        </div>
        {[1,2,3].map(i => <div key={i} className={`${styles.skel} ${styles.row}`} />)}
      </div>
    </div>
  )
}
