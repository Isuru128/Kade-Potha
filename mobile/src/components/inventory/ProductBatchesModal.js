import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useLanguage } from '../../context/LanguageContext';
import { inventoryApi } from '../../services/api';
import { formatLKR } from '../../utils/barcode';
import StatusBanner from '../common/StatusBanner';
import { COLORS } from '../../theme/colors';

const formatShortDate = (dateValue) => {
  if (!dateValue) return '—';
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toISOString().slice(0, 10);
};

const ProductBatchesModal = ({ visible, product, onClose }) => {
  const { t } = useLanguage();
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!visible || !product?._id) return;
    let active = true;
    (async () => {
      try {
        setLoading(true);
        setError('');
        const res = await inventoryApi.getBatches(product._id);
        if (active) {
          setBatches(res?.data?.batches || []);
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'Could not load stock batches. Please try again.');
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [visible, product?._id]);

  const nowMs = Date.now();
  const soonMs = nowMs + 30 * 24 * 60 * 60 * 1000;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.titleCol}>
              <Text style={styles.title}>{t('inventoryErp.batchesModalTitle')}</Text>
              <Text style={styles.subtitle} numberOfLines={1}>
                {product?.name || ''} · {product?.stock ?? 0} {product?.unit || 'pcs'}
              </Text>
            </View>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <Ionicons name="close" size={20} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          <View style={styles.body}>
            <StatusBanner type="error" message={error} />

            {loading ? (
              <View style={styles.centerWrap}>
                <ActivityIndicator size="large" color={COLORS.primary} />
              </View>
            ) : (
              <FlatList
                data={batches}
                keyExtractor={(item) => item._id}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.listContent}
                ListEmptyComponent={
                  <View style={styles.centerWrap}>
                    <Ionicons
                      name="layers-outline"
                      size={32}
                      color={COLORS.textMuted}
                    />
                    <Text style={styles.emptyText}>
                      {t('inventoryErp.batchesEmpty')}
                    </Text>
                  </View>
                }
                renderItem={({ item }) => {
                  const expMs = item.expiryDate
                    ? new Date(item.expiryDate).getTime()
                    : null;
                  const isExpired = Boolean(expMs && expMs < nowMs && item.quantity > 0);
                  const isSoon = Boolean(
                    expMs && expMs >= nowMs && expMs <= soonMs && item.quantity > 0
                  );
                  const isDepleted = (Number(item.quantity) || 0) <= 0;

                  return (
                    <View
                      style={[
                        styles.batchCard,
                        isDepleted && styles.batchCardDepleted,
                      ]}
                    >
                      <View style={styles.batchTopRow}>
                        <Text style={styles.batchNumber} numberOfLines={1}>
                          {item.batchNumber}
                        </Text>
                        <View
                          style={[
                            styles.qtyBadge,
                            isDepleted && styles.qtyBadgeEmpty,
                          ]}
                        >
                          <Text
                            style={[
                              styles.qtyBadgeText,
                              isDepleted && styles.qtyBadgeTextEmpty,
                            ]}
                          >
                            {t('inventoryErp.batchRemaining')}: {item.quantity}
                          </Text>
                        </View>
                      </View>

                      <Text style={styles.metaText}>
                        {t('inventoryErp.batchInitial')}: {item.initialQuantity}
                        {item.freeQuantity > 0
                          ? ` (${item.billedQuantity} + ${item.freeQuantity} free)`
                          : ''}
                        {item.supplierName ? ` · ${item.supplierName}` : ''}
                      </Text>

                      <View style={styles.bottomRow}>
                        <Text style={styles.priceText}>
                          {t('inventory.costLabel')}: {formatLKR(item.costPrice)} · MRP:{' '}
                          {formatLKR(item.mrp)}
                        </Text>
                        <View
                          style={[
                            styles.expiryPill,
                            isExpired && styles.expiryPillExpired,
                            isSoon && styles.expiryPillSoon,
                          ]}
                        >
                          <Text
                            style={[
                              styles.expiryText,
                              isExpired && styles.expiryTextExpired,
                              isSoon && styles.expiryTextSoon,
                            ]}
                          >
                            {t('inventoryErp.batchExpiry')}:{' '}
                            {formatShortDate(item.expiryDate)}
                          </Text>
                        </View>
                      </View>
                    </View>
                  );
                }}
              />
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 30, 69, 0.58)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    height: '76%',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 10,
  },
  titleCol: {
    flex: 1,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
    padding: 16,
  },
  centerWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    gap: 10,
  },
  emptyText: {
    fontSize: 13.5,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 20,
  },
  listContent: {
    gap: 10,
    paddingBottom: 24,
  },
  batchCard: {
    backgroundColor: COLORS.background,
    borderRadius: 14,
    padding: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  batchCardDepleted: {
    opacity: 0.6,
  },
  batchTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  batchNumber: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.text,
  },
  qtyBadge: {
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  qtyBadgeEmpty: {
    backgroundColor: COLORS.surfaceMuted,
  },
  qtyBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.accentDark,
  },
  qtyBadgeTextEmpty: {
    color: COLORS.textMuted,
  },
  metaText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 5,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  priceText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  expiryPill: {
    backgroundColor: COLORS.surfaceMuted,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  expiryPillExpired: {
    backgroundColor: COLORS.errorSoft,
  },
  expiryPillSoon: {
    backgroundColor: COLORS.warningSoft,
  },
  expiryText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  expiryTextExpired: {
    color: COLORS.error,
  },
  expiryTextSoon: {
    color: COLORS.warning,
  },
});

export default ProductBatchesModal;
