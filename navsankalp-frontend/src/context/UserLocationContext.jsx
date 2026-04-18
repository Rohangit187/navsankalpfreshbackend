'use client'
import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import toast from 'react-hot-toast'

export const CITY_CENTERS = {
  'Mumbai':     { lat: 19.0760, lng: 72.8777 },
  'Delhi':      { lat: 28.6139, lng: 77.2090 },
  'Bengaluru':  { lat: 12.9716, lng: 77.5946 },
  'Chennai':    { lat: 13.0827, lng: 80.2707 },
  'Hyderabad':  { lat: 17.3850, lng: 78.4867 },
  'Pune':       { lat: 18.5204, lng: 73.8567 },
  'Kolkata':    { lat: 22.5726, lng: 88.3639 },
  'Ahmedabad':  { lat: 23.0225, lng: 72.5714 },
  'Jaipur':     { lat: 26.9124, lng: 75.7873 },
  'Surat':      { lat: 21.1702, lng: 72.8311 },
  'Lucknow':    { lat: 26.8467, lng: 80.9462 },
  'Chandigarh': { lat: 30.7333, lng: 76.7794 },
  'Nagpur':     { lat: 21.1458, lng: 79.0882 },
  'Indore':     { lat: 22.7196, lng: 75.8577 },
  'Bhopal':     { lat: 23.2599, lng: 77.4126 },
}

export const JAIPUR = CITY_CENTERS['Jaipur']
const JAIPUR_RADIUS_KM = 100

/** Haversine distance in km between two {lat,lng} points */
export function haversineKm(a, b) {
  const R = 6371
  const dLat = ((b.lat - a.lat) * Math.PI) / 180
  const dLng = ((b.lng - a.lng) * Math.PI) / 180
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) *
      Math.cos((b.lat * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x))
}

/**
 * Extract the best human-readable area name from a Nominatim address object.
 * Tries progressively broader fields so there's always something useful to show.
 */
function pickAreaLabel(address) {
  return (
    address?.neighbourhood   ||
    address?.suburb          ||
    address?.quarter         ||
    address?.residential     ||
    address?.village         ||
    address?.city_district   ||
    address?.locality        ||
    address?.road            ||   // e.g. "Tonk Road" — readable and useful
    address?.town            ||
    address?.county          ||
    ''
  )
}

/**
 * Reverse-geocode a lat/lng to a readable area label via Nominatim.
 * Returns the label string, or '' on failure.
 */
async function reverseGeocode(lat, lng) {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&zoom=16&addressdetails=1`,
      { headers: { 'Accept-Language': 'en' } }
    )
    if (!res.ok) return ''
    const data = await res.json()
    return pickAreaLabel(data.address)
  } catch (err) {
    console.warn('[UserLocation] reverse geocode failed:', err)
    return ''
  }
}

const UserLocationContext = createContext(null)

export function UserLocationProvider({ children }) {
  const [userCoords, setUserCoords]           = useState(null)
  const [referenceCoords, setReferenceCoords] = useState(null)
  const [areaLabel, setAreaLabel]             = useState('')
  const [gpsLoading, setGpsLoading]           = useState(true)
  const [outOfJaipur, setOutOfJaipur]         = useState(false)
  const [outDismissed, setOutDismissed]       = useState(false)

  const dismissOutOfJaipur = useCallback(() => setOutDismissed(true), [])

  const switchToJaipur = useCallback(() => {
    localStorage.setItem('selectedCity', 'Jaipur')
    window.dispatchEvent(new StorageEvent('storage', { key: 'selectedCity', newValue: 'Jaipur' }))
    setReferenceCoords(JAIPUR)
    setAreaLabel('Jaipur')
    setOutOfJaipur(false)
    setOutDismissed(true)
  }, [])

  // Called by OutOfJaipurModal "Continue with my location"
  const useCurrentLocation = useCallback(async (coords) => {
    if (!coords) return
    setReferenceCoords(coords)
    setOutDismissed(true)
    const area = await reverseGeocode(coords.lat, coords.lng)
    setAreaLabel(area || 'My Location')
    toast.success(`📍 Location set to ${area || 'your area'}`, { duration: 2500 })
  }, [])

  useEffect(() => {
    // Initialise reference with saved city center immediately (no GPS wait)
    const savedCity = localStorage.getItem('selectedCity') || 'Jaipur'
    const center = CITY_CENTERS[savedCity] || JAIPUR
    setReferenceCoords(center)

    if (!navigator.geolocation) {
      setGpsLoading(false)
      return
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude: lat, longitude: lng } = pos.coords
        const coords = { lat, lng }
        setUserCoords(coords)

        const distFromJaipur = haversineKm(coords, JAIPUR)
        if (distFromJaipur > JAIPUR_RADIUS_KM) {
          setOutOfJaipur(true)
          setGpsLoading(false)
          return
        }

        // Within service area — use GPS for distance calculations
        setReferenceCoords(coords)

        const area = await reverseGeocode(lat, lng)
        setAreaLabel(area || 'My Location')
        if (area) {
          toast.success(`📍 Location set to ${area}`, { duration: 2500 })
        }

        setGpsLoading(false)
      },
      (err) => {
        // Denied or timed out — silently fall back to city center
        console.warn('[UserLocation] GPS error:', err.code, err.message)
        setGpsLoading(false)
      },
      {
        maximumAge: 120000,   // accept cached fix up to 2 min old
        timeout: 15000,       // wait up to 15s (mobile cold-start needs this)
        enableHighAccuracy: false,  // cell/wifi triangulation — faster, less battery
      }
    )
  }, [])

  return (
    <UserLocationContext.Provider value={{
      userCoords, setUserCoords,
      referenceCoords, setReferenceCoords,
      areaLabel, setAreaLabel,
      gpsLoading,
      outOfJaipur, outDismissed, dismissOutOfJaipur, switchToJaipur,
      useCurrentLocation,
    }}>
      {children}
    </UserLocationContext.Provider>
  )
}

export const useUserLocation = () => useContext(UserLocationContext)
