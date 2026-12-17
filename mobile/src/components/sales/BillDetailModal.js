import React, { useEffect, useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { usePrinter } from '../../context/PrinterContext';
import { formatLKR } from '../../utils/barcode';
import AppButton from '../common/AppButton';
import StatusBanner from '../common/StatusBanner';
import { COLORS } from '../../theme/colors';

const PAYMENT_LABEL_KEYS = {
  cash: 'sales.payCash',
  card: 'sales.payCard',
  transfer: 'sales.payTransfer',
  credit: 'sales.payCredit',
};

const BillDetailModal = ({ visible, bill, onVoid, onClose }) => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const { isConnected: printerConnected, printing, printReceipt } = usePrinter();

  const [confirmVoid, setConfirmVoid] = useState(false);
  const [voiding, setVoiding] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  useEffect(() => {
    if (visible) {
      setConfirmVoid(false);
      setFeedback({ type: '', message: '' });
    }
  }, [visible, bill?._id]);

  if (!bill) return null;

  const isVoided = bill.status === 'voided';
  const dateText = bill.createdAt
    ? new Date(bill.createdAt).toLocaleString()
    : '';
  const paymentLabel = t(PAYMENT_LABEL_KEYS[bill.paymentMethod] || 'sales.payCash');

  const handlePrint = async () => {
    if (!printerConnected) {
      setFeedback({ type: 'info', message: t('sales.printNoPrinterMsg') });
      return;
    }

    try {
      setFeedback({ type: '', message: '' });
      const res = await printReceipt(bill, user);
      if (res?.printed) {
        setFeedback({ type: 'success', message: t('sales.printSuccessMsg') });
      } else {
        setFeedback({ type: 'info', message: t('sales.printNoPrinterMsg') });
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.message || 'Could not print the receipt. Please check your printer and try again.',
      });
    }
  };

  const handleConfirmVoid = async () => {
    try {
      setVoiding(true);
      setFeedback({ type: '', message: '' });
      await onVoid?.(bill);
      setConfirmVoid(false);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.message || 'Could not cancel this bill. Please try again.',
      });
    } finally {
      setVoiding(false);
    }
  };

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
            <View>
              <Text style={styles.title}>{t('sales.receiptTitle')}</Text>
              <Text style={styles.billNum}>{bill.billNumber}</Text>
            </View>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <Ionicons name="close" size={20} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            <StatusBanner type={feedback.type} message={feedback.message} />

            {/* Thermal Receipt Style Card */}
            <View style={styles.receiptPaper}>
              <View style={styles.receiptShopHeader}>
                <Text style={styles.shopName}>
                  {user?.shopName || t('common.appName')}
                </Text>
                {user?.shopAddress ? (
                  <Text style={styles.shopMeta}>{user.shopAddress}</Text>
                ) : null}
                {user?.phone ? (
                  <Text style={styles.shopMeta}>{user.phone}</Text>
                ) : null}
              </View>

              <View style={styles.dashedDivider} />

              <View style={styles.metaRow}>
                <Text style={styles.metaText}>{dateText}</Text>
                <View
                  style={[
                    styles.statusBadge,
                    isVoided ? styles.voidBadge : styles.completedBadge,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusBadgeText,
                      isVoided ? styles.voidBadgeText : styles.completedBadgeText,
                    ]}
                  >
                    {isVoided ? t('sales.statusVoided') : t('sales.statusCompleted')}
                  </Text>
                </View>
              </View>

              <View style={styles.metaRow}>
                <Text style={styles.metaText}>
                  {bill.customerName || t('sales.walkInCustomer')}
                </Text>
                <View style={styles.payBadge}>
                  <Text style={styles.payBadgeText}>{paymentLabel}</Text>
                </View>
              </View>

              <View style={styles.dashedDivider} />

              {(bill.items || []).map((item, idx) => (
                <View key={`${item.barcode || item.name}-${idx}`} style={styles.itemRow}>
                  <View style={styles.itemLeft}>
                    <Text style={styles.itemName}>{item.name}</Text>
                    <Text style={styles.itemSub}>
                      {item.qty} {item.unit || 'pcs'} × {formatLKR(item.unitPrice)}
                    </Text>
                  </View>
                  <Text style={styles.itemTotal}>{formatLKR(item.lineTotal)}</Text>
                </View>
              ))}

              <View style={styles.dashedDivider} />

              <View style={styles.sumRow}>
                <Text style={styles.sumLabel}>{t('sales.subtotalLabel')}</Text>
                <Text style={styles.sumValue}>{formatLKR(bill.subtotal)}</Text>
              </View>

              {bill.discount > 0 ? (
                <View style={styles.sumRow}>
                  <Text style={styles.sumLabel}>{t('sales.discountLabel')}</Text>
                  <Text style={[styles.sumValue, { color: COLORS.error }]}>
                    - {formatLKR(bill.discount)}
                  </Text>
                </View>
              ) : null}

              <View style={styles.grandRow}>
                <Text style={styles.grandLabel}>{t('pos.totalLabel')}</Text>
                <Text style={[styles.grandValue, isVoided && styles.strikeText]}>
                  {formatLKR(bill.total)}
                </Text>
              </View>

              {bill.paymentMethod === 'cash' ? (
                <>
                  <View style={styles.sumRow}>
                    <Text style={styles.sumLabel}>{t('sales.cashReceived')}</Text>
                    <Text style={styles.sumValue}>{formatLKR(bill.cashReceived)}</Text>
                  </View>
                  <View style={styles.sumRow}>
                    <Text style={styles.sumLabel}>{t('sales.changeReturned')}</Text>
                    <Text style={styles.sumValue}>{formatLKR(bill.changeAmount)}</Text>
                  </View>
                </>
              ) : null}
            </View>

            {!isVoided && bill.totalCost > 0 ? (
              <View style={styles.profitStrip}>
                <Ionicons name="trending-up-outline" size={16} color={COLORS.accentDark} />
                <Text style={styles.profitStripText}>
                  {t('sales.estProfit')}: {formatLKR(bill.profit)}
                </Text>
              </View>
            ) : null}

            {confirmVoid ? (
              <View style={styles.voidConfirmBox}>
                <Text style={styles.voidConfirmTitle}>{t('sales.voidConfirmTitle')}</Text>
                <Text style={styles.voidConfirmSub}>
                  {t('sales.voidConfirmSub', { billNumber: bill.billNumber })}
                </Text>
                <View style={styles.rowButtons}>
                  <AppButton
                    title={t('inventory.cancelBtn')}
                    variant="outline"
                    onPress={() => setConfirmVoid(false)}
                    disabled={voiding}
                    style={styles.halfBtn}
                  />
                  <AppButton
                    title={t('sales.confirmVoidBtn')}
                    variant="danger"
                    onPress={handleConfirmVoid}
                    loading={voiding}
                    style={styles.halfBtn}
                  />
                </View>
              </View>
            ) : (
              <View style={styles.actionsWrap}>
                <AppButton
                  title={t('sales.printReceiptBtn')}
                  onPress={handlePrint}
                  loading={printing}
                  icon="print-outline"
                  style={styles.actionBtn}
                />
                {!isVoided ? (
                  <AppButton
                    title={t('sales.voidBillBtn')}
                    variant="danger"
                    icon="ban-outline"
                    onPress={() => setConfirmVoid(true)}
                    style={styles.actionBtn}
                  />
                ) : null}
                <AppButton
                  title={t('pos.closeBtn')}
                  variant="outline"
                  onPress={onClose}
                />
              </View>
            )}
          </ScrollView>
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
    maxHeight: '90%',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.text,
  },
  billNum: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.primary,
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
  scrollContent: {
    padding: 18,
    paddingBottom: 30,
  },
  receiptPaper: {
    backgroundColor: COLORS.background,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
  },
  receiptShopHeader: {
    alignItems: 'center',
    marginBottom: 8,
  },
  shopName: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.text,
  },
  shopMeta: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
    textAlign: 'center',
  },
  dashedDivider: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderStrong,
    borderStyle: 'dashed',
    marginVertical: 10,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  metaText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 2,
    borderRadius: 999,
  },
  completedBadge: {
    backgroundColor: COLORS.accentSoft,
  },
  voidBadge: {
    backgroundColor: COLORS.errorSoft,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  completedBadgeText: {
    color: COLORS.accentDark,
  },
  voidBadgeText: {
    color: COLORS.error,
  },
  payBadge: {
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 9,
    paddingVertical: 2,
    borderRadius: 999,
  },
  payBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primary,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: 5,
    gap: 10,
  },
  itemLeft: {
    flex: 1,
  },
  itemName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.text,
  },
  itemSub: {
    fontSize: 11.5,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  itemTotal: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.text,
  },
  sumRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 3,
  },
  sumLabel: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  sumValue: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
  },
  grandRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    marginTop: 4,
  },
  grandLabel: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.text,
  },
  grandValue: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  strikeText: {
    textDecorationLine: 'line-through',
    color: COLORS.textMuted,
  },
  profitStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    borderRadius: 12,
    paddingVertical: 9,
    marginBottom: 14,
  },
  profitStripText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.accentDark,
  },
  voidConfirmBox: {
    backgroundColor: COLORS.errorSoft,
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 14,
    padding: 14,
  },
  voidConfirmTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.error,
  },
  voidConfirmSub: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    marginTop: 4,
    marginBottom: 12,
    lineHeight: 18,
  },
  rowButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  halfBtn: {
    flex: 1,
  },
  actionsWrap: {
    gap: 10,
  },
  actionBtn: {
    marginBottom: 0,
  },
});

export default BillDetailModal;
