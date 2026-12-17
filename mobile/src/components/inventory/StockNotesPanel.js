import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useLanguage } from '../../context/LanguageContext';
import { inventoryApi } from '../../services/api';
import { formatLKR } from '../../utils/barcode';
import AppButton from '../common/AppButton';
import StatusBanner from '../common/StatusBanner';
import ProductPickerModal from './ProductPickerModal';
import { COLORS } from '../../theme/colors';

const RETURN_REASONS = ['Expired', 'Broken During Transport', 'Damaged', 'Other'];

const INTERNAL_NOTE_TYPES = [
  { key: 'USAGE_NOTE', labelKey: 'inventoryErp.noteUsage' },
  { key: 'DAMAGED_NOTE', labelKey: 'inventoryErp.noteDamaged' },
  { key: 'WASTAGE_DISPOSAL_NOTE', labelKey: 'inventoryErp.noteWastage' },
];

const StockNotesPanel = ({
  mode = 'notes', // 'returns' | 'notes' | 'verify'
  products = [],
  suppliers = [],
  onStockChanged,
  onOpenSuppliers,
}) => {
  const { t } = useLanguage();
  const activeSuppliers = useMemo(
    () => suppliers.filter((s) => s.isActive !== false),
    [suppliers]
  );

  const [selectedSupplierId, setSelectedSupplierId] = useState('');
  const [noteType, setNoteType] = useState('USAGE_NOTE');
  const [lines, setLines] = useState([]);
  const [pickerVisible, setPickerVisible] = useState(false);

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [expandedKey, setExpandedKey] = useState(null);

  const movementQueryType =
    mode === 'returns'
      ? 'RETURN_TO_SUPPLIER'
      : mode === 'verify'
      ? 'STOCK_VERIFICATION_NOTE'
      : noteType;

  const loadHistory = useCallback(async () => {
    try {
      setLoadingHistory(true);
      const res = await inventoryApi.listMovements({
        type: movementQueryType,
        limit: 50,
      });
      setHistory(res?.data?.summaries || []);
    } catch {
      // Non-fatal
    } finally {
      setLoadingHistory(false);
    }
  }, [movementQueryType]);

  useEffect(() => {
    setLines([]);
    setFeedback({ type: '', message: '' });
    loadHistory();
  }, [mode, noteType, loadHistory]);

  const handleAddProduct = (product) => {
    setPickerVisible(false);
    if (lines.some((l) => l.productId === product._id)) return;

    setLines((prev) => [
      ...prev,
      {
        productId: product._id,
        name: product.name,
        currentStock: Number(product.stock) || 0,
        unit: product.unit || 'pcs',
        quantity: mode === 'verify' ? String(product.stock || 0) : '1',
        reason: mode === 'returns' ? 'Expired' : '',
      },
    ]);
  };

  const updateLine = (productId, field, value) => {
    setLines((prev) =>
      prev.map((l) => (l.productId === productId ? { ...l, [field]: value } : l))
    );
  };

  const removeLine = (productId) => {
    setLines((prev) => prev.filter((l) => l.productId !== productId));
  };

  const handleSave = async () => {
    setFeedback({ type: '', message: '' });

    if (mode === 'returns' && !selectedSupplierId) {
      setFeedback({ type: 'error', message: t('inventoryErp.selectSupplier') });
      return;
    }
    if (lines.length === 0) {
      setFeedback({ type: 'error', message: t('inventoryErp.addLineBtn') });
      return;
    }

    try {
      setSaving(true);
      let res;
      if (mode === 'returns') {
        res = await inventoryApi.recordReturn({
          supplierId: selectedSupplierId,
          lines: lines.map((l) => ({
            productId: l.productId,
            quantity: Number.parseFloat(l.quantity) || 0,
            reason: l.reason || 'Return to Supplier',
          })),
        });
      } else if (mode === 'verify') {
        res = await inventoryApi.recordVerification({
          lines: lines.map((l) => ({
            productId: l.productId,
            actualStock: Number.parseFloat(l.quantity) || 0,
            reason: l.reason || 'Physical stock verification',
          })),
        });
      } else {
        res = await inventoryApi.recordNote({
          movementType: noteType,
          lines: lines.map((l) => ({
            productId: l.productId,
            quantity: Number.parseFloat(l.quantity) || 0,
            reason: l.reason,
          })),
        });
      }

      const data = res?.data || {};
      setLines([]);
      const msgKey =
        mode === 'returns'
          ? 'inventoryErp.returnSavedMsg'
          : mode === 'verify'
          ? 'inventoryErp.verifySavedMsg'
          : 'inventoryErp.noteSavedMsg';

      setFeedback({
        type: 'success',
        message: t(msgKey, {
          ref: data.referenceNumber || '',
          count: data.count || 0,
        }),
      });
      await Promise.all([loadHistory(), onStockChanged?.()]);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.message || 'Could not save the stock record. Please try again.',
      });
    } finally {
      setSaving(false);
    }
  };

  const panelTitle =
    mode === 'returns'
      ? t('inventoryErp.returnsTitle')
      : mode === 'verify'
      ? t('inventoryErp.verifyTitle')
      : t('inventoryErp.notesTitle');

  const saveLabel =
    mode === 'returns'
      ? t('inventoryErp.saveReturnBtn')
      : mode === 'verify'
      ? t('inventoryErp.saveVerifyBtn')
      : t('inventoryErp.saveNoteBtn');

  return (
    <View style={styles.wrap}>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{panelTitle}</Text>
        <StatusBanner type={feedback.type} message={feedback.message} />

        {/* Returns Supplier Picker */}
        {mode === 'returns' ? (
          <>
            <Text style={styles.fieldLabel}>{t('inventoryErp.selectSupplier')}</Text>
            {activeSuppliers.length === 0 ? (
              <TouchableOpacity
                style={styles.emptySupplierBtn}
                onPress={onOpenSuppliers}
                activeOpacity={0.8}
              >
                <Ionicons name="business-outline" size={16} color={COLORS.primary} />
                <Text style={styles.emptySupplierText}>
                  {t('inventoryErp.addSupplierBtn')}
                </Text>
              </TouchableOpacity>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
              >
                {activeSuppliers.map((sup) => {
                  const active = selectedSupplierId === sup._id;
                  return (
                    <TouchableOpacity
                      key={sup._id}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => setSelectedSupplierId(sup._id)}
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[styles.chipText, active && styles.chipTextActive]}
                      >
                        {sup.supplierCode} · {sup.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}
          </>
        ) : null}

        {/* Internal Note Sub-Type Selector */}
        {mode === 'notes' ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {INTERNAL_NOTE_TYPES.map((nt) => {
              const active = noteType === nt.key;
              return (
                <TouchableOpacity
                  key={nt.key}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => setNoteType(nt.key)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {t(nt.labelKey)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        ) : null}

        {/* Draft Lines */}
        {lines.map((line) => {
          const parsedVal = Number.parseFloat(line.quantity) || 0;
          const stockAfter =
            mode === 'verify'
              ? Math.max(0, parsedVal)
              : Math.max(0, line.currentStock - parsedVal);
          const diff = Number((stockAfter - line.currentStock).toFixed(3));

          return (
            <View key={line.productId} style={styles.lineCard}>
              <View style={styles.lineHeader}>
                <View style={styles.lineTitleWrap}>
                  <Text style={styles.lineName} numberOfLines={1}>
                    {line.name}
                  </Text>
                  <Text style={styles.lineMeta}>
                    {t('inventoryErp.systemStock')}: {line.currentStock} →{' '}
                    {stockAfter} {line.unit}
                    {mode === 'verify'
                      ? ` (${t('inventoryErp.varianceLabel')}: ${
                          diff >= 0 ? `+${diff}` : diff
                        })`
                      : ''}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => removeLine(line.productId)}>
                  <Ionicons name="trash-outline" size={18} color={COLORS.error} />
                </TouchableOpacity>
              </View>

              <View style={styles.rowInputs}>
                <View style={styles.qtyCol}>
                  <Text style={styles.miniLabel}>
                    {mode === 'returns'
                      ? t('inventoryErp.returnQtyLabel')
                      : mode === 'verify'
                      ? t('inventoryErp.actualStock')
                      : t('inventoryErp.deductQtyLabel')}
                  </Text>
                  <TextInput
                    value={line.quantity}
                    onChangeText={(v) => updateLine(line.productId, 'quantity', v)}
                    keyboardType="decimal-pad"
                    style={styles.miniInput}
                  />
                </View>

                <View style={styles.noteCol}>
                  <Text style={styles.miniLabel}>{t('inventoryErp.reasonLabel')}</Text>
                  <TextInput
                    value={line.reason}
                    onChangeText={(v) => updateLine(line.productId, 'reason', v)}
                    placeholder={t('inventoryErp.notesPlaceholder')}
                    placeholderTextColor={COLORS.textMuted}
                    style={styles.miniInput}
                  />
                </View>
              </View>

              {mode === 'returns' ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.reasonRow}
                >
                  {RETURN_REASONS.map((r) => {
                    const active = line.reason === r;
                    return (
                      <TouchableOpacity
                        key={r}
                        style={[styles.reasonPill, active && styles.reasonPillActive]}
                        onPress={() => updateLine(line.productId, 'reason', r)}
                      >
                        <Text
                          style={[
                            styles.reasonPillText,
                            active && styles.reasonPillTextActive,
                          ]}
                        >
                          {r}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              ) : null}
            </View>
          );
        })}

        <View style={styles.btnStack}>
          <AppButton
            title={t('inventoryErp.addLineBtn')}
            variant="outline"
            icon="add-circle-outline"
            onPress={() => setPickerVisible(true)}
          />
          <AppButton
            title={saveLabel}
            icon="checkmark-circle-outline"
            loading={saving}
            onPress={handleSave}
          />
        </View>
      </View>

      {/* History */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t('inventoryErp.recentHistoryTitle')}</Text>
        {loadingHistory ? (
          <ActivityIndicator color={COLORS.primary} style={styles.loader} />
        ) : history.length === 0 ? (
          <Text style={styles.emptyHistory}>{t('inventoryErp.historyEmpty')}</Text>
        ) : (
          history.map((doc) => {
            const expanded = expandedKey === doc.key;
            return (
              <TouchableOpacity
                key={doc.key}
                style={styles.historyCard}
                onPress={() => setExpandedKey(expanded ? null : doc.key)}
                activeOpacity={0.8}
              >
                <View style={styles.historyTop}>
                  <Text style={styles.historyRef}>{doc.referenceNumber}</Text>
                  <Text
                    style={[
                      styles.historyBadge,
                      doc.netDifference < 0 && styles.historyBadgeNeg,
                    ]}
                  >
                    {mode === 'verify'
                      ? `${doc.netDifference >= 0 ? '+' : ''}${doc.netDifference}`
                      : `-${doc.totalQuantity}`}
                  </Text>
                </View>
                <Text style={styles.historyMeta}>
                  {doc.supplierName ? `${doc.supplierName} · ` : ''}
                  {doc.itemCount} items
                  {doc.totalSubTotal > 0 ? ` · ${formatLKR(doc.totalSubTotal)}` : ''}
                </Text>
                {expanded ? (
                  <View style={styles.historyLines}>
                    {(doc.lines || []).map((ln) => (
                      <Text key={ln._id} style={styles.historyLineText}>
                        • {ln.productName}: {ln.stockBefore} → {ln.stockAfter}
                        {ln.reason ? ` (${ln.reason})` : ''}
                      </Text>
                    ))}
                  </View>
                ) : null}
              </TouchableOpacity>
            );
          })
        )}
      </View>

      <ProductPickerModal
        visible={pickerVisible}
        products={products}
        onSelect={handleAddProduct}
        onClose={() => setPickerVisible(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    gap: 14,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: COLORS.text,
    marginBottom: 10,
  },
  fieldLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 8,
  },
  chipRow: {
    gap: 8,
    paddingBottom: 12,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: COLORS.background,
    borderWidth: 1.2,
    borderColor: COLORS.border,
  },
  chipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  chipTextActive: {
    color: COLORS.white,
  },
  emptySupplierBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  emptySupplierText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primary,
  },
  lineCard: {
    backgroundColor: COLORS.background,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 10,
    gap: 8,
  },
  lineHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  lineTitleWrap: {
    flex: 1,
  },
  lineName: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.text,
  },
  lineMeta: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  rowInputs: {
    flexDirection: 'row',
    gap: 8,
  },
  qtyCol: {
    flex: 1,
  },
  noteCol: {
    flex: 1.6,
  },
  miniLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  miniInput: {
    height: 38,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 8,
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.text,
  },
  reasonRow: {
    gap: 6,
  },
  reasonPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  reasonPillActive: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primary,
  },
  reasonPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  reasonPillTextActive: {
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  btnStack: {
    gap: 8,
    marginTop: 4,
  },
  loader: {
    paddingVertical: 18,
  },
  emptyHistory: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    paddingVertical: 16,
  },
  historyCard: {
    backgroundColor: COLORS.background,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 8,
  },
  historyTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  historyRef: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  historyBadge: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.accentDark,
  },
  historyBadgeNeg: {
    color: COLORS.error,
  },
  historyMeta: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 3,
  },
  historyLines: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    gap: 4,
  },
  historyLineText: {
    fontSize: 11.5,
    color: COLORS.text,
  },
});

export default StockNotesPanel;
