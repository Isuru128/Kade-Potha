import React, { useEffect } from 'react';
import { ActivityIndicator, Image, ImageBackground, StyleSheet, Text, View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LanguageProvider, useLanguage } from '../src/context/LanguageContext';
import { AuthProvider, useAuth } from '../src/context/AuthContext';
import { PrinterProvider } from '../src/context/PrinterContext';
import { COLORS } from '../src/theme/colors';

const RootNavigator = () => {
  const { hasSelectedLanguage, languageLoading, t } = useLanguage();
  const { user, isAuthenticated, initializing } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (languageLoading || initializing) return;

    const firstSegment = segments[0];
    const inLanguageScreen = firstSegment === 'language';
    const inAuthScreen = !firstSegment || firstSegment === 'register';

    // Always run language selection before any other screen on first launch
    if (!hasSelectedLanguage) {
      if (!inLanguageScreen) {
        router.replace('/language');
      }
      return;
    }

    if (inLanguageScreen) return;

    if (!isAuthenticated && !inAuthScreen) {
      router.replace('/');
    } else if (isAuthenticated && inAuthScreen) {
      const target = user?.role === 'admin' ? '/admin/dashboard' : '/user/dashboard';
      router.replace(target);
    }
  }, [
    languageLoading,
    hasSelectedLanguage,
    initializing,
    isAuthenticated,
    user?.role,
    segments,
    router,
  ]);

  if (languageLoading || initializing) {
    return (
      <ImageBackground
        source={require('../assets/android-icon-background.png')}
        resizeMode="cover"
        style={styles.splash}
      >
        <StatusBar style="light" />
        <View style={styles.splashLogoWrap}>
          <Image
            source={require('../assets/android-icon-foreground.png')}
            style={styles.splashLogo}
            resizeMode="cover"
          />
        </View>
        <Text style={styles.splashTitle}>{t('common.appName')}</Text>
        <ActivityIndicator
          size="small"
          color={COLORS.white}
          style={styles.splashSpinner}
        />
        <Text style={styles.splashText}>{t('common.loading')}</Text>
      </ImageBackground>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: COLORS.background },
      }}
    />
  );
};

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <LanguageProvider>
        <AuthProvider>
          <PrinterProvider>
            <StatusBar style="dark" />
            <RootNavigator />
          </PrinterProvider>
        </AuthProvider>
      </LanguageProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 24,
  },
  splashLogoWrap: {
    width: 120,
    height: 120,
    borderRadius: 30,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'rgba(203, 227, 255, 0.45)',
    marginBottom: 18,
    shadowColor: COLORS.primaryDark,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 18,
    elevation: 8,
  },
  splashLogo: {
    width: '100%',
    height: '100%',
  },
  splashTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.white,
    letterSpacing: -0.4,
  },
  splashSpinner: {
    marginTop: 22,
    marginBottom: 8,
  },
  splashText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.primaryLight,
  },
});
