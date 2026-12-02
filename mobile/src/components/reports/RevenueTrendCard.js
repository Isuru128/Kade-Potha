import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useLanguage } from '../../context/LanguageContext';
import { formatLKR } from '../../utils/barcode';
import { COLORS } from '../../theme/colors';

const CHART_HEIGHT = 124;

export default function RevenueTrendCard({ trend = [] }) {
  const { t } = useLanguage();
  const [metric, setMetric] = useState('revenue');
  const [selectedKey, setSelectedKey] = useState(null);

  const values = useMemo(
    () => trend.map((item) => Math.max(0, Number(item?.[metric]) || 0)),
    [trend, metric]
  );

  const maxValue = useMemo(() => {
    if (!values.length) return 0;
    return Math.max(...values);
  }, [values]);

  useEffect(() => {
    if (!trend.length) {
      setSelectedKey(null);
      return;
    }
    // Default to the latest non-zero bucket, or the last bucket if all are zero
    const lastNonZero = [...trend]
      .reverse()
      .find((b) => (Number(b?.[metric]) || 0) > 0);
    setSelectedKey(lastNonZero ? lastNonZero.key : trend[trend.length - 1].key);
  }, [trend, metric]);

  const activeBucket = useMemo(
    () => trend.find((b) => b.key === selectedKey) || trend[trend.length - 1] || null,
    [trend, selectedKey]
  );

  const isProfitMode = metric === 'profit';
  const activeBarColor = isProfitMode ? COLORS.accent : COLORS.primary;
  const mutedBarColor = isProfitMode ? COLORS.accentBorder : COLORS.primaryLight;

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <View
            style={[
              styles.titleIconWrap,
              isProfitMode && styles.titleIconWrapProfit,
            ]}
          >
            <Ionicons
              name="bar-chart-outline"
              size={16}
              color={isProfitMode ? COLORS.accentDark : COLORS.primary}
            />
          </View>
          <Text style={styles.title}>{t('reports.trendTitle')}</Text>
        </View>

        <View style={styles.toggleWrap}>
          <TouchableOpacity
            style={[
              styles.toggleBtn,
              !isProfitMode && styles.toggleBtnRevenueActive,
            ]}
            onPress={() => setMetric('revenue')}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.toggleText,
                !isProfitMode && styles.toggleTextActive,
              ]}
            >
              {t('reports.metricRevenue')}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.toggleBtn,
              isProfitMode && styles.toggleBtnProfitActive,
            ]}
            onPress={() => setMetric('profit')}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.toggleText,
                isProfitMode && styles.toggleTextActive,
              ]}
            >
              {t('reports.metricProfit')}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {maxValue <= 0 ? (
        <View style={styles.emptyWrap}>
          <Ionicons name="analytics-outline" size={28} color={COLORS.textMuted} />
          <Text style={styles.emptyText}>{t('reports.trendEmpty')}</Text>
        </View>
      ) : (
        <>
          {activeBucket ? (
            <View style={styles.selectedStrip}>
              <View style={styles.selectedLeft}>
                <View
                  style={[
                    styles.selectedDot,
                    { backgroundColor: activeBarColor },
                  ]}
                />
                <Text style={styles.selectedLabel}>{activeBucket.label}</Text>
                <Text style={styles.selectedBills}>
                  ·{' '}
                  {activeBucket.bills === 1
                    ? t('reports.trendBillSingle')
                    : t('reports.trendBillsLabel', { count: activeBucket.bills })}
                </Text>
              </View>
              <Text
                style={[
                  styles.selectedAmount,
                  isProfitMode && styles.selectedAmountProfit,
                ]}
              >
                {formatLKR(activeBucket[metric])}
              </Text>
            </View>
          ) : null}

          <View style={styles.chartArea}>
            {trend.map((bucket) => {
              const rawVal = Math.max(0, Number(bucket[metric]) || 0);
              const ratio = maxValue > 0 ? rawVal / maxValue : 0;
              const barHeight =
                rawVal > 0 ? Math.max(8, Math.round(ratio * CHART_HEIGHT)) : 4;
              const isSelected = bucket.key === selectedKey;

              return (
                <TouchableOpacity
                  key={bucket.key}
                  style={styles.barColumn}
                  onPress={() => setSelectedKey(bucket.key)}
                  activeOpacity={0.75}
                >
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.barFill,
                        {
                          height: barHeight,
                          backgroundColor:
                            rawVal <= 0
                              ? COLORS.border
                              : isSelected
                              ? activeBarColor
                              : mutedBarColor,
                        },
                      ]}
                    />
                  </View>
                  <Text
                    style={[
                      styles.barLabel,
                      isSelected && styles.barLabelActive,
                    ]}
                    numberOfLines={1}
                  >
                    {bucket.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  titleIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleIconWrapProfit: {
    backgroundColor: COLORS.accentSoft,
  },
  title: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.text,
  },
  toggleWrap: {
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 10,
    padding: 3,
    gap: 2,
  },
  toggleBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  toggleBtnRevenueActive: {
    backgroundColor: COLORS.primary,
  },
  toggleBtnProfitActive: {
    backgroundColor: COLORS.accent,
  },
  toggleText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  toggleTextActive: {
    color: COLORS.white,
  },
  selectedStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.background,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
  },
  selectedLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  selectedDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  selectedLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.text,
  },
  selectedBills: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  selectedAmount: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  selectedAmountProfit: {
    color: COLORS.accentDark,
  },
  chartArea: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 6,
    paddingTop: 4,
  },
  barColumn: {
    flex: 1,
    alignItems: 'center',
  },
  barTrack: {
    width: '100%',
    maxWidth: 32,
    height: CHART_HEIGHT,
    borderRadius: 10,
    backgroundColor: COLORS.background,
    justifyContent: 'flex-end',
    overflow: 'hidden',
    padding: 2,
  },
  barFill: {
    width: '100%',
    borderRadius: 8,
  },
  barLabel: {
    marginTop: 7,
    fontSize: 10.5,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  barLabelActive: {
    color: COLORS.text,
    fontWeight: '800',
  },
  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 26,
    gap: 8,
  },
  emptyText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
});
