import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../theme/colors';

const TONES = {
  error: {
    bg: COLORS.errorSoft,
    border: '#FECACA',
    color: COLORS.error,
    icon: 'alert-circle-outline',
  },
  success: {
    bg: COLORS.successSoft,
    border: COLORS.accentBorder,
    color: COLORS.accentDark,
    icon: 'checkmark-circle-outline',
  },
  info: {
    bg: COLORS.infoSoft,
    border: COLORS.primaryLight,
    color: COLORS.info,
    icon: 'information-circle-outline',
  },
};

const StatusBanner = ({ type = 'error', message }) => {
  if (!message) return null;
  const tone = TONES[type] || TONES.error;

  return (
    <View style={[styles.container, { backgroundColor: tone.bg, borderColor: tone.border }]}>
      <Ionicons name={tone.icon} size={18} color={tone.color} style={styles.icon} />
      <Text style={[styles.text, { color: tone.color }]}>{message}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
  },
  icon: {
    marginRight: 8,
  },
  text: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 18,
  },
});

export default StatusBanner;
