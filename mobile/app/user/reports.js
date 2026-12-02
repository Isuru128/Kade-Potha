import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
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

import { useLanguage } from '../../src/context/LanguageContext';
import { reportApi } from '../../src/services/api';
import { formatLKR } from '../../src/utils/barcode';
import ScreenHeader from '../../src/components/common/ScreenHeader';
import BottomNav from '../../src/components/common/BottomNav';
import StatusBanner from '../../src/components/common/StatusBanner';
import RevenueTrendCard from '../../src/components/reports/RevenueTrendCard';
import { COLORS } from '../../src/theme/colors';

const PERIODS = [
  { key: 'today', labelKey: 'reports.periodToday' },
  { key: 'week', labelKey: 'reports.periodWeek' },
  { key: 'month', labelKey: 'reports.periodMonth' },
  { key: 'year', labelKey: 'reports.periodYear' },
  { key: 'all', labelKey: 'reports.periodAll' },
];

const PAYMENT_META = {
  cash: {
    labelKey: 'sales.payCash',
    icon: 'cash-outline',
    color: COLORS.accent,
    bg: COLORS.accentSoft,
  },
  card: {
    labelKey: 'sales.payCard',
    icon: 'card-outline',
    color: COLORS.primary,
    bg: COLORS.primarySoft,
  },
  transfer: {
    labelKey: 'sales.payTransfer',
    icon: 'qr-code-outline',
    color: COLORS.primaryBright,
    bg: COLORS.infoSoft,
  },
  credit: {
    labelKey: 'sales.payCredit',
    icon: 'time-outline',
    color: COLORS.warning,
    bg: COLORS.warningSoft,
  },
};

const EMPTY_REPORT = {
  period: 'week',
  summary: {
    totalRevenue: 0,
    totalCost: 0,
    totalProfit: 0,
    profitMargin: 0,
    totalDiscount: 0,
    billCount: 0,
    voidedCount: 0,
    itemsSold: 0,
    averageBillValue: 0,
  },
  trend: [],
  paymentBreakdown: [],
  topProducts: [],
  inventory: {
    totalProducts: 0,
    totalStockUnits: 0,
    retailValue: 0,
    costValue: 0,
    potentialProfit: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
    lowStockItems: [],
  },
};

export default function ReportsScreen() {
  const router = useRouter();
  const { t } = useLanguage();

  const [period, setPeriod] = useState('week');
  const [report, setReport] = useState(EMPTY_REPORT);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const fetchReport = useCallback(
    async ({ silent = false } = {}) => {
      try {
        if (!silent) setLoading(true);
        setErrorMessage('');
        const res = await reportApi.getOverview({ period, limit: 5 });
        if (res?.data) {
          setReport(res.data);
        }
      } catch (err) {
        setErrorMessage(err.message || t('reports.loadError'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [period, t]
  );

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchReport({ silent: true });
  }, [fetchReport]);

  const { summary, trend, paymentBreakdown, topProducts, inventory } = report;
  const hasSales = summary.billCount > 0;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        title={t('dashboard.modules.reportsTitle')}
        subtitle={t('dashboard.modules.reportsSubtitle')}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.primary}
          />
        }
      >
        {/* Period Filter Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.periodRow}
        >
          {PERIODS.map((p) => {
            const active = period === p.key;
            return (
              <TouchableOpacity
                key={p.key}
                style={[styles.periodChip, active && styles.periodChipActive]}
                onPress={() => setPeriod(p.key)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.periodChipText,
                    active && styles.periodChipTextActive,
                  ]}
                >
                  {t(p.labelKey)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <StatusBanner type="error" message={errorMessage} />

        {loading && !refreshing ? (
          <View style={styles.loaderWrap}>
            <ActivityIndicator size="large" color={COLORS.primary} />
          </View>
        ) : (
          <>
            {/* Financial Hero Summary Card */}
            <View style={styles.heroCard}>
              <View style={styles.heroTopRow}>
                <Text style={styles.heroLabel}>{t('reports.totalRevenue')}</Text>
                <View style={styles.marginPill}>
                  <Ionicons
                    name="trending-up"
                    size={12}
                    color={COLORS.accentDark}
                  />
                  <Text style={styles.marginPillText}>
                    {t('reports.marginBadge', {
                      percent: summary.profitMargin,
                    })}
                  </Text>
                </View>
              </View>

              <Text
                style={styles.heroRevenue}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {formatLKR(summary.totalRevenue)}
              </Text>

              <View style={styles.heroMetricsRow}>
                <View style={styles.heroMetricTile}>
                  <Text style={styles.heroMetricLabel}>
                    {t('reports.netProfit')}
                  </Text>
                  <Text
                    style={styles.heroMetricProfit}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {formatLKR(summary.totalProfit)}
                  </Text>
                </View>

                <View style={styles.heroMetricTile}>
                  <Text style={styles.heroMetricLabel}>
                    {t('reports.billsCount')}
                  </Text>
                  <Text style={styles.heroMetricValue}>
                    {summary.billCount}
                  </Text>
                </View>

                <View style={styles.heroMetricTile}>
                  <Text style={styles.heroMetricLabel}>
                    {t('reports.avgBill')}
                  </Text>
                  <Text
                    style={styles.heroMetricValue}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {formatLKR(summary.averageBillValue)}
                  </Text>
                </View>
              </View>

              <View style={styles.heroFooterRow}>
                <View style={styles.heroFooterItem}>
                  <Ionicons
                    name="cube-outline"
                    size={13}
                    color={COLORS.primaryLight}
                  />
                  <Text style={styles.heroFooterText}>
                    {t('reports.itemsSold')}: {summary.itemsSold}
                  </Text>
                </View>

                <View style={styles.heroFooterItem}>
                  <Ionicons
                    name="pricetag-outline"
                    size={13}
                    color={COLORS.primaryLight}
                  />
                  <Text style={styles.heroFooterText}>
                    {t('reports.discounts')}: {formatLKR(summary.totalDiscount)}
                  </Text>
                </View>

                {summary.voidedCount > 0 ? (
                  <View style={styles.heroFooterItem}>
                    <Ionicons
                      name="ban-outline"
                      size={13}
                      color={COLORS.primaryLight}
                    />
                    <Text style={styles.heroFooterText}>
                      {t('reports.voidedBills')}: {summary.voidedCount}
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>

            {/* Interactive Revenue / Profit Trend Bar Chart */}
            <RevenueTrendCard trend={trend} />

            {/* Payment Method Breakdown */}
            <View style={styles.card}>
              <View style={styles.sectionHeader}>
                <View style={styles.sectionIconWrap}>
                  <Ionicons
                    name="wallet-outline"
                    size={16}
                    color={COLORS.primary}
                  />
                </View>
                <Text style={styles.sectionTitle}>
                  {t('reports.paymentTitle')}
                </Text>
              </View>

              {!hasSales ? (
                <Text style={styles.emptyCardText}>
                  {t('reports.paymentEmpty')}
                </Text>
              ) : (
                <View style={styles.paymentList}>
                  {paymentBreakdown.map((item) => {
                    const meta = PAYMENT_META[item.method] || PAYMENT_META.cash;
                    const widthPercent = `${Math.min(
                      100,
                      Math.max(4, item.sharePercent)
                    )}%`;

                    return (
                      <View key={item.method} style={styles.paymentItem}>
                        <View style={styles.paymentTopRow}>
                          <View style={styles.paymentLeft}>
                            <View
                              style={[
                                styles.paymentIconWrap,
                                { backgroundColor: meta.bg },
                              ]}
                            >
                              <Ionicons
                                name={meta.icon}
                                size={14}
                                color={meta.color}
                              />
                            </View>
                            <Text style={styles.paymentName}>
                              {t(meta.labelKey)}
                            </Text>
                            <Text style={styles.paymentCount}>
                              ({item.count})
                            </Text>
                          </View>

                          <View style={styles.paymentRight}>
                            <Text style={styles.paymentAmount}>
                              {formatLKR(item.total)}
                            </Text>
                            <Text style={styles.paymentShare}>
                              {item.sharePercent}%
                            </Text>
                          </View>
                        </View>

                        <View style={styles.progressTrack}>
                          <View
                            style={[
                              styles.progressFill,
                              {
                                width: widthPercent,
                                backgroundColor: meta.color,
                              },
                            ]}
                          />
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>

            {/* Top Selling Products */}
            <View style={styles.card}>
              <View style={styles.sectionHeader}>
                <View style={[styles.sectionIconWrap, styles.sectionIconAccent]}>
                  <Ionicons
                    name="trophy-outline"
                    size={16}
                    color={COLORS.accentDark}
                  />
                </View>
                <Text style={styles.sectionTitle}>
                  {t('reports.topProductsTitle')}
                </Text>
              </View>

              {topProducts.length === 0 ? (
                <Text style={styles.emptyCardText}>
                  {t('reports.topProductsEmpty')}
                </Text>
              ) : (
                <View style={styles.productList}>
                  {topProducts.map((item, idx) => {
                    const isFirst = idx === 0;
                    return (
                      <View
                        key={`${item.name}-${item.barcode || idx}`}
                        style={[
                          styles.productRow,
                          idx < topProducts.length - 1 && styles.productDivider,
                        ]}
                      >
                        <View
                          style={[
                            styles.rankBadge,
                            isFirst && styles.rankBadgeFirst,
                          ]}
                        >
                          <Text
                            style={[
                              styles.rankText,
                              isFirst && styles.rankTextFirst,
                            ]}
                          >
                            #{idx + 1}
                          </Text>
                        </View>

                        <View style={styles.productInfo}>
                          <Text style={styles.productName} numberOfLines={1}>
                            {item.name}
                          </Text>
                          <Text style={styles.productSub}>
                            {t('reports.soldQty', {
                              qty: item.qtySold,
                              unit: item.unit || 'pcs',
                            })}
                          </Text>
                        </View>

                        <View style={styles.productFigures}>
                          <Text style={styles.productRevenue}>
                            {formatLKR(item.revenue)}
                          </Text>
                          <Text style={styles.productProfit}>
                            {t('reports.profitShort')}: {formatLKR(item.profit)}
                          </Text>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>

            {/* Inventory Valuation & Reorder Alerts */}
            <View style={styles.card}>
              <View style={styles.sectionHeader}>
                <View style={styles.sectionIconWrap}>
                  <Ionicons
                    name="cube-outline"
                    size={16}
                    color={COLORS.primary}
                  />
                </View>
                <View style={styles.sectionTitleWrap}>
                  <Text style={styles.sectionTitle}>
                    {t('reports.inventoryTitle')}
                  </Text>
                  <Text style={styles.sectionSub}>
                    {t('reports.totalProductsLabel', {
                      count: inventory.totalProducts,
                      units: inventory.totalStockUnits,
                    })}
                  </Text>
                </View>
              </View>

              <View style={styles.valGrid}>
                <View style={[styles.valTile, styles.valTileRetail]}>
                  <Text style={styles.valLabel}>{t('reports.retailValue')}</Text>
                  <Text
                    style={[styles.valAmount, styles.valAmountRetail]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {formatLKR(inventory.retailValue)}
                  </Text>
                </View>

                <View style={styles.valTile}>
                  <Text style={styles.valLabel}>{t('reports.costValue')}</Text>
                  <Text
                    style={styles.valAmount}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {formatLKR(inventory.costValue)}
                  </Text>
                </View>

                <View style={[styles.valTile, styles.valTileProfit]}>
                  <Text style={styles.valLabel}>
                    {t('reports.potentialProfit')}
                  </Text>
                  <Text
                    style={[styles.valAmount, styles.valAmountProfit]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {formatLKR(inventory.potentialProfit)}
                  </Text>
                </View>
              </View>

              <View style={styles.reorderHeader}>
                <Text style={styles.reorderTitle}>
                  {t('reports.reorderTitle')}
                </Text>
                <View style={styles.reorderBadges}>
                  {inventory.outOfStockCount > 0 ? (
                    <View style={styles.outBadge}>
                      <Text style={styles.outBadgeText}>
                        {inventory.outOfStockCount} {t('inventory.outOfStock')}
                      </Text>
                    </View>
                  ) : null}
                  {inventory.lowStockCount > 0 ? (
                    <View style={styles.lowBadge}>
                      <Text style={styles.lowBadgeText}>
                        {inventory.lowStockCount} {t('inventory.lowStock')}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>

              {inventory.lowStockItems.length === 0 ? (
                <View style={styles.healthyBanner}>
                  <Ionicons
                    name="checkmark-circle"
                    size={18}
                    color={COLORS.accentDark}
                  />
                  <Text style={styles.healthyText}>
                    {t('reports.allStockHealthy')}
                  </Text>
                </View>
              ) : (
                <View style={styles.alertList}>
                  {inventory.lowStockItems.map((item) => {
                    const isOut = item.status === 'out_of_stock';
                    return (
                      <View key={item._id} style={styles.alertRow}>
                        <View
                          style={[
                            styles.alertDot,
                            isOut ? styles.alertDotOut : styles.alertDotLow,
                          ]}
                        />
                        <View style={styles.alertInfo}>
                          <Text style={styles.alertName} numberOfLines={1}>
                            {item.name}
                          </Text>
                          <Text style={styles.alertSub}>
                            {t('reports.leftQty', {
                              qty: item.stock,
                              unit: item.unit || 'pcs',
                            })}
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.statusPill,
                            isOut ? styles.statusPillOut : styles.statusPillLow,
                          ]}
                        >
                          <Text
                            style={[
                              styles.statusPillText,
                              isOut
                                ? styles.statusPillTextOut
                                : styles.statusPillTextLow,
                            ]}
                          >
                            {isOut
                              ? t('inventory.outOfStockBadge')
                              : t('inventory.lowStockBadge')}
                          </Text>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}

              <TouchableOpacity
                style={styles.manageBtn}
                onPress={() => router.push('/user/inventory')}
                activeOpacity={0.85}
              >
                <Text style={styles.manageBtnText}>
                  {t('reports.manageInventoryBtn')}
                </Text>
                <Ionicons
                  name="arrow-forward"
                  size={16}
                  color={COLORS.primary}
                />
              </TouchableOpacity>
            </View>
          </>
        )}
      </ScrollView>

      <BottomNav activeTab="reports" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 24,
  },
  periodRow: {
    gap: 8,
    paddingBottom: 12,
  },
  periodChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  periodChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  periodChipText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  periodChipTextActive: {
    color: COLORS.white,
  },
  loaderWrap: {
    paddingVertical: 70,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCard: {
    backgroundColor: COLORS.primary,
    borderRadius: 20,
    padding: 18,
    marginBottom: 14,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  heroLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.primaryLight,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  marginPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  marginPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.accentDark,
  },
  heroRevenue: {
    fontSize: 30,
    fontWeight: '900',
    color: COLORS.white,
    marginTop: 6,
    marginBottom: 14,
  },
  heroMetricsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  heroMetricTile: {
    flex: 1,
    backgroundColor: COLORS.primaryDark,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  heroMetricLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.primaryLight,
  },
  heroMetricProfit: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.accentBorder,
    marginTop: 4,
  },
  heroMetricValue: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.white,
    marginTop: 4,
  },
  heroFooterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.primaryBright,
  },
  heroFooterItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  heroFooterText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.primaryLight,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  sectionIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionIconAccent: {
    backgroundColor: COLORS.accentSoft,
  },
  sectionTitleWrap: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.text,
  },
  sectionSub: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  emptyCardText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    paddingVertical: 14,
    lineHeight: 19,
  },
  paymentList: {
    gap: 12,
  },
  paymentItem: {
    gap: 6,
  },
  paymentTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  paymentLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  paymentIconWrap: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paymentName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.text,
  },
  paymentCount: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  paymentRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  paymentAmount: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.text,
  },
  paymentShare: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
    minWidth: 38,
    textAlign: 'right',
  },
  progressTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceMuted,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  productList: {
    gap: 2,
  },
  productRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
  },
  productDivider: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  rankBadge: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankBadgeFirst: {
    backgroundColor: COLORS.primary,
  },
  rankText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.textSecondary,
  },
  rankTextFirst: {
    color: COLORS.white,
  },
  productInfo: {
    flex: 1,
  },
  productName: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  productSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  productFigures: {
    alignItems: 'flex-end',
  },
  productRevenue: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  productProfit: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.accentDark,
    marginTop: 2,
  },
  valGrid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  valTile: {
    flex: 1,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  valTileRetail: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.borderStrong,
  },
  valTileProfit: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accentBorder,
  },
  valLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  valAmount: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.text,
    marginTop: 5,
  },
  valAmountRetail: {
    color: COLORS.primaryDark,
  },
  valAmountProfit: {
    color: COLORS.accentDark,
  },
  reorderHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 10,
  },
  reorderTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.text,
  },
  reorderBadges: {
    flexDirection: 'row',
    gap: 6,
  },
  outBadge: {
    backgroundColor: COLORS.errorSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  outBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: COLORS.error,
  },
  lowBadge: {
    backgroundColor: COLORS.warningSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  lowBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: COLORS.warning,
  },
  healthyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  healthyText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.accentDark,
  },
  alertList: {
    gap: 8,
    marginBottom: 12,
  },
  alertRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.background,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  alertDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  alertDotOut: {
    backgroundColor: COLORS.error,
  },
  alertDotLow: {
    backgroundColor: COLORS.warning,
  },
  alertInfo: {
    flex: 1,
  },
  alertName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.text,
  },
  alertSub: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  statusPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusPillOut: {
    backgroundColor: COLORS.errorSoft,
  },
  statusPillLow: {
    backgroundColor: COLORS.warningSoft,
  },
  statusPillText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  statusPillTextOut: {
    color: COLORS.error,
  },
  statusPillTextLow: {
    color: COLORS.warning,
  },
  manageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 12,
    paddingVertical: 11,
  },
  manageBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.primary,
  },
});
