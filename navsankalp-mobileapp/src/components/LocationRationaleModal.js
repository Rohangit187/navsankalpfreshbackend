import React from 'react';
import {
  View, Text, Modal, TouchableOpacity, StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SHADOW_MD } from '../theme';

export default function LocationRationaleModal({ visible, context = 'nearby', onAllow, onSkip }) {
  const copy = {
    nearby: {
      icon:  'navigate-circle',
      title: 'Find Businesses Near You',
      body:  'Navsankalp uses your location to show businesses within your area and calculate distances. Your location is only used while you use this feature — it is never stored or shared.',
      allow: 'Allow Location Access',
    },
    nearme: {
      icon:  'location',
      title: 'Enable Near Me Search',
      body:  'Allowing location lets us sort results by distance and show businesses closest to you right now. Your location is only used for this search and is not saved.',
      allow: 'Enable Near Me',
    },
    detect: {
      icon:  'compass',
      title: 'Detect Your Area',
      body:  "We'll use your location once to detect your neighbourhood and pre-fill it as your search city. Your exact coordinates are not stored.",
      allow: 'Detect My Location',
    },
  };

  const { icon, title, body, allow } = copy[context] || copy.nearby;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onSkip}>
      <View style={s.overlay}>
        <View style={s.sheet}>
          {/* Icon */}
          <View style={s.iconWrap}>
            <Ionicons name={icon} size={44} color={COLORS.orange} />
          </View>

          <Text style={s.title}>{title}</Text>
          <Text style={s.body}>{body}</Text>

          {/* What we use */}
          <View style={s.infoBox}>
            <Row icon="checkmark-circle" color="#16a34a" text="Shows businesses near you" />
            <Row icon="checkmark-circle" color="#16a34a" text="Sorts results by distance" />
            <Row icon="close-circle"     color="#dc2626" text="Never stored on our servers" />
            <Row icon="close-circle"     color="#dc2626" text="Never shared with businesses" />
          </View>

          <TouchableOpacity style={s.allowBtn} onPress={onAllow}>
            <Ionicons name="location" size={16} color="#fff" />
            <Text style={s.allowText}>{allow}</Text>
          </TouchableOpacity>

          <TouchableOpacity style={s.skipBtn} onPress={onSkip}>
            <Text style={s.skipText}>Not Now</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

function Row({ icon, color, text }) {
  return (
    <View style={s.row}>
      <Ionicons name={icon} size={16} color={color} />
      <Text style={s.rowText}>{text}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  sheet: {
    backgroundColor: '#fff',
    borderRadius: 24,
    padding: 28,
    width: '100%',
    alignItems: 'center',
    ...SHADOW_MD,
  },

  iconWrap: {
    width: 80, height: 80,
    borderRadius: 40,
    backgroundColor: '#FFF7ED',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },

  title: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.navy,
    textAlign: 'center',
    marginBottom: 10,
  },
  body: {
    fontSize: 13,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },

  infoBox: {
    width: '100%',
    backgroundColor: '#F9FAFB',
    borderRadius: RADIUS.md,
    padding: 14,
    gap: 10,
    marginBottom: 24,
  },
  row:     { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowText: { fontSize: 13, color: '#374151', fontWeight: '500', flex: 1 },

  allowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.orange,
    borderRadius: RADIUS.lg,
    paddingVertical: 14,
    paddingHorizontal: 32,
    width: '100%',
    marginBottom: 12,
  },
  allowText: { color: '#fff', fontSize: 15, fontWeight: '800' },

  skipBtn:  { paddingVertical: 8 },
  skipText: { fontSize: 13, color: '#9CA3AF', fontWeight: '600' },
});
