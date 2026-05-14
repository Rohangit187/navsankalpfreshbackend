import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, Switch, Alert, ActivityIndicator, Modal,
  FlatList, Image, Linking,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { compressAll } from '../lib/compressImage';
import { COLORS, RADIUS, SHADOW, SHADOW_MD } from '../theme';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';

/* ── Constants ────────────────────────────────────────────── */

const DAYS = ['mon','tue','wed','thu','fri','sat','sun'];
const DAY_LABELS = { mon:'Mon',tue:'Tue',wed:'Wed',thu:'Thu',fri:'Fri',sat:'Sat',sun:'Sun' };

const HOUR_PRESETS = [
  { label: '9am – 9pm',  open: '09:00', close: '21:00' },
  { label: '10am – 8pm', open: '10:00', close: '20:00' },
  { label: '8am – 10pm', open: '08:00', close: '22:00' },
  { label: '24 Hours',   open: '00:00', close: '23:59' },
  { label: '10am–1pm & 5–8pm', open: '10:00', close: '13:00', open2: '17:00', close2: '20:00' },
  { label: '9am–2pm & 4–8pm',  open: '09:00', close: '14:00', open2: '16:00', close2: '20:00' },
];

const DEFAULT_HOURS = Object.fromEntries(
  DAYS.map(d => [d, { open: '09:00', close: '21:00', open2: '', close2: '', closed: false }])
);

/* ── Small helpers ────────────────────────────────────────── */

const Field = ({ label, required, children }) => (
  <View style={s.field}>
    <Text style={s.label}>
      {label}{required ? <Text style={{ color: COLORS.red }}> *</Text> : null}
    </Text>
    {children}
  </View>
);

const Inp = (props) => (
  <TextInput style={s.input} placeholderTextColor={COLORS.muted} {...props} />
);

const SectionHeader = ({ icon, title }) => (
  <View style={s.sectionHeader}>
    <Ionicons name={icon} size={15} color={COLORS.orange} />
    <Text style={s.sectionTitle}>{title}</Text>
  </View>
);

/* ── Main screen ──────────────────────────────────────────── */

export default function ListingFormScreen({ route, navigation }) {
  const { user, refreshUser } = useAuth();
  const existing = route.params?.listing;
  const isEdit   = !!existing;
  const isSearcher = user?.role === 'searcher';

  /* basic info */
  const [name,          setName]          = useState(existing?.name        || '');
  const [description,   setDescription]   = useState(existing?.description || '');
  const [phone,         setPhone]         = useState(existing?.phone       || '');
  const [altPhone,      setAltPhone]      = useState(existing?.altPhone    || '');
  const [whatsapp,      setWhatsapp]      = useState(existing?.whatsapp    || '');
  const [email,         setEmail]         = useState(existing?.email       || '');
  const [website,       setWebsite]       = useState(existing?.website     || '');
  const [googleMapLink, setGoogleMapLink] = useState(existing?.googleMapLink || '');

  /* category */
  const [categories,    setCategories]   = useState([]);
  const [category,      setCategory]     = useState(existing?.category    || '');
  const [subcategories, setSubcategories] = useState(
    existing?.subcategories?.length ? existing.subcategories
    : existing?.subcategory ? [existing.subcategory]
    : []
  );
  const [showCatPicker, setShowCatPicker] = useState(false);
  const [showSubPicker, setShowSubPicker] = useState(false);

  /* address */
  const [line1,   setLine1]   = useState(existing?.address?.line1   || '');
  const [line2,   setLine2]   = useState(existing?.address?.line2   || '');
  const [city,    setCity]    = useState(existing?.address?.city    || 'Jaipur');
  const [state,   setState]   = useState(existing?.address?.state   || 'Rajasthan');
  const [pincode, setPincode] = useState(existing?.address?.pincode || '');

  /* hours */
  const [hours, setHours] = useState(() => {
    if (existing?.hours) {
      const h = {};
      DAYS.forEach(d => {
        h[d] = existing.hours[d]
          ? { open: existing.hours[d].open || '09:00', close: existing.hours[d].close || '21:00', closed: !!existing.hours[d].closed }
          : { open: '09:00', close: '21:00', closed: false };
      });
      return h;
    }
    return { ...DEFAULT_HOURS };
  });

  /* features */
  const [bookingEnabled, setBookingEnabled] = useState(existing?.bookingEnabled ?? false);
  const [homeVisit,      setHomeVisit]      = useState(existing?.homeVisit      ?? false);

  /* tags */
  const [tagsText, setTagsText] = useState((existing?.tags || []).join(', '));

  /* photos */
  const [photos, setPhotos] = useState([]);

  /* plans (for searchers) */
  const [plans,       setPlans]       = useState([]);
  const [selectedPlan, setSelectedPlan] = useState(null);

  const [loading, setLoading] = useState(false);

  /* ── Data loading ─────────────────────────────────────── */

  useEffect(() => {
    api.get('/categories/settings').then(d => setCategories(
      (d.categories || []).map(c => ({ ...c, subcategories: [...(c.subcategories || []), 'Other'] }))
    )).catch(() => {});
    if (isSearcher && !isEdit) {
      api.get('/plans').then(d => setPlans(d.plans || d || [])).catch(() => {});
    }
  }, []);

  const selectedCat = categories.find(c => c.slug === category);
  const subcats     = selectedCat?.subcategories || [];

  /* ── Photo picker ─────────────────────────────────────── */

  const pickPhotos = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Allow photo library access to upload business photos.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.75,
      allowsMultipleSelection: true,
      selectionLimit: 10 - photos.length,
    });
    if (!result.canceled) {
      const compressed = await compressAll(result.assets.map(a => a.uri));
      setPhotos(prev => [...prev, ...compressed].slice(0, 10));
    }
  };

  /* ── Hours helpers ────────────────────────────────────── */

  const applyPreset = (preset) => {
    setHours(prev => {
      const next = { ...prev };
      DAYS.forEach(d => { next[d] = { ...next[d], open: preset.open, close: preset.close, open2: preset.open2 || '', close2: preset.close2 || '', closed: false }; });
      return next;
    });
  };

  const toggleDayClosed = (day) => {
    setHours(prev => ({ ...prev, [day]: { ...prev[day], closed: !prev[day].closed } }));
  };

  const setDayTime = (day, field, val) => {
    setHours(prev => ({ ...prev, [day]: { ...prev[day], [field]: val } }));
  };

  /* ── Validation ───────────────────────────────────────── */

  const validate = () => {
    if (!name.trim())    { Alert.alert('Required', 'Enter the business name.');        return false; }
    if (!category)            { Alert.alert('Required', 'Select a category.');              return false; }
    if (!subcategories.length){ Alert.alert('Required', 'Select at least one subcategory.'); return false; }
    const cleanPhone = phone.replace(/\D/g, '');
    if (cleanPhone.length !== 10) { Alert.alert('Required', 'Enter a valid 10-digit phone number.'); return false; }
    if (!line1.trim())   { Alert.alert('Required', 'Enter the street address.');       return false; }
    if (!city.trim())    { Alert.alert('Required', 'Enter the city.');                 return false; }
    if (!pincode.replace(/\D/g,'').match(/^\d{6}$/)) { Alert.alert('Required', 'Enter a valid 6-digit pincode.'); return false; }
    return true;
  };

  /* ── Submit ───────────────────────────────────────────── */

  const submit = useCallback(async () => {
    if (!validate()) return;
    setLoading(true);
    try {
      const tags = tagsText.split(',').map(t => t.trim()).filter(Boolean);
      const body = new FormData();

      body.append('name',          name.trim());
      body.append('category',      category);
      body.append('subcategory',   subcategories[0] || '');
      body.append('subcategories', JSON.stringify(subcategories));
      body.append('description',   description.trim());
      body.append('phone',         phone.replace(/\D/g, ''));
      if (altPhone)      body.append('altPhone',      altPhone.replace(/\D/g,''));
      if (whatsapp)      body.append('whatsapp',      whatsapp.replace(/\D/g,''));
      if (email)         body.append('email',         email.toLowerCase().trim());
      if (website)       body.append('website',       website.trim());
      if (googleMapLink) body.append('googleMapLink', googleMapLink.trim());
      body.append('address',         JSON.stringify({ line1: line1.trim(), line2: line2.trim(), city: city.trim(), state: state.trim(), pincode: pincode.trim() }));
      body.append('hours',           JSON.stringify(hours));
      body.append('bookingEnabled',  String(bookingEnabled));
      body.append('homeVisit',       String(homeVisit));
      if (tags.length)   body.append('tags', JSON.stringify(tags));

      // Default location (Jaipur city centre — improves search ranking until owner pins location)
      if (!isEdit) {
        body.append('location', JSON.stringify({ type: 'Point', coordinates: [75.7873, 26.9124] }));
      }

      photos.forEach((uri, i) => {
        const ext = uri.split('.').pop()?.toLowerCase() || 'jpg';
        body.append('photos', {
          uri:  Platform.OS === 'ios' ? uri.replace('file://', '') : uri,
          name: `photo_${i}.${ext}`,
          type: `image/${ext === 'jpg' ? 'jpeg' : ext}`,
        });
      });

      if (isEdit) {
        await api.put(`/listings/${existing._id}`, body, { headers: { 'Content-Type': 'multipart/form-data' } });
        Alert.alert(
          existing.isApproved ? 'Edit Submitted' : 'Listing Updated',
          existing.isApproved
            ? 'Your changes are under review and will go live once approved (usually within 24 hours).'
            : 'Your listing has been updated and re-submitted for review.',
          [{ text: 'OK', onPress: () => navigation.goBack() }],
        );
      } else {
        await api.post('/listings', body, { headers: { 'Content-Type': 'multipart/form-data' } });
        await refreshUser();   // role may have changed: searcher → owner

        const goToDashboard = () => navigation.navigate('Main', { screen: 'Business' });

        if (isSearcher && selectedPlan && selectedPlan.price > 0) {
          Alert.alert(
            'Listing Submitted! 🎉',
            `Your business has been submitted for review.\n\nYou selected the ${selectedPlan.name} plan. Complete payment on our website to activate premium features.`,
            [
              { text: 'Pay Now', onPress: () => Linking.openURL('https://navsankalp.com/list-your-business') },
              { text: 'View Dashboard', onPress: goToDashboard },
            ],
          );
        } else {
          Alert.alert(
            'Listing Submitted! 🎉',
            "Your business has been submitted for review. We'll notify you within 2 working days.",
            [{ text: 'View Dashboard', onPress: goToDashboard }],
          );
        }
      }
    } catch (e) {
      Alert.alert('Error', e.message || 'Something went wrong. Please try again.');
    }
    setLoading(false);
  }, [name, category, subcategories, description, phone, altPhone, whatsapp, email, website, googleMapLink,
      line1, line2, city, state, pincode, hours, bookingEnabled, homeVisit, tagsText, photos, selectedPlan]);

  /* ── Render ───────────────────────────────────────────── */

  return (
    <>
    <SafeAreaView style={s.safe} edges={['bottom']}>
    <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} automaticallyAdjustKeyboardInsets={true}>

      {/* ── Plan selection (searchers only) ───────────── */}
      {isSearcher && !isEdit && plans.length > 0 && (
        <>
          <SectionHeader icon="star-outline" title="Choose a Plan (optional)" />
          <Text style={s.planNote}>Choose a plan to boost your visibility. Upgrade anytime.</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 4 }}>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {/* Standard plan */}
              <TouchableOpacity
                style={[s.planCard, selectedPlan === null && s.planCardActive]}
                onPress={() => setSelectedPlan(null)}
              >
                <Text style={[s.planName, selectedPlan === null && { color: COLORS.orange }]}>Standard</Text>
                <Text style={s.planPrice}>₹0</Text>
                <Text style={s.planSub}>Basic listing</Text>
              </TouchableOpacity>
              {plans.map(p => (
                <TouchableOpacity
                  key={p._id}
                  style={[s.planCard, selectedPlan?._id === p._id && s.planCardActive]}
                  onPress={() => setSelectedPlan(p)}
                >
                  {p.badge && <View style={[s.planBadge, { backgroundColor: p.badgeColor || COLORS.orange }]}><Text style={s.planBadgeText}>{p.badge}</Text></View>}
                  <Text style={[s.planName, selectedPlan?._id === p._id && { color: COLORS.orange }]}>{p.name}</Text>
                  {p.originalPrice > p.price && <Text style={s.planOriginal}>₹{p.originalPrice}</Text>}
                  <Text style={s.planPrice}>₹{p.price}</Text>
                  <Text style={s.planSub}>{p.validity || 'Lifetime'}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
          {selectedPlan && selectedPlan.price > 0 && (
            <View style={s.planPayNote}>
              <Ionicons name="information-circle-outline" size={15} color={COLORS.navy} />
              <Text style={s.planPayNoteText}>Payment for {selectedPlan.name} will open in your browser after submitting your details.</Text>
            </View>
          )}
        </>
      )}

      {/* ── Business Info ──────────────────────────────── */}
      <SectionHeader icon="business-outline" title="Business Details" />

      <Field label="Business Name" required>
        <Inp value={name} onChangeText={setName} placeholder="e.g. Sharma Electronics" />
      </Field>

      <Field label="Category" required>
        <TouchableOpacity style={s.picker} onPress={() => setShowCatPicker(true)}>
          <Text style={[s.pickerText, !category && { color: COLORS.muted }]}>
            {selectedCat ? selectedCat.label : 'Select a category'}
          </Text>
          <Ionicons name="chevron-down" size={16} color={COLORS.muted} />
        </TouchableOpacity>
      </Field>

      <Field label="Subcategory" required>
        {subcategories.length > 0 && (
          <View style={s.subChipRow}>
            {subcategories.map(sub => (
              <TouchableOpacity key={sub} style={s.subChip} activeOpacity={0.8}
                onPress={() => setSubcategories(prev => prev.filter(x => x !== sub))}>
                <Text style={s.subChipText}>{sub}</Text>
                <Ionicons name="close" size={12} color="#fff" />
              </TouchableOpacity>
            ))}
          </View>
        )}
        {subcategories.length < 5 && (
          <TouchableOpacity
            style={[s.picker, !category && s.pickerDisabled]}
            onPress={() => category && setShowSubPicker(true)}
          >
            <Text style={[s.pickerText, { color: COLORS.muted }]}>
              {subcategories.length === 0
                ? (category ? 'Select subcategory' : 'Select a category first')
                : `Add more (${5 - subcategories.length} left)`}
            </Text>
            <Ionicons name="chevron-down" size={16} color={COLORS.muted} />
          </TouchableOpacity>
        )}
      </Field>

      <Field label="About the Business">
        <Inp value={description} onChangeText={setDescription}
          placeholder="What do you offer? Specialities, experience, awards…"
          multiline numberOfLines={4} textAlignVertical="top" style={[s.input, s.textarea]} />
      </Field>

      <Field label="Tags / Services">
        <Inp value={tagsText} onChangeText={setTagsText}
          placeholder="Write Your Concern" />
      </Field>

      {/* ── Contact ────────────────────────────────────── */}
      <SectionHeader icon="call-outline" title="Contact Info" />

      <View style={s.row2}>
        <View style={{ flex: 1 }}>
          <Field label="Phone *">
            <Inp value={phone} onChangeText={t => setPhone(t.replace(/\D/g,'').slice(0,10))}
              placeholder="10-digit number" keyboardType="phone-pad" maxLength={10} />
          </Field>
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Alternate Phone">
            <Inp value={altPhone} onChangeText={t => setAltPhone(t.replace(/\D/g,'').slice(0,10))}
              placeholder="Optional" keyboardType="phone-pad" maxLength={10} />
          </Field>
        </View>
      </View>

      <View style={s.row2}>
        <View style={{ flex: 1 }}>
          <Field label="WhatsApp">
            <Inp value={whatsapp} onChangeText={t => setWhatsapp(t.replace(/\D/g,'').slice(0,10))}
              placeholder="10-digit" keyboardType="phone-pad" maxLength={10} />
          </Field>
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Email">
            <Inp value={email} onChangeText={setEmail}
              placeholder="business@example.com" keyboardType="email-address" autoCapitalize="none" />
          </Field>
        </View>
      </View>

      <Field label="Website">
        <Inp value={website} onChangeText={setWebsite}
          placeholder="https://yourbusiness.com" keyboardType="url" autoCapitalize="none" />
      </Field>

      <Field label="Google Maps / GMB Link">
        <Inp value={googleMapLink} onChangeText={setGoogleMapLink}
          placeholder="Paste your Google Maps link here" keyboardType="url" autoCapitalize="none" />
      </Field>

      {/* ── Address ────────────────────────────────────── */}
      <SectionHeader icon="location-outline" title="Address" />

      <Field label="Street / Area" required>
        <Inp value={line1} onChangeText={setLine1}
          placeholder="e.g. Shop 12, MI Road, Lal Kothi" />
      </Field>

      <Field label="Address Line 2">
        <Inp value={line2} onChangeText={setLine2} placeholder="Landmark, floor, etc. (optional)" />
      </Field>

      <View style={s.row2}>
        <View style={{ flex: 1 }}>
          <Field label="City *">
            <Inp value={city} onChangeText={setCity} placeholder="Jaipur" />
          </Field>
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Pincode *">
            <Inp value={pincode} onChangeText={t => setPincode(t.replace(/\D/g,'').slice(0,6))}
              placeholder="302001" keyboardType="number-pad" maxLength={6} />
          </Field>
        </View>
      </View>

      <Field label="State">
        <Inp value={state} onChangeText={setState} placeholder="Rajasthan" />
      </Field>

      {/* ── Business Hours ─────────────────────────────── */}
      <SectionHeader icon="time-outline" title="Business Hours" />

      {/* Quick presets */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {HOUR_PRESETS.map(p => (
            <TouchableOpacity key={p.label} style={s.presetChip} onPress={() => applyPreset(p)}>
              <Text style={s.presetText}>{p.label}</Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity style={s.presetChip} onPress={() => {
            setHours(prev => {
              const n = { ...prev };
              ['sat','sun'].forEach(d => { n[d] = { ...n[d], closed: true }; });
              return n;
            });
          }}>
            <Text style={s.presetText}>Close Sat–Sun</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Per-day rows */}
      {DAYS.map(day => (
        <View key={day} style={s.dayRow}>
          {/* Slot 1 row */}
          <View style={s.dayRowTop}>
            <TouchableOpacity style={s.dayToggle} onPress={() => toggleDayClosed(day)}>
              <View style={[s.dayDot, hours[day]?.closed && s.dayDotClosed]} />
              <Text style={[s.dayLabel, hours[day]?.closed && { color: COLORS.muted }]}>{DAY_LABELS[day]}</Text>
            </TouchableOpacity>
            {hours[day]?.closed ? (
              <Text style={s.closedLabel}>Closed</Text>
            ) : (
              <View style={s.timeInputRow}>
                <TextInput
                  style={s.timeInput} value={hours[day]?.open || ''}
                  onChangeText={v => setDayTime(day, 'open', v)}
                  placeholder="09:00" maxLength={5}
                />
                <Text style={{ color: COLORS.muted, fontWeight: '700' }}>–</Text>
                <TextInput
                  style={s.timeInput} value={hours[day]?.close || ''}
                  onChangeText={v => setDayTime(day, 'close', v)}
                  placeholder="21:00" maxLength={5}
                />
                {!hours[day]?.open2 && (
                  <TouchableOpacity style={s.slot2Btn}
                    onPress={() => { setDayTime(day, 'open2', '17:00'); setDayTime(day, 'close2', '20:00'); }}>
                    <Text style={s.slot2BtnText}>+2</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </View>
          {/* Slot 2 row */}
          {!hours[day]?.closed && !!hours[day]?.open2 && (
            <View style={s.slot2Row}>
              <Text style={s.slot2Plus}>+</Text>
              <TextInput
                style={s.timeInput} value={hours[day]?.open2 || ''}
                onChangeText={v => setDayTime(day, 'open2', v)}
                placeholder="17:00" maxLength={5}
              />
              <Text style={{ color: COLORS.muted, fontWeight: '700' }}>–</Text>
              <TextInput
                style={s.timeInput} value={hours[day]?.close2 || ''}
                onChangeText={v => setDayTime(day, 'close2', v)}
                placeholder="20:00" maxLength={5}
              />
              <TouchableOpacity onPress={() => { setDayTime(day, 'open2', ''); setDayTime(day, 'close2', ''); }}>
                <Ionicons name="close-circle" size={18} color={COLORS.muted} />
              </TouchableOpacity>
            </View>
          )}
        </View>
      ))}

      {/* ── Features ───────────────────────────────────── */}
      <SectionHeader icon="settings-outline" title="Features" />

      <ToggleRow
        icon="calendar-outline" color={COLORS.orange}
        label="Accept Online Bookings"
        sub="Customers can book appointments through the app"
        value={bookingEnabled} onChange={setBookingEnabled}
      />
      <ToggleRow
        icon="car-outline" color="#16a34a"
        label="Home Visit Available"
        sub="You can visit customers at their location"
        value={homeVisit} onChange={setHomeVisit}
      />

      {/* ── Photos ─────────────────────────────────────── */}
      <SectionHeader icon="images-outline" title="Photos" />
      <Text style={s.photoHint}>Add at least 2 photos for better visibility. Up to 10 allowed.</Text>

      <View style={s.photoGrid}>
        {photos.map((uri, i) => (
          <View key={uri} style={s.photoThumb}>
            {i === 0 && <View style={s.coverBadge}><Text style={s.coverBadgeText}>Cover</Text></View>}
            <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" borderRadius={RADIUS.sm} />
            <TouchableOpacity style={s.photoRemove} onPress={() => setPhotos(prev => prev.filter(p => p !== uri))}>
              <Ionicons name="close-circle" size={20} color="#fff" />
            </TouchableOpacity>
          </View>
        ))}
        {photos.length < 10 && (
          <TouchableOpacity style={s.photoAdd} onPress={pickPhotos}>
            <Ionicons name="add" size={28} color={COLORS.muted} />
            <Text style={s.photoAddText}>{photos.length === 0 ? 'Add Photos' : 'Add More'}</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* ── Submit ─────────────────────────────────────── */}
      <TouchableOpacity style={s.submitBtn} onPress={submit} disabled={loading} activeOpacity={0.85}>
        {loading
          ? <ActivityIndicator color="#fff" />
          : <>
              <Ionicons name={isEdit ? 'save-outline' : 'checkmark-circle-outline'} size={20} color="#fff" />
              <Text style={s.submitText}>
                {isEdit
                  ? 'Submit for Review'
                  : (isSearcher && selectedPlan && selectedPlan.price > 0)
                    ? `Submit & Pay ₹${selectedPlan.price}`
                    : 'List My Business'}
              </Text>
            </>}
      </TouchableOpacity>

      {isEdit && (
        <Text style={s.editNote}>
          Edits on approved listings are reviewed before going live (usually within 24 hours).
        </Text>
      )}

    </ScrollView>
    </SafeAreaView>

    {/* ── Category picker ────────────────────────────── */}
    <PickerModal
      visible={showCatPicker} title="Select Category"
      onClose={() => setShowCatPicker(false)}
      data={categories} keyExtractor={c => c.slug}
      renderLabel={c => c.label}
      onSelect={c => { if (c.slug !== category) setSubcategories([]); setCategory(c.slug); setShowCatPicker(false); }}
    />

    {/* ── Subcategory picker ─────────────────────────── */}
    <PickerModal
      visible={showSubPicker} title={`${selectedCat?.label || ''} — Subcategory`}
      onClose={() => setShowSubPicker(false)}
      data={subcats.filter(s => !subcategories.includes(s))} keyExtractor={s => s}
      renderLabel={s => s}
      onSelect={sub => { setSubcategories(prev => [...prev, sub]); setShowSubPicker(false); }}
    />
    </>
  );
}

/* ── Sub-components ─────────────────────────────────────── */

function ToggleRow({ icon, color, label, sub, value, onChange }) {
  return (
    <TouchableOpacity style={s.toggleRow} onPress={() => onChange(!value)} activeOpacity={0.8}>
      <View style={[s.toggleIcon, { backgroundColor: color + '18' }]}>
        <Ionicons name={icon} size={18} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.toggleLabel}>{label}</Text>
        <Text style={s.toggleSub}>{sub}</Text>
      </View>
      <Switch
        value={value} onValueChange={onChange}
        trackColor={{ false: COLORS.border, true: color + '88' }}
        thumbColor={value ? color : '#f4f3f4'}
        ios_backgroundColor={COLORS.border}
      />
    </TouchableOpacity>
  );
}

function PickerModal({ visible, title, onClose, data, keyExtractor, renderLabel, onSelect }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={s.modalOverlay}>
        <View style={s.modalSheet}>
          <View style={s.modalHeader}>
            <Text style={s.modalTitle}>{title}</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={22} color={COLORS.navy} />
            </TouchableOpacity>
          </View>
          <FlatList
            data={data}
            keyExtractor={keyExtractor}
            renderItem={({ item }) => (
              <TouchableOpacity style={s.modalItem} activeOpacity={0.7} onPress={() => onSelect(item)}>
                <Text style={s.modalItemText}>{renderLabel(item)}</Text>
              </TouchableOpacity>
            )}
            ItemSeparatorComponent={() => <View style={{ height: 1, backgroundColor: COLORS.border }} />}
            contentContainerStyle={{ paddingBottom: bottom + 8 }}
          />
        </View>
      </View>
    </Modal>
  );
}

/* ── Styles ─────────────────────────────────────────────── */

const s = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: COLORS.bg },
  scroll: { padding: 16, paddingBottom: 52 },

  sectionHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 7,
    marginTop: 20, marginBottom: 12,
    paddingBottom: 8, borderBottomWidth: 1, borderColor: COLORS.border,
  },
  sectionTitle: { fontSize: 12, fontWeight: '800', color: COLORS.navy, textTransform: 'uppercase', letterSpacing: 0.5 },

  field: { marginBottom: 12 },
  label: { fontSize: 11, fontWeight: '700', color: COLORS.muted, textTransform: 'uppercase', letterSpacing: 0.3, marginBottom: 6 },
  input: {
    backgroundColor: COLORS.white, borderRadius: RADIUS.sm,
    borderWidth: 1, borderColor: COLORS.border,
    paddingHorizontal: 12, paddingVertical: 11,
    fontSize: 14, color: COLORS.text,
  },
  textarea: { minHeight: 90 },
  row2: { flexDirection: 'row', gap: 10 },

  picker: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: COLORS.white, borderRadius: RADIUS.sm,
    borderWidth: 1, borderColor: COLORS.border,
    paddingHorizontal: 12, paddingVertical: 13,
  },
  pickerDisabled: { opacity: 0.45 },
  pickerText: { fontSize: 14, color: COLORS.text, fontWeight: '500', flex: 1 },

  /* Plan cards */
  planNote: { fontSize: 12, color: COLORS.muted, marginBottom: 10, lineHeight: 17 },
  planCard: {
    width: 120, borderRadius: RADIUS.md, padding: 14, borderWidth: 1.5,
    borderColor: COLORS.border, backgroundColor: COLORS.white, alignItems: 'center',
  },
  planCardActive: { borderColor: COLORS.orange, backgroundColor: '#FFF7ED' },
  planBadge: { borderRadius: RADIUS.full, paddingHorizontal: 8, paddingVertical: 2, marginBottom: 6 },
  planBadgeText: { fontSize: 9, fontWeight: '800', color: '#fff', textTransform: 'uppercase' },
  planName: { fontSize: 13, fontWeight: '800', color: COLORS.navy, marginBottom: 4 },
  planOriginal: { fontSize: 11, color: COLORS.muted, textDecorationLine: 'line-through' },
  planPrice: { fontSize: 18, fontWeight: '900', color: COLORS.orange },
  planSub:   { fontSize: 10, color: COLORS.muted, marginTop: 2 },
  planPayNote: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 7,
    backgroundColor: '#EFF6FF', borderRadius: RADIUS.sm, padding: 10,
    borderWidth: 1, borderColor: '#BFDBFE', marginTop: 8, marginBottom: 4,
  },
  planPayNoteText: { fontSize: 12, color: '#1e40af', flex: 1, lineHeight: 17 },

  /* Hours */
  presetChip: {
    paddingHorizontal: 13, paddingVertical: 8, borderRadius: RADIUS.full,
    backgroundColor: COLORS.white, borderWidth: 1.5, borderColor: COLORS.border,
  },
  presetText: { fontSize: 12, color: COLORS.navy, fontWeight: '600' },

  /* Subcategory chips */
  subChipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
  subChip:    { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: COLORS.orange, borderRadius: RADIUS.full, paddingHorizontal: 12, paddingVertical: 6 },
  subChipText:{ fontSize: 12, color: '#fff', fontWeight: '700' },

  dayRow: {
    paddingVertical: 10, borderBottomWidth: 1, borderColor: COLORS.border,
  },
  dayRowTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  dayToggle: { flexDirection: 'row', alignItems: 'center', gap: 8, width: 60 },
  dayDot:     { width: 10, height: 10, borderRadius: 5, backgroundColor: '#16a34a' },
  dayDotClosed: { backgroundColor: COLORS.border },
  dayLabel:   { fontSize: 13, fontWeight: '700', color: COLORS.text },
  closedLabel:{ fontSize: 12, color: COLORS.muted, fontStyle: 'italic', flex: 1 },
  timeInputRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  slot2Row: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6, paddingLeft: 72 },
  slot2Plus: { fontSize: 13, fontWeight: '800', color: COLORS.orange },
  slot2Btn:  { paddingHorizontal: 8, paddingVertical: 4, borderRadius: RADIUS.full, backgroundColor: COLORS.orange + '20', borderWidth: 1, borderColor: COLORS.orange },
  slot2BtnText: { fontSize: 10, fontWeight: '800', color: COLORS.orange },
  timeInput: {
    flex: 1, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border,
    borderRadius: RADIUS.sm, paddingHorizontal: 10, paddingVertical: 7,
    fontSize: 13, color: COLORS.text, fontWeight: '600', textAlign: 'center',
  },

  /* Toggle rows */
  toggleRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: COLORS.white, borderRadius: RADIUS.md,
    padding: 14, marginBottom: 8, borderWidth: 1, borderColor: COLORS.border,
  },
  toggleIcon:  { width: 38, height: 38, borderRadius: RADIUS.sm, alignItems: 'center', justifyContent: 'center' },
  toggleLabel: { fontSize: 14, fontWeight: '600', color: COLORS.text },
  toggleSub:   { fontSize: 11, color: COLORS.muted, marginTop: 1 },

  /* Photos */
  photoHint:  { fontSize: 12, color: COLORS.muted, marginBottom: 10 },
  photoGrid:  { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 4 },
  photoThumb: { width: 90, height: 90, borderRadius: RADIUS.sm, overflow: 'hidden', backgroundColor: COLORS.border },
  coverBadge: { position: 'absolute', bottom: 4, left: 4, zIndex: 2, backgroundColor: COLORS.orange, borderRadius: 4, paddingHorizontal: 5, paddingVertical: 2 },
  coverBadgeText: { fontSize: 9, color: '#fff', fontWeight: '800' },
  photoRemove:{ position: 'absolute', top: 4, right: 4, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 10, zIndex: 2 },
  photoAdd: {
    width: 90, height: 90, borderRadius: RADIUS.sm,
    borderWidth: 1.5, borderColor: COLORS.border, borderStyle: 'dashed',
    alignItems: 'center', justifyContent: 'center', gap: 4,
  },
  photoAddText: { fontSize: 10, color: COLORS.muted, fontWeight: '600' },

  /* Submit */
  submitBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    backgroundColor: COLORS.orange, borderRadius: RADIUS.lg,
    paddingVertical: 16, marginTop: 24,
    ...SHADOW_MD,
  },
  submitText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  editNote:   { fontSize: 12, color: COLORS.muted, textAlign: 'center', marginTop: 10, lineHeight: 18 },

  /* Picker modal */
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalSheet:   { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '72%' },
  modalHeader:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 18, borderBottomWidth: 1, borderColor: COLORS.border },
  modalTitle:   { fontSize: 15, fontWeight: '800', color: COLORS.navy },
  modalItem:    { paddingHorizontal: 18, paddingVertical: 14, backgroundColor: COLORS.white },
  modalItemText:{ fontSize: 15, color: COLORS.text, fontWeight: '500' },
});
