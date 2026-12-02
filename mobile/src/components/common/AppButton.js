import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../theme/colors';

const VARIANT_STYLES = {
  primary: {
    container: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
    text: { color: COLORS.white },
    spinner: COLORS.white,
  },
  secondary: {
    container: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primaryLight },
    text: { color: COLORS.primaryDark },
    spinner: COLORS.primaryDark,
  },
  outline: {
    container: { backgroundColor: COLORS.surface, borderColor: COLORS.borderStrong },
    text: { color: COLORS.text },
    spinner: COLORS.text,
  },
  danger: {
    container: { backgroundColor: COLORS.errorSoft, borderColor: '#FECACA' },
    text: { color: COLORS.error },
    spinner: COLORS.error,
  },
};

const AppButton = ({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  icon,
  style,
}) => {
  const palette = VARIANT_STYLES[variant] || VARIANT_STYLES.primary;
  const isDisabled = disabled || loading;

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      disabled={isDisabled}
      style={[
        styles.button,
        palette.container,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={palette.spinner} />
      ) : (
        <View style={styles.content}>
          {icon ? (
            <Ionicons
              name={icon}
              size={19}
              color={palette.text.color}
              style={styles.icon}
            />
          ) : null}
          <Text style={[styles.text, palette.text]}>{title}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    minHeight: 50,
    borderRadius: 12,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 18,
  },
  disabled: {
    opacity: 0.6,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    marginRight: 8,
  },
  text: {
    fontSize: 15,
    fontWeight: '700',
  },
});

export default AppButton;
