import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useLanguage } from '../../context/LanguageContext';
import { formatLKR } from '../../utils/barcode';
import { COLORS } from '../../theme/colors';

const KEYPAD_ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
];

const MAX_DIGITS = 8;

const CashKeypadModal = ({
  visible,
  mode = 'cash',
  billTotal = 0,
  initialAmount = '',
  onConfirm,
  onClose,
}) => {
  const { t } = useLanguage();
  const [amountText, setAmountText] = useState('0');
  const [isDefault, setIsDefault] = useState(true);

  const isDiscountMode = mode === 'discount';

  useEffect(() => {
    if (visible) {
      const parsed = Math.round(Number.parseFloat(initialAmount) || 0);
      setAmountText(parsed > 0 ? String(parsed) : '0');
      setIsDefault(true);
    }
  }, [visible, initialAmount, mode]);

  if (!visible) return null;

  const numericValue = Number.parseFloat(amountText) || 0;
  const clampedDiscount = Math.min(billTotal, Math.max(0, numericValue));
  const netAfterDiscount = Math.max(0, billTotal - clampedDiscount);
  const changeAmount = Math.max(0, numericValue - billTotal);
  const isShort = !isDiscountMode && numericValue > 0 && numericValue < billTotal;
  const isOverSubtotal = isDiscountMode && numericValue > billTotal;
  const confirmDisabled = !isDiscountMode && numericValue <= 0;

  const handleDigitPress = (digit) => {
    if (isDefault) {
      setAmountText(digit === '0' ? '0' : digit);
      setIsDefault(false);
      return;
    }

    setAmountText((prev) => {
      if (prev === '0') return digit;
      if (prev.length >= MAX_DIGITS) return prev;
      return `${prev}${digit}`;
    });
  };

  const handleBackspace = () => {
    setIsDefault(false);
    setAmountText((prev) => {
      if (prev.length <= 1) return '0';
      return prev.slice(0, -1);
    });
  };

  const handleClear = () => {
    setIsDefault(false);
    setAmountText('0');
  };

  const handleConfirm = () => {
    if (confirmDisabled) return;
    if (isDiscountMode) {
      onConfirm?.(clampedDiscount > 0 ? String(clampedDiscount) : '');
    } else {
      onConfirm?.(String(numericValue));
    }
  };

  return (
    <View style={styles.backdrop}>
      <View style={styles.card}>
        {/* Header */}
        <View style={styles.headerRow}>
          <View style={styles.titleCol}>
            <Text style={styles.title}>
              {isDiscountMode
                ? t('sales.discountLabel')
                : t('pos.cashReceivedLabel')}
            </Text>
            <Text style={styles.subtitle}>
              {isDiscountMode ? t('sales.subtotalLabel') : t('pos.totalLabel')}:{' '}
              {formatLKR(billTotal)}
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

        {/* Display Box (non-editable so device keyboard never opens) */}
        <View style={styles.displayBox}>
          <View style={styles.displayTopRow}>
            <Text style={styles.displayLabel}>
              {isDiscountMode
                ? t('sales.discountLabel')
                : t('sales.cashReceived')}
            </Text>
            <View style={styles.currencyPill}>
              <Text style={styles.currencyPillText}>Rs.</Text>
            </View>
          </View>

          <Text
            style={[
              styles.displayValue,
              numericValue <= 0 && styles.displayValueZero,
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {numericValue > 0 ? numericValue.toLocaleString() : '0'}
          </Text>

          <View style={styles.displayFooter}>
            <Text style={styles.changeLabel}>
              {isDiscountMode ? t('pos.totalLabel') : t('pos.changeLabel')}
            </Text>
            <Text
              style={[
                styles.changeValue,
                (isShort || isOverSubtotal) && styles.changeValueShort,
              ]}
            >
              {formatLKR(isDiscountMode ? netAfterDiscount : changeAmount)}
            </Text>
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
              confirmDisabled && styles.confirmTickBtnDisabled,
            ]}
            onPress={handleConfirm}
            disabled={confirmDisabled}
            activeOpacity={0.85}
          >
            <Ionicons name="checkmark" size={28} color={COLORS.white} />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 50,
    backgroundColor: 'rgba(11, 30, 69, 0.65)',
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
  titleCol: {
    flex: 1,
  },
  title: {
    fontSize: 16.5,
    fontWeight: '800',
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.primary,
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
  currencyPill: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  currencyPillText: {
    fontSize: 11,
    fontWeight: '800',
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
  changeLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  changeValue: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.accentDark,
  },
  changeValueShort: {
    color: COLORS.warning,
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

export default CashKeypadModal;
