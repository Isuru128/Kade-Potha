import React, { useState } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { useLanguage } from '../src/context/LanguageContext';
import { useAuth } from '../src/context/AuthContext';
import { LANGUAGES, TRANSLATIONS } from '../src/i18n/translations';
import AppButton from '../src/components/common/AppButton';
import { COLORS } from '../src/theme/colors';

export default function LanguageSelectionScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { language, hasSelectedLanguage, setLanguage } = useLanguage();
  const { isAuthenticated, user } = useAuth();

  const isChangingExisting = params.mode === 'change' || hasSelectedLanguage;
  const [selected, setSelected] = useState(hasSelectedLanguage ? language : 'si');
  const [saving, setSaving] = useState(false);

  const previewDict = TRANSLATIONS[selected] || TRANSLATIONS.en;

  const handleContinue = async () => {
    try {
      setSaving(true);
      await setLanguage(selected);

      if (params.mode === 'change' && router.canGoBack()) {
        router.back();
        return;
      }

      if (isAuthenticated) {
        const target = user?.role === 'admin' ? '/admin/dashboard' : '/user/dashboard';
        router.replace(target);
      } else {
        router.replace('/');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.brandSection}>
          <View style={styles.logoBadge}>
            <Image
              source={require('../assets/icon.png')}
              style={styles.logoImage}
              resizeMode="cover"
            />
          </View>
          <Text style={styles.appTitle}>Kade Potha</Text>
          <Text style={styles.trilingualHint}>සිංහල  ·  தமிழ்  ·  English</Text>
        </View>

        <View style={styles.card}>
          <View style={styles.headerBlock}>
            <Text style={styles.title}>{previewDict.languageScreen.title}</Text>
            <Text style={styles.subtitle}>{previewDict.languageScreen.subtitle}</Text>
          </View>

          <View style={styles.optionsList}>
            {LANGUAGES.map((item) => {
              const isActive = selected === item.code;
              return (
                <TouchableOpacity
                  key={item.code}
                  activeOpacity={0.8}
                  onPress={() => setSelected(item.code)}
                  style={[styles.optionCard, isActive && styles.optionCardActive]}
                >
                  <View style={[styles.langBadge, isActive && styles.langBadgeActive]}>
                    <Text
                      style={[
                        styles.langBadgeText,
                        isActive && styles.langBadgeTextActive,
                      ]}
                    >
                      {item.badge}
                    </Text>
                  </View>

                  <View style={styles.optionTextWrap}>
                    <View style={styles.optionTitleRow}>
                      <Text
                        style={[
                          styles.optionNative,
                          isActive && styles.optionNativeActive,
                        ]}
                      >
                        {item.nativeName}
                      </Text>
                      {item.nativeName !== item.englishName ? (
                        <Text style={styles.optionEnglish}>({item.englishName})</Text>
                      ) : null}
                    </View>
                    <Text style={styles.optionTagline}>{item.tagline}</Text>
                  </View>

                  <View style={[styles.radioOuter, isActive && styles.radioOuterActive]}>
                    {isActive ? (
                      <Ionicons name="checkmark" size={15} color={COLORS.white} />
                    ) : null}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          <AppButton
            title={
              isChangingExisting
                ? previewDict.languageScreen.saveBtn
                : previewDict.languageScreen.continueBtn
            }
            onPress={handleContinue}
            loading={saving}
            icon="arrow-forward-outline"
            style={styles.continueButton}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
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
    width: 72,
    height: 72,
    borderRadius: 22,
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
  trilingualHint: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.primary,
    marginTop: 4,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: COLORS.primaryDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 2,
  },
  headerBlock: {
    marginBottom: 18,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.text,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
  optionsList: {
    gap: 12,
    marginBottom: 20,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.background,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 16,
    padding: 14,
  },
  optionCardActive: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primary,
  },
  langBadge: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  langBadgeActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  langBadgeText: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.primary,
  },
  langBadgeTextActive: {
    color: COLORS.white,
  },
  optionTextWrap: {
    flex: 1,
    marginRight: 10,
  },
  optionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  optionNative: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
  },
  optionNativeActive: {
    color: COLORS.primaryDark,
  },
  optionEnglish: {
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.textMuted,
  },
  optionTagline: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 3,
  },
  radioOuter: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surface,
  },
  radioOuterActive: {
    borderColor: COLORS.accent,
    backgroundColor: COLORS.accent,
  },
  continueButton: {
    marginTop: 2,
  },
});
