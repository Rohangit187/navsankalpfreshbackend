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
    // Token expired or invalid — clear it so user gets prompted to re-login
    if (err.response?.status === 401) {
      localStorage.removeItem('ns_token')
      delete api.defaults.headers.common['Authorization']
      window.dispatchEvent(new Event('auth:expired'))
    }
    const msg = err.response?.data?.error || err.message || 'Something went wrong'
    return Promise.reject(new Error(msg))
  }
)

export default api
