import React, { useCallback, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

import { useAuth } from '../src/context/AuthContext';
import { useGoogleSignIn } from '../src/hooks/useGoogleSignIn';
import ScreenHeader from '../src/components/common/ScreenHeader';
import AppInput from '../src/components/common/AppInput';
import AppButton from '../src/components/common/AppButton';
import GoogleSignInButton from '../src/components/common/GoogleSignInButton';
import StatusBanner from '../src/components/common/StatusBanner';
import { COLORS } from '../src/theme/colors';

const EMAIL_REGEX = /^\S+@\S+\.\S+$/;
const PHONE_REGEX = /^0\d{9}$/;

export default function RegisterScreen() {
  const router = useRouter();
  const { register } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [shopName, setShopName] = useState('');
  const [shopAddress, setShopAddress] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleGoogleError = useCallback((msg) => {
    setError(msg);
  }, []);

  const {
    signInWithGoogle,
    loading: googleLoading,
    disabled: googleDisabled,
  } = useGoogleSignIn({
    onError: handleGoogleError,
  });

  const handleRegister = async () => {
    setError('');
    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedPhone = phone.trim();

    if (!trimmedName) {
      setError('Owner name is required.');
      return;
    }

    if (!trimmedEmail && !trimmedPhone) {
      setError('Provide at least an email address or a 10-digit Sri Lankan phone number.');
      return;
    }

    if (trimmedEmail && !EMAIL_REGEX.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (trimmedPhone && !PHONE_REGEX.test(trimmedPhone)) {
      setError('Phone number must be 10 digits starting with 0 (e.g. 0771234567).');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    try {
      setSubmitting(true);
      await register({
        name: trimmedName,
        ...(trimmedEmail && { email: trimmedEmail }),
        ...(trimmedPhone && { phone: trimmedPhone }),
        password,
        shopName: shopName.trim(),
        shopAddress: shopAddress.trim(),
      });
    } catch (err) {
      setError(err.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScreenHeader
        title="Create Shop Account"
        subtitle="Set up your Kade Potha account"
        onBack={() => router.back()}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.card}>
            <StatusBanner type="error" message={error} />

            <GoogleSignInButton
              title="Sign up with Google"
              onPress={() => {
                setError('');
                signInWithGoogle();
              }}
              loading={googleLoading}
              disabled={submitting || googleDisabled}
            />

            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>OR REGISTER WITH DETAILS</Text>
              <View style={styles.dividerLine} />
            </View>

            <Text style={styles.sectionLabel}>Owner Details</Text>

            <AppInput
              label="Full Name *"
              value={name}
              onChangeText={setName}
              placeholder="e.g. Kamal Perera"
              icon="person-outline"
              autoCapitalize="words"
            />

            <AppInput
              label="Email Address"
              value={email}
              onChangeText={setEmail}
              placeholder="owner@shop.lk"
              icon="mail-outline"
              keyboardType="email-address"
              helperText="Required if phone number is left blank"
            />

            <AppInput
              label="Phone Number"
              value={phone}
              onChangeText={setPhone}
              placeholder="0771234567"
              icon="call-outline"
              keyboardType="phone-pad"
              maxLength={10}
              helperText="10-digit Sri Lankan number (optional if email provided)"
            />

            <Text style={styles.sectionLabel}>Shop Details (Optional)</Text>

            <AppInput
              label="Shop Name"
              value={shopName}
              onChangeText={setShopName}
              placeholder="e.g. Perera Super Stores"
              icon="storefront-outline"
              autoCapitalize="words"
            />

            <AppInput
              label="Shop Address"
              value={shopAddress}
              onChangeText={setShopAddress}
              placeholder="No. 42, Main Street, Kandy"
              icon="location-outline"
              autoCapitalize="sentences"
              multiline
            />

            <Text style={styles.sectionLabel}>Security</Text>

            <AppInput
              label="Password *"
              value={password}
              onChangeText={setPassword}
              placeholder="Minimum 6 characters"
              icon="lock-closed-outline"
              secureTextEntry
            />

            <AppInput
              label="Confirm Password *"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder="Re-enter password"
              icon="shield-checkmark-outline"
              secureTextEntry
            />

            <AppButton
              title="Create Account"
              onPress={handleRegister}
              loading={submitting}
              disabled={googleLoading}
              icon="checkmark-circle-outline"
              style={styles.submitButton}
            />
          </View>

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Already have an account? </Text>
            <TouchableOpacity onPress={() => router.replace('/')}>
              <Text style={styles.footerLink}>Sign In</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingVertical: 20,
    paddingBottom: 36,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 18,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.border,
  },
  dividerText: {
    marginHorizontal: 10,
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textMuted,
    letterSpacing: 0.4,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: 4,
    marginBottom: 10,
  },
  submitButton: {
    marginTop: 6,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 20,
  },
  footerText: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  footerLink: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.primary,
  },
});
