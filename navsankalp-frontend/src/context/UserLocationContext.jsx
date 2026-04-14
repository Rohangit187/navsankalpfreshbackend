'use client'
import { createContext, useContext, useEffect, useState } from 'react'

// City center coordinates for the 15 supported cities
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

const UserLocationContext = createContext(null)

export function UserLocationProvider({ children }) {
  const [userCoords, setUserCoords] = useState(null)
  // referenceCoords = where the user "is" for distance purposes
  // defaults to selected city center, overridden by area pick
  const [referenceCoords, setReferenceCoords] = useState(null)

  useEffect(() => {
    // Set reference to saved city center on mount
    const city = localStorage.getItem('selectedCity') || 'Jaipur'
    const center = CITY_CENTERS[city]
    if (center) setReferenceCoords(center)

    // Also silently detect real GPS for "Near Me"
    if (!navigator.geolocation) return
    navigator.geolocation.getCurrentPosition(
      (pos) => setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => {}
    )
  }, [])

  return (
    <UserLocationContext.Provider value={{ userCoords, setUserCoords, referenceCoords, setReferenceCoords }}>
      {children}
    </UserLocationContext.Provider>
  )
}

export const useUserLocation = () => useContext(UserLocationContext)
