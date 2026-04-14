import styles from './loading.module.css'

export default function CategoryLoading() {
  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div className={`${styles.skel} ${styles.icon}`} />
        <div>
          <div className={`${styles.skel} ${styles.title}`} />
          <div className={`${styles.skel} ${styles.sub}`} />
        </div>
      </div>
      <div className={styles.pills}>
        {[1,2,3,4,5].map(i => <div key={i} className={`${styles.skel} ${styles.pill}`} />)}
      </div>
      <div className={styles.list}>
        {[1,2,3,4].map(i => <div key={i} className={`${styles.skel} ${styles.card}`} />)}
      </div>
    </div>
  )
}
