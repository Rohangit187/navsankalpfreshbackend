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

const UserLocationContext = createContext(null)

export function UserLocationProvider({ children }) {
  const [userCoords, setUserCoords]           = useState(null)
  const [referenceCoords, setReferenceCoords] = useState(null)
  const [areaLabel, setAreaLabel]             = useState('')
  const [gpsLoading, setGpsLoading]           = useState(true)   // true while GPS attempt in progress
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
    // Try to resolve a readable area name
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?lat=${coords.lat}&lon=${coords.lng}&format=json`,
        { headers: { 'Accept-Language': 'en' } }
      )
      const data = await res.json()
      const area =
        data.address?.neighbourhood ||
        data.address?.suburb ||
        data.address?.quarter ||
        data.address?.residential ||
        data.address?.city ||
        data.address?.town ||
        ''
      setAreaLabel(area || 'My Location')
      toast.success(`📍 Location set to ${area || 'your area'}`, { duration: 2500 })
    } catch (_) {
      setAreaLabel('My Location')
      toast.success('📍 Using your current location')
    }
  }, [])

  useEffect(() => {
    // Initialise reference with saved city center immediately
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
          // Outside service area — show modal, keep city center as reference
          setOutOfJaipur(true)
          setGpsLoading(false)
          return
        }

        // Within Jaipur — set GPS as reference for distance calculations
        setReferenceCoords(coords)

        // Reverse geocode for area/suburb name
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`,
            { headers: { 'Accept-Language': 'en' } }
          )
          const data = await res.json()
          const area =
            data.address?.neighbourhood ||
            data.address?.suburb ||
            data.address?.quarter ||
            data.address?.residential ||
            data.address?.village ||
            data.address?.city_district ||
            ''
          // Always set a label — area name if available, otherwise "My Location"
          setAreaLabel(area || 'My Location')
          toast.success(`📍 Location set to ${area || 'your area'}`, { duration: 2500 })
        } catch (_) {
          // Geocode failed — still mark as located
          setAreaLabel('My Location')
          toast.success('📍 Location detected', { duration: 2000 })
        }

        setGpsLoading(false)
      },
      (err) => {
        // Denied or timed out — silently fall back to city center
        setGpsLoading(false)
      },
      { maximumAge: 120000, timeout: 8000 }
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
