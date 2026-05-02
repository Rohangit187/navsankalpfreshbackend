import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import * as SecureStore from 'expo-secure-store';
import api, { setUnauthorizedHandler } from '../lib/api';
import { registerForPushNotifications } from '../lib/pushNotifications';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser]       = useState(null);
  const [token, setToken]     = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadUser(); }, []);

  const loadUser = async () => {
    try {
      const t = await SecureStore.getItemAsync('ns_token');
      if (t) {
        setToken(t);
        const data = await api.get('/auth/me');
        setUser(data.user);
      }
    } catch (_) { await SecureStore.deleteItemAsync('ns_token'); }
    setLoading(false);
  };

  const login = async (tokenValue, userData) => {
    await SecureStore.setItemAsync('ns_token', tokenValue);
    setToken(tokenValue);
    setUser(userData);
    registerForPushNotifications().catch(() => {});
  };

  const logout = useCallback(async () => {
    await SecureStore.deleteItemAsync('ns_token');
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  const refreshUser = async () => {
    try {
      const data = await api.get('/auth/me');
      setUser(data.user);
    } catch (_) {}
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, logout, refreshUser,
      isAdmin: user?.role === 'admin',
      isOwner: user?.role === 'owner' || user?.role === 'admin',
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
