import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, ScrollView, ActivityIndicator, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useBadge } from '../context/BadgeContext';
import { COLORS, RADIUS, SHADOW_MD } from '../theme';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';

const DEFAULT_SLOTS = [
  '9:00 AM','9:30 AM','10:00 AM','10:30 AM','11:00 AM','11:30 AM',
  '12:00 PM','12:30 PM','1:00 PM','1:30 PM','2:00 PM','2:30 PM',
  '3:00 PM','3:30 PM','4:00 PM','4:30 PM','5:00 PM','5:30 PM','6:00 PM',
];

const DAYS_KEY = ['sun','mon','tue','wed','thu','fri','sat'];

function toMins(t) {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

function minsToLabel(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${h12}:${m.toString().padStart(2, '0')} ${ampm}`;
}

function shiftSlots(open, close) {
  const slots = [];
  const end = toMins(close);
  for (let t = toMins(open); t < end; t += 30) slots.push(minsToLabel(t));
  return slots;
}

function getSlotsForDate(hours, closedDates, dateIso) {
  if (!dateIso) return DEFAULT_SLOTS;
  if (closedDates?.includes(dateIso)) return [];
  if (!hours) return DEFAULT_SLOTS;
  const dayKey = DAYS_KEY[new Date(dateIso + 'T00:00:00').getDay()];
  const h = hours[dayKey];
  if (!h) return DEFAULT_SLOTS;
  if (h.closed) return [];
  if (!h.open || !h.close) return DEFAULT_SLOTS;
  const slots = shiftSlots(h.open, h.close);
  if (h.open2 && h.close2) slots.push(...shiftSlots(h.open2, h.close2));
  return slots;
}

function isDayClosed(hours, closedDates, dateIso) {
  if (!dateIso) return false;
  if (closedDates?.includes(dateIso)) return true;
  if (!hours) return false;
  const dayKey = DAYS_KEY[new Date(dateIso + 'T00:00:00').getDay()];
  return hours[dayKey]?.closed === true;
}

const DATE_SLOTS = Array.from({ length: 14 }, (_, i) => {
  const d = new Date();
  d.setDate(d.getDate() + i + 1);
  return {
    iso:   d.toISOString().slice(0, 10),
    day:   d.toLocaleDateString('en-IN', { weekday: 'short' }),
    date:  d.getDate(),
    month: d.toLocaleDateString('en-IN', { month: 'short' }),
  };
});

export default function BookingScreen({ route, navigation }) {
  const { listing } = route.params;
  const { user } = useAuth();
  const { refreshBadge } = useBadge();

  const [date, setDate]             = useState('');
  const [time, setTime]             = useState('');
  const [service, setService]       = useState('');
  const [notes, setNotes]           = useState('');
  const [contactName, setContactName]   = useState(user?.name || '');
  const [contactPhone, setContactPhone] = useState('');
  const [loading, setLoading]       = useState(false);

  const pickDate = (iso) => {
    Haptics.selectionAsync();
    setDate(iso);
    setTime('');
  };

  const pickTime = (t) => {
    Haptics.selectionAsync();
    setTime(t);
  };

  const submit = async () => {
    if (!date)         return Alert.alert('Select Date', 'Please select an appointment date.');
    if (!time)         return Alert.alert('Select Time', 'Please select a time slot.');
    if (!contactName.trim())  return Alert.alert('Name Required', 'Enter your full name.');
    if (contactPhone.length !== 10) return Alert.alert('Phone Required', 'Enter a valid 10-digit number.');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setLoading(true);
    try {
      await api.post(`/listings/${listing._id}/bookings`, {
        date, time, service, notes, contactName, contactPhone,
      });
      refreshBadge();
      navigation.replace('BookingSuccess', {
        listing,
        dateLabel: selectedDate
          ? `${selectedDate.day}, ${selectedDate.date} ${selectedDate.month}`
          : date,
        time,
        contactName,
      });
    } catch (e) { Alert.alert('Error', e.message); }
    setLoading(false);
  };

  const selectedDate = DATE_SLOTS.find(d => d.iso === date);
  const timeSlots    = getSlotsForDate(listing.hours, listing.closedDates, date);
  const dayClosed    = isDayClosed(listing.hours, listing.closedDates, date);

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} automaticallyAdjustKeyboardInsets={true}>

        {/* Business header */}
        <LinearGradient colors={['#0f1a3e', '#1B3A6B', '#2a5298']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.header}>
          <View style={styles.headerIcon}>
            <Ionicons name="calendar-clear" size={24} color={COLORS.white} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerName} numberOfLines={1}>{listing.name}</Text>
            <Text style={styles.headerCat}>{listing.subcategory || listing.category}</Text>
          </View>
        </LinearGradient>

        {/* Contact details */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionIcon}>
              <Ionicons name="person-outline" size={15} color={COLORS.navy} />
            </View>
            <Text style={styles.sectionTitle}>Your Details</Text>
          </View>
          <View style={styles.inputRow}>
            <View style={[styles.inputWrap, { flex: 1 }]}>
              <Text style={styles.inputLabel}>Full Name *</Text>
              <TextInput
                style={styles.input}
                value={contactName}
                onChangeText={setContactName}
                placeholder="Rahul Sharma"
                placeholderTextColor={COLORS.muted}
              />
            </View>
            <View style={[styles.inputWrap, { flex: 1 }]}>
              <Text style={styles.inputLabel}>Phone *</Text>
              <TextInput
                style={styles.input}
                value={contactPhone}
                onChangeText={t => setContactPhone(t.replace(/\D/g, '').slice(0, 10))}
                placeholder="10-digit number"
                placeholderTextColor={COLORS.muted}
                keyboardType="phone-pad"
                maxLength={10}
              />
            </View>
          </View>
        </View>

        {/* Date picker */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <View style={styles.sectionHeaderLeft}>
              <View style={styles.sectionIcon}>
                <Ionicons name="calendar-outline" size={15} color={COLORS.navy} />
              </View>
              <Text style={styles.sectionTitle}>Select Date *</Text>
            </View>
            {selectedDate && (
              <View style={styles.selectedPill}>
                <Text style={styles.selectedPillText}>{selectedDate.day}, {selectedDate.date} {selectedDate.month}</Text>
              </View>
            )}
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.dateRow}>
              {DATE_SLOTS.map(d => {
                const active  = date === d.iso;
                const closed  = isDayClosed(listing.hours, listing.closedDates, d.iso);
                return (
                  <TouchableOpacity key={d.iso} onPress={() => !closed && pickDate(d.iso)} activeOpacity={closed ? 1 : 0.8}>
                    {active ? (
                      <LinearGradient colors={[COLORS.navy, '#2a5298']} style={[styles.dateChip, styles.dateChipActive]}>
                        <Text style={[styles.dateDay, styles.dateActiveText]}>{d.day}</Text>
                        <Text style={[styles.dateNum, styles.dateActiveText]}>{d.date}</Text>
                        <Text style={[styles.dateMon, styles.dateActiveText]}>{d.month}</Text>
                      </LinearGradient>
                    ) : (
                      <View style={[styles.dateChip, closed && styles.dateChipClosed]}>
                        <Text style={[styles.dateDay, closed && styles.dateClosedText]}>{d.day}</Text>
                        <Text style={[styles.dateNum, closed && styles.dateClosedText]}>{d.date}</Text>
                        <Text style={[styles.dateMon, closed && styles.dateClosedText]}>{d.month}</Text>
                        {closed && <Text style={styles.dateClosedLabel}>Closed</Text>}
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
        </View>

        {/* Time picker */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <View style={styles.sectionHeaderLeft}>
              <View style={styles.sectionIcon}>
                <Ionicons name="time-outline" size={15} color={COLORS.navy} />
              </View>
              <Text style={styles.sectionTitle}>Select Time *</Text>
            </View>
            {time && (
              <View style={styles.selectedPill}>
                <Text style={styles.selectedPillText}>{time}</Text>
              </View>
            )}
          </View>
          {!date ? (
            <View style={styles.timeEmptyWrap}>
              <Ionicons name="calendar-outline" size={28} color={COLORS.muted} />
              <Text style={styles.timeEmptyText}>Select a date to see available slots</Text>
            </View>
          ) : dayClosed ? (
            <View style={styles.timeEmptyWrap}>
              <Ionicons name="close-circle-outline" size={28} color={COLORS.red} />
              <Text style={[styles.timeEmptyText, { color: COLORS.red }]}>Business is closed on this day</Text>
            </View>
          ) : timeSlots.length === 0 ? (
            <View style={styles.timeEmptyWrap}>
              <Ionicons name="time-outline" size={28} color={COLORS.muted} />
              <Text style={styles.timeEmptyText}>No slots available for this day</Text>
            </View>
          ) : (
            <View style={styles.timeGrid}>
              {timeSlots.map(t => {
                const active = time === t;
                return (
                  <TouchableOpacity key={t} onPress={() => pickTime(t)} activeOpacity={0.8} style={styles.timeChipWrap}>
                    {active ? (
                      <LinearGradient colors={[COLORS.orange, '#f97316']} style={styles.timeChipActive}>
                        <Text style={styles.timeTextActive}>{t}</Text>
                      </LinearGradient>
                    ) : (
                      <View style={styles.timeChip}>
                        <Text style={styles.timeText}>{t}</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>

        {/* Optional fields */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionIcon}>
              <Ionicons name="clipboard-outline" size={15} color={COLORS.navy} />
            </View>
            <Text style={styles.sectionTitle}>Additional Info</Text>
          </View>
          <View style={styles.inputWrap}>
            <Text style={styles.inputLabel}>Service (optional)</Text>
            <TextInput
              style={styles.input}
              value={service}
              onChangeText={setService}
              placeholder="e.g. Haircut, Full Body Checkup…"
              placeholderTextColor={COLORS.muted}
            />
          </View>
          <View style={styles.inputWrap}>
            <Text style={styles.inputLabel}>Notes (optional)</Text>
            <TextInput
              style={[styles.input, styles.textarea]}
              value={notes}
              onChangeText={setNotes}
              placeholder="Any special requests or instructions…"
              placeholderTextColor={COLORS.muted}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
            />
          </View>
        </View>

        {/* Summary card */}
        {date && time && (
          <View style={styles.summaryCard}>
            <LinearGradient colors={['#f0fdf4', '#dcfce7']} style={styles.summaryGrad}>
              <Ionicons name="checkmark-circle" size={20} color="#16a34a" />
              <View style={{ flex: 1 }}>
                <Text style={styles.summaryLabel}>Appointment Summary</Text>
                <Text style={styles.summaryText}>
                  {selectedDate?.day} {selectedDate?.date} {selectedDate?.month} · {time}
                </Text>
              </View>
            </LinearGradient>
          </View>
        )}

        {/* Submit */}
        <TouchableOpacity
          style={[styles.btnWrap, (!date || !time) && { opacity: 0.45 }]}
          onPress={submit}
          disabled={loading || !date || !time}
          activeOpacity={0.85}
        >
          <LinearGradient colors={[COLORS.orange, '#f97316']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.btn}>
            {loading
              ? <ActivityIndicator color={COLORS.white} />
              : <>
                  <Ionicons name="calendar-clear" size={18} color={COLORS.white} />
                  <Text style={styles.btnText}>Confirm Appointment</Text>
                </>}
          </LinearGradient>
        </TouchableOpacity>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:      { flex: 1, backgroundColor: COLORS.bg },
  container: { paddingBottom: 48 },

  header:     { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 20, paddingTop: 28, paddingBottom: 28 },
  headerIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.2)' },
  headerName: { fontSize: 18, fontWeight: '800', color: COLORS.white },
  headerCat:  { fontSize: 12, color: 'rgba(255,255,255,0.6)', marginTop: 3 },

  section:         { backgroundColor: COLORS.white, marginTop: 10, paddingHorizontal: 16, paddingTop: 18, paddingBottom: 18, borderTopWidth: 1, borderBottomWidth: 1, borderColor: COLORS.border },
  sectionHeader:   { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 },
  sectionHeaderRow:{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  sectionHeaderLeft:{ flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionIcon:     { width: 30, height: 30, borderRadius: RADIUS.sm, backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center' },
  sectionTitle:    { fontSize: 14, fontWeight: '800', color: COLORS.navy },

  selectedPill:     { backgroundColor: COLORS.orange + '20', borderRadius: RADIUS.full, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1, borderColor: COLORS.orange + '40' },
  selectedPillText: { fontSize: 12, fontWeight: '700', color: COLORS.orange },

  inputRow:   { flexDirection: 'row', gap: 12 },
  inputWrap:  { marginBottom: 12 },
  inputLabel: { fontSize: 11, fontWeight: '700', color: COLORS.muted, marginBottom: 7, textTransform: 'uppercase', letterSpacing: 0.5 },
  input:      { backgroundColor: COLORS.bg, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border, paddingHorizontal: 13, paddingVertical: 12, fontSize: 14, color: COLORS.text },
  textarea:   { minHeight: 88 },

  dateRow:         { flexDirection: 'row', gap: 9, paddingBottom: 4 },
  dateChip:        { alignItems: 'center', paddingHorizontal: 13, paddingVertical: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.bg, borderWidth: 1.5, borderColor: COLORS.border, minWidth: 62 },
  dateChipActive:  { borderWidth: 0 },
  dateChipClosed:  { backgroundColor: '#f9fafb', borderColor: '#e5e7eb', opacity: 0.55 },
  dateDay:         { fontSize: 10, color: COLORS.muted, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.4 },
  dateNum:         { fontSize: 24, fontWeight: '900', color: COLORS.navy, marginVertical: 2 },
  dateMon:         { fontSize: 10, color: COLORS.muted, fontWeight: '600' },
  dateActiveText:  { color: COLORS.white },
  dateClosedText:  { color: '#d1d5db' },
  dateClosedLabel: { fontSize: 8, color: '#ef4444', fontWeight: '700', textTransform: 'uppercase', marginTop: 1 },

  timeEmptyWrap:  { alignItems: 'center', paddingVertical: 28, gap: 8 },
  timeEmptyText:  { fontSize: 13, color: COLORS.muted, fontWeight: '600', textAlign: 'center' },

  timeGrid:       { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  timeChipWrap:   {},
  timeChip:       { paddingHorizontal: 14, paddingVertical: 10, borderRadius: RADIUS.full, backgroundColor: COLORS.bg, borderWidth: 1.5, borderColor: COLORS.border },
  timeChipActive: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: RADIUS.full },
  timeText:       { fontSize: 12, color: COLORS.text, fontWeight: '600' },
  timeTextActive: { fontSize: 12, color: COLORS.white, fontWeight: '700' },

  summaryCard: { marginHorizontal: 16, marginTop: 12, borderRadius: RADIUS.lg, overflow: 'hidden', ...SHADOW_MD },
  summaryGrad: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  summaryLabel:{ fontSize: 11, fontWeight: '700', color: '#15803d', textTransform: 'uppercase', letterSpacing: 0.3, marginBottom: 2 },
  summaryText: { fontSize: 14, fontWeight: '800', color: '#15803d' },

  btnWrap: { marginHorizontal: 16, marginTop: 18, borderRadius: RADIUS.lg, overflow: 'hidden', ...SHADOW_MD },
  btn:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 17 },
  btnText: { color: COLORS.white, fontWeight: '800', fontSize: 16 },
});
