import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { useAuth } from '../src/context/AuthContext';
import { useLanguage } from '../src/context/LanguageContext';
import { usePrinter } from '../src/context/PrinterContext';
import { requestBluetoothPermissions } from '../src/services/printer';
import { LANGUAGES } from '../src/i18n/translations';
import { useGoogleDriveBackup } from '../src/hooks/useGoogleDriveBackup';
import ScreenHeader from '../src/components/common/ScreenHeader';
import BottomNav from '../src/components/common/BottomNav';
import AppInput from '../src/components/common/AppInput';
import AppButton from '../src/components/common/AppButton';
import StatusBanner from '../src/components/common/StatusBanner';
import { COLORS } from '../src/theme/colors';

const EMAIL_REGEX = /^\S+@\S+\.\S+$/;
const PHONE_REGEX = /^0\d{9}$/;

export default function ProfileScreen() {
  const router = useRouter();
  const { language, t } = useLanguage();
  const scrollRef = useRef(null);

  const scrollToPassword = useCallback(() => {
    setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 150);
  }, []);

  const {
    user,
    refreshProfile,
    updateProfile,
    changePassword,
    backupToGoogleDrive,
    disconnectGoogleDrive,
    logout,
  } = useAuth();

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
    printTest,
  } = usePrinter();

  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [shopName, setShopName] = useState(user?.shopName || '');
  const [shopAddress, setShopAddress] = useState(user?.shopAddress || '');

  const [profileSaving, setProfileSaving] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState({ type: '', message: '' });

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState({ type: '', message: '' });

  const [refreshing, setRefreshing] = useState(false);
  const [driveBusy, setDriveBusy] = useState(false);
  const [driveNeedsReconnect, setDriveNeedsReconnect] = useState(false);
  const [driveFeedback, setDriveFeedback] = useState({ type: '', message: '' });

  const [btFeedback, setBtFeedback] = useState({ type: '', message: '' });
  const [btScannedOnce, setBtScannedOnce] = useState(false);

  const currentLang = LANGUAGES.find((l) => l.code === language) || LANGUAGES[2];
  const appVersion = Constants.expoConfig?.version || '1.0.0';

  const handleDriveConnected = useCallback(() => {
    setDriveNeedsReconnect(false);
    setDriveFeedback({
      type: 'success',
      message: t('profile.driveConnectedMsg'),
    });
  }, [t]);

  const handleDriveError = useCallback((msg) => {
    setDriveFeedback({ type: 'error', message: msg });
  }, []);

  const {
    requestDrivePermission,
    loading: driveConnecting,
    disabled: driveConnectDisabled,
  } = useGoogleDriveBackup({
    onSuccess: handleDriveConnected,
    onError: handleDriveError,
  });

  const handleBackupNow = async () => {
    setDriveFeedback({ type: '', message: '' });
    try {
      setDriveBusy(true);
      const res = await backupToGoogleDrive();
      setDriveNeedsReconnect(false);
      const summary = res?.summary;
      setDriveFeedback({
        type: 'success',
        message: summary
          ? t('profile.driveBackupSuccessDetail', {
              products: summary.products ?? 0,
              bills: summary.bills ?? 0,
              suppliers: summary.suppliers ?? 0,
            })
          : t('profile.driveBackupSuccess', { fileName: res.fileName }),
      });
    } catch (err) {
      if (err.status === 401) {
        setDriveNeedsReconnect(true);
      }
      setDriveFeedback({
        type: 'error',
        message: err.message || t('profile.driveBackupFailed'),
      });
    } finally {
      setDriveBusy(false);
    }
  };

  const handleDisconnectDrive = async () => {
    setDriveFeedback({ type: '', message: '' });
    try {
      setDriveBusy(true);
      await disconnectGoogleDrive();
      setDriveNeedsReconnect(false);
      setDriveFeedback({
        type: 'info',
        message: t('profile.driveDisconnectedMsg'),
      });
    } catch (err) {
      setDriveFeedback({
        type: 'error',
        message: err.message || t('profile.driveDisconnectFailed'),
      });
    } finally {
      setDriveBusy(false);
    }
  };

  const handleBluetoothConnectAction = async () => {
    setBtFeedback({ type: '', message: '' });
    try {
      if (nativeBluetoothSupported) {
        const granted = await requestBluetoothPermissions();
        if (!granted) {
          setBtFeedback({
            type: 'error',
            message: t('profile.bluetoothPermissionDenied'),
          });
          return;
        }
        await refreshDevices();
        setBtScannedOnce(true);
      } else {
        await requestBluetoothPermissions().catch(() => false);
        const saved = await connectRawBtBridge();
        setBtFeedback({
          type: 'success',
          message: t('profile.bluetoothConnectedMsg', {
            name: saved?.name || '58mm Printer',
          }),
        });
      }
    } catch (err) {
      setBtFeedback({
        type: 'error',
        message: err.message || t('profile.bluetoothPermissionDenied'),
      });
    }
  };

  const handleSelectPairedDevice = async (device) => {
    setBtFeedback({ type: '', message: '' });
    try {
      const saved = await connectPrinter(device);
      setBtFeedback({
        type: 'success',
        message: t('profile.bluetoothConnectedMsg', {
          name: saved?.name || device.name,
        }),
      });
    } catch (err) {
      setBtFeedback({ type: 'error', message: err.message });
    }
  };

  const handleTestPrint = async () => {
    setBtFeedback({ type: '', message: '' });
    try {
      await printTest(user);
      setBtFeedback({ type: 'success', message: t('pos.printerTestOk') });
    } catch (err) {
      setBtFeedback({ type: 'error', message: err.message });
    }
  };

  const handleDisconnectBluetooth = async () => {
    setBtFeedback({ type: '', message: '' });
    await disconnectPrinter();
    setBtFeedback({
      type: 'info',
      message: t('profile.bluetoothDisconnectedMsg'),
    });
  };

  const driveConnected = Boolean(user?.googleDrive?.connected);
  const lastBackupText = user?.googleDrive?.lastBackupAt
    ? new Date(user.googleDrive.lastBackupAt).toLocaleString()
    : t('profile.neverBackedUp');

  useEffect(() => {
    setName(user?.name || '');
    setEmail(user?.email || '');
    setPhone(user?.phone || '');
    setShopName(user?.shopName || '');
    setShopAddress(user?.shopAddress || '');
  }, [user]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refreshProfile();
    } finally {
      setRefreshing(false);
    }
  }, [refreshProfile]);

  const isGoogleOnly = user?.authProvider === 'google';

  const handleSaveProfile = async () => {
    setProfileFeedback({ type: '', message: '' });

    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedPhone = phone.trim();

    if (!trimmedName) {
      setProfileFeedback({ type: 'error', message: t('register.errNameRequired') });
      return;
    }

    if (!trimmedEmail && !trimmedPhone) {
      setProfileFeedback({
        type: 'error',
        message: t('profile.errContactRequired'),
      });
      return;
    }

    if (trimmedEmail && !EMAIL_REGEX.test(trimmedEmail)) {
      setProfileFeedback({ type: 'error', message: t('register.errInvalidEmail') });
      return;
    }

    if (trimmedPhone && !PHONE_REGEX.test(trimmedPhone)) {
      setProfileFeedback({
        type: 'error',
        message: t('register.errInvalidPhone'),
      });
      return;
    }

    try {
      setProfileSaving(true);
      await updateProfile({
        name: trimmedName,
        email: trimmedEmail,
        phone: trimmedPhone,
        shopName: shopName.trim(),
        shopAddress: shopAddress.trim(),
      });
      setProfileFeedback({ type: 'success', message: t('profile.profileUpdated') });
    } catch (err) {
      setProfileFeedback({
        type: 'error',
        message: err.message || t('profile.profileFailed'),
      });
    } finally {
      setProfileSaving(false);
    }
  };

  const handleChangePassword = async () => {
    setPasswordFeedback({ type: '', message: '' });

    if (!isGoogleOnly && !currentPassword) {
      setPasswordFeedback({
        type: 'error',
        message: t('profile.errCurrentPasswordRequired'),
      });
      return;
    }

    if (newPassword.length < 6) {
      setPasswordFeedback({
        type: 'error',
        message: t('profile.errNewPasswordLength'),
      });
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setPasswordFeedback({
        type: 'error',
        message: t('profile.errPasswordMismatch'),
      });
      return;
    }

    try {
      setPasswordSaving(true);
      await changePassword({
        ...(currentPassword && { currentPassword }),
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPasswordFeedback({
        type: 'success',
        message: isGoogleOnly
          ? t('profile.passwordSetSuccess')
          : t('profile.passwordUpdatedSuccess'),
      });
    } catch (err) {
      setPasswordFeedback({
        type: 'error',
        message: err.message || t('profile.passwordFailed'),
      });
    } finally {
      setPasswordSaving(false);
    }
  };

  const providerLabel =
    user?.authProvider === 'both'
      ? t('profile.providerBoth')
      : user?.authProvider === 'google'
      ? t('profile.providerGoogle')
      : t('profile.providerLocal');

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        title={t('profile.headerTitle')}
        subtitle={t('profile.headerSubtitle')}
        onBack={user?.role === 'admin' ? () => router.back() : undefined}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={COLORS.primary}
            />
          }
          showsVerticalScrollIndicator={false}
        >
          {/* Shop Summary Header Card */}
          <View style={styles.summaryCard}>
            <View style={styles.summaryIcon}>
              <Ionicons name="storefront" size={24} color={COLORS.primary} />
            </View>
            <View style={styles.summaryTextWrap}>
              <Text style={styles.summaryName}>{user?.shopName || user?.name}</Text>
              <Text style={styles.summaryEmail}>{user?.email || user?.phone}</Text>
              <View style={styles.badgeRow}>
                <View style={styles.pill}>
                  <Text style={styles.pillText}>{providerLabel}</Text>
                </View>
                <View style={[styles.pill, styles.rolePill]}>
                  <Text style={[styles.pillText, styles.rolePillText]}>
                    {(user?.role || 'user').toUpperCase()}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* 1. App Language Card */}
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.cardTitle}>{t('profile.languageTitle')}</Text>
              <View style={[styles.pill, styles.rolePill]}>
                <Text style={[styles.pillText, styles.rolePillText]}>
                  {currentLang.nativeName}
                </Text>
              </View>
            </View>
            <Text style={styles.cardSubtitle}>{t('profile.languageSubtitle')}</Text>
            <AppButton
              title={t('profile.changeLanguageBtn')}
              onPress={() => router.push('/language?mode=change')}
              variant="outline"
              icon="language-outline"
            />
          </View>

          {/* 2. Bluetooth Printer Connection Card */}
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.cardTitle}>{t('profile.bluetoothTitle')}</Text>
              <View
                style={[
                  styles.statusIndicatorPill,
                  printerConnected
                    ? styles.driveConnectedPill
                    : styles.driveDisconnectedPill,
                ]}
              >
                <View
                  style={[
                    styles.statusDot,
                    printerConnected
                      ? styles.statusDotConnected
                      : styles.statusDotDisconnected,
                  ]}
                />
                <Text
                  style={[
                    styles.driveStatusText,
                    printerConnected
                      ? styles.driveConnectedText
                      : styles.driveDisconnectedText,
                  ]}
                >
                  {printerConnected
                    ? t('common.connected')
                    : t('common.notConnected')}
                </Text>
              </View>
            </View>

            <Text style={styles.cardSubtitle}>
              {printerConnected
                ? t('profile.bluetoothConnectedSub', {
                    name: connectedPrinter?.name || '58mm Printer',
                  })
                : t('profile.bluetoothDisconnectedSub')}
            </Text>

            <StatusBanner type={btFeedback.type} message={btFeedback.message} />

            {printerConnected ? (
              <View style={styles.driveButtonRow}>
                <AppButton
                  title={t('pos.printerTestBtn')}
                  onPress={handleTestPrint}
                  loading={printerPrinting}
                  icon="print-outline"
                  style={styles.driveHalfButton}
                />
                <AppButton
                  title={t('profile.disconnectBtn')}
                  onPress={handleDisconnectBluetooth}
                  variant="outline"
                  disabled={printerBusy || printerPrinting}
                  icon="unlink-outline"
                  style={styles.driveHalfButton}
                />
              </View>
            ) : (
              <>
                {!nativeBluetoothSupported ? (
                  <Text style={styles.btHintText}>{t('pos.printerExpoGoHint')}</Text>
                ) : null}

                <AppButton
                  title={
                    nativeBluetoothSupported
                      ? t('pos.printerScanBtn')
                      : t('pos.printerRawBtBtn')
                  }
                  onPress={handleBluetoothConnectAction}
                  loading={printerScanning || printerBusy}
                  icon="bluetooth-outline"
                />

                {nativeBluetoothSupported && btScannedOnce ? (
                  pairedDevices.length === 0 ? (
                    <Text style={styles.btEmptyText}>
                      {t('pos.printerNoPaired')}
                    </Text>
                  ) : (
                    <View style={styles.btDeviceList}>
                      {pairedDevices.map((dev) => (
                        <TouchableOpacity
                          key={dev.address}
                          style={styles.btDeviceRow}
                          onPress={() => handleSelectPairedDevice(dev)}
                          disabled={printerBusy}
                          activeOpacity={0.8}
                        >
                          <Ionicons
                            name="print-outline"
                            size={18}
                            color={COLORS.primary}
                          />
                          <View style={styles.btDeviceInfo}>
                            <Text style={styles.btDeviceName} numberOfLines={1}>
                              {dev.name}
                            </Text>
                            <Text style={styles.btDeviceAddress}>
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
                  )
                ) : null}
              </>
            )}
          </View>

          {/* 3. Google Drive Backup Card */}
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.cardTitle}>{t('profile.driveTitle')}</Text>
              <View
                style={[
                  styles.driveStatusPill,
                  driveConnected
                    ? styles.driveConnectedPill
                    : styles.driveDisconnectedPill,
                ]}
              >
                <Text
                  style={[
                    styles.driveStatusText,
                    driveConnected
                      ? styles.driveConnectedText
                      : styles.driveDisconnectedText,
                  ]}
                >
                  {driveConnected ? t('common.connected') : t('common.notConnected')}
                </Text>
              </View>
            </View>
            <Text style={styles.cardSubtitle}>
              {driveConnected
                ? t('profile.driveConnectedSub', {
                    email: user?.googleDrive?.email || user?.email,
                    lastBackup: lastBackupText,
                  })
                : t('profile.driveDisconnectedSub')}
            </Text>

            <StatusBanner
              type={driveFeedback.type}
              message={driveFeedback.message}
            />

            {driveConnected ? (
              <View style={styles.driveButtonRow}>
                {driveNeedsReconnect ? (
                  <AppButton
                    title={t('profile.reconnectDriveBtn')}
                    onPress={() => {
                      setDriveFeedback({ type: '', message: '' });
                      requestDrivePermission();
                    }}
                    loading={driveConnecting}
                    disabled={driveConnectDisabled}
                    icon="refresh-outline"
                    style={styles.driveHalfButton}
                  />
                ) : (
                  <AppButton
                    title={t('profile.backupNowBtn')}
                    onPress={handleBackupNow}
                    loading={driveBusy}
                    icon="cloud-upload-outline"
                    style={styles.driveHalfButton}
                  />
                )}
                <AppButton
                  title={t('profile.disconnectBtn')}
                  onPress={handleDisconnectDrive}
                  variant="outline"
                  disabled={driveBusy || driveConnecting}
                  icon="unlink-outline"
                  style={styles.driveHalfButton}
                />
              </View>
            ) : (
              <AppButton
                title={t('profile.connectDriveBtn')}
                onPress={() => {
                  setDriveFeedback({ type: '', message: '' });
                  requestDrivePermission();
                }}
                variant="secondary"
                loading={driveConnecting}
                disabled={driveConnectDisabled}
                icon="cloud-done-outline"
              />
            )}
          </View>

          {/* 4. Shop & Owner Information Card */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t('profile.shopInfoTitle')}</Text>
            <Text style={styles.cardSubtitle}>{t('profile.shopInfoSubtitle')}</Text>

            <StatusBanner
              type={profileFeedback.type}
              message={profileFeedback.message}
            />

            <AppInput
              label={t('profile.ownerNameLabel')}
              value={name}
              onChangeText={setName}
              placeholder={t('profile.ownerNamePlaceholder')}
              icon="person-outline"
              autoCapitalize="words"
            />

            <AppInput
              label={t('profile.emailLabel')}
              value={email}
              onChangeText={setEmail}
              placeholder={t('register.emailPlaceholder')}
              icon="mail-outline"
              keyboardType="email-address"
            />

            <AppInput
              label={t('profile.phoneLabel')}
              value={phone}
              onChangeText={setPhone}
              placeholder={t('register.phonePlaceholder')}
              icon="call-outline"
              keyboardType="phone-pad"
              maxLength={10}
            />

            <AppInput
              label={t('profile.shopNameLabel')}
              value={shopName}
              onChangeText={setShopName}
              placeholder={t('profile.shopNamePlaceholder')}
              icon="storefront-outline"
              autoCapitalize="words"
            />

            <AppInput
              label={t('profile.shopAddressLabel')}
              value={shopAddress}
              onChangeText={setShopAddress}
              placeholder={t('profile.shopAddressPlaceholder')}
              icon="location-outline"
              autoCapitalize="sentences"
            />

            <AppButton
              title={t('profile.saveChangesBtn')}
              onPress={handleSaveProfile}
              loading={profileSaving}
              icon="save-outline"
            />
          </View>

          {/* 5. Password Security Card */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              {isGoogleOnly
                ? t('profile.setPasswordTitle')
                : t('profile.changePasswordTitle')}
            </Text>
            <Text style={styles.cardSubtitle}>
              {isGoogleOnly
                ? t('profile.setPasswordSub')
                : t('profile.changePasswordSub')}
            </Text>

            <StatusBanner
              type={passwordFeedback.type}
              message={passwordFeedback.message}
            />

            {!isGoogleOnly ? (
              <AppInput
                label={t('profile.currentPasswordLabel')}
                value={currentPassword}
                onChangeText={setCurrentPassword}
                placeholder={t('profile.currentPasswordPlaceholder')}
                icon="lock-closed-outline"
                secureTextEntry
                onFocus={scrollToPassword}
              />
            ) : null}

            <AppInput
              label={t('profile.newPasswordLabel')}
              value={newPassword}
              onChangeText={setNewPassword}
              placeholder={t('profile.newPasswordPlaceholder')}
              icon="key-outline"
              secureTextEntry
              onFocus={scrollToPassword}
            />

            <AppInput
              label={t('profile.confirmNewPasswordLabel')}
              value={confirmNewPassword}
              onChangeText={setConfirmNewPassword}
              placeholder={t('profile.confirmNewPasswordPlaceholder')}
              icon="shield-checkmark-outline"
              secureTextEntry
              onFocus={scrollToPassword}
            />

            <AppButton
              title={
                isGoogleOnly
                  ? t('profile.setPasswordBtn')
                  : t('profile.updatePasswordBtn')
              }
              onPress={handleChangePassword}
              variant="secondary"
              loading={passwordSaving}
              icon="lock-open-outline"
            />
          </View>

          {/* Sign Out Button */}
          <AppButton
            title={t('profile.signOutBtn')}
            onPress={logout}
            variant="danger"
            icon="log-out-outline"
            style={styles.logoutButton}
          />

          {/* Centered Version Number */}
          <Text style={styles.versionText}>
            {t('common.appName')} · {t('profile.versionLabel', { version: appVersion })}
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>

      {user?.role !== 'admin' ? <BottomNav activeTab="profile" /> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 32,
  },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 16,
  },
  summaryIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  summaryTextWrap: {
    flex: 1,
  },
  summaryName: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
  },
  summaryEmail: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  pill: {
    backgroundColor: COLORS.surfaceMuted,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  pillText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  rolePill: {
    backgroundColor: COLORS.primarySoft,
  },
  rolePillText: {
    color: COLORS.primaryDark,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 16,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
    flexShrink: 1,
  },
  cardSubtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 3,
    marginBottom: 16,
    lineHeight: 18,
  },
  statusIndicatorPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusDotConnected: {
    backgroundColor: COLORS.accent,
  },
  statusDotDisconnected: {
    backgroundColor: COLORS.textMuted,
  },
  btHintText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 17,
    marginBottom: 12,
  },
  btEmptyText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 12,
    lineHeight: 17,
  },
  btDeviceList: {
    gap: 8,
    marginTop: 12,
  },
  btDeviceRow: {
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
  btDeviceInfo: {
    flex: 1,
  },
  btDeviceName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.text,
  },
  btDeviceAddress: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  driveStatusPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  driveConnectedPill: {
    backgroundColor: COLORS.successSoft,
  },
  driveDisconnectedPill: {
    backgroundColor: COLORS.surfaceMuted,
  },
  driveStatusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  driveConnectedText: {
    color: COLORS.accentDark,
  },
  driveDisconnectedText: {
    color: COLORS.textSecondary,
  },
  driveButtonRow: {
    flexDirection: 'row',
    gap: 10,
  },
  driveHalfButton: {
    flex: 1,
  },
  logoutButton: {
    marginTop: 4,
    marginHorizontal: 19,
  },
  versionText: {
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
    marginTop: 18,
  },
});
