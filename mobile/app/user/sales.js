import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { useLanguage } from '../../src/context/LanguageContext';
import { billApi } from '../../src/services/api';
import { formatLKR } from '../../src/utils/barcode';
import ScreenHeader from '../../src/components/common/ScreenHeader';
import BottomNav from '../../src/components/common/BottomNav';
import AppButton from '../../src/components/common/AppButton';
import StatusBanner from '../../src/components/common/StatusBanner';
import BillDetailModal from '../../src/components/sales/BillDetailModal';
import { COLORS } from '../../src/theme/colors';

const PERIODS = [
  { key: 'today', labelKey: 'sales.periodToday' },
  { key: 'week', labelKey: 'sales.periodWeek' },
  { key: 'month', labelKey: 'sales.periodMonth' },
  { key: 'all', labelKey: 'sales.periodAll' },
];

const PAYMENT_FILTERS = [
  { key: 'cash', labelKey: 'sales.payCash' },
  { key: 'card', labelKey: 'sales.payCard' },
  { key: 'transfer', labelKey: 'sales.payTransfer' },
  { key: 'credit', labelKey: 'sales.payCredit' },
];

const PAYMENT_LABEL_KEYS = {
  cash: 'sales.payCash',
  card: 'sales.payCard',
  transfer: 'sales.payTransfer',
  credit: 'sales.payCredit',
};

export default function SalesHistoryScreen() {
  const router = useRouter();
  const { t } = useLanguage();

  const [bills, setBills] = useState([]);
  const [summary, setSummary] = useState({
    totalRevenue: 0,
    totalProfit: 0,
    billCount: 0,
    voidedCount: 0,
    itemsSold: 0,
  });

  const [period, setPeriod] = useState('all');
  const [paymentMethod, setPaymentMethod] = useState('all');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [selectedBill, setSelectedBill] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 280);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchSales = useCallback(
    async ({ silent = false } = {}) => {
      try {
        if (!silent) setLoading(true);
        const params = { period };
        if (paymentMethod !== 'all') params.paymentMethod = paymentMethod;
        if (debouncedSearch) params.search = debouncedSearch;

        const res = await billApi.list(params);
        setBills(res.data?.bills || []);
        if (res.data?.summary) {
          setSummary(res.data.summary);
        }
      } catch (err) {
        setFeedback({
          type: 'error',
          message: err.message || t('sales.loadError'),
        });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [period, paymentMethod, debouncedSearch, t]
  );

  useEffect(() => {
    fetchSales();
  }, [fetchSales]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    setFeedback({ type: '', message: '' });
    fetchSales({ silent: true });
  }, [fetchSales]);

  const handleVoidBill = async (bill) => {
    const res = await billApi.voidBill(bill._id);
    const updated = res.data?.bill;
    if (updated) {
      setSelectedBill(updated);
    }
    setFeedback({
      type: 'info',
      message: t('sales.voidedSuccessMsg', { billNumber: bill.billNumber }),
    });
    await fetchSales({ silent: true });
  };

  const isFiltering =
    Boolean(debouncedSearch) || period !== 'all' || paymentMethod !== 'all';

  const renderBill = ({ item }) => {
    const isVoided = item.status === 'voided';
    const itemCount = (item.items || []).reduce((sum, i) => sum + Number(i.qty || 0), 0);
    const itemsPreview = (item.items || [])
      .slice(0, 2)
      .map((i) => `${i.qty}× ${i.name}`)
      .join(', ');
    const moreCount = Math.max(0, (item.items?.length || 0) - 2);
    const timeLabel = item.createdAt
      ? new Date(item.createdAt).toLocaleString([], {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';

    return (
      <TouchableOpacity
        style={[styles.billCard, isVoided && styles.billCardVoided]}
        onPress={() => setSelectedBill(item)}
        activeOpacity={0.8}
      >
        <View style={styles.billTopRow}>
          <View style={styles.billIdWrap}>
            <Text style={styles.billNumber}>{item.billNumber}</Text>
            <Text style={styles.billTime}>{timeLabel}</Text>
          </View>

          <View style={styles.badgesRow}>
            <View style={styles.payPill}>
              <Text style={styles.payPillText}>
                {t(PAYMENT_LABEL_KEYS[item.paymentMethod] || 'sales.payCash')}
              </Text>
            </View>
            {isVoided ? (
              <View style={styles.voidPill}>
                <Text style={styles.voidPillText}>{t('sales.statusVoided')}</Text>
              </View>
            ) : null}
          </View>
        </View>

        <Text style={styles.itemsPreview} numberOfLines={1}>
          {itemsPreview}
          {moreCount > 0 ? ` +${moreCount}` : ''}
        </Text>

        <View style={styles.billBottomRow}>
          <View style={styles.customerRow}>
            <Ionicons name="person-outline" size={13} color={COLORS.textMuted} />
            <Text style={styles.customerText} numberOfLines={1}>
              {item.customerName || t('sales.walkInCustomer')} ·{' '}
              {itemCount === 1
                ? t('pos.itemSingle')
                : t('pos.itemsCount', { count: itemCount })}
            </Text>
          </View>

          <View style={styles.totalWrap}>
            <Text style={[styles.billTotal, isVoided && styles.strikeText]}>
              {formatLKR(item.total)}
            </Text>
            <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        title={t('dashboard.modules.salesTitle')}
        subtitle={t('dashboard.modules.salesSubtitle')}
        rightElement={
          <TouchableOpacity
            style={styles.newBillBtn}
            onPress={() => router.replace('/user/dashboard')}
            activeOpacity={0.85}
          >
            <Ionicons name="add" size={18} color={COLORS.white} />
            <Text style={styles.newBillText}>{t('sales.newBillBtn')}</Text>
          </TouchableOpacity>
        }
      />

      <FlatList
        data={bills}
        keyExtractor={(item) => item._id}
        renderItem={renderBill}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.primary}
          />
        }
        ListHeaderComponent={
          <View>
            {/* KPI Summary Strip */}
            <View style={styles.kpiRow}>
              <View style={[styles.kpiCard, styles.kpiRevenueCard]}>
                <Text style={styles.kpiLabel}>{t('sales.revenueLabel')}</Text>
                <Text
                  style={[styles.kpiValue, styles.kpiRevenueValue]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {formatLKR(summary.totalRevenue)}
                </Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>{t('sales.billsLabel')}</Text>
                <Text style={styles.kpiValue}>{summary.billCount}</Text>
              </View>
              <View style={[styles.kpiCard, styles.kpiProfitCard]}>
                <Text style={styles.kpiLabel}>{t('sales.profitLabel')}</Text>
                <Text
                  style={[styles.kpiValue, styles.kpiProfitValue]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {formatLKR(summary.totalProfit)}
                </Text>
              </View>
            </View>

            <StatusBanner type={feedback.type} message={feedback.message} />

            {/* Search Input */}
            <View style={styles.searchWrap}>
              <Ionicons name="search-outline" size={18} color={COLORS.textMuted} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder={t('sales.searchPlaceholder')}
                placeholderTextColor={COLORS.textMuted}
                style={styles.searchInput}
              />
              {search ? (
                <TouchableOpacity onPress={() => setSearch('')}>
                  <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
                </TouchableOpacity>
              ) : null}
            </View>

            {/* Period + Payment Filter Chips */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
            >
              {PERIODS.map((p) => {
                const active = period === p.key;
                return (
                  <TouchableOpacity
                    key={p.key}
                    style={[styles.filterChip, active && styles.filterChipActive]}
                    onPress={() => setPeriod(p.key)}
                    activeOpacity={0.75}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        active && styles.filterChipTextActive,
                      ]}
                    >
                      {t(p.labelKey)}
                    </Text>
                  </TouchableOpacity>
                );
              })}

              {PAYMENT_FILTERS.map((pm) => {
                const active = paymentMethod === pm.key;
                return (
                  <TouchableOpacity
                    key={pm.key}
                    style={[styles.filterChip, active && styles.payChipActive]}
                    onPress={() =>
                      setPaymentMethod((prev) => (prev === pm.key ? 'all' : pm.key))
                    }
                    activeOpacity={0.75}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        active && styles.payChipTextActive,
                      ]}
                    >
                      {t(pm.labelKey)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <View style={styles.loadingWrap}>
              <ActivityIndicator size="large" color={COLORS.primary} />
            </View>
          ) : (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconWrap}>
                <Ionicons name="receipt-outline" size={34} color={COLORS.primary} />
              </View>
              <Text style={styles.emptyTitle}>
                {isFiltering ? t('sales.emptyFilterTitle') : t('sales.emptyTitle')}
              </Text>
              <Text style={styles.emptySubtitle}>
                {isFiltering ? t('sales.emptyFilterSubtitle') : t('sales.emptySubtitle')}
              </Text>
              {!isFiltering ? (
                <AppButton
                  title={t('sales.goToPosBtn')}
                  onPress={() => router.replace('/user/dashboard')}
                  icon="barcode-outline"
                  style={styles.emptyPosBtn}
                />
              ) : null}
            </View>
          )
        }
      />

      <BillDetailModal
        visible={Boolean(selectedBill)}
        bill={selectedBill}
        onVoid={handleVoidBill}
        onClose={() => setSelectedBill(null)}
      />

      <BottomNav activeTab="sales" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  newBillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 11,
  },
  newBillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.white,
  },
  listContent: {
    padding: 16,
    paddingBottom: 28,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  kpiCard: {
    flex: 0.8,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  kpiRevenueCard: {
    flex: 1.35,
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accentBorder,
  },
  kpiProfitCard: {
    flex: 1.2,
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primaryLight,
  },
  kpiLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  kpiValue: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.text,
    marginTop: 4,
  },
  kpiRevenueValue: {
    fontSize: 15,
    color: COLORS.accentDark,
  },
  kpiProfitValue: {
    fontSize: 15,
    color: COLORS.primaryDark,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 46,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: COLORS.text,
  },
  filterRow: {
    gap: 8,
    paddingBottom: 14,
  },
  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
    borderWidth: 1.2,
    borderColor: COLORS.border,
  },
  filterChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  payChipActive: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accent,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  filterChipTextActive: {
    color: COLORS.white,
  },
  payChipTextActive: {
    color: COLORS.accentDark,
  },
  billCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  billCardVoided: {
    opacity: 0.72,
    borderColor: '#FECACA',
  },
  billTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 6,
  },
  billIdWrap: {
    flex: 1,
  },
  billNumber: {
    fontSize: 14.5,
    fontWeight: '800',
    color: COLORS.text,
  },
  billTime: {
    fontSize: 11.5,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  badgesRow: {
    flexDirection: 'row',
    gap: 6,
  },
  payPill: {
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  payPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primary,
  },
  voidPill: {
    backgroundColor: COLORS.errorSoft,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  voidPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.error,
  },
  itemsPreview: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginBottom: 10,
  },
  billBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    gap: 8,
  },
  customerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
  },
  customerText: {
    fontSize: 12,
    color: COLORS.textMuted,
    flexShrink: 1,
  },
  totalWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  billTotal: {
    fontSize: 15.5,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  strikeText: {
    textDecorationLine: 'line-through',
    color: COLORS.textMuted,
  },
  loadingWrap: {
    paddingVertical: 48,
    alignItems: 'center',
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 26,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    marginTop: 8,
  },
  emptyIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: COLORS.text,
  },
  emptySubtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 16,
    lineHeight: 19,
  },
  emptyPosBtn: {
    minWidth: 180,
  },
});
