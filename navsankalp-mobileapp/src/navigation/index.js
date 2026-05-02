import React, { useEffect } from 'react';
import { View, ActivityIndicator, StyleSheet, TouchableOpacity, Text } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../theme';
import { useAuth } from '../context/AuthContext';
import { useBadge } from '../context/BadgeContext';

import HomeScreen           from '../screens/HomeScreen';
import SearchScreen         from '../screens/SearchScreen';
import NearbyScreen         from '../screens/NearbyScreen';
import ProfileScreen        from '../screens/ProfileScreen';
import ListingDetailScreen  from '../screens/ListingDetailScreen';
import LoginScreen          from '../screens/LoginScreen';
import BookingScreen        from '../screens/BookingScreen';
import MyBookingsScreen     from '../screens/MyBookingsScreen';
import OwnerDashboardScreen from '../screens/OwnerDashboardScreen';
import PolicyScreen            from '../screens/PolicyScreen';
import BookingSuccessScreen    from '../screens/BookingSuccessScreen';
import ListingFormScreen       from '../screens/ListingFormScreen';
import OffersScreen            from '../screens/OffersScreen';

const Tab   = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const TAB_ICONS = {
  Home:     ['home',       'home-outline'],
  Search:   ['search',     'search-outline'],
  Nearby:   ['navigate',   'navigate-outline'],
  Business: ['briefcase',  'briefcase-outline'],
  Profile:  ['person',     'person-outline'],
};

const LINKING = {
  prefixes: ['navsankalp://', 'https://navsankalp.com'],
  config: {
    screens: {
      Main: {
        screens: {
          Home:    'home',
          Search:  'search',
          Nearby:  'nearby',
          Profile: 'profile',
        },
      },
      ListingDetail: 'listing/:id',
      Booking:       'booking',
      MyBookings:    'my-bookings',
    },
  },
};

function AddButton({ onPress }) {
  return (
    <TouchableOpacity
      onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy); onPress(); }}
      activeOpacity={0.82}
      style={{ alignItems: 'center', justifyContent: 'center', flex: 1, top: -10 }}
    >
      <LinearGradient
        colors={[COLORS.orange, '#f97316']}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={{
          width: 54, height: 54, borderRadius: 18,
          alignItems: 'center', justifyContent: 'center',
          shadowColor: COLORS.orange, shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.5, shadowRadius: 12, elevation: 10,
          borderWidth: 3.5, borderColor: COLORS.white,
        }}
      >
        <Ionicons name="add" size={28} color={COLORS.white} />
      </LinearGradient>
      <Text style={{ fontSize: 10, fontWeight: '700', color: COLORS.orange, marginTop: 3, letterSpacing: 0.3 }}>List</Text>
    </TouchableOpacity>
  );
}

function HomeTabs({ navigation }) {
  const { pendingCount, refreshBadge } = useBadge();
  const { user, token, isOwner, isAdmin } = useAuth();
  const showBusiness = isOwner || isAdmin;

  useEffect(() => { refreshBadge(); }, []);

  const handleAdd = () => {
    if (!user) { navigation.navigate('Login'); return; }
    const url = token
      ? `https://navsankalp.com/list-your-business?ns_token=${encodeURIComponent(token)}`
      : 'https://navsankalp.com/list-your-business';
    require('react-native').Linking.openURL(url);
  };

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: COLORS.orange,
        tabBarInactiveTintColor: COLORS.muted,
        tabBarStyle: {
          borderTopWidth: 1,
          borderTopColor: COLORS.border,
          backgroundColor: COLORS.white,
          height: 68,
          paddingBottom: 10,
          paddingTop: 8,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -3 },
          shadowOpacity: 0.07,
          shadowRadius: 12,
          elevation: 12,
        },
        tabBarLabelStyle: { fontSize: 10, fontWeight: '700', letterSpacing: 0.2 },
        tabBarIconStyle: { marginBottom: -2 },
        tabBarIcon: ({ color, size, focused }) => {
          const [active, inactive] = TAB_ICONS[route.name] || ['ellipse', 'ellipse-outline'];
          return <Ionicons name={focused ? active : inactive} size={focused ? 22 : 20} color={color} />;
        },
        tabBarBadge: route.name === 'Profile' && pendingCount > 0 ? pendingCount : undefined,
        tabBarBadgeStyle: { backgroundColor: COLORS.orange, fontSize: 9, minWidth: 17, height: 17, lineHeight: 17 },
      })}
    >
      <Tab.Screen name="Home"   component={HomeScreen}
        listeners={{ tabPress: () => Haptics.selectionAsync() }} />
      <Tab.Screen name="Search" component={SearchScreen} initialParams={{}}
        listeners={{ tabPress: () => Haptics.selectionAsync() }} />
      <Tab.Screen
        name="Add"
        component={HomeScreen}
        options={{
          tabBarLabel: 'List',
          tabBarIcon: () => null,
          tabBarButton: (props) => <AddButton onPress={handleAdd} />,
        }}
        listeners={{ tabPress: (e) => { e.preventDefault(); handleAdd(); } }}
      />
      {showBusiness ? (
        <Tab.Screen
          name="Business"
          component={OwnerDashboardScreen}
          options={{ headerShown: true, title: 'My Business' }}
          listeners={{ tabPress: () => Haptics.selectionAsync() }}
        />
      ) : (
        <Tab.Screen name="Nearby" component={NearbyScreen}
          listeners={{ tabPress: () => Haptics.selectionAsync() }} />
      )}
      <Tab.Screen name="Profile" component={ProfileScreen}
        listeners={{ tabPress: () => Haptics.selectionAsync() }} />
    </Tab.Navigator>
  );
}

export default function AppNavigator({ navigationRef }) {
  const { loading } = useAuth();

  if (loading) {
    return (
      <View style={styles.splash}>
        <ActivityIndicator size="large" color={COLORS.orange} />
      </View>
    );
  }

  return (
    <NavigationContainer linking={LINKING} ref={navigationRef}>
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: COLORS.white },
          headerTintColor: COLORS.navy,
          headerTitleStyle: { fontWeight: '700', fontSize: 16 },
          headerShadowVisible: false,
          headerBackTitle: '',
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="Main"          component={HomeTabs}          options={{ headerShown: false }} />
        <Stack.Screen name="ListingDetail" component={ListingDetailScreen} options={{ title: '' }} />
        <Stack.Screen name="Login"         component={LoginScreen}        options={{ title: 'Login' }} />
        <Stack.Screen name="Booking"       component={BookingScreen}      options={{ title: 'Book Appointment' }} />
        <Stack.Screen name="MyBookings"    component={MyBookingsScreen}   options={{ title: 'My Bookings' }} />
        <Stack.Screen name="OwnerDashboard" component={OwnerDashboardScreen} options={{ title: 'My Dashboard' }} />
        <Stack.Screen name="Policy" component={PolicyScreen}
          options={({ route }) => ({ title: route.params?.type === 'privacy' ? 'Privacy Policy' : 'Terms & Conditions' })} />
        <Stack.Screen name="BookingSuccess" component={BookingSuccessScreen}
          options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="ListingForm" component={ListingFormScreen}
          options={({ route }) => ({ title: route.params?.listing ? 'Edit Listing' : 'List Your Business' })} />
        <Stack.Screen name="Offers" component={OffersScreen} options={{ title: 'Offers' }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
  },
});
