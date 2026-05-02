import React, { createContext, useContext, useState, useCallback } from 'react';
import api from '../lib/api';
import { useAuth } from './AuthContext';

const BadgeContext = createContext({ pendingCount: 0, refreshBadge: () => {} });

export function BadgeProvider({ children }) {
  const { user } = useAuth();
  const [pendingCount, setPendingCount] = useState(0);

  const refreshBadge = useCallback(async () => {
    if (!user) { setPendingCount(0); return; }
    try {
      const data = await api.get('/user/bookings');
      const pending = (data.bookings || []).filter(b => b.status === 'pending').length;
      setPendingCount(pending);
    } catch { setPendingCount(0); }
  }, [user]);

  return (
    <BadgeContext.Provider value={{ pendingCount, refreshBadge }}>
      {children}
    </BadgeContext.Provider>
  );
}

export const useBadge = () => useContext(BadgeContext);
