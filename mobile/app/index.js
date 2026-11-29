import React, { useCallback, useEffect, useState } from 'react';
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
import { Ionicons } from '@expo/vector-icons';

import { useAuth } from '../src/context/AuthContext';
import { healthApi } from '../src/services/api';
import { useGoogleSignIn } from '../src/hooks/useGoogleSignIn';
import AppInput from '../src/components/common/AppInput';
import AppButton from '../src/components/common/AppButton';
import GoogleSignInButton from '../src/components/common/GoogleSignInButton';
import StatusBanner from '../src/components/common/StatusBanner';
import { COLORS } from '../src/theme/colors';

export default function LoginScreen() {
  const router = useRouter();
  const { login } = useAuth();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [serverStatus, setServerStatus] = useState('checking');

  const checkServer = useCallback(async () => {
    try {
      const res = await healthApi.check();
      setServerStatus(res.data?.dbConnected ? 'online' : 'degraded');
    } catch {
      setServerStatus('offline');
    }
  }, []);

  useEffect(() => {
    checkServer();
  }, [checkServer]);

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

  const handleLogin = async () => {
    setError('');
    const trimmedIdentifier = identifier.trim();

    if (!trimmedIdentifier) {
      setError('Please enter your email or 10-digit phone number.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    try {
      setSubmitting(true);
      await login({ identifier: trimmedIdentifier, password });
    } catch (err) {
      setError(err.message || 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.brandSection}>
            <View style={styles.logoBadge}>
              <Ionicons name="storefront" size={32} color={COLORS.white} />
            </View>
            <Text style={styles.appTitle}>Kade Potha</Text>
            <Text style={styles.appSubtitle}>
              Smart POS, inventory & billing for your shop
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Welcome back</Text>
            <Text style={styles.cardSubtitle}>
              Sign in with your email, Sri Lankan phone number, or Google account
            </Text>

            <StatusBanner type="error" message={error} />

            <AppInput
              label="Email or Phone Number"
              value={identifier}
              onChangeText={setIdentifier}
              placeholder="owner@shop.lk or 0771234567"
              icon="person-outline"
              keyboardType="email-address"
              autoComplete="username"
            />

            <AppInput
              label="Password"
              value={password}
              onChangeText={setPassword}
              placeholder="Enter your password"
              icon="lock-closed-outline"
              secureTextEntry
              autoComplete="password"
              returnKeyType="done"
              onSubmitEditing={handleLogin}
            />

            <AppButton
              title="Sign In"
              onPress={handleLogin}
              loading={submitting}
              disabled={googleLoading}
              icon="log-in-outline"
              style={styles.submitButton}
            />

            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>OR</Text>
              <View style={styles.dividerLine} />
            </View>

            <GoogleSignInButton
              title="Continue with Google"
              onPress={() => {
                setError('');
                signInWithGoogle();
              }}
              loading={googleLoading}
              disabled={submitting || googleDisabled}
            />
          </View>

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>New shop owner? </Text>
            <TouchableOpacity onPress={() => router.push('/register')}>
              <Text style={styles.footerLink}>Create an account</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.statusPill}
            onPress={checkServer}
            activeOpacity={0.7}
          >
            <View
              style={[
                styles.statusDot,
                serverStatus === 'online' && { backgroundColor: COLORS.success },
                serverStatus === 'degraded' && { backgroundColor: COLORS.warning },
                serverStatus === 'offline' && { backgroundColor: COLORS.error },
              ]}
            />
            <Text style={styles.statusLabel}>
              {serverStatus === 'checking' && 'Checking server...'}
              {serverStatus === 'online' && 'API & MongoDB connected'}
              {serverStatus === 'degraded' && 'API online · Database disconnected'}
              {serverStatus === 'offline' && 'Server unreachable · Tap to retry'}
            </Text>
          </TouchableOpacity>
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
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 22,
    paddingVertical: 28,
  },
  brandSection: {
    alignItems: 'center',
    marginBottom: 24,
  },
  logoBadge: {
    width: 68,
    height: 68,
    borderRadius: 20,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    shadowColor: COLORS.primaryDark,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 4,
  },
  appTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: COLORS.text,
    letterSpacing: -0.4,
  },
  appSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 4,
    textAlign: 'center',
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
  },
  cardSubtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 4,
    marginBottom: 18,
    lineHeight: 18,
  },
  submitButton: {
    marginTop: 4,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 16,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.border,
  },
  dividerText: {
    marginHorizontal: 12,
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 22,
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
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    marginTop: 18,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceMuted,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.textMuted,
    marginRight: 8,
  },
  statusLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
});
