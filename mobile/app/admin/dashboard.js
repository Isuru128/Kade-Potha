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

export default function AdminDashboardScreen() {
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

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />
        }
      >
        <View style={styles.heroCard}>
          <View style={styles.roleBadge}>
            <Ionicons name="shield-checkmark" size={14} color={COLORS.primaryLight} />
            <Text style={styles.roleText}>ADMIN PORTAL</Text>
          </View>
          <Text style={styles.title}>{user?.name || 'Administrator'}</Text>
          <Text style={styles.subtitle}>{user?.email || user?.phone}</Text>
        </View>

        <View style={styles.statusCard}>
          <Text style={styles.cardHeading}>System Status</Text>
          <View style={styles.metricRow}>
            <Text style={styles.metricLabel}>API Service</Text>
            <Text
              style={[
                styles.metricValue,
                { color: healthError ? COLORS.error : COLORS.success },
              ]}
            >
              {healthError ? 'Offline' : 'Online'}
            </Text>
          </View>
          <View style={styles.metricRow}>
            <Text style={styles.metricLabel}>MongoDB</Text>
            <Text
              style={[
                styles.metricValue,
                { color: health?.dbConnected ? COLORS.success : COLORS.warning },
              ]}
            >
              {health?.dbConnected ? 'Connected' : 'Disconnected'}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.actionCard}
          onPress={() => router.push('/profile')}
          activeOpacity={0.8}
        >
          <Ionicons name="person-circle-outline" size={24} color={COLORS.primary} />
          <View style={styles.actionText}>
            <Text style={styles.actionTitle}>Profile & Security</Text>
            <Text style={styles.actionSubtitle}>Manage account details and sign out</Text>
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
  },
  heroCard: {
    backgroundColor: '#0F172A',
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(204,251,241,0.14)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 10,
    gap: 6,
  },
  roleText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primaryLight,
    letterSpacing: 0.5,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.white,
  },
  subtitle: {
    fontSize: 13,
    color: '#94A3B8',
    marginTop: 4,
  },
  statusCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 16,
  },
  cardHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 12,
  },
  metricRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  metricLabel: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  metricValue: {
    fontSize: 14,
    fontWeight: '700',
  },
  actionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
  },
  actionText: {
    flex: 1,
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
