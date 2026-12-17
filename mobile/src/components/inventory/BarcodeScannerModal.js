import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Modal, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';

import { useLanguage } from '../../context/LanguageContext';
import { BARCODE_TYPES, isValidProductBarcode } from '../../utils/barcode';
import { playScanBeep, preloadScanBeep } from '../../utils/sound';
import AppButton from '../common/AppButton';
import { COLORS } from '../../theme/colors';

const BarcodeScannerModal = ({ visible, onScanned, onClose }) => {
  const { t } = useLanguage();
  const [permission, requestPermission] = useCameraPermissions();
  const [torchOn, setTorchOn] = useState(false);
  const [facing, setFacing] = useState('back');
  const [cameraError, setCameraError] = useState('');
  const lockedRef = useRef(false);

  useEffect(() => {
    if (visible) {
      preloadScanBeep();
    }
  }, [visible]);

  const handleClose = useCallback(() => {
    lockedRef.current = false;
    setTorchOn(false);
    setCameraError('');
    onClose?.();
  }, [onClose]);

  const handleBarcodeScanned = useCallback(
    ({ type, data }) => {
      if (lockedRef.current) return;
      if (!isValidProductBarcode(type, data)) return;

      lockedRef.current = true;
      const code = String(data).trim();
      void playScanBeep();
      setTorchOn(false);
      onScanned?.(code);
      setTimeout(() => {
        lockedRef.current = false;
      }, 600);
    },
    [onScanned]
  );

  const isWeb = Platform.OS === 'web';
  const cameraGranted = Boolean(permission?.granted);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <View style={styles.titleRow}>
              <View style={styles.iconBadge}>
                <Ionicons name="barcode-outline" size={18} color={COLORS.primary} />
              </View>
              <Text style={styles.title}>{t('inventory.scanModalTitle')}</Text>
            </View>

            <View style={styles.headerActions}>
              {!isWeb && cameraGranted ? (
                <>
                  <TouchableOpacity
                    style={styles.iconBtn}
                    onPress={() => {
                      setCameraError('');
                      setFacing((prev) => (prev === 'back' ? 'front' : 'back'));
                    }}
                  >
                    <Ionicons name="camera-reverse-outline" size={17} color={COLORS.primary} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.iconBtn, torchOn && styles.iconBtnActive]}
                    onPress={() => setTorchOn((prev) => !prev)}
                  >
                    <Ionicons
                      name={torchOn ? 'flash' : 'flash-outline'}
                      size={17}
                      color={torchOn ? COLORS.white : COLORS.primary}
                    />
                  </TouchableOpacity>
                </>
              ) : null}
              <TouchableOpacity style={styles.closeBtn} onPress={handleClose}>
                <Ionicons name="close" size={18} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>
          </View>

          <Text style={styles.hint}>{t('inventory.scanModalHint')}</Text>

          <View style={styles.cameraBox} collapsable={false}>
            {isWeb ? (
              <View style={styles.fallback}>
                <Ionicons name="camera-outline" size={32} color={COLORS.primary} />
                <Text style={styles.fallbackText}>{t('pos.webCameraHint')}</Text>
              </View>
            ) : !cameraGranted ? (
              <View style={styles.fallback}>
                <Ionicons name="camera-outline" size={32} color={COLORS.primary} />
                <Text style={styles.fallbackTitle}>{t('pos.cameraPermissionTitle')}</Text>
                <Text style={styles.fallbackText}>{t('pos.cameraPermissionSub')}</Text>
                <AppButton
                  title={t('pos.grantCameraBtn')}
                  onPress={requestPermission}
                  icon="camera"
                  style={styles.grantBtn}
                />
              </View>
            ) : cameraError ? (
              <View style={styles.fallback}>
                <Ionicons name="alert-circle-outline" size={30} color={COLORS.error} />
                <Text style={styles.fallbackText}>{cameraError}</Text>
              </View>
            ) : (
              <View style={styles.viewport} collapsable={false}>
                <CameraView
                  style={styles.cameraView}
                  facing={facing}
                  enableTorch={facing === 'back' && torchOn}
                  barcodeScannerSettings={{ barcodeTypes: BARCODE_TYPES }}
                  onBarcodeScanned={handleBarcodeScanned}
                  onMountError={() =>
                    setCameraError(
                      'Camera could not start. Please close and try again, or type the barcode manually.'
                    )
                  }
                />
                <View style={styles.overlay} pointerEvents="none">
                  <View style={styles.reticle}>
                    <View style={[styles.corner, styles.cornerTL]} />
                    <View style={[styles.corner, styles.cornerTR]} />
                    <View style={[styles.corner, styles.cornerBL]} />
                    <View style={[styles.corner, styles.cornerBR]} />
                    <View style={styles.laser} />
                  </View>
                </View>
              </View>
            )}
          </View>

          <AppButton
            title={t('inventory.cancelBtn')}
            onPress={handleClose}
            variant="outline"
          />
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 30, 69, 0.62)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  iconBadge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.text,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hint: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    marginBottom: 12,
  },
  cameraBox: {
    width: '100%',
    height: 165,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1.5,
    borderColor: COLORS.primaryLight,
    marginBottom: 14,
    position: 'relative',
  },
  viewport: {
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
  overlay: {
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
    width: '74%',
    height: 78,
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
  laser: {
    height: 2,
    backgroundColor: COLORS.accent,
    marginHorizontal: 10,
    opacity: 0.9,
  },
  fallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    gap: 6,
  },
  fallbackTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  fallbackText: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  grantBtn: {
    marginTop: 6,
    minHeight: 40,
  },
});

export default BarcodeScannerModal;
