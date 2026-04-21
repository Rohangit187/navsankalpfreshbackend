'use client'
import { useEffect, useRef } from 'react'
import styles from './ListingsMap.module.css'

let L = null

export default function ListingsMap({ listings = [], userCoords = null, onPinClick }) {
  const mapRef      = useRef(null)
  const mapInstance = useRef(null)
  const markersRef  = useRef([])

  // Init map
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

      const center = userCoords
        ? [userCoords.lat, userCoords.lng]
        : listings[0]?.location?.coordinates
          ? [listings[0].location.coordinates[1], listings[0].location.coordinates[0]]
          : [20.5937, 78.9629]

      const zoom = userCoords || listings.length > 0 ? 13 : 5

      mapInstance.current = L.map(mapRef.current, { center, zoom })

      L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors © <a href="https://carto.com/">CARTO</a>',
        maxZoom: 19,
      }).addTo(mapInstance.current)

      // User location pin (blue dot)
      if (userCoords) {
        const userIcon = L.divIcon({
          html: '<div style="width:14px;height:14px;background:#1B3A6B;border:3px solid white;border-radius:50%;box-shadow:0 1px 4px rgba(0,0,0,.4)"></div>',
          className: '',
          iconSize: [14, 14],
          iconAnchor: [7, 7],
        })
        L.marker([userCoords.lat, userCoords.lng], { icon: userIcon })
          .addTo(mapInstance.current)
          .bindPopup('<b>Your location</b>')
      }

      placeListingPins(listings)
    }
    init()
    return () => {
      destroyed = true
      if (mapInstance.current) {
        mapInstance.current.remove()
        mapInstance.current = null
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Update pins when listings change
  useEffect(() => {
    if (!mapInstance.current || !L) return
    markersRef.current.forEach(m => m.remove())
    markersRef.current = []
    placeListingPins(listings)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listings])

  const placeListingPins = (items) => {
    if (!mapInstance.current || !L) return
    const orangeIcon = L.divIcon({
      html: '<div style="width:10px;height:10px;background:#E8763A;border:2px solid white;border-radius:50%;box-shadow:0 1px 3px rgba(0,0,0,.35)"></div>',
      className: '',
      iconSize: [10, 10],
      iconAnchor: [5, 5],
    })
    items.forEach(l => {
      const coords = l.location?.coordinates
      if (!coords) return
      const [lng, lat] = coords
      const m = L.marker([lat, lng], { icon: orangeIcon })
        .addTo(mapInstance.current)
        .bindPopup(`<b style="font-size:12px">${l.name}</b><br><span style="font-size:11px;color:#555">${l.subcategory || l.category || ''}</span>`)
      if (onPinClick) m.on('click', () => onPinClick(l._id))
      markersRef.current.push(m)
    })

    // Fit bounds to show all pins
    if (items.length > 0) {
      const pts = items
        .filter(l => l.location?.coordinates)
        .map(l => [l.location.coordinates[1], l.location.coordinates[0]])
      if (userCoords) pts.push([userCoords.lat, userCoords.lng])
      if (pts.length > 1) {
        mapInstance.current.fitBounds(pts, { padding: [30, 30], maxZoom: 15 })
      }
    }
  }

  return <div ref={mapRef} className={styles.map} />
}
