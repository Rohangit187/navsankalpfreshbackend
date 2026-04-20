'use client'
import { useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import api from '@/lib/api'
import toast from 'react-hot-toast'
import styles from './BookingModal.module.css'

export default function BookingModal({ listing, onClose }) {
  const { user } = useAuth()
  const [form, setForm] = useState({
    contactName:  user?.name  || '',
    contactPhone: user?.phone || '',
    date: '',
    time: '10:00 AM',
    notes: '',
  })
  const [loading, setLoading] = useState(false)

  const times = ['9:00 AM','10:00 AM','11:00 AM','12:00 PM','1:00 PM','2:00 PM','3:00 PM','4:00 PM','5:00 PM','6:00 PM']

  const today = new Date().toISOString().split('T')[0]

  const parseTime12 = (str) => {
    const [time, period] = str.split(' ')
    let [h, m] = time.split(':').map(Number)
    if (period === 'PM' && h !== 12) h += 12
    if (period === 'AM' && h === 12) h = 0
    return h * 60 + m
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.contactName || !form.contactPhone || !form.date) {
      toast.error('Please fill all required fields')
      return
    }
    const digits = form.contactPhone.replace(/\D/g, '')
    if (digits.length !== 10) {
      toast.error('Enter a valid 10-digit phone number')
      return
    }
    if (form.date === today) {
      const now = new Date()
      const currentMins = now.getHours() * 60 + now.getMinutes()
      if (parseTime12(form.time) <= currentMins) {
        toast.error('Please select a future time for today')
        return
      }
    }
    setLoading(true)
    try {
      await api.post(`/listings/${listing._id}/bookings`, form)
      toast.success('🎉 Booking confirmed! You will receive an email confirmation shortly.')
      onClose()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={styles.overlay} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className={styles.modal}>
        <div className={styles.header}>
          <div className={styles.title}>📅 Book Appointment</div>
          <button className={styles.close} onClick={onClose}>✕</button>
        </div>

        <div className={styles.body}>
          {/* Business info */}
          <div className={styles.bizInfo}>
            <div className={styles.bizAvatar}>{listing.name?.charAt(0)}</div>
            <div>
              <div className={styles.bizName}>{listing.name}</div>
              <div className={styles.bizSub}>{listing.address?.city} · ★ {listing.rating?.toFixed(1) || 'New'}</div>
            </div>
            <span className="badge badge-green" style={{ marginLeft: 'auto' }}>Free</span>
          </div>

          <form id="bookingForm" onSubmit={handleSubmit}>
            <div className={styles.formGroup}>
              <label className={styles.label}>Your Name *</label>
              <input
                className={styles.input}
                placeholder="Enter your full name"
                value={form.contactName}
                onChange={(e) => setForm({ ...form, contactName: e.target.value })}
                required
              />
            </div>
            <div className={styles.formGroup}>
              <label className={styles.label}>Phone Number *</label>
              <input
                className={styles.input}
                placeholder="+91 XXXXX XXXXX"
                type="tel"
                value={form.contactPhone}
                onChange={(e) => setForm({ ...form, contactPhone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                required
              />
            </div>
            <div className={styles.formRow}>
              <div className={styles.formGroup}>
                <label className={styles.label}>Date *</label>
                <input
                  className={styles.input}
                  type="date"
                  min={new Date().toISOString().split('T')[0]}
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                  required
                />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.label}>Time *</label>
                <select
                  className={styles.input}
                  value={form.time}
                  onChange={(e) => setForm({ ...form, time: e.target.value })}
                >
                  {times.map(t => <option key={t}>{t}</option>)}
                </select>
              </div>
            </div>
            <div className={styles.formGroup}>
              <label className={styles.label}>Describe your requirement</label>
              <textarea
                className={styles.input}
                rows={3}
                placeholder="e.g. Bathroom pipe leak, kitchen tap not working..."
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </div>

            <div className={styles.note}>
              ✓ Completely free &nbsp;·&nbsp; ✓ Email confirmation &nbsp;·&nbsp; ✓ Owner confirms within 2 hrs
            </div>
          </form>
        </div>

        {/* Sticky footer — always visible above mobile nav */}
        <div className={styles.footer}>
          <button
            className={styles.submit}
            type="submit"
            form="bookingForm"
            disabled={loading}
          >
            {loading ? 'Booking...' : 'Confirm Booking →'}
          </button>
        </div>
      </div>
    </div>
  )
}
