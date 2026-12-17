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
import AppInput from '../common/AppInput';
import StatusBanner from '../common/StatusBanner';
import ProductPickerModal from './ProductPickerModal';
import { COLORS } from '../../theme/colors';

const calcLineSubTotal = (line) => {
  const cost = Math.max(0, Number.parseFloat(line.costPrice) || 0);
  const billed = Math.max(0, Number.parseFloat(line.billedQuantity) || 0);
  const disc = Math.min(100, Math.max(0, Number.parseFloat(line.discountPercent) || 0));
  return Number((cost * billed * ((100 - disc) / 100)).toFixed(2));
};

const calcLineAddedUnits = (line) => {
  const billed = Math.max(0, Number.parseFloat(line.billedQuantity) || 0);
  const free = Math.max(0, Number.parseFloat(line.freeQuantity) || 0);
  const pack = Math.max(1, Number.parseInt(line.packSize, 10) || 1);
  return Number(((billed + free) * pack).toFixed(3));
};

const GrnPanel = ({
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
  const [referenceNumber, setReferenceNumber] = useState('');
  const [invoiceAmount, setInvoiceAmount] = useState('');
  const [lines, setLines] = useState([]);
  const [pickerVisible, setPickerVisible] = useState(false);

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [expandedKey, setExpandedKey] = useState(null);

  const loadHistory = useCallback(async () => {
    try {
      setLoadingHistory(true);
      const res = await inventoryApi.listMovements({
        type: 'DIRECT_GOODS_RECEIVED',
        limit: 50,
      });
      setHistory(res?.data?.summaries || []);
    } catch {
      // Keep previous list on transient error
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const draftCostTotal = useMemo(
    () =>
      Number(
        lines.reduce((sum, line) => sum + calcLineSubTotal(line), 0).toFixed(2)
      ),
    [lines]
  );

  const parsedInvoiceAmount = Number.parseFloat(invoiceAmount) || 0;
  const remainingBalance = Number((parsedInvoiceAmount - draftCostTotal).toFixed(2));

  const handleAddProduct = (product) => {
    setPickerVisible(false);
    if (lines.some((l) => l.productId === product._id)) {
      setFeedback({ type: 'info', message: `${product.name} is already in this GRN.` });
      return;
    }

    setLines((prev) => [
      ...prev,
      {
        productId: product._id,
        name: product.name,
        code: product.code || product.barcode || '',
        currentStock: Number(product.stock) || 0,
        packSize: String(product.packSize || 1),
        billedQuantity: '1',
        freeQuantity: '0',
        discountPercent: '0',
        costPrice: String(product.costPrice || 0),
        mrp: String(product.sellingPrice || 0),
        expiryDate: '',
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

  const handleSaveGrn = async () => {
    setFeedback({ type: '', message: '' });
    if (!selectedSupplierId) {
      setFeedback({ type: 'error', message: t('inventoryErp.selectSupplier') });
      return;
    }
    if (!referenceNumber.trim()) {
      setFeedback({ type: 'error', message: t('inventoryErp.invoiceRefLabel') });
      return;
    }
    if (lines.length === 0) {
      setFeedback({ type: 'error', message: t('inventoryErp.addLineBtn') });
      return;
    }

    try {
      setSaving(true);
      const res = await inventoryApi.recordGrn({
        supplierId: selectedSupplierId,
        referenceNumber: referenceNumber.trim(),
        invoiceAmount: parsedInvoiceAmount,
        lines: lines.map((l) => ({
          productId: l.productId,
          packSize: Number.parseInt(l.packSize, 10) || 1,
          billedQuantity: Number.parseFloat(l.billedQuantity) || 0,
          freeQuantity: Number.parseFloat(l.freeQuantity) || 0,
          discountPercent: Number.parseFloat(l.discountPercent) || 0,
          costPrice: Number.parseFloat(l.costPrice) || 0,
          mrp: Number.parseFloat(l.mrp) || 0,
          expiryDate: l.expiryDate.trim() || null,
        })),
      });

      const data = res?.data || {};
      setReferenceNumber('');
      setInvoiceAmount('');
      setLines([]);
      setFeedback({
        type: 'success',
        message: t('inventoryErp.grnSavedMsg', {
          ref: data.referenceNumber || '',
          count: data.count || 0,
        }),
      });
      await Promise.all([loadHistory(), onStockChanged?.()]);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.message || 'Could not save the GRN. Please check your entries and try again.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t('inventoryErp.grnTitle')}</Text>
        <StatusBanner type={feedback.type} message={feedback.message} />

        {/* Supplier Picker Strip */}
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

        <View style={styles.twoCol}>
          <View style={styles.col}>
            <AppInput
              label={t('inventoryErp.invoiceRefLabel')}
              value={referenceNumber}
              onChangeText={setReferenceNumber}
              placeholder="INV-1001"
              icon="document-text-outline"
              autoCapitalize="characters"
            />
          </View>
          <View style={styles.col}>
            <AppInput
              label={t('inventoryErp.invoiceAmountLabel')}
              value={invoiceAmount}
              onChangeText={setInvoiceAmount}
              placeholder="0.00"
              icon="cash-outline"
              keyboardType="decimal-pad"
            />
          </View>
        </View>

        {/* Invoice vs Draft Reconciliation Strip */}
        <View style={styles.reconStrip}>
          <View style={styles.reconCol}>
            <Text style={styles.reconLabel}>{t('inventoryErp.draftCostTotal')}</Text>
            <Text style={styles.reconValue}>{formatLKR(draftCostTotal)}</Text>
          </View>
          <View style={styles.reconCol}>
            <Text style={styles.reconLabel}>{t('inventoryErp.remainingBalance')}</Text>
            <Text
              style={[
                styles.reconValue,
                parsedInvoiceAmount > 0 && remainingBalance !== 0
                  ? styles.reconWarn
                  : styles.reconOk,
              ]}
            >
              {formatLKR(remainingBalance)}
            </Text>
          </View>
        </View>

        {/* Draft Lines */}
        {lines.map((line) => {
          const addedUnits = calcLineAddedUnits(line);
          const subTotal = calcLineSubTotal(line);
          return (
            <View key={line.productId} style={styles.lineCard}>
              <View style={styles.lineHeader}>
                <View style={styles.lineTitleWrap}>
                  <Text style={styles.lineName} numberOfLines={1}>
                    {line.name}
                  </Text>
                  <Text style={styles.lineMeta}>
                    {t('inventoryErp.addedUnitsLabel')}: +{addedUnits} (
                    {line.currentStock} → {line.currentStock + addedUnits}) ·{' '}
                    {formatLKR(subTotal)}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => removeLine(line.productId)}>
                  <Ionicons name="trash-outline" size={18} color={COLORS.error} />
                </TouchableOpacity>
              </View>

              <View style={styles.miniGrid}>
                <View style={styles.miniCol}>
                  <Text style={styles.miniLabel}>{t('inventoryErp.billedQtyLabel')}</Text>
                  <TextInput
                    value={line.billedQuantity}
                    onChangeText={(v) => updateLine(line.productId, 'billedQuantity', v)}
                    keyboardType="decimal-pad"
                    style={styles.miniInput}
                  />
                </View>
                <View style={styles.miniCol}>
                  <Text style={styles.miniLabel}>{t('inventoryErp.freeQtyLabel')}</Text>
                  <TextInput
                    value={line.freeQuantity}
                    onChangeText={(v) => updateLine(line.productId, 'freeQuantity', v)}
                    keyboardType="decimal-pad"
                    style={styles.miniInput}
                  />
                </View>
                <View style={styles.miniCol}>
                  <Text style={styles.miniLabel}>
                    {t('inventoryErp.discountPercentShort')}
                  </Text>
                  <TextInput
                    value={line.discountPercent}
                    onChangeText={(v) => updateLine(line.productId, 'discountPercent', v)}
                    keyboardType="number-pad"
                    style={styles.miniInput}
                  />
                </View>
              </View>

              <View style={styles.miniGrid}>
                <View style={styles.miniCol}>
                  <Text style={styles.miniLabel}>{t('inventory.costLabel')}</Text>
                  <TextInput
                    value={line.costPrice}
                    onChangeText={(v) => updateLine(line.productId, 'costPrice', v)}
                    keyboardType="decimal-pad"
                    style={styles.miniInput}
                  />
                </View>
                <View style={styles.miniCol}>
                  <Text style={styles.miniLabel}>MRP</Text>
                  <TextInput
                    value={line.mrp}
                    onChangeText={(v) => updateLine(line.productId, 'mrp', v)}
                    keyboardType="decimal-pad"
                    style={styles.miniInput}
                  />
                </View>
                <View style={styles.miniCol}>
                  <Text style={styles.miniLabel}>{t('inventoryErp.batchExpiry')}</Text>
                  <TextInput
                    value={line.expiryDate}
                    onChangeText={(v) => updateLine(line.productId, 'expiryDate', v)}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor={COLORS.textMuted}
                    style={styles.miniInput}
                  />
                </View>
              </View>
            </View>
          );
        })}

        <View style={styles.btnRow}>
          <AppButton
            title={t('inventoryErp.addLineBtn')}
            variant="outline"
            icon="add-circle-outline"
            onPress={() => setPickerVisible(true)}
            style={styles.addBtn}
          />
          <AppButton
            title={t('inventoryErp.saveGrnBtn')}
            icon="checkmark-circle-outline"
            loading={saving}
            onPress={handleSaveGrn}
            style={styles.saveBtn}
          />
        </View>
      </View>

      {/* Recent GRN History */}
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
                  <Text style={styles.historyAmount}>
                    {formatLKR(doc.totalSubTotal)}
                  </Text>
                </View>
                <Text style={styles.historyMeta}>
                  {doc.supplierName} · {doc.itemCount} items · +{doc.totalQuantity} units
                  {doc.totalFreeQuantity > 0 ? ` (${doc.totalFreeQuantity} free)` : ''}
                </Text>
                {expanded ? (
                  <View style={styles.historyLines}>
                    {(doc.lines || []).map((ln) => (
                      <Text key={ln._id} style={styles.historyLineText}>
                        • {ln.productName}: +{ln.quantity} ({ln.stockBefore} →{' '}
                        {ln.stockAfter}) · {formatLKR(ln.subTotal)}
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
  twoCol: {
    flexDirection: 'row',
    gap: 10,
  },
  col: {
    flex: 1,
  },
  reconStrip: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: COLORS.primarySoft,
    borderRadius: 12,
    padding: 11,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    marginBottom: 12,
  },
  reconCol: {
    flex: 1,
  },
  reconLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  reconValue: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.primaryDark,
    marginTop: 2,
  },
  reconOk: {
    color: COLORS.accentDark,
  },
  reconWarn: {
    color: COLORS.warning,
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
    color: COLORS.accentDark,
    marginTop: 2,
  },
  miniGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  miniCol: {
    flex: 1,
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
  btnRow: {
    gap: 8,
    marginTop: 4,
  },
  addBtn: {
    width: '100%',
  },
  saveBtn: {
    width: '100%',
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
  historyAmount: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.text,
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

export default GrnPanel;
