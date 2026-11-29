import React, { useCallback, useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { useAuth } from '../src/context/AuthContext';
import ScreenHeader from '../src/components/common/ScreenHeader';
import AppInput from '../src/components/common/AppInput';
import AppButton from '../src/components/common/AppButton';
import StatusBanner from '../src/components/common/StatusBanner';
import { COLORS } from '../src/theme/colors';

const EMAIL_REGEX = /^\S+@\S+\.\S+$/;
const PHONE_REGEX = /^0\d{9}$/;

export default function ProfileScreen() {
  const router = useRouter();
  const { user, refreshProfile, updateProfile, changePassword, logout } = useAuth();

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
      setProfileFeedback({ type: 'error', message: 'Owner name is required.' });
      return;
    }

    if (!trimmedEmail && !trimmedPhone) {
      setProfileFeedback({
        type: 'error',
        message: 'Account must have at least an email or a 10-digit phone number.',
      });
      return;
    }

    if (trimmedEmail && !EMAIL_REGEX.test(trimmedEmail)) {
      setProfileFeedback({ type: 'error', message: 'Please enter a valid email address.' });
      return;
    }

    if (trimmedPhone && !PHONE_REGEX.test(trimmedPhone)) {
      setProfileFeedback({
        type: 'error',
        message: 'Phone number must be 10 digits starting with 0 (e.g. 0771234567).',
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
      setProfileFeedback({ type: 'success', message: 'Profile updated successfully.' });
    } catch (err) {
      setProfileFeedback({
        type: 'error',
        message: err.message || 'Failed to update profile.',
      });
    } finally {
      setProfileSaving(false);
    }
  };

  const handleChangePassword = async () => {
    setPasswordFeedback({ type: '', message: '' });

    if (!isGoogleOnly && !currentPassword) {
      setPasswordFeedback({ type: 'error', message: 'Current password is required.' });
      return;
    }

    if (newPassword.length < 6) {
      setPasswordFeedback({
        type: 'error',
        message: 'New password must be at least 6 characters.',
      });
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setPasswordFeedback({ type: 'error', message: 'New passwords do not match.' });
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
          ? 'Password set! You can now sign in with email/phone or Google.'
          : 'Password updated successfully.',
      });
    } catch (err) {
      setPasswordFeedback({
        type: 'error',
        message: err.message || 'Failed to update password.',
      });
    } finally {
      setPasswordSaving(false);
    }
  };

  const providerLabel =
    user?.authProvider === 'both'
      ? 'Google & Password'
      : user?.authProvider === 'google'
      ? 'Google Sign-In'
      : 'Email / Phone';

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScreenHeader
        title="Shop & Owner Profile"
        subtitle="Manage receipt info & account security"
        onBack={() => router.back()}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />
          }
          showsVerticalScrollIndicator={false}
        >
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

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Shop & Owner Information</Text>
            <Text style={styles.cardSubtitle}>
              Your shop name and address appear on printed customer bills.
            </Text>

            <StatusBanner
              type={profileFeedback.type}
              message={profileFeedback.message}
            />

            <AppInput
              label="Owner Name *"
              value={name}
              onChangeText={setName}
              placeholder="Your full name"
              icon="person-outline"
              autoCapitalize="words"
            />

            <AppInput
              label="Email Address"
              value={email}
              onChangeText={setEmail}
              placeholder="owner@shop.lk"
              icon="mail-outline"
              keyboardType="email-address"
            />

            <AppInput
              label="Phone Number"
              value={phone}
              onChangeText={setPhone}
              placeholder="0771234567"
              icon="call-outline"
              keyboardType="phone-pad"
              maxLength={10}
            />

            <AppInput
              label="Shop Name"
              value={shopName}
              onChangeText={setShopName}
              placeholder="e.g. Perera Super Stores"
              icon="storefront-outline"
              autoCapitalize="words"
            />

            <AppInput
              label="Shop Address"
              value={shopAddress}
              onChangeText={setShopAddress}
              placeholder="No. 42, Main Street, Kandy"
              icon="location-outline"
              autoCapitalize="sentences"
              multiline
            />

            <AppButton
              title="Save Changes"
              onPress={handleSaveProfile}
              loading={profileSaving}
              icon="save-outline"
            />
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              {isGoogleOnly ? 'Set a Password' : 'Change Password'}
            </Text>
            <Text style={styles.cardSubtitle}>
              {isGoogleOnly
                ? 'Your account was created with Google. Set a password if you also want to sign in with email or phone.'
                : 'Keep your shop account secure with a strong password.'}
            </Text>

            <StatusBanner
              type={passwordFeedback.type}
              message={passwordFeedback.message}
            />

            {!isGoogleOnly ? (
              <AppInput
                label="Current Password"
                value={currentPassword}
                onChangeText={setCurrentPassword}
                placeholder="Enter current password"
                icon="lock-closed-outline"
                secureTextEntry
              />
            ) : null}

            <AppInput
              label="New Password"
              value={newPassword}
              onChangeText={setNewPassword}
              placeholder="Minimum 6 characters"
              icon="key-outline"
              secureTextEntry
            />

            <AppInput
              label="Confirm New Password"
              value={confirmNewPassword}
              onChangeText={setConfirmNewPassword}
              placeholder="Re-enter new password"
              icon="shield-checkmark-outline"
              secureTextEntry
            />

            <AppButton
              title={isGoogleOnly ? 'Set Password' : 'Update Password'}
              onPress={handleChangePassword}
              variant="secondary"
              loading={passwordSaving}
              icon="lock-open-outline"
            />
          </View>

          <AppButton
            title="Sign Out"
            onPress={logout}
            variant="danger"
            icon="log-out-outline"
            style={styles.logoutButton}
          />
        </ScrollView>
      </KeyboardAvoidingView>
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
    paddingBottom: 40,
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
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  cardSubtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 3,
    marginBottom: 16,
    lineHeight: 18,
  },
  logoutButton: {
    marginTop: 4,
  },
});
