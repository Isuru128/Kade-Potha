import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Keyboard,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';

import { useAuth } from '../../src/context/AuthContext';
import { useLanguage } from '../../src/context/LanguageContext';
import { usePrinter } from '../../src/context/PrinterContext';
import { billApi, productApi } from '../../src/services/api';
import {
  BARCODE_TYPES,
  formatLKR,
  isValidProductBarcode,
} from '../../src/utils/barcode';
import { playScanBeep, preloadScanBeep } from '../../src/utils/sound';
import AppButton from '../../src/components/common/AppButton';
import BottomNav from '../../src/components/common/BottomNav';
import GoogleDriveBackupModal from '../../src/components/common/GoogleDriveBackupModal';
import StatusBanner from '../../src/components/common/StatusBanner';
import QuantityKeypadModal from '../../src/components/pos/QuantityKeypadModal';
import CashKeypadModal from '../../src/components/pos/CashKeypadModal';
import { COLORS } from '../../src/theme/colors';

const SCAN_TOAST_MS = 2600;
const UNFOUND_DEBOUNCE_MS = 1200;

const PAYMENT_OPTIONS = [
  { key: 'cash', labelKey: 'sales.payCash' },
  { key: 'card', labelKey: 'sales.payCard' },
  { key: 'transfer', labelKey: 'sales.payTransfer' },
  { key: 'credit', labelKey: 'sales.payCredit' },
];

export default function UserDashboardScreen() {
  const router = useRouter();
  const { user, refreshProfile, shouldPromptDriveBackup } = useAuth();
  const { t } = useLanguage();
  const {
    connectedPrinter,
    isConnected: printerConnected,
    pairedDevices,
    scanning: printerScanning,
    connecting: printerBusy,
    printing: printerPrinting,
    nativeBluetoothSupported,
    refreshDevices,
    connectPrinter,
    connectRawBtBridge,
    disconnectPrinter,
    printReceipt,
    printTest,
  } = usePrinter();

  const [permission, requestPermission] = useCameraPermissions();
  const [scannerActive, setScannerActive] = useState(true);
  const [facing, setFacing] = useState('back');
  const [torchOn, setTorchOn] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [manualCode, setManualCode] = useState('');
  const [scanBanner, setScanBanner] = useState('');
  const [pendingQtyItem, setPendingQtyItem] = useState(null);
  const [cart, setCart] = useState([]);

  const [editingItem, setEditingItem] = useState(null);
  const [editName, setEditName] = useState('');
  const [editPrice, setEditPrice] = useState('');

  const [checkoutVisible, setCheckoutVisible] = useState(false);
  const [activeKeypad, setActiveKeypad] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [discountInput, setDiscountInput] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [cashReceived, setCashReceived] = useState('');
  const [checkoutSaving, setCheckoutSaving] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [checkoutNotice, setCheckoutNotice] = useState({ type: 'success', message: '' });

  const [refreshing, setRefreshing] = useState(false);
  const [printerModalVisible, setPrinterModalVisible] = useState(false);
  const [printerNotice, setPrinterNotice] = useState({ type: '', message: '' });

  const lastUnfoundScanRef = useRef({ code: '', at: 0 });
  const lookingUpScanRef = useRef(false);
  const scanTimerRef = useRef(null);

  useEffect(() => {
    preloadScanBeep();
    return () => {
      if (scanTimerRef.current) clearTimeout(scanTimerRef.current);
    };
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.allSettled([refreshProfile()]);
    setRefreshing(false);
  }, [refreshProfile]);

  const showScanFeedback = useCallback((message) => {
    setScanBanner(message);
    if (scanTimerRef.current) clearTimeout(scanTimerRef.current);
    scanTimerRef.current = setTimeout(() => {
      setScanBanner('');
    }, SCAN_TOAST_MS);
  }, []);

  const addBarcodeToCart = useCallback(
    async (rawCode) => {
      const code = String(rawCode || '').trim();
      if (!code || lookingUpScanRef.current) return;

      lookingUpScanRef.current = true;
      setCheckoutNotice({ type: 'success', message: '' });

      try {
        // If already in the current cart, pop up quantity keypad immediately
        const existingInCart = cart.find((item) => item.barcode === code);
        if (existingInCart) {
          Keyboard.dismiss();
          setPendingQtyItem({
            productId: existingInCart.productId,
            barcode: code,
            name: existingInCart.name,
            unitPrice: Number(existingInCart.unitPrice) || 0,
            unit: existingInCart.unit || 'pcs',
          });
          return;
        }

        // Look up real product from MongoDB Inventory
        try {
          const res = await productApi.getByBarcode(code);
          const found = res.data?.product;
          if (found) {
            Keyboard.dismiss();
            setPendingQtyItem({
              productId: found._id,
              barcode: code,
              name: found.name,
              unitPrice: Number(found.sellingPrice) || 0,
              unit: found.unit || 'pcs',
            });
            return;
          }
        } catch {
          // Product not found in inventory — add editable fallback item so billing isn't blocked
        }

        const fallbackName = `Item #${code.slice(-4)}`;
        setCart((prev) => {
          const idx = prev.findIndex((item) => item.barcode === code);
          if (idx !== -1) {
            const updated = [...prev];
            updated[idx] = { ...updated[idx], qty: updated[idx].qty + 1 };
            return updated;
          }
          return [
            {
              barcode: code,
              name: fallbackName,
              unitPrice: 0,
              qty: 1,
            },
            ...prev,
          ];
        });
        lastUnfoundScanRef.current = { code, at: Date.now() };
        showScanFeedback(t('pos.notInInventoryBanner', { code }));
      } finally {
        lookingUpScanRef.current = false;
      }
    },
    [cart, showScanFeedback, t]
  );

  const handleConfirmQuantity = useCallback(
    (qty) => {
      if (!pendingQtyItem || qty <= 0) return;

      const { productId, barcode, name, unitPrice, unit } = pendingQtyItem;

      setCart((prev) => {
        const idx = prev.findIndex((item) => item.barcode === barcode);
        if (idx !== -1) {
          const updated = [...prev];
          updated[idx] = { ...updated[idx], qty: updated[idx].qty + qty };
          return updated;
        }
        return [
          {
            productId,
            barcode,
            name,
            unitPrice,
            unit: unit || 'pcs',
            qty,
          },
          ...prev,
        ];
      });

      showScanFeedback(t('pos.scannedBannerQty', { name, qty }));
      setPendingQtyItem(null);
    },
    [pendingQtyItem, showScanFeedback, t]
  );

  const handleCloseQuantityModal = useCallback(() => {
    setPendingQtyItem(null);
  }, []);

  const handleBarcodeScanned = useCallback(
    ({ type, data }) => {
      if (
        !scannerActive ||
        pendingQtyItem ||
        lookingUpScanRef.current ||
        !isValidProductBarcode(type, data)
      ) {
        return;
      }

      const code = String(data).trim();
      const now = Date.now();
      if (
        lastUnfoundScanRef.current.code === code &&
        now - lastUnfoundScanRef.current.at < UNFOUND_DEBOUNCE_MS
      ) {
        return;
      }

      void playScanBeep();
      addBarcodeToCart(code);
    },
    [scannerActive, pendingQtyItem, addBarcodeToCart]
  );

  const handleManualAdd = () => {
    if (!manualCode.trim()) return;
    addBarcodeToCart(manualCode);
    setManualCode('');
  };

  const updateQty = (barcode, delta) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.barcode === barcode ? { ...item, qty: item.qty + delta } : item
        )
        .filter((item) => item.qty > 0)
    );
  };

  const removeItem = (barcode) => {
    setCart((prev) => prev.filter((item) => item.barcode !== barcode));
  };

  const openEditItem = (item) => {
    setEditingItem(item);
    setEditName(item.name);
    setEditPrice(item.unitPrice > 0 ? String(item.unitPrice) : '');
  };

  const saveEditedItem = () => {
    if (!editingItem) return;
    const parsedPrice = Math.max(0, Number.parseFloat(editPrice) || 0);
    const trimmedName = editName.trim() || editingItem.name;

    setCart((prev) =>
      prev.map((item) =>
        item.barcode === editingItem.barcode
          ? { ...item, name: trimmedName, unitPrice: parsedPrice }
          : item
      )
    );
    setEditingItem(null);
  };

  const totalItemsCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.qty, 0),
    [cart]
  );

  const grandTotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.qty * item.unitPrice, 0),
    [cart]
  );

  const discountAmount = Math.min(
    grandTotal,
    Math.max(0, Number.parseFloat(discountInput) || 0)
  );
  const finalTotal = Math.max(0, grandTotal - discountAmount);
  const cashNumber = Number.parseFloat(cashReceived) || 0;
  const changeAmount =
    paymentMethod === 'cash' ? Math.max(0, cashNumber - finalTotal) : 0;

  const handleCompleteSale = async () => {
    if (cart.length === 0) return;

    setCheckoutError('');
    try {
      setCheckoutSaving(true);
      const res = await billApi.create({
        items: cart.map((item) => ({
          productId: item.productId || undefined,
          barcode: item.barcode,
          name: item.name,
          unit: item.unit || 'pcs',
          qty: item.qty,
          unitPrice: item.unitPrice,
        })),
        discount: discountAmount,
        paymentMethod,
        cashReceived: paymentMethod === 'cash' ? cashNumber || finalTotal : finalTotal,
        customerName: customerName.trim(),
      });

      const savedBill = res.data?.bill;
      const billNumber = savedBill?.billNumber || '';
      const billPayloadForPrint = savedBill || {
        billNumber,
        items: cart.map((item) => ({
          name: item.name,
          qty: item.qty,
          unitPrice: item.unitPrice,
          lineTotal: item.qty * item.unitPrice,
        })),
        subtotal: grandTotal,
        discount: discountAmount,
        total: finalTotal,
        paymentMethod,
        cashReceived: paymentMethod === 'cash' ? cashNumber || finalTotal : finalTotal,
        change: changeAmount,
        customerName: customerName.trim(),
        createdAt: new Date().toISOString(),
      };

      setActiveKeypad(null);
      setCheckoutVisible(false);
      setCashReceived('');
      setDiscountInput('');
      setCustomerName('');
      setPaymentMethod('cash');
      setCart([]);

      if (printerConnected) {
        try {
          const printRes = await printReceipt(billPayloadForPrint, user);
          if (printRes?.printed) {
            setCheckoutNotice({
              type: 'success',
              message: t('pos.billSavedAndPrinted', { billNumber }),
            });
          } else {
            setCheckoutNotice({
              type: 'info',
              message: t('pos.billSavedNoPrinter', { billNumber }),
            });
          }
        } catch (printErr) {
          setCheckoutNotice({
            type: 'error',
            message: t('pos.billSavedPrintFailed', {
              billNumber,
              reason: printErr.message || 'Printer error',
            }),
          });
        }
      } else {
        setCheckoutNotice({
          type: 'info',
          message: billNumber
            ? t('pos.billSavedNoPrinter', { billNumber })
            : t('pos.saleCompletedMsg'),
        });
      }
    } catch (err) {
      setCheckoutError(err.message || t('sales.billSaveFailed'));
    } finally {
      setCheckoutSaving(false);
    }
  };

  const initials = (user?.name || 'KP')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const isWeb = Platform.OS === 'web';
  const cameraGranted = Boolean(permission?.granted);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.primary}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Hero Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View style={styles.heroTextWrap}>
              <Text style={styles.greeting}>{t('dashboard.welcomeBack')}</Text>
              <Text style={styles.shopTitle} numberOfLines={1}>
                {user?.shopName || user?.name || t('dashboard.myShop')}
              </Text>
              <Text style={styles.ownerMeta} numberOfLines={1}>
                {user?.name} · {user?.phone || user?.email}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.avatarButton}
              onPress={() => router.replace('/profile')}
              activeOpacity={0.8}
            >
              <Text style={styles.avatarText}>{initials}</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.printerRow}
            onPress={() => {
              setPrinterNotice({ type: '', message: '' });
              setPrinterModalVisible(true);
              if (nativeBluetoothSupported) {
                refreshDevices().catch((err) =>
                  setPrinterNotice({ type: 'error', message: err.message })
                );
              }
            }}
            activeOpacity={0.8}
          >
            <View style={styles.printerStatusLeft}>
              <View
                style={[
                  styles.printerDot,
                  { backgroundColor: printerConnected ? '#86EFAC' : '#FDE68A' },
                ]}
              />
              <Text style={styles.printerText} numberOfLines={1}>
                {printerConnected
                  ? connectedPrinter?.name || t('pos.printerConnected')
                  : t('pos.printerDisconnected')}
              </Text>
            </View>
            <View style={styles.printerActionPill}>
              <Ionicons name="print-outline" size={12} color={COLORS.white} />
              <Text style={styles.printerActionText}>
                {printerConnected ? t('common.connected') : t('pos.printerConnectHint')}
              </Text>
            </View>
          </TouchableOpacity>
        </View>

        <StatusBanner type={checkoutNotice.type} message={checkoutNotice.message} />

        {/* Barcode Scanning Box */}
        <View style={styles.scannerCard}>
          <View style={styles.scannerHeader}>
            <View style={styles.scannerTitleRow}>
              <View style={styles.scannerIconWrap}>
                <Ionicons name="barcode-outline" size={18} color={COLORS.primary} />
              </View>
              <Text style={styles.scannerTitle}>{t('pos.scannerTitle')}</Text>
            </View>

            {!isWeb && cameraGranted ? (
              <View style={styles.scannerControls}>
                <TouchableOpacity
                  style={styles.controlBtn}
                  onPress={() => {
                    setCameraError('');
                    setFacing((prev) => (prev === 'back' ? 'front' : 'back'));
                  }}
                  activeOpacity={0.75}
                >
                  <Ionicons
                    name="camera-reverse-outline"
                    size={16}
                    color={COLORS.primary}
                  />
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.controlBtn, torchOn && styles.controlBtnActive]}
                  onPress={() => setTorchOn((prev) => !prev)}
                  activeOpacity={0.75}
                >
                  <Ionicons
                    name={torchOn ? 'flash' : 'flash-outline'}
                    size={16}
                    color={torchOn ? COLORS.white : COLORS.primary}
                  />
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.controlBtn, !scannerActive && styles.controlBtnActive]}
                  onPress={() => setScannerActive((prev) => !prev)}
                  activeOpacity={0.75}
                >
                  <Ionicons
                    name={scannerActive ? 'pause' : 'play'}
                    size={16}
                    color={!scannerActive ? COLORS.white : COLORS.primary}
                  />
                </TouchableOpacity>
              </View>
            ) : null}
          </View>

          <View style={styles.cameraBox} collapsable={false}>
            {isWeb ? (
              <View style={styles.cameraFallback}>
                <Ionicons name="camera-outline" size={32} color={COLORS.primary} />
                <Text style={styles.cameraFallbackText}>{t('pos.webCameraHint')}</Text>
              </View>
            ) : !cameraGranted ? (
              <View style={styles.cameraFallback}>
                <Ionicons name="camera-outline" size={32} color={COLORS.primary} />
                <Text style={styles.permissionTitle}>
                  {t('pos.cameraPermissionTitle')}
                </Text>
                <Text style={styles.cameraFallbackText}>
                  {t('pos.cameraPermissionSub')}
                </Text>
                <TouchableOpacity
                  style={styles.grantBtn}
                  onPress={requestPermission}
                  activeOpacity={0.8}
                >
                  <Ionicons name="camera" size={16} color={COLORS.white} />
                  <Text style={styles.grantBtnText}>{t('pos.grantCameraBtn')}</Text>
                </TouchableOpacity>
              </View>
            ) : cameraError ? (
              <View style={styles.cameraFallback}>
                <Ionicons name="alert-circle-outline" size={30} color={COLORS.error} />
                <Text style={styles.cameraFallbackText}>{cameraError}</Text>
              </View>
            ) : (
              <View style={styles.cameraViewport} collapsable={false}>
                <CameraView
                  style={styles.cameraView}
                  facing={facing}
                  enableTorch={facing === 'back' && torchOn}
                  barcodeScannerSettings={{ barcodeTypes: BARCODE_TYPES }}
                  onBarcodeScanned={
                    scannerActive && !pendingQtyItem
                      ? handleBarcodeScanned
                      : undefined
                  }
                  onMountError={(e) =>
                    setCameraError(e?.message || 'Camera preview failed to start.')
                  }
                />
                {scannerActive ? (
                  <View style={styles.scanOverlay} pointerEvents="none">
                    <View style={styles.reticle}>
                      <View style={[styles.corner, styles.cornerTL]} />
                      <View style={[styles.corner, styles.cornerTR]} />
                      <View style={[styles.corner, styles.cornerBL]} />
                      <View style={[styles.corner, styles.cornerBR]} />
                      <View style={styles.laserLine} />
                    </View>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={styles.pausedOverlay}
                    onPress={() => setScannerActive(true)}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="play-circle" size={40} color={COLORS.white} />
                    <Text style={styles.pausedText}>{t('pos.scannerPaused')}</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </View>

          {scanBanner ? (
            <View style={styles.scanToast}>
              <Ionicons name="checkmark-circle" size={16} color={COLORS.accent} />
              <Text style={styles.scanToastText} numberOfLines={1}>
                {scanBanner}
              </Text>
            </View>
          ) : null}

          <View style={styles.manualRow}>
            <View style={styles.manualInputWrap}>
              <Ionicons name="keypad-outline" size={16} color={COLORS.textMuted} />
              <TextInput
                value={manualCode}
                onChangeText={setManualCode}
                placeholder={t('pos.manualPlaceholder')}
                placeholderTextColor={COLORS.textMuted}
                style={styles.manualInput}
                returnKeyType="done"
                onSubmitEditing={handleManualAdd}
              />
            </View>
            <TouchableOpacity
              style={styles.manualAddBtn}
              onPress={handleManualAdd}
              activeOpacity={0.8}
            >
              <Ionicons name="add" size={18} color={COLORS.white} />
              <Text style={styles.manualAddText}>{t('pos.addBtn')}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Carting Table for Scanned Items */}
        <View style={styles.cartCard}>
          <View style={styles.cartHeader}>
            <View style={styles.cartTitleRow}>
              <Ionicons name="cart-outline" size={19} color={COLORS.primary} />
              <Text style={styles.cartTitle}>{t('pos.cartTitle')}</Text>
              <View style={styles.countPill}>
                <Text style={styles.countPillText}>{totalItemsCount}</Text>
              </View>
            </View>

            {cart.length > 0 ? (
              <TouchableOpacity
                onPress={() => setCart([])}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={styles.clearText}>{t('pos.clearCart')}</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          <View style={styles.tableHeader}>
            <Text style={[styles.thText, styles.colItem]}>{t('pos.colItem')}</Text>
            <Text style={[styles.thText, styles.colQty, styles.textCenter]}>
              {t('pos.colQty')}
            </Text>
            <Text style={[styles.thText, styles.colPrice, styles.textRight]}>
              {t('pos.colPrice')}
            </Text>
            <View style={styles.colAction} />
          </View>

          {cart.length === 0 ? (
            <View style={styles.emptyCart}>
              <Ionicons name="scan-outline" size={28} color={COLORS.textMuted} />
              <Text style={styles.emptyCartTitle}>{t('pos.emptyCartTitle')}</Text>
              <Text style={styles.emptyCartSub}>{t('pos.emptyCartSub')}</Text>
            </View>
          ) : (
            cart.map((item, idx) => (
              <View
                key={item.barcode}
                style={[styles.tableRow, idx > 0 && styles.tableRowBorder]}
              >
                <TouchableOpacity
                  style={styles.colItem}
                  onPress={() => openEditItem(item)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.itemName} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={styles.itemBarcode} numberOfLines={1}>
                    {item.barcode}
                  </Text>
                </TouchableOpacity>

                <View style={[styles.colQty, styles.qtyControls]}>
                  <TouchableOpacity
                    style={styles.qtyBtn}
                    onPress={() => updateQty(item.barcode, -1)}
                  >
                    <Ionicons name="remove" size={14} color={COLORS.primary} />
                  </TouchableOpacity>
                  <Text style={styles.qtyValue}>{item.qty}</Text>
                  <TouchableOpacity
                    style={styles.qtyBtn}
                    onPress={() => updateQty(item.barcode, 1)}
                  >
                    <Ionicons name="add" size={14} color={COLORS.primary} />
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  style={styles.colPrice}
                  onPress={() => openEditItem(item)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.priceText} numberOfLines={1}>
                    {(item.qty * item.unitPrice).toFixed(2)}
                  </Text>
                  <Text style={styles.unitPriceText} numberOfLines={1}>
                    @{item.unitPrice.toFixed(2)}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.colAction}
                  onPress={() => removeItem(item.barcode)}
                  hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                >
                  <Ionicons name="trash-outline" size={17} color={COLORS.error} />
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>

        {/* Next Row: Total Card (Left) + Checkout Button (Right) */}
        <View style={styles.checkoutRow}>
          <View style={styles.totalCard}>
            <View style={styles.totalTopRow}>
              <Text style={styles.totalLabel}>{t('pos.totalLabel')}</Text>
              <Text style={styles.totalItemsLabel}>
                {totalItemsCount === 1
                  ? t('pos.itemSingle')
                  : t('pos.itemsCount', { count: totalItemsCount })}
              </Text>
            </View>
            <Text style={styles.totalAmount} numberOfLines={1} adjustsFontSizeToFit>
              {formatLKR(grandTotal)}
            </Text>
          </View>

          <TouchableOpacity
            style={[
              styles.checkoutBtn,
              cart.length === 0 && styles.checkoutBtnDisabled,
            ]}
            disabled={cart.length === 0}
            activeOpacity={0.85}
            onPress={() => {
              Keyboard.dismiss();
              setCheckoutError('');
              setPaymentMethod('cash');
              setDiscountInput('');
              setCustomerName('');
              setCashReceived('');
              setCheckoutVisible(true);
              setActiveKeypad('cash');
            }}
          >
            <Ionicons name="receipt-outline" size={20} color={COLORS.white} />
            <Text style={styles.checkoutBtnText}>{t('pos.checkoutBtn')}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Edit Scanned Item Modal */}
      <Modal
        visible={Boolean(editingItem)}
        transparent
        animationType="fade"
        onRequestClose={() => setEditingItem(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{t('pos.editPriceTitle')}</Text>
            <Text style={styles.modalSubtitle}>{editingItem?.barcode}</Text>

            <Text style={styles.modalFieldLabel}>{t('pos.itemNameLabel')}</Text>
            <TextInput
              value={editName}
              onChangeText={setEditName}
              style={styles.modalInput}
              placeholder={t('pos.itemNameLabel')}
              placeholderTextColor={COLORS.textMuted}
            />

            <Text style={styles.modalFieldLabel}>{t('pos.unitPriceLabel')}</Text>
            <TextInput
              value={editPrice}
              onChangeText={setEditPrice}
              keyboardType="decimal-pad"
              style={styles.modalInput}
              placeholder="0.00"
              placeholderTextColor={COLORS.textMuted}
            />

            <View style={styles.modalButtonRow}>
              <AppButton
                title={t('pos.closeBtn')}
                onPress={() => setEditingItem(null)}
                variant="outline"
                style={styles.modalHalfBtn}
              />
              <AppButton
                title={t('pos.saveItemBtn')}
                onPress={saveEditedItem}
                style={styles.modalHalfBtn}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Checkout / Bill Summary Modal */}
      <Modal
        visible={checkoutVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (activeKeypad) {
            setActiveKeypad(null);
          } else if (!checkoutSaving) {
            setCheckoutVisible(false);
          }
        }}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={styles.modalTitle}>{t('pos.checkoutTitle')}</Text>
              <Text style={styles.modalSubtitle}>
                {user?.shopName || t('common.appName')}
              </Text>

              <StatusBanner type="error" message={checkoutError} />

              <View style={styles.receiptBox}>
                {cart.map((item) => (
                  <View key={item.barcode} style={styles.receiptRow}>
                    <Text style={styles.receiptName} numberOfLines={1}>
                      {item.qty}× {item.name}
                    </Text>
                    <Text style={styles.receiptAmount}>
                      {formatLKR(item.qty * item.unitPrice)}
                    </Text>
                  </View>
                ))}
                {discountAmount > 0 ? (
                  <View style={styles.receiptRow}>
                    <Text style={styles.receiptName}>{t('sales.discountLabel')}</Text>
                    <Text style={[styles.receiptAmount, { color: COLORS.error }]}>
                      - {formatLKR(discountAmount)}
                    </Text>
                  </View>
                ) : null}
                <View style={styles.receiptTotalRow}>
                  <Text style={styles.receiptTotalLabel}>{t('pos.totalLabel')}</Text>
                  <Text style={styles.receiptTotalValue}>
                    {formatLKR(finalTotal)}
                  </Text>
                </View>
              </View>

              <Text style={styles.modalFieldLabel}>{t('sales.paymentMethodLabel')}</Text>
              <View style={styles.paymentChipRow}>
                {PAYMENT_OPTIONS.map((opt) => {
                  const active = paymentMethod === opt.key;
                  return (
                    <TouchableOpacity
                      key={opt.key}
                      style={[styles.payChip, active && styles.payChipActive]}
                      onPress={() => {
                        setPaymentMethod(opt.key);
                        if (opt.key === 'cash') {
                          Keyboard.dismiss();
                          setActiveKeypad('cash');
                        } else {
                          setActiveKeypad(null);
                        }
                      }}
                      activeOpacity={0.75}
                    >
                      <Text
                        style={[
                          styles.payChipText,
                          active && styles.payChipTextActive,
                        ]}
                      >
                        {t(opt.labelKey)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.modalTwoCol}>
                {paymentMethod === 'cash' ? (
                  <View style={styles.modalCol}>
                    <Text style={styles.modalFieldLabel}>{t('pos.cashReceivedLabel')}</Text>
                    <TouchableOpacity
                      style={styles.cashInputBtn}
                      onPress={() => {
                        Keyboard.dismiss();
                        setActiveKeypad('cash');
                      }}
                      activeOpacity={0.75}
                    >
                      <Text
                        style={[
                          styles.cashInputText,
                          !cashReceived && styles.cashInputPlaceholder,
                        ]}
                        numberOfLines={1}
                      >
                        {cashReceived || '0.00'}
                      </Text>
                      <Ionicons
                        name="keypad-outline"
                        size={15}
                        color={COLORS.primary}
                      />
                    </TouchableOpacity>
                  </View>
                ) : null}
                <View style={styles.modalCol}>
                  <Text style={styles.modalFieldLabel}>{t('sales.discountLabel')}</Text>
                  <TouchableOpacity
                    style={styles.cashInputBtn}
                    onPress={() => {
                      Keyboard.dismiss();
                      setActiveKeypad('discount');
                    }}
                    activeOpacity={0.75}
                  >
                    <Text
                      style={[
                        styles.cashInputText,
                        !discountInput && styles.cashInputPlaceholder,
                      ]}
                      numberOfLines={1}
                    >
                      {discountInput || '0.00'}
                    </Text>
                    <Ionicons
                      name="keypad-outline"
                      size={15}
                      color={COLORS.primary}
                    />
                  </TouchableOpacity>
                </View>
              </View>

              <Text style={styles.modalFieldLabel}>{t('sales.customerNameLabel')}</Text>
              <TextInput
                value={customerName}
                onChangeText={setCustomerName}
                style={styles.modalInput}
                placeholder={t('sales.customerNamePlaceholder')}
                placeholderTextColor={COLORS.textMuted}
                autoCapitalize="words"
              />

              {paymentMethod === 'cash' ? (
                <View style={styles.changeRow}>
                  <Text style={styles.changeLabel}>{t('pos.changeLabel')}</Text>
                  <Text style={styles.changeValue}>{formatLKR(changeAmount)}</Text>
                </View>
              ) : null}

              <AppButton
                title={t('pos.completeSaleBtn')}
                onPress={handleCompleteSale}
                loading={checkoutSaving || printerPrinting}
                icon="print-outline"
                style={styles.completeSaleBtn}
              />
              <AppButton
                title={t('pos.closeBtn')}
                onPress={() => {
                  setActiveKeypad(null);
                  setCheckoutVisible(false);
                }}
                disabled={checkoutSaving || printerPrinting}
                variant="outline"
              />
            </ScrollView>
          </View>

          <CashKeypadModal
            visible={Boolean(activeKeypad)}
            mode={activeKeypad || 'cash'}
            billTotal={activeKeypad === 'discount' ? grandTotal : finalTotal}
            initialAmount={
              activeKeypad === 'discount' ? discountInput : cashReceived
            }
            onConfirm={(val) => {
              if (activeKeypad === 'discount') {
                setDiscountInput(val);
              } else {
                setCashReceived(val);
              }
              setActiveKeypad(null);
            }}
            onClose={() => setActiveKeypad(null)}
          />
        </View>
      </Modal>

      {/* Bluetooth 58mm Printer Modal */}
      <Modal
        visible={printerModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setPrinterModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.modalTitle}>{t('pos.printerModalTitle')}</Text>
              <Text style={styles.modalSubtitle}>{t('pos.printerModalSub')}</Text>

              <StatusBanner
                type={printerNotice.type}
                message={printerNotice.message}
              />

              <View style={styles.printerModalStatusBox}>
                <Ionicons
                  name="bluetooth"
                  size={20}
                  color={printerConnected ? COLORS.accent : COLORS.primary}
                />
                <View style={styles.printerStatusMeta}>
                  <Text style={styles.printerModalStatusText}>
                    {printerConnected
                      ? connectedPrinter?.name || t('pos.printerStatusConnected')
                      : t('pos.printerStatusDisconnected')}
                  </Text>
                  {printerConnected && connectedPrinter?.address ? (
                    <Text style={styles.printerAddressText}>
                      {connectedPrinter.address}
                    </Text>
                  ) : null}
                </View>
              </View>

              {printerConnected ? (
                <>
                  <AppButton
                    title={t('pos.printerTestBtn')}
                    variant="outline"
                    icon="print-outline"
                    loading={printerPrinting}
                    onPress={async () => {
                      setPrinterNotice({ type: '', message: '' });
                      try {
                        await printTest(user);
                        setPrinterNotice({
                          type: 'success',
                          message: t('pos.printerTestOk'),
                        });
                      } catch (err) {
                        setPrinterNotice({
                          type: 'error',
                          message: err.message,
                        });
                      }
                    }}
                    style={styles.completeSaleBtn}
                  />
                  <AppButton
                    title={t('pos.printerDisconnectBtn')}
                    variant="danger"
                    icon="unlink-outline"
                    loading={printerBusy}
                    onPress={async () => {
                      setPrinterNotice({ type: '', message: '' });
                      await disconnectPrinter();
                    }}
                    style={styles.completeSaleBtn}
                  />
                </>
              ) : nativeBluetoothSupported ? (
                <>
                  <AppButton
                    title={t('pos.printerScanBtn')}
                    icon="refresh-outline"
                    loading={printerScanning}
                    onPress={async () => {
                      setPrinterNotice({ type: '', message: '' });
                      try {
                        await refreshDevices();
                      } catch (err) {
                        setPrinterNotice({
                          type: 'error',
                          message: err.message,
                        });
                      }
                    }}
                    style={styles.completeSaleBtn}
                  />

                  {pairedDevices.length === 0 ? (
                    <Text style={styles.printerHintText}>
                      {t('pos.printerNoPaired')}
                    </Text>
                  ) : (
                    <View style={styles.deviceList}>
                      {pairedDevices.map((dev) => (
                        <TouchableOpacity
                          key={dev.address}
                          style={styles.deviceRow}
                          disabled={printerBusy}
                          activeOpacity={0.8}
                          onPress={async () => {
                            setPrinterNotice({ type: '', message: '' });
                            try {
                              await connectPrinter(dev);
                              setPrinterModalVisible(false);
                            } catch (err) {
                              setPrinterNotice({
                                type: 'error',
                                message: err.message,
                              });
                            }
                          }}
                        >
                          <Ionicons
                            name="print-outline"
                            size={18}
                            color={COLORS.primary}
                          />
                          <View style={styles.printerStatusMeta}>
                            <Text style={styles.deviceName} numberOfLines={1}>
                              {dev.name}
                            </Text>
                            <Text style={styles.printerAddressText}>
                              {dev.address}
                            </Text>
                          </View>
                          <Ionicons
                            name="chevron-forward"
                            size={16}
                            color={COLORS.textMuted}
                          />
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </>
              ) : (
                <>
                  <Text style={styles.printerHintText}>
                    {t('pos.printerExpoGoHint')}
                  </Text>
                  <AppButton
                    title={t('pos.printerRawBtBtn')}
                    icon="bluetooth-outline"
                    loading={printerBusy}
                    onPress={async () => {
                      setPrinterNotice({ type: '', message: '' });
                      try {
                        await connectRawBtBridge();
                        setPrinterModalVisible(false);
                      } catch (err) {
                        setPrinterNotice({
                          type: 'error',
                          message: err.message,
                        });
                      }
                    }}
                    style={styles.completeSaleBtn}
                  />
                </>
              )}

              <AppButton
                title={t('pos.closeBtn')}
                onPress={() => setPrinterModalVisible(false)}
                variant="outline"
              />
            </ScrollView>
          </View>
        </View>
      </Modal>

      <QuantityKeypadModal
        visible={Boolean(pendingQtyItem)}
        item={pendingQtyItem}
        onConfirm={handleConfirmQuantity}
        onClose={handleCloseQuantityModal}
      />

      <GoogleDriveBackupModal visible={shouldPromptDriveBackup} />
      <BottomNav activeTab="pos" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 28,
  },
  heroCard: {
    backgroundColor: COLORS.primary,
    borderRadius: 20,
    padding: 16,
    marginBottom: 14,
    shadowColor: COLORS.primaryDark,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 4,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroTextWrap: {
    flex: 1,
    marginRight: 12,
  },
  greeting: {
    fontSize: 12,
    color: COLORS.primaryLight,
    fontWeight: '500',
  },
  shopTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.white,
    marginTop: 1,
  },
  ownerMeta: {
    fontSize: 12.5,
    color: COLORS.primaryLight,
    marginTop: 3,
  },
  avatarButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  avatarText: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.white,
  },
  printerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.16)',
    gap: 8,
  },
  printerStatusLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  printerDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 7,
  },
  printerText: {
    fontSize: 12,
    color: COLORS.primaryLight,
    fontWeight: '600',
  },
  printerActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  printerActionText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.white,
  },

  /* Scanner Card */
  scannerCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
  },
  scannerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  scannerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    marginRight: 8,
  },
  scannerIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scannerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
  },
  scannerControls: {
    flexDirection: 'row',
    gap: 6,
  },
  controlBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlBtnActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  cameraBox: {
    width: '100%',
    height: 156,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1.5,
    borderColor: COLORS.primaryLight,
    marginBottom: 10,
    position: 'relative',
  },
  cameraViewport: {
    flex: 1,
    width: '100%',
    height: '100%',
    position: 'relative',
  },
  cameraView: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  cameraFallback: {
    flex: 1,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    gap: 6,
  },
  permissionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
    marginTop: 2,
  },
  cameraFallbackText: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  grantBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  grantBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.white,
  },
  scanOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reticle: {
    width: '70%',
    height: 74,
    position: 'relative',
    justifyContent: 'center',
  },
  corner: {
    position: 'absolute',
    width: 18,
    height: 18,
    borderColor: COLORS.accent,
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: 3.5,
    borderLeftWidth: 3.5,
    borderTopLeftRadius: 6,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: 3.5,
    borderRightWidth: 3.5,
    borderTopRightRadius: 6,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 3.5,
    borderLeftWidth: 3.5,
    borderBottomLeftRadius: 6,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 3.5,
    borderRightWidth: 3.5,
    borderBottomRightRadius: 6,
  },
  laserLine: {
    height: 2,
    backgroundColor: COLORS.accent,
    marginHorizontal: 10,
    opacity: 0.9,
  },
  pausedOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 10,
    backgroundColor: 'rgba(11, 30, 69, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  pausedText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.white,
  },
  scanToast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginBottom: 10,
  },
  scanToastText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.accentDark,
  },
  manualRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  manualInputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 11,
    paddingHorizontal: 10,
    height: 42,
  },
  manualInput: {
    flex: 1,
    fontSize: 13.5,
    color: COLORS.text,
  },
  manualAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 42,
    paddingHorizontal: 14,
    borderRadius: 11,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
  },
  manualAddText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.white,
  },

  /* Cart Table Card */
  cartCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
  },
  cartHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  cartTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cartTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
  },
  countPill: {
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  countPillText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: COLORS.primary,
  },
  clearText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.error,
  },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 4,
  },
  thText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  colItem: {
    flex: 2.2,
    paddingRight: 6,
  },
  colQty: {
    flex: 1.45,
  },
  colPrice: {
    flex: 1.35,
    alignItems: 'flex-end',
    paddingRight: 8,
  },
  colAction: {
    width: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCenter: {
    textAlign: 'center',
  },
  textRight: {
    textAlign: 'right',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 10,
  },
  tableRowBorder: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  itemName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.text,
  },
  itemBarcode: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  qtyControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  qtyBtn: {
    width: 24,
    height: 24,
    borderRadius: 7,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyValue: {
    minWidth: 20,
    textAlign: 'center',
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.text,
  },
  priceText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.text,
  },
  unitPriceText: {
    fontSize: 10.5,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  emptyCart: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 26,
    paddingHorizontal: 16,
    gap: 4,
  },
  emptyCartTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
    marginTop: 4,
  },
  emptyCartSub: {
    fontSize: 12,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 17,
  },

  /* Total Card (Left) + Checkout Button (Right) */
  checkoutRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 12,
  },
  totalCard: {
    flex: 1.2,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1.5,
    borderColor: COLORS.primaryLight,
    justifyContent: 'center',
  },
  totalTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  totalLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  totalItemsLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.primary,
  },
  totalAmount: {
    fontSize: 19,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  checkoutBtn: {
    flex: 1,
    backgroundColor: COLORS.accent,
    borderRadius: 16,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: COLORS.accentDark,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  checkoutBtnDisabled: {
    opacity: 0.5,
  },
  checkoutBtnText: {
    fontSize: 15.5,
    fontWeight: '800',
    color: COLORS.white,
  },

  /* Modals */
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 30, 69, 0.56)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '88%',
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.text,
  },
  modalSubtitle: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    marginTop: 2,
    marginBottom: 14,
  },
  modalFieldLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 6,
  },
  modalInput: {
    backgroundColor: COLORS.background,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 11,
    paddingHorizontal: 12,
    height: 46,
    fontSize: 15,
    color: COLORS.text,
    marginBottom: 12,
  },
  cashInputBtn: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1.5,
    borderColor: COLORS.borderStrong,
    borderRadius: 11,
    paddingHorizontal: 12,
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginBottom: 12,
  },
  cashInputText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  cashInputPlaceholder: {
    fontWeight: '500',
    color: COLORS.textMuted,
  },
  modalButtonRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  modalHalfBtn: {
    flex: 1,
  },
  receiptBox: {
    backgroundColor: COLORS.background,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
    gap: 6,
  },
  receiptRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  receiptName: {
    flex: 1,
    fontSize: 13,
    color: COLORS.text,
  },
  receiptAmount: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
  },
  receiptTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: COLORS.borderStrong,
    paddingTop: 8,
    marginTop: 4,
  },
  receiptTotalLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.text,
  },
  receiptTotalValue: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  changeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
  },
  changeLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.accentDark,
  },
  changeValue: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.accentDark,
  },
  completeSaleBtn: {
    marginBottom: 10,
  },
  paymentChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  payChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: COLORS.background,
    borderWidth: 1.2,
    borderColor: COLORS.border,
  },
  payChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  payChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  payChipTextActive: {
    color: COLORS.white,
  },
  modalTwoCol: {
    flexDirection: 'row',
    gap: 10,
  },
  modalCol: {
    flex: 1,
  },
  printerModalStatusBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryLight,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 16,
  },
  printerModalStatusText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.text,
  },
  printerStatusMeta: {
    flex: 1,
  },
  printerAddressText: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  printerHintText: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    lineHeight: 18,
    textAlign: 'center',
    marginBottom: 14,
  },
  deviceList: {
    gap: 8,
    marginBottom: 14,
  },
  deviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  deviceName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.text,
  },
});
