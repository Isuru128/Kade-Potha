import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useLanguage } from '../../context/LanguageContext';
import { formatLKR } from '../../utils/barcode';
import BarcodeScannerModal from './BarcodeScannerModal';
import { COLORS } from '../../theme/colors';

const ProductPickerModal = ({ visible, products = [], onSelect, onClose }) => {
  const { t } = useLanguage();
  const [search, setSearch] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => {
      const name = String(p.name || '').toLowerCase();
      const code = String(p.code || '').toLowerCase();
      const barcode = String(p.barcode || '').toLowerCase();
      const brand = String(p.brand || '').toLowerCase();
      return (
        name.includes(q) ||
        code.includes(q) ||
        barcode.includes(q) ||
        brand.includes(q)
      );
    });
  }, [products, search]);

  const handleSelect = (item) => {
    setSearch('');
    onSelect?.(item);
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
            <Text style={styles.title}>{t('inventoryErp.selectProductPlaceholder')}</Text>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <Ionicons name="close" size={20} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          <View style={styles.searchRow}>
            <View style={styles.searchWrap}>
              <Ionicons name="search-outline" size={18} color={COLORS.textMuted} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder={t('inventoryErp.pickerSearchPlaceholder')}
                placeholderTextColor={COLORS.textMuted}
                style={styles.searchInput}
                autoCorrect={false}
              />
              {search ? (
                <TouchableOpacity onPress={() => setSearch('')}>
                  <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
                </TouchableOpacity>
              ) : null}
            </View>
            <TouchableOpacity
              style={styles.scanBtn}
              onPress={() => setScannerOpen(true)}
              activeOpacity={0.8}
            >
              <Ionicons name="barcode-outline" size={20} color={COLORS.primary} />
            </TouchableOpacity>
          </View>

          <FlatList
            data={filtered}
            keyExtractor={(item) => item._id}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <Text style={styles.emptyText}>{t('inventory.emptyFilterTitle')}</Text>
            }
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.row}
                onPress={() => handleSelect(item)}
                activeOpacity={0.8}
              >
                <View style={styles.rowLeft}>
                  <Text style={styles.itemName} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={styles.itemMeta} numberOfLines={1}>
                    {item.code ? `${item.code} · ` : ''}
                    {item.barcode ? `#${item.barcode} · ` : ''}
                    {item.category || 'General'}
                    {item.packSize > 1 ? ` · Pack ${item.packSize}` : ''}
                  </Text>
                </View>
                <View style={styles.rowRight}>
                  <Text style={styles.priceText}>{formatLKR(item.sellingPrice)}</Text>
                  <Text
                    style={[
                      styles.stockText,
                      item.stock <= 0 && styles.stockOutText,
                    ]}
                  >
                    {item.stock} {item.unit || 'pcs'}
                  </Text>
                </View>
              </TouchableOpacity>
            )}
          />
        </View>

        <BarcodeScannerModal
          visible={scannerOpen}
          onClose={() => setScannerOpen(false)}
          onScanned={(code) => {
            setScannerOpen(false);
            const exact = products.find(
              (p) =>
                p.barcode === code ||
                (p.code && p.code.toLowerCase() === code.toLowerCase())
            );
            if (exact) {
              handleSelect(exact);
            } else {
              setSearch(code);
            }
          }}
        />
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
    height: '80%',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.text,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  searchWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.background,
    borderRadius: 12,
    borderWidth: 1.2,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: COLORS.text,
    paddingVertical: 0,
  },
  scanBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    padding: 16,
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: COLORS.background,
    borderRadius: 13,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  rowLeft: {
    flex: 1,
  },
  itemName: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  itemMeta: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  rowRight: {
    alignItems: 'flex-end',
  },
  priceText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  stockText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.accentDark,
    marginTop: 2,
  },
  stockOutText: {
    color: COLORS.error,
  },
  emptyText: {
    textAlign: 'center',
    fontSize: 13.5,
    color: COLORS.textSecondary,
    paddingVertical: 32,
  },
});

export default ProductPickerModal;
