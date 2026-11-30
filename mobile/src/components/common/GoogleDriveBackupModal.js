import React, { useCallback, useState } from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useAuth } from '../../context/AuthContext';
import { useGoogleDriveBackup } from '../../hooks/useGoogleDriveBackup';
import AppButton from './AppButton';
import StatusBanner from './StatusBanner';
import { COLORS } from '../../theme/colors';

const GoogleDriveBackupModal = ({ visible, onClose }) => {
  const { user, dismissDriveBackupPrompt } = useAuth();
  const [error, setError] = useState('');

  const handleSuccess = useCallback(() => {
    setError('');
    onClose?.();
  }, [onClose]);

  const handleError = useCallback((msg) => {
    setError(msg);
  }, []);

  const { requestDrivePermission, loading, disabled } = useGoogleDriveBackup({
    onSuccess: handleSuccess,
    onError: handleError,
  });

  const handleSkip = async () => {
    setError('');
    await dismissDriveBackupPrompt();
    onClose?.();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={handleSkip}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <TouchableOpacity
            style={styles.closeIcon}
            onPress={handleSkip}
            disabled={loading}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="close" size={20} color={COLORS.textSecondary} />
          </TouchableOpacity>

          <View style={styles.iconRow}>
            <View style={styles.driveIconBadge}>
              <Ionicons name="cloud-upload-outline" size={30} color={COLORS.primary} />
            </View>
            <View style={styles.storagePill}>
              <Ionicons name="sparkles" size={13} color={COLORS.accent} />
              <Text style={styles.storagePillText}>FREE 15 GB GOOGLE DRIVE</Text>
            </View>
          </View>

          <Text style={styles.title}>Back up your shop data to Google Drive?</Text>

          <Text style={styles.description}>
            Allow Kade Potha to use your Google account&apos;s free 15 GB Google Drive to
            safely store your inventory, bills, and sales backups in a private{' '}
            <Text style={styles.bold}>Kade Potha Backups</Text> folder.
          </Text>

          {user?.email ? (
            <View style={styles.accountBox}>
              <Ionicons name="logo-google" size={16} color="#DB4437" />
              <Text style={styles.accountEmail} numberOfLines={1}>
                {user.email}
              </Text>
            </View>
          ) : null}

          <View style={styles.featureList}>
            <View style={styles.featureRow}>
              <Ionicons name="checkmark-circle" size={17} color={COLORS.success} />
              <Text style={styles.featureText}>
                Uses your own free 15 GB Google Drive storage
              </Text>
            </View>
            <View style={styles.featureRow}>
              <Ionicons name="checkmark-circle" size={17} color={COLORS.success} />
              <Text style={styles.featureText}>
                Access limited strictly to Kade Potha backup files only
              </Text>
            </View>
            <View style={styles.featureRow}>
              <Ionicons name="checkmark-circle" size={17} color={COLORS.success} />
              <Text style={styles.featureText}>
                You can back up or disconnect anytime in Profile
              </Text>
            </View>
          </View>

          <StatusBanner type="error" message={error} />

          <AppButton
            title="Allow Google Drive Backup"
            onPress={() => {
              setError('');
              requestDrivePermission();
            }}
            loading={loading}
            disabled={disabled}
            icon="cloud-done-outline"
            style={styles.allowButton}
          />

          <AppButton
            title="Not Now"
            onPress={handleSkip}
            variant="outline"
            disabled={loading}
          />
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.58)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    padding: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 8,
  },
  closeIcon: {
    position: 'absolute',
    top: 16,
    right: 16,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  iconRow: {
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 14,
  },
  driveIconBadge: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  storagePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  storagePillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#92400E',
    letterSpacing: 0.4,
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
    color: COLORS.text,
    textAlign: 'center',
    marginBottom: 8,
  },
  description: {
    fontSize: 13.5,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 14,
  },
  bold: {
    fontWeight: '700',
    color: COLORS.text,
  },
  accountBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 14,
  },
  accountEmail: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
  },
  featureList: {
    backgroundColor: COLORS.background,
    borderRadius: 14,
    padding: 12,
    gap: 8,
    marginBottom: 16,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  featureText: {
    flex: 1,
    fontSize: 12.5,
    color: COLORS.textSecondary,
    lineHeight: 17,
  },
  allowButton: {
    marginBottom: 10,
  },
});

export default GoogleDriveBackupModal;
