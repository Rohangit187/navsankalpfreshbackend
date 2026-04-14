import styles from './loading.module.css'

export default function SearchLoading() {
  return (
    <div className={styles.page}>
      <div className={`${styles.skel} ${styles.promo}`} />
      <div className={styles.layout}>
        <div className={styles.left}>
          <div className={`${styles.skel} ${styles.title}`} />
          <div className={styles.filters}>
            {[1,2,3,4].map(i => <div key={i} className={`${styles.skel} ${styles.pill}`} />)}
          </div>
          {[1,2,3,4].map(i => <div key={i} className={`${styles.skel} ${styles.card}`} />)}
        </div>
        <div className={`${styles.skel} ${styles.right}`} />
      </div>
    </div>
  )
}
