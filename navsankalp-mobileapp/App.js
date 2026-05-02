import React, { useEffect, useRef } from 'react';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import Toast from 'react-native-toast-message';
import { AuthProvider } from './src/context/AuthContext';
import { BadgeProvider } from './src/context/BadgeContext';
import AppNavigator from './src/navigation';

export default function App() {
  const navigationRef = useRef(null);

  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener(response => {
      const screen = response.notification.request.content.data?.screen;
      if (screen && navigationRef.current) {
        navigationRef.current.navigate(screen);
      }
    });
    return () => sub.remove();
  }, []);

  return (
    <AuthProvider>
      <BadgeProvider>
        <StatusBar style="dark" />
        <AppNavigator navigationRef={navigationRef} />
        <Toast />
      </BadgeProvider>
    </AuthProvider>
  );
}
