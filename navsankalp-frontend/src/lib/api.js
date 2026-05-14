import axios from 'axios'
import { auth } from './firebase'

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api',
  timeout: 15000,
})

// Auto-attach Firebase token to every request
api.interceptors.request.use(async (config) => {
  try {
    const user = auth.currentUser
    if (user) {
      const token = await user.getIdToken()
      config.headers.Authorization = `Bearer ${token}`
    }
  } catch (_) {}
  return config
})

// Response error handler
api.interceptors.response.use(
  (res) => res.data,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('ns_token')
      delete api.defaults.headers.common['Authorization']
      window.dispatchEvent(new Event('auth:expired'))
    }
    const status = err.response?.status
    const serverMsg = err.response?.data?.error || err.response?.data?.message
    const FRIENDLY = {
      400: serverMsg || 'Invalid request. Please check your input.',
      401: 'Session expired. Please log in again.',
      403: 'You don\'t have permission to do this.',
      404: serverMsg || 'The requested item was not found.',
      409: serverMsg || 'A conflict occurred. Please try again.',
      413: 'Files are too large to upload. Please select smaller images.',
      422: serverMsg || 'Invalid data. Please check your input.',
      429: 'Too many requests. Please wait a moment and try again.',
      500: 'Something went wrong on our end. Please try again.',
      502: 'Server is temporarily unavailable. Please try again.',
      503: 'Service is currently down. Please try again shortly.',
      504: 'Request timed out. Please try again.',
    }
    if (status && FRIENDLY[status]) return Promise.reject(new Error(FRIENDLY[status]))
    if (!err.response) return Promise.reject(new Error('No internet connection. Please check your network.'))
    return Promise.reject(new Error(serverMsg || err.message || 'Something went wrong'))
  }
)

export default api
