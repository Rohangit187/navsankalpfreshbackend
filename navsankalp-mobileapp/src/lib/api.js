import axios from "axios";
import * as SecureStore from "expo-secure-store";

const API_URL = "https://navsankalp.com/api";

let _onUnauthorized = null;
export const setUnauthorizedHandler = (fn) => { _onUnauthorized = fn; };

const api = axios.create({
  baseURL: API_URL,
  timeout: 15000,
});

api.interceptors.request.use(async (config) => {
  try {
    const token = await SecureStore.getItemAsync("ns_token");
    if (token) config.headers.Authorization = `Bearer ${token}`;
  } catch (_) {}
  return config;
});

api.interceptors.response.use(
  (res) => res.data,
  (err) => {
    if (err.response?.status === 401) _onUnauthorized?.();
    const status = err.response?.status;
    const serverMsg = err.response?.data?.error || err.response?.data?.message;
    const FRIENDLY = {
      400: serverMsg || 'Invalid request. Please check your input.',
      401: 'Session expired. Please log in again.',
      403: 'You don\'t have permission to do this.',
      404: serverMsg || 'Not found.',
      409: serverMsg || 'A conflict occurred. Please try again.',
      413: 'Images are too large. Please select fewer or smaller photos.',
      422: serverMsg || 'Invalid data. Please check your input.',
      429: 'Too many requests. Please wait a moment and try again.',
      500: 'Something went wrong on our end. Please try again.',
      502: 'Server is temporarily unavailable. Please try again.',
      503: 'Service is currently down. Please try again shortly.',
      504: 'Request timed out. Please try again.',
    };
    if (status && FRIENDLY[status]) return Promise.reject(new Error(FRIENDLY[status]));
    if (!err.response) return Promise.reject(new Error('No internet connection. Please check your network.'));
    return Promise.reject(new Error(serverMsg || err.message || 'Something went wrong'));
  },
);

export default api;
