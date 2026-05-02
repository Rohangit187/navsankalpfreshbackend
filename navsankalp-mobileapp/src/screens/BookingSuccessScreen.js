import React, { useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as StoreReview from 'expo-store-review';
import { COLORS, RADIUS, SHADOW_MD } from '../theme';

export default function BookingSuccessScreen({ route, navigation }) {
  const { listing, dateLabel, time, contactName } = route.params;

  const scale   = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.spring(scale, {
        toValue: 1, useNativeDriver: true,
        tension: 60, friction: 6,
      }),
      Animated.timing(opacity, {
        toValue: 1, duration: 300, useNativeDriver: true, delay: 100,
      }),
    ]).start();

    StoreReview.hasAction().then(can => { if (can) StoreReview.requestReview(); });
  }, []);

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.container}>
        {/* Animated checkmark */}
        <Animated.View style={[s.checkCircle, { transform: [{ scale }] }]}>
          <Ionicons name="checkmark" size={52} color="#fff" />
        </Animated.View>

        <Animated.View style={{ opacity, alignItems: 'center' }}>
          <Text style={s.title}>Appointment Requested!</Text>
          <Text style={s.subtitle}>
            {listing.name} will confirm your booking shortly.
          </Text>

          {/* Booking summary card */}
          <View style={s.card}>
            <Row icon="business-outline"  label="Business"  value={listing.name} />
            <Row icon="calendar-outline"  label="Date"      value={dateLabel} />
            <Row icon="time-outline"      label="Time"      value={time} />
            <Row icon="person-outline"    label="Name"      value={contactName} />
          </View>

          <Text style={s.note}>
            You'll receive an email and a push notification once the business confirms.
          </Text>
        </Animated.View>

        {/* Action buttons */}
        <Animated.View style={[s.btns, { opacity }]}>
          <TouchableOpacity style={s.primaryBtn} onPress={() => navigation.navigate('MyBookings')} activeOpacity={0.85}>
            <Ionicons name="calendar-outline" size={18} color="#fff" />
            <Text style={s.primaryBtnText}>View My Bookings</Text>
          </TouchableOpacity>

          <TouchableOpacity style={s.secondaryBtn} onPress={() => navigation.navigate('Main')} activeOpacity={0.85}>
            <Text style={s.secondaryBtnText}>Back to Home</Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </SafeAreaView>
  );
}

function Row({ icon, label, value }) {
  return (
    <View style={s.row}>
      <View style={s.rowIcon}>
        <Ionicons name={icon} size={16} color={COLORS.navy} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.rowLabel}>{label}</Text>
        <Text style={s.rowValue} numberOfLines={1}>{value}</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  safe:      { flex: 1, backgroundColor: COLORS.bg },
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28 },

  checkCircle: {
    width: 104, height: 104, borderRadius: 52,
    backgroundColor: '#16a34a',
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 24,
    ...SHADOW_MD,
  },

  title:    { fontSize: 24, fontWeight: '900', color: COLORS.navy, textAlign: 'center', marginBottom: 8 },
  subtitle: { fontSize: 14, color: COLORS.muted, textAlign: 'center', lineHeight: 20, marginBottom: 24, paddingHorizontal: 8 },

  card: {
    width: '100%',
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 16,
    gap: 14,
    marginBottom: 16,
    ...SHADOW_MD,
  },
  row:      { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowIcon:  { width: 34, height: 34, borderRadius: RADIUS.sm, backgroundColor: '#f0f4ff', alignItems: 'center', justifyContent: 'center' },
  rowLabel: { fontSize: 10, fontWeight: '700', color: COLORS.muted, textTransform: 'uppercase', letterSpacing: 0.3 },
  rowValue: { fontSize: 14, fontWeight: '700', color: COLORS.text, marginTop: 1 },

  note: { fontSize: 12, color: COLORS.muted, textAlign: 'center', lineHeight: 18, paddingHorizontal: 16, marginBottom: 32 },

  btns:          { width: '100%', gap: 12 },
  primaryBtn:    {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: COLORS.orange, borderRadius: RADIUS.lg, paddingVertical: 15,
  },
  primaryBtnText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  secondaryBtn:   { alignItems: 'center', paddingVertical: 10 },
  secondaryBtnText: { color: COLORS.muted, fontWeight: '600', fontSize: 14 },
});
