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
    if (err.response?.status === 401) {
      _onUnauthorized?.();
    }
    const msg =
      err.response?.data?.error || err.message || "Something went wrong";
    return Promise.reject(new Error(msg));
  },
);

export default api;
