import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { useLanguage } from '../../context/LanguageContext';
import { COLORS } from '../../theme/colors';

const TABS = [
  {
    key: 'sales',
    route: '/user/sales',
    labelKey: 'nav.sales',
    icon: 'receipt-outline',
    activeIcon: 'receipt',
  },
  {
    key: 'inventory',
    route: '/user/inventory',
    labelKey: 'nav.inventory',
    icon: 'cube-outline',
    activeIcon: 'cube',
  },
  {
    key: 'pos',
    route: '/user/dashboard',
    labelKey: 'nav.pos',
    icon: 'barcode-outline',
    activeIcon: 'barcode',
    isCenter: true,
  },
  {
    key: 'reports',
    route: '/user/reports',
    labelKey: 'nav.reports',
    icon: 'bar-chart-outline',
    activeIcon: 'bar-chart',
  },
  {
    key: 'profile',
    route: '/profile',
    labelKey: 'nav.profile',
    icon: 'person-outline',
    activeIcon: 'person',
  },
];

const BottomNav = ({ activeTab = 'pos' }) => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useLanguage();

  const handlePress = (tab) => {
    if (tab.key === activeTab) return;
    router.replace(tab.route);
  };

  return (
    <View
      style={[
        styles.wrapper,
        { paddingBottom: Math.max(insets.bottom, 8) },
      ]}
    >
      {TABS.map((tab) => {
        const isActive = activeTab === tab.key;

        if (tab.isCenter) {
          return (
            <TouchableOpacity
              key={tab.key}
              activeOpacity={0.85}
              onPress={() => handlePress(tab)}
              style={styles.centerTabSlot}
            >
              <View
                style={[
                  styles.centerButton,
                  isActive ? styles.centerButtonActive : styles.centerButtonInactive,
                ]}
              >
                <Ionicons
                  name={isActive ? tab.activeIcon : tab.icon}
                  size={24}
                  color={isActive ? COLORS.white : COLORS.primary}
                />
              </View>
              <Text
                style={[
                  styles.label,
                  styles.centerLabel,
                  isActive && styles.labelActive,
                ]}
                numberOfLines={1}
              >
                {t(tab.labelKey)}
              </Text>
            </TouchableOpacity>
          );
        }

        return (
          <TouchableOpacity
            key={tab.key}
            activeOpacity={0.75}
            onPress={() => handlePress(tab)}
            style={styles.tabItem}
          >
            <View style={[styles.iconPill, isActive && styles.iconPillActive]}>
              <Ionicons
                name={isActive ? tab.activeIcon : tab.icon}
                size={21}
                color={isActive ? COLORS.primary : COLORS.textMuted}
              />
            </View>
            <Text
              style={[styles.label, isActive && styles.labelActive]}
              numberOfLines={1}
            >
              {t(tab.labelKey)}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 8,
    paddingHorizontal: 6,
    shadowColor: COLORS.primaryDark,
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 10,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
  },
  iconPill: {
    width: 40,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  iconPillActive: {
    backgroundColor: COLORS.primarySoft,
  },
  centerTabSlot: {
    flex: 1.15,
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: -22,
  },
  centerButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: COLORS.surface,
    shadowColor: COLORS.primaryDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
  },
  centerButtonActive: {
    backgroundColor: COLORS.primary,
  },
  centerButtonInactive: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primaryLight,
  },
  label: {
    fontSize: 10.5,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  centerLabel: {
    marginTop: 3,
  },
  labelActive: {
    color: COLORS.primary,
    fontWeight: '700',
  },
});

export default BottomNav;
