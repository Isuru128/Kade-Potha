import React, { useEffect, useState } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useLanguage } from '../../context/LanguageContext';
import { inventoryApi } from '../../services/api';
import AppInput from '../common/AppInput';
import AppButton from '../common/AppButton';
import StatusBanner from '../common/StatusBanner';
import BarcodeScannerModal from './BarcodeScannerModal';
import { COLORS } from '../../theme/colors';

const BarcodeAssignModal = ({ visible, product, onAssigned, onClose }) => {
  const { t } = useLanguage();
  const [newBarcode, setNewBarcode] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [needsConfirmReassign, setNeedsConfirmReassign] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);

  useEffect(() => {
    if (visible) {
      setNewBarcode(product?.barcode || '');
      setError('');
      setNeedsConfirmReassign(false);
    }
  }, [visible, product]);

  const handleAssign = async (force = false) => {
    if (!product?._id) return;
    const trimmed = newBarcode.trim();
    if (!trimmed) {
      setError('Please scan or type a barcode first.');
      return;
    }

    try {
      setSaving(true);
      setError('');
      await inventoryApi.assignBarcode({
        productId: product._id,
        barcode: trimmed,
        force,
      });
      onAssigned?.(product.name);
      onClose?.();
    } catch (err) {
      if (err.status === 409 && !force) {
        setNeedsConfirmReassign(true);
      }
      setError(err.message || 'Could not assign the barcode. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={styles.titleCol}>
              <Text style={styles.title}>{t('inventoryErp.barcodeAssignTitle')}</Text>
              <Text style={styles.subtitle} numberOfLines={1}>
                {product?.name || ''}
              </Text>
            </View>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <Ionicons name="close" size={18} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          <StatusBanner type="error" message={error} />

          <View style={styles.currentBox}>
            <Text style={styles.currentLabel}>{t('inventoryErp.barcodeCurrent')}</Text>
            <Text style={styles.currentValue}>
              {product?.barcode || t('inventory.noBarcode')}
            </Text>
          </View>

          <View style={styles.inputRow}>
            <View style={styles.inputCol}>
              <AppInput
                label={t('inventoryErp.barcodeNew')}
                value={newBarcode}
                onChangeText={(txt) => {
                  setNewBarcode(txt);
                  setNeedsConfirmReassign(false);
                  setError('');
                }}
                placeholder={t('inventory.barcodePlaceholder')}
                icon="barcode-outline"
              />
            </View>
            <TouchableOpacity
              style={styles.scanBtn}
              onPress={() => setScannerOpen(true)}
              activeOpacity={0.8}
            >
              <Ionicons name="scan-outline" size={20} color={COLORS.white} />
            </TouchableOpacity>
          </View>

          <View style={styles.footerRow}>
            <AppButton
              title={t('inventory.cancelBtn')}
              variant="outline"
              onPress={onClose}
              disabled={saving}
              style={styles.halfBtn}
            />
            <AppButton
              title={
                needsConfirmReassign
                  ? t('inventoryErp.barcodeReassignConfirm')
                  : t('inventoryErp.barcodeAssignSave')
              }
              variant={needsConfirmReassign ? 'danger' : 'primary'}
              onPress={() => handleAssign(needsConfirmReassign)}
              loading={saving}
              style={styles.halfBtn}
            />
          </View>
        </View>

        <BarcodeScannerModal
          visible={scannerOpen}
          onClose={() => setScannerOpen(false)}
          onScanned={(code) => {
            setNewBarcode(code);
            setNeedsConfirmReassign(false);
            setError('');
            setScannerOpen(false);
          }}
        />
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 30, 69, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 12,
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
    fontSize: 12.5,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  currentBox: {
    backgroundColor: COLORS.background,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 12,
  },
  currentLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  currentValue: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.primaryDark,
    marginTop: 2,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  inputCol: {
    flex: 1,
  },
  scanBtn: {
    marginTop: 22,
    width: 50,
    height: 50,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  halfBtn: {
    flex: 1,
  },
});

export default BarcodeAssignModal;
