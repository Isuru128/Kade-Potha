import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { useLanguage } from '../../src/context/LanguageContext';
import ScreenHeader from '../../src/components/common/ScreenHeader';
import BottomNav from '../../src/components/common/BottomNav';
import { COLORS } from '../../src/theme/colors';

export default function InventoryScreen() {
  const { t } = useLanguage();

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        title={t('dashboard.modules.inventoryTitle')}
        subtitle={t('dashboard.modules.inventorySubtitle')}
      />

      <View style={styles.body}>
        <View style={styles.emptyCard}>
          <View style={styles.iconWrap}>
            <Ionicons name="cube-outline" size={34} color={COLORS.primary} />
          </View>
          <Text style={styles.title}>{t('dashboard.modules.inventoryTitle')}</Text>
          <Text style={styles.subtitle}>{t('pos.inventoryScreenSub')}</Text>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{t('common.soon')}</Text>
          </View>
        </View>
      </View>

      <BottomNav activeTab="inventory" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  body: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 22,
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 26,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  iconWrap: {
    width: 68,
    height: 68,
    borderRadius: 20,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 13.5,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
  },
  badge: {
    marginTop: 14,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.accentDark,
    textTransform: 'uppercase',
  },
});
