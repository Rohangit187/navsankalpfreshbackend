'use client'
import { useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import api from '@/lib/api'
import styles from './CategoryStrip.module.css'

export default function CategoryStrip() {
  const router = useRouter()
  const params = useSearchParams()
  const active = params?.get('category')
  const [cats, setCats] = useState([])

  useEffect(() => {
    api.get('/categories/settings')
      .then(d => setCats(d.categories || []))
      .catch(() => {})
  }, [])

  const getCity = () => {
    try { return localStorage.getItem('selectedCity') || '' } catch (_) { return '' }
  }

  if (cats.length === 0) return <div className={styles.strip} />

  return (
    <div className={styles.strip}>
      {cats.map((cat) => (
        <button
          key={cat.slug}
          className={`${styles.item} ${active === cat.slug ? styles.active : ''}`}
          onClick={() => { const c = getCity(); router.push(`/category/${cat.slug}${c ? `?city=${encodeURIComponent(c)}` : ''}`); }}
        >
          <div className={styles.icon} style={{ background: cat.bg }}>{cat.emoji}</div>
          <span className={styles.name}>{cat.label}</span>
          <div className={styles.underline} />
        </button>
      ))}
    </div>
  )
}
