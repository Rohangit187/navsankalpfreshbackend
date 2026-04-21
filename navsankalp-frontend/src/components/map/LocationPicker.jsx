'use client'
import { useEffect, useRef, useState } from 'react'
import styles from './LocationPicker.module.css'

let L = null

const DEFAULT_CENTER = [20.5937, 78.9629]
const DEFAULT_ZOOM   = 5

export default function LocationPicker({ value, onChange }) {
  const mapRef        = useRef(null)
  const mapInstance   = useRef(null)
  const markerRef     = useRef(null)
  const debounceRef   = useRef(null)

  const [address, setAddress]       = useState('')
  const [searchQ, setSearchQ]       = useState('')
  const [searching, setSearching]   = useState(false)
  const [suggestions, setSuggestions] = useState([])
  const [showSug, setShowSug]       = useState(false)

  useEffect(() => {
    let destroyed = false
    const init = async () => {
      if (!mapRef.current || mapInstance.current) return
      L = (await import('leaflet')).default
      await import('leaflet/dist/leaflet.css')

      delete L.Icon.Default.prototype._getIconUrl
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
        iconUrl:       'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
        shadowUrl:     'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
      })

      if (destroyed) return

      const center = value ? [value[1], value[0]] : DEFAULT_CENTER
      const zoom   = value ? 14 : DEFAULT_ZOOM

      mapInstance.current = L.map(mapRef.current, { center, zoom })
      L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors © <a href="https://carto.com/">CARTO</a>',
        maxZoom: 19,
      }).addTo(mapInstance.current)

      if (value) {
        markerRef.current = L.marker([value[1], value[0]], { draggable: true }).addTo(mapInstance.current)
        markerRef.current.on('dragend', handleMarkerDrag)
        reverseGeocode(value[1], value[0])
      }

      mapInstance.current.on('click', handleMapClick)
    }
    init()
    return () => {
      destroyed = true
      if (mapInstance.current) { mapInstance.current.remove(); mapInstance.current = null }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const placeMarker = (lat, lng) => {
    if (!mapInstance.current || !L) return
    if (markerRef.current) {
      markerRef.current.setLatLng([lat, lng])
    } else {
      markerRef.current = L.marker([lat, lng], { draggable: true }).addTo(mapInstance.current)
      markerRef.current.on('dragend', handleMarkerDrag)
    }
    mapInstance.current.setView([lat, lng], 16)
    onChange([lng, lat])
    reverseGeocode(lat, lng)
  }

  const handleMapClick  = (e) => placeMarker(e.latlng.lat, e.latlng.lng)
  const handleMarkerDrag = (e) => { const { lat, lng } = e.target.getLatLng(); onChange([lng, lat]); reverseGeocode(lat, lng) }

  const reverseGeocode = async (lat, lng) => {
    try {
      const res  = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`, { headers: { 'Accept-Language': 'en' } })
      const data = await res.json()
      setAddress(data.display_name?.split(',').slice(0, 3).join(', ') || '')
    } catch { setAddress('') }
  }

  // Debounced fetch of suggestions (500ms)
  const fetchSuggestions = async (q) => {
    if (!q.trim()) { setSuggestions([]); setShowSug(false); return }
    setSearching(true)
    try {
      const res  = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&limit=5&countrycodes=in`,
        { headers: { 'Accept-Language': 'en' } }
      )
      const data = await res.json()
      setSuggestions(data)
      setShowSug(data.length > 0)
    } catch { setSuggestions([]) }
    finally { setSearching(false) }
  }

  const handleInputChange = (e) => {
    const v = e.target.value
    setSearchQ(v)
    setSuggestions([])
    clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => fetchSuggestions(v), 500)
  }

  const handlePickSuggestion = (s) => {
    setSearchQ(s.display_name.split(',').slice(0, 2).join(', '))
    setSuggestions([])
    setShowSug(false)
    placeMarker(parseFloat(s.lat), parseFloat(s.lon))
  }

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) return
    navigator.geolocation.getCurrentPosition(
      (pos) => { placeMarker(pos.coords.latitude, pos.coords.longitude); setSearchQ('') },
      () => {}
    )
  }

  return (
    <div className={styles.wrap}>
      {/* Search bar with suggestions */}
      <div className={styles.searchRow} style={{ position: 'relative' }}>
        <input
          className={styles.searchInput}
          placeholder="Search address, area or landmark..."
          value={searchQ}
          onChange={handleInputChange}
          onKeyDown={(e) => {
            e.stopPropagation()
            if (e.key === 'Enter') {
              e.preventDefault()
              clearTimeout(debounceRef.current)
              if (suggestions.length > 0) handlePickSuggestion(suggestions[0])
              else fetchSuggestions(searchQ)
            }
            if (e.key === 'Escape') { setSuggestions([]); setShowSug(false) }
          }}
          onFocus={() => suggestions.length > 0 && setShowSug(true)}
          onBlur={() => setTimeout(() => setShowSug(false), 150)}
          autoComplete="off"
        />
        {searching && <span className={styles.searchSpinner}>⏳</span>}
        <button type="button" className={styles.locBtn} onClick={handleUseMyLocation} title="Use my location">
          📍
        </button>

        {/* Suggestions dropdown */}
        {showSug && suggestions.length > 0 && (
          <div className={styles.sugDrop}>
            {suggestions.map((s, i) => (
              <button
                key={i}
                type="button"
                className={styles.sugItem}
                onMouseDown={() => handlePickSuggestion(s)}
              >
                <span className={styles.sugIcon}>📍</span>
                <span className={styles.sugText}>{s.display_name}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Map */}
      <div ref={mapRef} className={styles.map} />

      {/* Selected address */}
      {value ? (
        <div className={styles.result}>
          <span className={styles.pin}>📌</span>
          <div>
            <div className={styles.coords}>{value[1].toFixed(5)}, {value[0].toFixed(5)}</div>
            {address && <div className={styles.addr}>{address}</div>}
          </div>
        </div>
      ) : (
        <div className={styles.hint}>Click on the map or search above to pin your business location</div>
      )}
    </div>
  )
}
