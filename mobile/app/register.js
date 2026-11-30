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

const EMAIL_REGEX = /^\S+@\S+\.\S+$/;
const PHONE_REGEX = /^0\d{9}$/;

export default function RegisterScreen() {
  const router = useRouter();
  const { register } = useAuth();
  const { language, t } = useLanguage();
  const scrollRef = useRef(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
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

  const handleRegister = async () => {
    setError('');
    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedPhone = phone.trim();

    if (!trimmedName) {
      setError(t('register.errNameRequired'));
      return;
    }

    if (!trimmedEmail && !trimmedPhone) {
      setError(t('register.errContactRequired'));
      return;
    }

    if (trimmedEmail && !EMAIL_REGEX.test(trimmedEmail)) {
      setError(t('register.errInvalidEmail'));
      return;
    }

    if (trimmedPhone && !PHONE_REGEX.test(trimmedPhone)) {
      setError(t('register.errInvalidPhone'));
      return;
    }

    if (password.length < 6) {
      setError(t('register.errPasswordLength'));
      return;
    }

    try {
      setSubmitting(true);
      await register({
        name: trimmedName,
        ...(trimmedEmail && { email: trimmedEmail }),
        ...(trimmedPhone && { phone: trimmedPhone }),
        password,
      });
    } catch (err) {
      setError(err.message || t('register.errFailed'));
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
            <StatusBanner type="error" message={error} />

            <Text style={styles.sectionLabel}>{t('register.ownerDetails')}</Text>

            <AppInput
              label={t('register.fullNameLabel')}
              value={name}
              onChangeText={setName}
              placeholder={t('register.fullNamePlaceholder')}
              icon="person-outline"
              autoCapitalize="words"
            />

            <AppInput
              label={t('register.emailLabel')}
              value={email}
              onChangeText={setEmail}
              placeholder={t('register.emailPlaceholder')}
              icon="mail-outline"
              keyboardType="email-address"
            />

            <AppInput
              label={t('register.phoneLabel')}
              value={phone}
              onChangeText={setPhone}
              placeholder={t('register.phonePlaceholder')}
              icon="call-outline"
              keyboardType="phone-pad"
              maxLength={10}
            />

            <Text style={styles.sectionLabel}>{t('register.security')}</Text>

            <AppInput
              label={t('register.passwordLabel')}
              value={password}
              onChangeText={setPassword}
              placeholder={t('register.passwordPlaceholder')}
              icon="lock-closed-outline"
              secureTextEntry
              returnKeyType="done"
              onFocus={scrollToPassword}
              onSubmitEditing={handleRegister}
            />

            <AppButton
              title={t('register.createBtn')}
              onPress={handleRegister}
              loading={submitting}
              disabled={googleLoading}
              icon="checkmark-circle-outline"
              style={styles.submitButton}
            />

            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>{t('common.or')}</Text>
              <View style={styles.dividerLine} />
            </View>

            <GoogleSignInButton
              title={t('register.googleBtn')}
              onPress={() => {
                setError('');
                signInWithGoogle();
              }}
              loading={googleLoading}
              disabled={submitting || googleDisabled}
            />
          </View>

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>{t('register.haveAccountPrompt')}</Text>
            <TouchableOpacity onPress={() => router.replace('/')}>
              <Text style={styles.footerLink}>{t('register.signInLink')}</Text>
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
