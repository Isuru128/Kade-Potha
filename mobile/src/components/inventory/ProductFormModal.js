import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useLanguage } from '../../context/LanguageContext';
import { catalogApi } from '../../services/api';
import { formatLKR } from '../../utils/barcode';
import AppInput from '../common/AppInput';
import AppButton from '../common/AppButton';
import StatusBanner from '../common/StatusBanner';
import BarcodeScannerModal from './BarcodeScannerModal';
import { COLORS } from '../../theme/colors';

const DEFAULT_CATEGORIES = [
  'General',
  'Grocery',
  'Beverages',
  'Snacks',
  'Dairy',
  'Household',
  'Personal Care',
  'Stationery',
];

const DEFAULT_UNITS = ['pcs', 'kg', 'g', 'L', 'ml', 'pack', 'bottle', 'box'];

const ProductFormModal = ({
  visible,
  product,
  initialBarcode = '',
  initialCatalogItem = null,
  onSave,
  onClose,
}) => {
  const { t } = useLanguage();
  const isEditing = Boolean(product?._id);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [barcode, setBarcode] = useState('');
  const [category, setCategory] = useState('General');
  const [unit, setUnit] = useState('pcs');
  const [packSize, setPackSize] = useState('1');
  const [sellingPrice, setSellingPrice] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [stock, setStock] = useState('');
  const [lowStockThreshold, setLowStockThreshold] = useState('5');
  const [expiryDate, setExpiryDate] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [catalogBanner, setCatalogBanner] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);

  const [suggestions, setSuggestions] = useState([]);
  const [suppressSuggest, setSuppressSuggest] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setError('');
    setCatalogBanner('');
    setSuggestions([]);
    if (product) {
      setSuppressSuggest(true);
      setCode(product.code || '');
      setName(product.name || '');
      setBrand(product.brand || '');
      setBarcode(product.barcode || '');
      setCategory(product.category || 'General');
      setUnit(product.unit || 'pcs');
      setPackSize(product.packSize ? String(product.packSize) : '1');
      setSellingPrice(
        product.sellingPrice !== undefined ? String(product.sellingPrice) : ''
      );
      setCostPrice(
        product.costPrice !== undefined && product.costPrice > 0
          ? String(product.costPrice)
          : ''
      );
      setStock(product.stock !== undefined ? String(product.stock) : '0');
      setLowStockThreshold(
        product.lowStockThreshold !== undefined
          ? String(product.lowStockThreshold)
          : '5'
      );
      setExpiryDate(
        product.expiryDate
          ? new Date(product.expiryDate).toISOString().slice(0, 10)
          : ''
      );
    } else if (initialCatalogItem) {
      setSuppressSuggest(true);
      setCode(initialCatalogItem.id || initialCatalogItem.itemCode || '');
      setName(initialCatalogItem.name || '');
      setBrand('');
      setBarcode(initialCatalogItem.barcode || initialBarcode || '');
      setCategory(initialCatalogItem.category || 'General');
      setUnit(initialCatalogItem.unit || 'pcs');
      setPackSize('1');
      setSellingPrice('');
      setCostPrice('');
      setStock('0');
      setLowStockThreshold('5');
      setExpiryDate('');
      setCatalogBanner(
        t('inventory.catalogMatchedBanner', { name: initialCatalogItem.name || '' })
      );
    } else {
      setSuppressSuggest(false);
      setCode('');
      setName('');
      setBrand('');
      setBarcode(initialBarcode || '');
      setCategory('General');
      setUnit('pcs');
      setPackSize('1');
      setSellingPrice('');
      setCostPrice('');
      setStock('0');
      setLowStockThreshold('5');
      setExpiryDate('');
    }
  }, [visible, product, initialBarcode, initialCatalogItem, t]);

  // Live autocomplete from the shared 7,874-item Sri Lankan catalog
  useEffect(() => {
    if (!visible || isEditing || suppressSuggest) {
      setSuggestions([]);
      return undefined;
    }

    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      return undefined;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await catalogApi.search({ search: trimmed, limit: 6 });
        if (!cancelled) {
          setSuggestions(res?.data?.items || []);
        }
      } catch {
        if (!cancelled) setSuggestions([]);
      }
    }, 240);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [name, visible, isEditing, suppressSuggest]);

  const applyCatalogItem = (item) => {
    setSuppressSuggest(true);
    setSuggestions([]);
    setName(item.name || '');
    if (item.category) setCategory(item.category);
    if (item.unit) setUnit(item.unit);
    if (item.barcode && !barcode.trim()) {
      setBarcode(item.barcode);
    }
    setCatalogBanner(t('inventory.catalogMatchedBanner', { name: item.name }));
  };

  const handleBarcodeScanned = async (scannedCode) => {
    setBarcode(scannedCode);
    setScannerOpen(false);

    if (name.trim()) return;
    try {
      const res = await catalogApi.getByBarcode(scannedCode);
      const match = res?.data?.item;
      if (match) {
        applyCatalogItem(match);
      }
    } catch {
      // Ignore lookup failures — user can still enter product name manually
    }
  };

  const parsedSelling = Number.parseFloat(sellingPrice);
  const parsedCost = Number.parseFloat(costPrice) || 0;
  const parsedPackSize = Math.max(1, Number.parseInt(packSize, 10) || 1);
  const effectiveUnitCost = parsedCost / parsedPackSize;
  const hasProfitPreview =
    Number.isFinite(parsedSelling) && parsedSelling > 0 && parsedCost > 0;
  const unitProfit = hasProfitPreview ? parsedSelling - effectiveUnitCost : 0;

  const handleSubmit = async () => {
    setError('');
    const trimmedName = name.trim();

    if (!trimmedName) {
      setError(t('inventory.errNameRequired'));
      return;
    }

    if (!Number.isFinite(parsedSelling) || parsedSelling < 0) {
      setError(t('inventory.errPriceRequired'));
      return;
    }

    const payload = {
      code: code.trim().toUpperCase(),
      name: trimmedName,
      brand: brand.trim(),
      barcode: barcode.trim(),
      category: category.trim() || 'General',
      unit: unit.trim() || 'pcs',
      packSize: parsedPackSize,
      sellingPrice: parsedSelling,
      costPrice: Math.max(0, parsedCost),
      stock: Math.max(0, Number.parseFloat(stock) || 0),
      lowStockThreshold: Math.max(0, Number.parseFloat(lowStockThreshold) || 0),
      expiryDate: expiryDate.trim() || null,
    };

    try {
      setSaving(true);
      await onSave(payload, product?._id);
      onClose?.();
    } catch (err) {
      setError(err.message || 'Could not save the product. Please check the details and try again.');
    } finally {
      setSaving(false);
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
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.backdrop}
      >
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>
              {isEditing ? t('inventory.editModalTitle') : t('inventory.addModalTitle')}
            </Text>
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={onClose}
              disabled={saving}
            >
              <Ionicons name="close" size={20} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scrollContent}
          >
            <StatusBanner type="error" message={error} />
            <StatusBanner type="success" message={catalogBanner} />

            <AppInput
              label={t('inventory.nameLabel')}
              value={name}
              onChangeText={(text) => {
                setSuppressSuggest(false);
                setCatalogBanner('');
                setName(text);
              }}
              placeholder={t('inventory.namePlaceholder')}
              icon="pricetag-outline"
              autoCapitalize="words"
            />

            {suggestions.length > 0 ? (
              <View style={styles.suggestionsCard}>
                <View style={styles.suggestionsHeader}>
                  <Ionicons name="sparkles-outline" size={13} color={COLORS.primary} />
                  <Text style={styles.suggestionsTitle}>
                    {t('inventory.catalogSuggestionsTitle')}
                  </Text>
                </View>
                {suggestions.map((item, idx) => (
                  <TouchableOpacity
                    key={String(item._id)}
                    style={[
                      styles.suggestionRow,
                      idx < suggestions.length - 1 && styles.suggestionDivider,
                    ]}
                    onPress={() => applyCatalogItem(item)}
                    activeOpacity={0.75}
                  >
                    <View style={styles.suggestionInfo}>
                      <Text style={styles.suggestionName} numberOfLines={1}>
                        {item.name}
                      </Text>
                      <Text style={styles.suggestionMeta}>
                        {item.category} · {item.unit}
                        {item.barcode ? ` · #${item.barcode}` : ''}
                      </Text>
                    </View>
                    <Ionicons
                      name="arrow-up-circle-outline"
                      size={18}
                      color={COLORS.accent}
                    />
                  </TouchableOpacity>
                ))}
              </View>
            ) : null}

            <View style={styles.barcodeRow}>
              <View style={styles.barcodeInputCol}>
                <AppInput
                  label={t('inventory.barcodeLabel')}
                  value={barcode}
                  onChangeText={setBarcode}
                  placeholder={t('inventory.barcodePlaceholder')}
                  icon="barcode-outline"
                />
              </View>
              <TouchableOpacity
                style={styles.scanButton}
                onPress={() => setScannerOpen(true)}
                activeOpacity={0.8}
              >
                <Ionicons name="scan-outline" size={20} color={COLORS.white} />
                <Text style={styles.scanButtonText}>{t('inventory.scanBtn')}</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.chipSectionLabel}>{t('inventory.categoryLabel')}</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              {DEFAULT_CATEGORIES.map((cat) => {
                const active = category === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => setCategory(cat)}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {cat}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <Text style={styles.chipSectionLabel}>{t('inventory.unitLabel')}</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              {DEFAULT_UNITS.map((u) => {
                const active = unit === u;
                return (
                  <TouchableOpacity
                    key={u}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => setUnit(u)}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {u}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <View style={styles.twoColRow}>
              <View style={styles.halfCol}>
                <AppInput
                  label={t('inventoryErp.itemCodeLabel')}
                  value={code}
                  onChangeText={setCode}
                  placeholder={t('inventoryErp.itemCodePlaceholder')}
                  icon="code-outline"
                  autoCapitalize="characters"
                />
              </View>
              <View style={styles.halfCol}>
                <AppInput
                  label={t('inventoryErp.brandLabel')}
                  value={brand}
                  onChangeText={setBrand}
                  placeholder={t('inventoryErp.brandPlaceholder')}
                  icon="ribbon-outline"
                  autoCapitalize="words"
                />
              </View>
            </View>

            <View style={styles.twoColRow}>
              <View style={styles.halfCol}>
                <AppInput
                  label={t('inventoryErp.packSizeLabel')}
                  value={packSize}
                  onChangeText={setPackSize}
                  placeholder="1"
                  icon="cube-outline"
                  keyboardType="number-pad"
                />
              </View>
              <View style={styles.halfCol}>
                <AppInput
                  label={t('inventoryErp.expiryDateLabel')}
                  value={expiryDate}
                  onChangeText={setExpiryDate}
                  placeholder="2027-12-31"
                  icon="calendar-outline"
                />
              </View>
            </View>

            <View style={styles.twoColRow}>
              <View style={styles.halfCol}>
                <AppInput
                  label={t('inventory.sellingPriceLabel')}
                  value={sellingPrice}
                  onChangeText={setSellingPrice}
                  placeholder="0.00"
                  icon="cash-outline"
                  keyboardType="decimal-pad"
                />
              </View>
              <View style={styles.halfCol}>
                <AppInput
                  label={t('inventory.costPriceLabel')}
                  value={costPrice}
                  onChangeText={setCostPrice}
                  placeholder="0.00"
                  icon="wallet-outline"
                  keyboardType="decimal-pad"
                />
              </View>
            </View>

            {hasProfitPreview ? (
              <View
                style={[
                  styles.profitPill,
                  unitProfit < 0 && styles.profitPillNegative,
                ]}
              >
                <Ionicons
                  name={unitProfit >= 0 ? 'trending-up-outline' : 'trending-down-outline'}
                  size={15}
                  color={unitProfit >= 0 ? COLORS.accentDark : COLORS.error}
                />
                <Text
                  style={[
                    styles.profitPillText,
                    unitProfit < 0 && styles.profitPillTextNegative,
                  ]}
                >
                  {t('inventory.profitLabel')}: {formatLKR(unitProfit)} / {unit}
                </Text>
              </View>
            ) : null}

            <View style={styles.twoColRow}>
              <View style={styles.halfCol}>
                <AppInput
                  label={t('inventory.stockLabel')}
                  value={stock}
                  onChangeText={setStock}
                  placeholder="0"
                  icon="layers-outline"
                  keyboardType="decimal-pad"
                />
              </View>
              <View style={styles.halfCol}>
                <AppInput
                  label={t('inventory.lowStockThresholdLabel')}
                  value={lowStockThreshold}
                  onChangeText={setLowStockThreshold}
                  placeholder="5"
                  icon="notifications-outline"
                  keyboardType="number-pad"
                />
              </View>
            </View>

            <View style={styles.footerButtons}>
              <AppButton
                title={t('inventory.cancelBtn')}
                onPress={onClose}
                variant="outline"
                disabled={saving}
                style={styles.halfBtn}
              />
              <AppButton
                title={
                  isEditing
                    ? t('inventory.updateProductBtn')
                    : t('inventory.saveProductBtn')
                }
                onPress={handleSubmit}
                loading={saving}
                icon="checkmark-circle-outline"
                style={styles.halfBtn}
              />
            </View>
          </ScrollView>
        </View>

        <BarcodeScannerModal
          visible={scannerOpen}
          onClose={() => setScannerOpen(false)}
          onScanned={handleBarcodeScanned}
        />
      </KeyboardAvoidingView>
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
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.text,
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
    padding: 20,
    paddingBottom: 32,
  },
  suggestionsCard: {
    backgroundColor: COLORS.background,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    marginTop: -6,
    marginBottom: 14,
    overflow: 'hidden',
  },
  suggestionsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    backgroundColor: COLORS.primarySoft,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  suggestionsTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.primaryDark,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  suggestionDivider: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  suggestionInfo: {
    flex: 1,
  },
  suggestionName: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.text,
  },
  suggestionMeta: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  barcodeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  barcodeInputCol: {
    flex: 1,
  },
  scanButton: {
    marginTop: 22,
    height: 50,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  scanButtonText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.white,
  },
  chipSectionLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 8,
  },
  chipRow: {
    gap: 8,
    paddingBottom: 14,
  },
  chip: {
    paddingHorizontal: 13,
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
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  chipTextActive: {
    color: COLORS.white,
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 12,
  },
  halfCol: {
    flex: 1,
  },
  profitPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 14,
  },
  profitPillNegative: {
    backgroundColor: COLORS.errorSoft,
    borderColor: '#FECACA',
  },
  profitPillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.accentDark,
  },
  profitPillTextNegative: {
    color: COLORS.error,
  },
  footerButtons: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  halfBtn: {
    flex: 1,
  },
});

export default ProductFormModal;
