import React from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS, RADIUS } from '../theme';

/* ── Tiny render helpers ── */
const H2 = ({ children }) => <Text style={s.h2}>{children}</Text>;
const H3 = ({ children }) => <Text style={s.h3}>{children}</Text>;
const P  = ({ children }) => <Text style={s.p}>{children}</Text>;
const UL = ({ items }) => items.map((t, i) => (
  <View key={i} style={s.liRow}>
    <Text style={s.bullet}>•</Text>
    <Text style={s.liText}>{t}</Text>
  </View>
));
const Section = ({ title, children }) => (
  <View style={s.section}>
    <H2>{title}</H2>
    {children}
  </View>
);

function PrivacyContent() {
  return (
    <>
      <P>
        Navsankalp is a Business Discovery and Booking Platform owned and operated
        by RVK Software. This Privacy Policy explains how user and business
        information is collected, used, verified, and protected. By using the
        Navsankalp app, you agree to the terms outlined in this Privacy Policy.
      </P>
      <P style={s.effectiveDate}>Effective Date: 9 April 2026</P>

      <Section title="1. Ownership and Platform Responsibility">
        <P>Navsankalp is fully owned and managed by RVK Software. All rights related to platform operations, verification, listing approval, and content moderation are reserved by the company.</P>
      </Section>

      <Section title="2. Platform Role and Limitation of Liability">
        <P>Navsankalp acts solely as a platform that enables businesses to register, showcase their services, and connect with users. The platform facilitates discovery, communication, and appointment requests between users and businesses.</P>
        <P>Navsankalp does not guarantee:</P>
        <UL items={['Customer generation', 'Appointment confirmations', 'Business outcomes or performance']} />
        <P style={{ marginTop: 8 }}>Navsankalp is not responsible for:</P>
        <UL items={['Service quality provided by businesses', 'Any disputes between users and businesses', 'Failure of appointment fulfillment']} />
      </Section>

      <Section title="3. Information Collected">
        <H3>3.1 Business Information</H3>
        <UL items={['Business Name', 'Owner Name', 'Mobile Number', 'Address and Location', 'Business Category and Services', 'Images, Videos, and Listings']} />
        <H3>3.2 Verification Documents</H3>
        <P>To ensure authenticity, businesses may be required to submit:</P>
        <UL items={['MSME / UDYAM Registration Certificate', 'GST Certificate', 'Company / LLP Registration Certificate', 'Business Signage Board (showing business name and mobile number)']} />
        <H3>3.3 User Information</H3>
        <UL items={['Name and Contact Details', 'Search activity and booking interactions within the platform']} />
      </Section>

      <Section title="4. Business Onboarding Fees">
        <P>Navsankalp charges a Business Onboarding Fee for listing services. All fees are strictly non-refundable under any circumstances. Payment confirms acceptance of all platform policies and verification requirements.</P>
      </Section>

      <Section title="5. Refund Policy">
        <P>All payments made to Navsankalp are strictly non-refundable. Once the business profile is activated on the platform, no refund will be provided under any circumstances.</P>
        <P>If a client chooses to delete their business profile, they are allowed to do so at any time. However, the amount paid will not be refunded.</P>
      </Section>

      <Section title="6. Verification Policy">
        <P>Every business must complete mandatory verification after payment. Failure to provide valid documents may result in listing rejection, temporary suspension, or permanent removal.</P>
      </Section>

      <Section title="7. Content Policy">
        <P>All uploaded content must be accurate, truthful, non-offensive, not misleading, and compliant with Indian laws.</P>
        <P>Prohibited content includes:</P>
        <UL items={['False or misleading business claims', 'Offensive, abusive, or illegal material', 'Fake or unrelated images/videos']} />
        <P style={{ marginTop: 8 }}>RVK Software reserves the full right to suspend or terminate any profile without prior notice if such content is detected.</P>
      </Section>

      <Section title="8. Duplicate Listings Policy">
        <P>Creating duplicate profiles with the same business details is strictly prohibited. If detected, listings may be removed or suspended without refund.</P>
      </Section>

      <Section title="9. Platform Monitoring, Rights and Legal Action">
        <P>RVK Software reserves the right to review any business profile, verify submitted data, and modify or remove incorrect information. If any listing is found to be inaccurate, misleading, or harmful, strict action may be taken including suspension, removal, or legal action.</P>
      </Section>

      <Section title="10. Trust and Authenticity Commitment">
        <P>Navsankalp is committed to promoting genuine businesses, providing verified listings, and ensuring a safe booking experience for users.</P>
      </Section>

      <Section title="11. Anonymous Usage Analytics">
        <P>To improve the platform, Navsankalp collects anonymous search behaviour data. This helps us understand demand patterns and improve the platform.</P>
        <P><Text style={s.bold}>We do not store:</Text> IP addresses, device identifiers, browser fingerprints, or any information that can identify you personally.</P>
        <P><Text style={s.bold}>We do store anonymously:</Text> search keywords, city, result counts, device type, and a random session token that resets every session.</P>
        <P>No third-party analytics tools are used. All data stays on our own servers.</P>
      </Section>

      <Section title="12. Data Protection">
        <P>Reasonable security measures are implemented to protect data. Users are responsible for providing accurate information and maintaining confidentiality of login details.</P>
      </Section>

      <Section title="13. Termination of Services">
        <P>Access may be suspended or terminated if policies are violated, fake or harmful content is uploaded, or verification is incomplete.</P>
      </Section>

      <Section title="14. Updates to Privacy Policy">
        <P>This Privacy Policy may be updated at any time as per company requirements. All updates will be reflected on this page.</P>
      </Section>

      <Section title="15. Contact Information">
        <P><Text style={s.bold}>Company Name:</Text> RVK Software</P>
        <P><Text style={s.bold}>Application:</Text> Navsankalp</P>
        <TouchableOpacity onPress={() => Linking.openURL('tel:9024099592')}>
          <Text style={[s.p, s.link]}>📞 9024099592</Text>
        </TouchableOpacity>
      </Section>

      <View style={s.finalBox}>
        <Text style={s.finalTitle}>Final Agreement</Text>
        <P>By registering on Navsankalp:</P>
        <UL items={[
          'Onboarding fees are non-refundable',
          'Valid documents must be submitted',
          'Fake or duplicate listings are prohibited',
          'All platform rules must be followed',
        ]} />
      </View>
    </>
  );
}

function TermsContent() {
  return (
    <>
      <P>
        These Terms and Conditions govern your use of the Navsankalp platform
        operated by RVK Software. By accessing or using Navsankalp, you agree to
        comply with these Terms. If you do not agree, please do not use the platform.
      </P>
      <P style={s.effectiveDate}>Effective Date: 12 April 2026</P>

      <Section title="1. About Navsankalp">
        <P>Navsankalp is a digital platform that allows users to search for businesses, connect with service providers, and book appointments. Navsankalp acts solely as an intermediary platform to connect users and businesses.</P>
      </Section>

      <Section title="2. User Eligibility">
        <P>Users are responsible for providing accurate, complete, and valid information while using the platform.</P>
      </Section>

      <Section title="3. User Responsibilities">
        <P>As a user, you agree:</P>
        <UL items={[
          'Not to provide false or misleading information',
          'Not to misuse the platform',
          'Not to engage in illegal, harmful, or fraudulent activities',
          'To respect other users and businesses on the platform',
        ]} />
      </Section>

      <Section title="4. Business Listings and Verification">
        <P>If you are a business owner:</P>
        <UL items={[
          'You are responsible for the accuracy of your business information',
          'You must not upload fake, misleading, or illegal content',
          'You agree that your business details will be publicly visible',
        ]} />
        <P style={{ marginTop: 8 }}>Navsankalp reserves the right to verify any profile, request documents, and approve, reject, suspend, or remove listings at its sole discretion.</P>
      </Section>

      <Section title="5. Payments and Fees">
        <UL items={[
          'Navsankalp charges a one-time business onboarding fee for listing businesses on the platform.',
          'Once onboarded, your business profile will remain active, subject to compliance with platform policies.',
          'Currently, the booking system and lead notifications are provided free of cost.',
          'All payments made are strictly non-refundable.',
          'Payments are processed through secure third-party payment providers.',
        ]} />
      </Section>

      <Section title="6. Platform Role and Limitation of Service">
        <P>Navsankalp does not guarantee:</P>
        <UL items={['Customer generation', 'Appointment confirmation', 'Business growth or service outcomes']} />
        <P style={{ marginTop: 8 }}>Navsankalp is not responsible for:</P>
        <UL items={[
          'Quality of services provided by businesses',
          'Any interaction, dispute, or transaction between users and businesses',
          'Any failure of appointment fulfillment',
        ]} />
        <P style={{ marginTop: 8 }}>All interactions are at the sole risk of users and businesses.</P>
      </Section>

      <Section title="7. Account Suspension and Termination">
        <P>Navsankalp reserves the right to suspend or remove any account or listing without prior notice if false information is provided, suspicious or harmful activity is detected, or platform rules are violated.</P>
      </Section>

      <Section title="8. Fraud, Misuse and Loss Recovery">
        <P>If any business or user is found involved in suspicious, fraudulent, or harmful activities:</P>
        <UL items={[
          'The account may be suspended or permanently deleted without prior notice',
          'No refund will be provided for any fees paid',
          'RVK Software reserves the legal right to recover any financial losses caused by such activities',
        ]} />
      </Section>

      <Section title="9. Service Quality, Reviews and Rating Policy">
        <P>Users have the right to review and rate services provided by businesses. Businesses are expected to provide quality services, respond to inquiries, and maintain professional behavior.</P>
        <P>Navsankalp reserves the right to warn, suspend, restrict, or permanently remove a business if it fails to respond to users, provides poor service, or receives consistently negative reviews.</P>
      </Section>

      <Section title="10. Third-Party Services">
        <P>Navsankalp may use third-party services such as cloud storage, hosting, and payment gateways. We are not responsible for the policies, performance, or actions of these services.</P>
      </Section>

      <Section title="11. Intellectual Property">
        <P>All content on Navsankalp, including logo, design, text, and software, is the property of RVK Software. You may not copy, reproduce, distribute, or use any content without prior written permission.</P>
      </Section>

      <Section title="12. Privacy">
        <P>Your use of Navsankalp is also governed by our Privacy Policy, accessible from the Profile screen.</P>
      </Section>

      <Section title="13. Termination of Access">
        <P>We reserve the right to suspend or terminate access to the platform and remove any content, listing, or account at our sole discretion without prior notice.</P>
      </Section>

      <Section title="14. Changes to Terms">
        <P>These Terms may be updated or modified at any time as per company requirements. Continued use of the platform indicates acceptance of the updated terms.</P>
      </Section>

      <Section title="15. Governing Law">
        <P>These Terms and Conditions shall be governed by the laws of India. Any disputes shall be subject to the jurisdiction of Jaipur, Rajasthan.</P>
      </Section>

      <Section title="16. Contact Information">
        <P><Text style={s.bold}>Company Name:</Text> RVK Software</P>
        <P><Text style={s.bold}>Application:</Text> Navsankalp</P>
        <P><Text style={s.bold}>Address:</Text> Jagatpura, Jaipur, Rajasthan – 302017, India</P>
        <TouchableOpacity onPress={() => Linking.openURL('tel:9024099592')}>
          <Text style={[s.p, s.link]}>📞 9024099592</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => Linking.openURL('https://navsankalp.com')}>
          <Text style={[s.p, s.link]}>🌐 navsankalp.com</Text>
        </TouchableOpacity>
      </Section>
    </>
  );
}

export default function PolicyScreen({ route }) {
  const { type } = route.params; // 'privacy' | 'terms'
  const isPrivacy = type === 'privacy';

  return (
    <SafeAreaView style={s.safe} edges={['bottom']}>
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <View style={s.hero}>
          <Text style={s.heroTitle}>{isPrivacy ? '🔒 Privacy Policy' : '📄 Terms & Conditions'}</Text>
          <Text style={s.heroSub}>RVK Software · Navsankalp</Text>
        </View>
        {isPrivacy ? <PrivacyContent /> : <TermsContent />}
        <View style={s.footer}>
          <Text style={s.footerText}>© 2026 RVK Software. All rights reserved.</Text>
          <TouchableOpacity onPress={() => Linking.openURL(
            isPrivacy ? 'https://navsankalp.com/privacy-policy' : 'https://navsankalp.com/terms-and-conditions'
          )}>
            <Text style={s.footerLink}>View on website ↗</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: '#fff' },
  scroll: { padding: 20, paddingBottom: 48 },

  hero:      { backgroundColor: '#1B3A6B', borderRadius: RADIUS.lg, padding: 24, marginBottom: 24, alignItems: 'center' },
  heroTitle: { fontSize: 20, fontWeight: '800', color: '#fff', marginBottom: 4 },
  heroSub:   { fontSize: 12, color: 'rgba(255,255,255,0.6)' },

  section:   { marginBottom: 20 },
  h2:        { fontSize: 15, fontWeight: '800', color: '#1B3A6B', marginBottom: 8, lineHeight: 22 },
  h3:        { fontSize: 13, fontWeight: '700', color: '#374151', marginTop: 10, marginBottom: 6 },
  p:         { fontSize: 13, color: '#4B5563', lineHeight: 21, marginBottom: 6 },
  bold:      { fontWeight: '700', color: '#1B3A6B' },
  link:      { color: '#E8763A', fontWeight: '600' },
  effectiveDate: { fontSize: 11, color: '#9CA3AF', marginBottom: 20, fontStyle: 'italic' },

  liRow:   { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 5, paddingLeft: 4 },
  bullet:  { fontSize: 13, color: '#E8763A', marginRight: 8, marginTop: 1 },
  liText:  { flex: 1, fontSize: 13, color: '#4B5563', lineHeight: 20 },

  finalBox:   { backgroundColor: '#FFF7ED', borderRadius: RADIUS.md, padding: 16, marginTop: 8, borderWidth: 1, borderColor: '#FDBA74' },
  finalTitle: { fontSize: 14, fontWeight: '800', color: '#92400E', marginBottom: 8 },

  footer:     { marginTop: 32, alignItems: 'center', gap: 6 },
  footerText: { fontSize: 11, color: '#9CA3AF' },
  footerLink: { fontSize: 12, color: '#E8763A', fontWeight: '600' },
});
