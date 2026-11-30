import React, { useCallback, useRef, useState } from 'react';
import {
  Image,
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
import { useLanguage } from '../src/context/LanguageContext';
import { LANGUAGES } from '../src/i18n/translations';
import { useGoogleSignIn } from '../src/hooks/useGoogleSignIn';
import AppInput from '../src/components/common/AppInput';
import AppButton from '../src/components/common/AppButton';
import GoogleSignInButton from '../src/components/common/GoogleSignInButton';
import StatusBanner from '../src/components/common/StatusBanner';
import { COLORS } from '../src/theme/colors';

export default function LoginScreen() {
  const router = useRouter();
  const { login } = useAuth();
  const { language, t } = useLanguage();
  const scrollRef = useRef(null);

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const scrollToPassword = useCallback(() => {
    setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 150);
  }, []);

  const currentLang = LANGUAGES.find((l) => l.code === language) || LANGUAGES[2];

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
      setError(t('login.errIdentifierRequired'));
      return;
    }
    if (!password) {
      setError(t('login.errPasswordRequired'));
      return;
    }

    try {
      setSubmitting(true);
      await login({ identifier: trimmedIdentifier, password });
    } catch (err) {
      setError(err.message || t('login.errSignInFailed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.topBar}>
            <TouchableOpacity
              style={styles.langChip}
              onPress={() => router.push('/language?mode=change')}
              activeOpacity={0.75}
            >
              <Ionicons name="language-outline" size={16} color={COLORS.primary} />
              <Text style={styles.langChipText}>{currentLang.nativeName}</Text>
              <Ionicons name="chevron-down" size={14} color={COLORS.primary} />
            </TouchableOpacity>
          </View>

          <View style={styles.brandSection}>
            <View style={styles.logoBadge}>
              <Image
                source={require('../assets/icon.png')}
                style={styles.logoImage}
                resizeMode="cover"
              />
            </View>
            <Text style={styles.appTitle}>{t('common.appName')}</Text>
            <Text style={styles.appSubtitle}>{t('common.appSubtitle')}</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t('login.welcomeTitle')}</Text>
            <Text style={styles.cardSubtitle}>{t('login.welcomeSubtitle')}</Text>

            <StatusBanner type="error" message={error} />

            <AppInput
              label={t('login.identifierLabel')}
              value={identifier}
              onChangeText={setIdentifier}
              placeholder={t('login.identifierPlaceholder')}
              icon="person-outline"
              keyboardType="email-address"
              autoComplete="username"
            />

            <AppInput
              label={t('login.passwordLabel')}
              value={password}
              onChangeText={setPassword}
              placeholder={t('login.passwordPlaceholder')}
              icon="lock-closed-outline"
              secureTextEntry
              autoComplete="password"
              returnKeyType="done"
              onFocus={scrollToPassword}
              onSubmitEditing={handleLogin}
            />

            <AppButton
              title={t('login.signInBtn')}
              onPress={handleLogin}
              loading={submitting}
              disabled={googleLoading}
              icon="log-in-outline"
              style={styles.submitButton}
            />

            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>{t('common.or')}</Text>
              <View style={styles.dividerLine} />
            </View>

            <GoogleSignInButton
              title={t('login.googleBtn')}
              onPress={() => {
                setError('');
                signInWithGoogle();
              }}
              loading={googleLoading}
              disabled={submitting || googleDisabled}
            />
          </View>

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>{t('login.newOwnerPrompt')}</Text>
            <TouchableOpacity onPress={() => router.push('/register')}>
              <Text style={styles.footerLink}>{t('login.createAccountLink')}</Text>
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
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 22,
    paddingTop: 20,
    paddingBottom: 44,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: 12,
  },
  langChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryLight,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  langChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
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
    borderWidth: 2,
    borderColor: COLORS.primaryLight,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    shadowColor: COLORS.primaryDark,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.24,
    shadowRadius: 12,
    elevation: 5,
  },
  logoImage: {
    width: '100%',
    height: '100%',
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
    shadowColor: COLORS.primaryDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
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
});
