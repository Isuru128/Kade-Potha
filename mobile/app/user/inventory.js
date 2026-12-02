import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { useLanguage } from '../../src/context/LanguageContext';
import { productApi } from '../../src/services/api';
import { formatLKR } from '../../src/utils/barcode';
import ScreenHeader from '../../src/components/common/ScreenHeader';
import BottomNav from '../../src/components/common/BottomNav';
import AppButton from '../../src/components/common/AppButton';
import StatusBanner from '../../src/components/common/StatusBanner';
import ProductFormModal from '../../src/components/inventory/ProductFormModal';
import BarcodeScannerModal from '../../src/components/inventory/BarcodeScannerModal';
import CatalogBrowserModal from '../../src/components/inventory/CatalogBrowserModal';
import { COLORS } from '../../src/theme/colors';

const STOCK_FILTERS = [
  { key: 'all', labelKey: 'inventory.filterAll' },
  { key: 'low_stock', labelKey: 'inventory.filterLow' },
  { key: 'out_of_stock', labelKey: 'inventory.filterOut' },
];

export default function InventoryScreen() {
  const { t } = useLanguage();

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [summary, setSummary] = useState({
    totalProducts: 0,
    totalStockUnits: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
    inventoryValue: 0,
  });

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [stockFilter, setStockFilter] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const [formVisible, setFormVisible] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [prefillBarcode, setPrefillBarcode] = useState('');
  const [prefillCatalogItem, setPrefillCatalogItem] = useState(null);
  const [catalogVisible, setCatalogVisible] = useState(false);
  const [searchScannerOpen, setSearchScannerOpen] = useState(false);

  const [deletingProduct, setDeletingProduct] = useState(null);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [adjustingId, setAdjustingId] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 280);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchInventory = useCallback(
    async ({ silent = false } = {}) => {
      try {
        if (!silent) setLoading(true);
        const params = {};
        if (debouncedSearch) params.search = debouncedSearch;
        if (stockFilter !== 'all') params.filter = stockFilter;
        if (selectedCategory !== 'all') params.category = selectedCategory;

        const res = await productApi.list(params);
        setProducts(res.data?.products || []);
        setCategories(res.data?.categories || []);
        if (res.data?.summary) {
          setSummary(res.data.summary);
        }
      } catch (err) {
        setFeedback({
          type: 'error',
          message: err.message || t('inventory.loadError'),
        });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [debouncedSearch, stockFilter, selectedCategory, t]
  );

  useEffect(() => {
    fetchInventory();
  }, [fetchInventory]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    setFeedback({ type: '', message: '' });
    fetchInventory({ silent: true });
  }, [fetchInventory]);

  const openAddModal = (barcodeValue = '', catalogItem = null) => {
    setEditingProduct(null);
    setPrefillBarcode(barcodeValue);
    setPrefillCatalogItem(catalogItem);
    setFormVisible(true);
  };

  const openEditModal = (product) => {
    setPrefillBarcode('');
    setPrefillCatalogItem(null);
    setEditingProduct(product);
    setFormVisible(true);
  };

  const handleSelectFromCatalog = (catalogItem) => {
    setCatalogVisible(false);
    openAddModal(catalogItem?.barcode || '', catalogItem);
  };

  const handleSaveProduct = async (payload, productId) => {
    if (productId) {
      await productApi.update(productId, payload);
      setFeedback({ type: 'success', message: t('inventory.updatedMsg') });
    } else {
      await productApi.create(payload);
      setFeedback({ type: 'success', message: t('inventory.createdMsg') });
    }
    await fetchInventory({ silent: true });
  };

  const handleAdjustStock = async (product, delta) => {
    if (product.stock + delta < 0) return;

    try {
      setAdjustingId(product._id);
      const res = await productApi.adjustStock(product._id, { adjustment: delta });
      const updated = res.data?.product;
      if (updated) {
        setProducts((prev) =>
          prev.map((item) => (item._id === updated._id ? updated : item))
        );
      }
      fetchInventory({ silent: true });
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setAdjustingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingProduct) return;
    try {
      setDeletingBusy(true);
      await productApi.remove(deletingProduct._id);
      setDeletingProduct(null);
      setFeedback({ type: 'info', message: t('inventory.deletedMsg') });
      await fetchInventory({ silent: true });
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setDeletingBusy(false);
    }
  };

  const getStockBadge = (item) => {
    if (item.stock <= 0) {
      return {
        label: t('inventory.outOfStockBadge'),
        bg: COLORS.errorSoft,
        color: COLORS.error,
      };
    }
    if (item.stock <= (item.lowStockThreshold ?? 5)) {
      return {
        label: t('inventory.lowStockBadge'),
        bg: COLORS.warningSoft,
        color: COLORS.warning,
      };
    }
    return {
      label: t('inventory.inStockBadge'),
      bg: COLORS.accentSoft,
      color: COLORS.accentDark,
    };
  };

  const isFiltering =
    Boolean(debouncedSearch) || stockFilter !== 'all' || selectedCategory !== 'all';

  const renderProduct = ({ item }) => {
    const stockBadge = getStockBadge(item);
    const unitProfit =
      item.costPrice > 0 ? Number(item.sellingPrice) - Number(item.costPrice) : null;
    const isAdjusting = adjustingId === item._id;

    return (
      <View style={styles.productCard}>
        <View style={styles.productTopRow}>
          <View style={styles.productTitleCol}>
            <Text style={styles.productName} numberOfLines={1}>
              {item.name}
            </Text>
            <View style={styles.metaRow}>
              <View style={styles.categoryPill}>
                <Text style={styles.categoryPillText}>{item.category || 'General'}</Text>
              </View>
              <Text style={styles.barcodeText} numberOfLines={1}>
                {item.barcode ? `# ${item.barcode}` : t('inventory.noBarcode')}
              </Text>
            </View>
          </View>

          <View style={[styles.stockBadge, { backgroundColor: stockBadge.bg }]}>
            <Text style={[styles.stockBadgeText, { color: stockBadge.color }]}>
              {stockBadge.label}
            </Text>
          </View>
        </View>

        <View style={styles.productBottomRow}>
          <View style={styles.priceCol}>
            <Text style={styles.sellingPrice}>
              {formatLKR(item.sellingPrice)}
              <Text style={styles.unitSuffix}> / {item.unit || 'pcs'}</Text>
            </Text>
            {unitProfit !== null ? (
              <Text style={styles.costSubtext}>
                {t('inventory.costLabel')}: {formatLKR(item.costPrice)} ·{' '}
                {t('inventory.profitLabel')}: {formatLKR(unitProfit)}
              </Text>
            ) : null}
          </View>

          <View style={styles.actionsCol}>
            <View style={styles.stepper}>
              <TouchableOpacity
                style={[styles.stepBtn, item.stock <= 0 && styles.stepBtnDisabled]}
                disabled={isAdjusting || item.stock <= 0}
                onPress={() => handleAdjustStock(item, -1)}
              >
                <Ionicons name="remove" size={14} color={COLORS.primary} />
              </TouchableOpacity>
              <Text style={styles.stockCount}>{item.stock}</Text>
              <TouchableOpacity
                style={styles.stepBtn}
                disabled={isAdjusting}
                onPress={() => handleAdjustStock(item, 1)}
              >
                <Ionicons name="add" size={14} color={COLORS.primary} />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.iconActionBtn}
              onPress={() => openEditModal(item)}
              hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
            >
              <Ionicons name="create-outline" size={18} color={COLORS.primary} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.iconActionBtn, styles.deleteActionBtn]}
              onPress={() => setDeletingProduct(item)}
              hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
            >
              <Ionicons name="trash-outline" size={17} color={COLORS.error} />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        title={t('dashboard.modules.inventoryTitle')}
        subtitle={t('dashboard.modules.inventorySubtitle')}
        rightElement={
          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.headerCatalogBtn}
              onPress={() => setCatalogVisible(true)}
              activeOpacity={0.85}
            >
              <Ionicons name="library-outline" size={16} color={COLORS.primary} />
              <Text style={styles.headerCatalogText}>
                {t('inventory.catalogBtn')}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.headerAddBtn}
              onPress={() => openAddModal('')}
              activeOpacity={0.85}
            >
              <Ionicons name="add" size={18} color={COLORS.white} />
              <Text style={styles.headerAddText}>{t('inventory.addProductBtn')}</Text>
            </TouchableOpacity>
          </View>
        }
      />

      <FlatList
        data={products}
        keyExtractor={(item) => item._id}
        renderItem={renderProduct}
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
            {/* Summary KPI Strip */}
            <View style={styles.kpiRow}>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>{t('inventory.totalProducts')}</Text>
                <Text style={styles.kpiValue}>{summary.totalProducts}</Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>{t('inventory.lowStock')}</Text>
                <Text
                  style={[
                    styles.kpiValue,
                    summary.lowStockCount + summary.outOfStockCount > 0 && {
                      color: COLORS.warning,
                    },
                  ]}
                >
                  {summary.lowStockCount + summary.outOfStockCount}
                </Text>
              </View>
              <View style={[styles.kpiCard, styles.kpiValueCard]}>
                <Text style={styles.kpiLabel}>{t('inventory.stockValue')}</Text>
                <Text
                  style={[styles.kpiValue, styles.kpiAmount]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {formatLKR(summary.inventoryValue)}
                </Text>
              </View>
            </View>

            <StatusBanner type={feedback.type} message={feedback.message} />

            {/* Search + Scan to Search */}
            <View style={styles.searchRow}>
              <View style={styles.searchInputWrap}>
                <Ionicons name="search-outline" size={18} color={COLORS.textMuted} />
                <TextInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder={t('inventory.searchPlaceholder')}
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.searchInput}
                />
                {search ? (
                  <TouchableOpacity onPress={() => setSearch('')}>
                    <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
                  </TouchableOpacity>
                ) : null}
              </View>
              <TouchableOpacity
                style={styles.scanSearchBtn}
                onPress={() => setSearchScannerOpen(true)}
                activeOpacity={0.8}
              >
                <Ionicons name="barcode-outline" size={20} color={COLORS.primary} />
              </TouchableOpacity>
            </View>

            {/* Stock Filter Chips */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
            >
              {STOCK_FILTERS.map((f) => {
                const active = stockFilter === f.key;
                return (
                  <TouchableOpacity
                    key={f.key}
                    style={[styles.filterChip, active && styles.filterChipActive]}
                    onPress={() => setStockFilter(f.key)}
                    activeOpacity={0.75}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        active && styles.filterChipTextActive,
                      ]}
                    >
                      {t(f.labelKey)}
                    </Text>
                  </TouchableOpacity>
                );
              })}

              {categories.length > 0
                ? categories.map((cat) => {
                    const active = selectedCategory === cat;
                    return (
                      <TouchableOpacity
                        key={`cat-${cat}`}
                        style={[
                          styles.filterChip,
                          active && styles.categoryChipActive,
                        ]}
                        onPress={() =>
                          setSelectedCategory((prev) => (prev === cat ? 'all' : cat))
                        }
                        activeOpacity={0.75}
                      >
                        <Text
                          style={[
                            styles.filterChipText,
                            active && styles.categoryChipTextActive,
                          ]}
                        >
                          {cat}
                        </Text>
                      </TouchableOpacity>
                    );
                  })
                : null}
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
                <Ionicons name="cube-outline" size={34} color={COLORS.primary} />
              </View>
              <Text style={styles.emptyTitle}>
                {isFiltering ? t('inventory.emptyFilterTitle') : t('inventory.emptyTitle')}
              </Text>
              <Text style={styles.emptySubtitle}>
                {isFiltering
                  ? t('inventory.emptyFilterSubtitle')
                  : t('inventory.emptySubtitle')}
              </Text>
              <AppButton
                title={t('inventory.addModalTitle')}
                onPress={() => openAddModal(debouncedSearch)}
                icon="add-circle-outline"
                style={styles.emptyAddBtn}
              />
            </View>
          )
        }
      />

      <ProductFormModal
        visible={formVisible}
        product={editingProduct}
        initialBarcode={prefillBarcode}
        initialCatalogItem={prefillCatalogItem}
        onSave={handleSaveProduct}
        onClose={() => {
          setFormVisible(false);
          setPrefillCatalogItem(null);
        }}
      />

      <CatalogBrowserModal
        visible={catalogVisible}
        onSelect={handleSelectFromCatalog}
        onClose={() => setCatalogVisible(false)}
      />

      <BarcodeScannerModal
        visible={searchScannerOpen}
        onClose={() => setSearchScannerOpen(false)}
        onScanned={(code) => {
          setSearch(code);
          setSearchScannerOpen(false);
        }}
      />

      {/* Delete Confirmation Modal */}
      <Modal
        visible={Boolean(deletingProduct)}
        transparent
        animationType="fade"
        onRequestClose={() => setDeletingProduct(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.confirmCard}>
            <View style={styles.confirmIconWrap}>
              <Ionicons name="trash-outline" size={26} color={COLORS.error} />
            </View>
            <Text style={styles.confirmTitle}>{t('inventory.deleteTitle')}</Text>
            <Text style={styles.confirmMessage}>
              {t('inventory.deleteConfirmMsg', { name: deletingProduct?.name || '' })}
            </Text>
            <View style={styles.confirmButtons}>
              <AppButton
                title={t('inventory.cancelBtn')}
                onPress={() => setDeletingProduct(null)}
                variant="outline"
                disabled={deletingBusy}
                style={styles.confirmHalfBtn}
              />
              <AppButton
                title={t('inventory.deleteBtn')}
                onPress={handleConfirmDelete}
                variant="danger"
                loading={deletingBusy}
                style={styles.confirmHalfBtn}
              />
            </View>
          </View>
        </View>
      </Modal>

      <BottomNav activeTab="inventory" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerCatalogBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 11,
  },
  headerCatalogText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.primary,
  },
  headerAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 11,
  },
  headerAddText: {
    fontSize: 13,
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
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  kpiValueCard: {
    flex: 1.45,
    borderColor: COLORS.accentBorder,
    backgroundColor: COLORS.accentSoft,
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  kpiValue: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.primaryDark,
    marginTop: 4,
  },
  kpiAmount: {
    fontSize: 15.5,
    color: COLORS.accentDark,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  searchInputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 46,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: COLORS.text,
  },
  scanSearchBtn: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1.5,
    borderColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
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
  categoryChipActive: {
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
  categoryChipTextActive: {
    color: COLORS.accentDark,
  },
  productCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  productTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 10,
  },
  productTitleCol: {
    flex: 1,
  },
  productName: {
    fontSize: 15.5,
    fontWeight: '700',
    color: COLORS.text,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 5,
  },
  categoryPill: {
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  categoryPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primary,
  },
  barcodeText: {
    fontSize: 11.5,
    color: COLORS.textMuted,
    flexShrink: 1,
  },
  stockBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  stockBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  productBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    gap: 8,
  },
  priceCol: {
    flex: 1,
  },
  sellingPrice: {
    fontSize: 15.5,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  unitSuffix: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  costSubtext: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  actionsCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.background,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 4,
    paddingVertical: 3,
  },
  stepBtn: {
    width: 24,
    height: 24,
    borderRadius: 7,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnDisabled: {
    opacity: 0.4,
  },
  stockCount: {
    minWidth: 22,
    textAlign: 'center',
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.text,
  },
  iconActionBtn: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteActionBtn: {
    backgroundColor: COLORS.errorSoft,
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
  emptyAddBtn: {
    minWidth: 180,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 30, 69, 0.58)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 22,
  },
  confirmCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    padding: 22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  confirmIconWrap: {
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: COLORS.errorSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  confirmTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.text,
  },
  confirmMessage: {
    fontSize: 13.5,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 18,
    lineHeight: 20,
  },
  confirmButtons: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  confirmHalfBtn: {
    flex: 1,
  },
});
