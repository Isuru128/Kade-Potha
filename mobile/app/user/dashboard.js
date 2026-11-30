import React, { useCallback, useEffect, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { useAuth } from '../../src/context/AuthContext';
import { healthApi } from '../../src/services/api';
import GoogleDriveBackupModal from '../../src/components/common/GoogleDriveBackupModal';
import { COLORS } from '../../src/theme/colors';

const MODULES = [
  {
    key: 'billing',
    title: 'Billing & POS',
    subtitle: 'Scan barcodes & print Bluetooth bills',
    icon: 'barcode-outline',
    color: COLORS.primary,
    bg: COLORS.primarySoft,
  },
  {
    key: 'inventory',
    title: 'Inventory',
    subtitle: 'Manage products & stock levels',
    icon: 'cube-outline',
    color: '#2563EB',
    bg: '#EFF6FF',
  },
  {
    key: 'sales',
    title: 'Sales History',
    subtitle: 'Review daily bills & receipts',
    icon: 'receipt-outline',
    color: '#D97706',
    bg: '#FFFBEB',
  },
  {
    key: 'reports',
    title: 'Reports',
    subtitle: 'Revenue, profit & shop insights',
    icon: 'bar-chart-outline',
    color: '#7C3AED',
    bg: '#F5F3FF',
  },
];

export default function UserDashboardScreen() {
  const router = useRouter();
  const { user, refreshProfile, shouldPromptDriveBackup } = useAuth();

  const [refreshing, setRefreshing] = useState(false);
  const [health, setHealth] = useState(null);
  const [healthError, setHealthError] = useState(false);

  const loadHealth = useCallback(async () => {
    try {
      setHealthError(false);
      const res = await healthApi.check();
      setHealth(res.data || null);
    } catch {
      setHealthError(true);
    }
  }, []);

  useEffect(() => {
    loadHealth();
  }, [loadHealth]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.allSettled([refreshProfile(), loadHealth()]);
    setRefreshing(false);
  }, [refreshProfile, loadHealth]);

  const initials = (user?.name || 'KP')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const needsShopSetup = !user?.shopName || !user?.shopAddress;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />
        }
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View style={styles.heroTextWrap}>
              <Text style={styles.greeting}>Welcome back,</Text>
              <Text style={styles.shopTitle} numberOfLines={1}>
                {user?.shopName || user?.name || 'My Shop'}
              </Text>
              <Text style={styles.ownerMeta} numberOfLines={1}>
                {user?.name} · {user?.phone || user?.email}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.avatarButton}
              onPress={() => router.push('/profile')}
              activeOpacity={0.8}
            >
              <Text style={styles.avatarText}>{initials}</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.healthRow}>
            <View
              style={[
                styles.healthDot,
                healthError
                  ? { backgroundColor: '#FCA5A5' }
                  : health?.dbConnected
                  ? { backgroundColor: '#86EFAC' }
                  : { backgroundColor: '#FDE68A' },
              ]}
            />
            <Text style={styles.healthText}>
              {healthError
                ? 'Backend offline — pull to retry'
                : health?.dbConnected
                ? 'Backend & MongoDB connected'
                : 'Checking server health...'}
            </Text>
          </View>
        </View>

        {needsShopSetup ? (
          <TouchableOpacity
            style={styles.setupBanner}
            onPress={() => router.push('/profile')}
            activeOpacity={0.85}
          >
            <View style={styles.setupIconWrap}>
              <Ionicons name="storefront-outline" size={22} color={COLORS.accent} />
            </View>
            <View style={styles.setupContent}>
              <Text style={styles.setupTitle}>Complete your shop profile</Text>
              <Text style={styles.setupSubtitle}>
                Add your shop name & address to display on printed customer receipts.
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={COLORS.accent} />
          </TouchableOpacity>
        ) : null}

        <Text style={styles.sectionTitle}>Shop Workspace</Text>

        <View style={styles.grid}>
          {MODULES.map((item) => (
            <View key={item.key} style={styles.moduleCard}>
              <View style={styles.moduleTop}>
                <View style={[styles.moduleIconWrap, { backgroundColor: item.bg }]}>
                  <Ionicons name={item.icon} size={24} color={item.color} />
                </View>
                <View style={styles.soonBadge}>
                  <Text style={styles.soonText}>Soon</Text>
                </View>
              </View>

              <Text style={styles.moduleTitle}>{item.title}</Text>
              <Text style={styles.moduleSubtitle}>{item.subtitle}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.sectionTitle}>Account & Settings</Text>

        <TouchableOpacity
          style={styles.actionCard}
          onPress={() => router.push('/profile')}
          activeOpacity={0.8}
        >
          <View style={styles.actionIconWrap}>
            <Ionicons name="settings-outline" size={22} color={COLORS.primary} />
          </View>
          <View style={styles.actionTextWrap}>
            <Text style={styles.actionTitle}>Shop & Owner Profile</Text>
            <Text style={styles.actionSubtitle}>
              Edit receipt header details, contact info & password
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={COLORS.textMuted} />
        </TouchableOpacity>
      </ScrollView>

      <GoogleDriveBackupModal visible={shouldPromptDriveBackup} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 32,
  },
  heroCard: {
    backgroundColor: COLORS.primary,
    borderRadius: 22,
    padding: 20,
    marginBottom: 18,
    shadowColor: COLORS.primaryDark,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 14,
    elevation: 4,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroTextWrap: {
    flex: 1,
    marginRight: 14,
  },
  greeting: {
    fontSize: 13,
    color: COLORS.primaryLight,
    fontWeight: '500',
  },
  shopTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.white,
    marginTop: 2,
  },
  ownerMeta: {
    fontSize: 13,
    color: '#CCFBF1',
    marginTop: 4,
  },
  avatarButton: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  avatarText: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.white,
  },
  healthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.16)',
  },
  healthDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  healthText: {
    fontSize: 12,
    color: '#E2E8F0',
    fontWeight: '500',
  },
  setupBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 16,
    padding: 14,
    marginBottom: 20,
  },
  setupIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  setupContent: {
    flex: 1,
    marginRight: 8,
  },
  setupTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#92400E',
  },
  setupSubtitle: {
    fontSize: 12,
    color: '#B45309',
    marginTop: 2,
    lineHeight: 17,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 12,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  moduleCard: {
    width: '48%',
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  moduleTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  moduleIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  soonBadge: {
    backgroundColor: COLORS.surfaceMuted,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  soonText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
  },
  moduleTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
  },
  moduleSubtitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 4,
    lineHeight: 16,
  },
  actionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  actionIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  actionTextWrap: {
    flex: 1,
    marginRight: 8,
  },
  actionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
  },
  actionSubtitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
});
