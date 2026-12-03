import React, { useEffect, useState } from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useLanguage } from '../../context/LanguageContext';
import { formatLKR } from '../../utils/barcode';
import { COLORS } from '../../theme/colors';

const KEYPAD_ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
];

const MAX_DIGITS = 5;

const QuantityKeypadModal = ({ visible, item, onConfirm, onClose }) => {
  const { t } = useLanguage();
  const [qtyText, setQtyText] = useState('1');
  const [isDefault, setIsDefault] = useState(true);

  useEffect(() => {
    if (visible) {
      setQtyText('1');
      setIsDefault(true);
    }
  }, [visible, item]);

  const numericQty = Number.parseInt(qtyText, 10) || 0;
  const unitPrice = Number(item?.unitPrice) || 0;
  const lineTotal = numericQty * unitPrice;

  const handleDigitPress = (digit) => {
    if (isDefault) {
      setQtyText(digit === '0' ? '0' : digit);
      setIsDefault(false);
      return;
    }

    setQtyText((prev) => {
      if (prev === '0') return digit;
      if (prev.length >= MAX_DIGITS) return prev;
      return `${prev}${digit}`;
    });
  };

  const handleBackspace = () => {
    setIsDefault(false);
    setQtyText((prev) => {
      if (prev.length <= 1) return '0';
      return prev.slice(0, -1);
    });
  };

  const handleClear = () => {
    setIsDefault(false);
    setQtyText('0');
  };

  const handleConfirm = () => {
    if (numericQty <= 0) return;
    onConfirm?.(numericQty);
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
          {/* Item Header */}
          <View style={styles.headerRow}>
            <View style={styles.itemTitleCol}>
              <Text style={styles.itemName} numberOfLines={2}>
                {item?.name || ''}
              </Text>
              <Text style={styles.itemMeta} numberOfLines={1}>
                {formatLKR(unitPrice)} / {item?.unit || 'pcs'}
                {item?.barcode ? ` · #${item.barcode}` : ''}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.closeBtn}
              onPress={onClose}
              activeOpacity={0.75}
            >
              <Ionicons name="close" size={20} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Quantity Display Box (non-editable View so device keyboard never opens) */}
          <View style={styles.displayBox}>
            <View style={styles.displayTopRow}>
              <Text style={styles.displayLabel}>{t('pos.qtyModalLabel')}</Text>
              <View style={styles.unitPill}>
                <Text style={styles.unitPillText}>{item?.unit || 'pcs'}</Text>
              </View>
            </View>

            <Text
              style={[
                styles.displayValue,
                numericQty <= 0 && styles.displayValueZero,
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {qtyText}
            </Text>

            <View style={styles.displayFooter}>
              <Text style={styles.lineTotalLabel}>{t('pos.qtyLineTotal')}</Text>
              <Text style={styles.lineTotalValue}>{formatLKR(lineTotal)}</Text>
            </View>
          </View>

          {/* Touchable Number Pad */}
          <View style={styles.keypad}>
            {KEYPAD_ROWS.map((row, rowIndex) => (
              <View key={`row-${rowIndex}`} style={styles.keyRow}>
                {row.map((digit) => (
                  <TouchableOpacity
                    key={digit}
                    style={styles.digitKey}
                    onPress={() => handleDigitPress(digit)}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.digitKeyText}>{digit}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            ))}

            {/* Bottom Number Row: Clear | 0 | Backspace */}
            <View style={styles.keyRow}>
              <TouchableOpacity
                style={styles.clearKey}
                onPress={handleClear}
                activeOpacity={0.7}
              >
                <Text style={styles.clearKeyText}>{t('pos.qtyClearBtn')}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.digitKey}
                onPress={() => handleDigitPress('0')}
                activeOpacity={0.7}
              >
                <Text style={styles.digitKeyText}>0</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.backspaceKey}
                onPress={handleBackspace}
                activeOpacity={0.7}
              >
                <Ionicons
                  name="backspace-outline"
                  size={24}
                  color={COLORS.primaryDark}
                />
              </TouchableOpacity>
            </View>

            {/* Green Confirm (Tick) Button */}
            <TouchableOpacity
              style={[
                styles.confirmTickBtn,
                numericQty <= 0 && styles.confirmTickBtnDisabled,
              ]}
              onPress={handleConfirm}
              disabled={numericQty <= 0}
              activeOpacity={0.85}
            >
              <Ionicons name="checkmark" size={28} color={COLORS.white} />
            </TouchableOpacity>
          </View>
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
    maxWidth: 360,
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 14,
  },
  itemTitleCol: {
    flex: 1,
  },
  itemName: {
    fontSize: 16.5,
    fontWeight: '800',
    color: COLORS.text,
    lineHeight: 22,
  },
  itemMeta: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: 3,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  displayBox: {
    backgroundColor: COLORS.primarySoft,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 14,
  },
  displayTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  displayLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  unitPill: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  unitPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  displayValue: {
    fontSize: 38,
    fontWeight: '900',
    color: COLORS.primaryDark,
    textAlign: 'center',
    marginVertical: 4,
  },
  displayValueZero: {
    color: COLORS.textMuted,
  },
  displayFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.primaryLight,
  },
  lineTotalLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  lineTotalValue: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.text,
  },
  keypad: {
    gap: 9,
  },
  keyRow: {
    flexDirection: 'row',
    gap: 9,
  },
  digitKey: {
    flex: 1,
    height: 54,
    borderRadius: 14,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  digitKeyText: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.text,
  },
  clearKey: {
    flex: 1,
    height: 54,
    borderRadius: 14,
    backgroundColor: COLORS.errorSoft,
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearKeyText: {
    fontSize: 14.5,
    fontWeight: '800',
    color: COLORS.error,
  },
  backspaceKey: {
    flex: 1,
    height: 54,
    borderRadius: 14,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmTickBtn: {
    height: 54,
    borderRadius: 14,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  confirmTickBtnDisabled: {
    opacity: 0.45,
  },
});

export default QuantityKeypadModal;
