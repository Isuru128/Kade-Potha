import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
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

const PriceChangePanel = ({ products = [], onPriceChanged }) => {
  const { t } = useLanguage();

  const [priceType, setPriceType] = useState('SELL_PRICE');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [newPrice, setNewPrice] = useState('');
  const [pickerVisible, setPickerVisible] = useState(false);

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const [changes, setChanges] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);

  const loadChanges = useCallback(async () => {
    try {
      setLoadingHistory(true);
      const res = await inventoryApi.listPriceChanges({ limit: 40 });
      setChanges(res?.data?.changes || []);
    } catch {
      // Non-fatal
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    loadChanges();
  }, [loadChanges]);

  const currentPrice = selectedProduct
    ? priceType === 'COST_PRICE'
      ? Number(selectedProduct.costPrice) || 0
      : Number(selectedProduct.sellingPrice) || 0
    : 0;

  const handleApply = async () => {
    setFeedback({ type: '', message: '' });
    if (!selectedProduct?._id) {
      setFeedback({
        type: 'error',
        message: t('inventoryErp.selectProductPlaceholder'),
      });
      return;
    }

    const parsed = Number.parseFloat(newPrice);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setFeedback({ type: 'error', message: t('inventory.errPriceRequired') });
      return;
    }

    try {
      setSaving(true);
      const res = await inventoryApi.applyPriceChange({
        productId: selectedProduct._id,
        priceType,
        newPrice: parsed,
      });
      const updated = res?.data?.product;
      if (updated) {
        setSelectedProduct(updated);
      }
      setNewPrice('');
      setFeedback({
        type: 'success',
        message: t('inventoryErp.priceUpdatedMsg', { name: selectedProduct.name }),
      });
      await Promise.all([loadChanges(), onPriceChanged?.()]);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.message || 'Could not update the price. Please try again.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t('inventoryErp.priceChangeTitle')}</Text>
        <StatusBanner type={feedback.type} message={feedback.message} />

        {/* Retail MRP vs Cost Price Toggle */}
        <View style={styles.toggleRow}>
          <TouchableOpacity
            style={[
              styles.toggleBtn,
              priceType === 'SELL_PRICE' && styles.toggleBtnActive,
            ]}
            onPress={() => setPriceType('SELL_PRICE')}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.toggleText,
                priceType === 'SELL_PRICE' && styles.toggleTextActive,
              ]}
            >
              {t('inventoryErp.priceTypeSell')}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.toggleBtn,
              priceType === 'COST_PRICE' && styles.toggleBtnActive,
            ]}
            onPress={() => setPriceType('COST_PRICE')}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.toggleText,
                priceType === 'COST_PRICE' && styles.toggleTextActive,
              ]}
            >
              {t('inventoryErp.priceTypeCost')}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Product Selector */}
        <TouchableOpacity
          style={styles.pickerBtn}
          onPress={() => setPickerVisible(true)}
          activeOpacity={0.8}
        >
          <Ionicons name="pricetag-outline" size={18} color={COLORS.primary} />
          <Text
            style={[
              styles.pickerText,
              !selectedProduct && styles.pickerPlaceholder,
            ]}
            numberOfLines={1}
          >
            {selectedProduct
              ? `${selectedProduct.name}${
                  selectedProduct.code ? ` (${selectedProduct.code})` : ''
                }`
              : t('inventoryErp.selectProductPlaceholder')}
          </Text>
          <Ionicons name="chevron-down" size={16} color={COLORS.textMuted} />
        </TouchableOpacity>

        {selectedProduct ? (
          <View style={styles.currentStrip}>
            <Text style={styles.currentLabel}>
              {t('inventoryErp.currentPriceLabel')}
            </Text>
            <Text style={styles.currentVal}>{formatLKR(currentPrice)}</Text>
          </View>
        ) : null}

        <AppInput
          label={t('inventoryErp.newPriceLabel')}
          value={newPrice}
          onChangeText={setNewPrice}
          placeholder="0.00"
          icon="cash-outline"
          keyboardType="decimal-pad"
        />

        <AppButton
          title={t('inventoryErp.applyPriceBtn')}
          icon="checkmark-circle-outline"
          loading={saving}
          onPress={handleApply}
        />
      </View>

      {/* Price Change Audit History */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t('inventoryErp.priceHistoryTitle')}</Text>
        {loadingHistory ? (
          <ActivityIndicator color={COLORS.primary} style={styles.loader} />
        ) : changes.length === 0 ? (
          <Text style={styles.emptyHistory}>{t('inventoryErp.historyEmpty')}</Text>
        ) : (
          changes.map((c) => {
            const isCost = c.priceType === 'COST_PRICE';
            return (
              <View key={c._id} style={styles.changeRow}>
                <View style={styles.changeLeft}>
                  <Text style={styles.changeName} numberOfLines={1}>
                    {c.productName}
                  </Text>
                  <Text style={styles.changeMeta}>
                    {isCost
                      ? t('inventoryErp.priceTypeCost')
                      : t('inventoryErp.priceTypeSell')}{' '}
                    · {new Date(c.createdAt).toLocaleDateString()}
                  </Text>
                </View>
                <View style={styles.changeRight}>
                  <Text style={styles.oldPrice}>{formatLKR(c.oldPrice)}</Text>
                  <Text style={styles.newPrice}>→ {formatLKR(c.newPrice)}</Text>
                </View>
              </View>
            );
          })
        )}
      </View>

      <ProductPickerModal
        visible={pickerVisible}
        products={products}
        onSelect={(prod) => {
          setSelectedProduct(prod);
          setPickerVisible(false);
        }}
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
    marginBottom: 12,
  },
  toggleRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 12,
    padding: 4,
    gap: 4,
    marginBottom: 12,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 9,
    alignItems: 'center',
  },
  toggleBtnActive: {
    backgroundColor: COLORS.primary,
  },
  toggleText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  toggleTextActive: {
    color: COLORS.white,
  },
  pickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.background,
    borderWidth: 1.5,
    borderColor: COLORS.borderStrong,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 48,
    marginBottom: 12,
  },
  pickerText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  pickerPlaceholder: {
    fontWeight: '500',
    color: COLORS.textMuted,
  },
  currentStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.primarySoft,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: COLORS.primaryLight,
    marginBottom: 12,
  },
  currentLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  currentVal: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  loader: {
    paddingVertical: 16,
  },
  emptyHistory: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    paddingVertical: 16,
  },
  changeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  changeLeft: {
    flex: 1,
  },
  changeName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.text,
  },
  changeMeta: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  changeRight: {
    alignItems: 'flex-end',
  },
  oldPrice: {
    fontSize: 11,
    color: COLORS.textMuted,
    textDecorationLine: 'line-through',
  },
  newPrice: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.accentDark,
  },
});

export default PriceChangePanel;
