import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useLanguage } from '../../context/LanguageContext';
import { supplierApi } from '../../services/api';
import { formatLKR } from '../../utils/barcode';
import AppButton from '../common/AppButton';
import AppInput from '../common/AppInput';
import StatusBanner from '../common/StatusBanner';
import { COLORS } from '../../theme/colors';

const SuppliersPanel = ({ suppliers = [], onChanged }) => {
  const { t } = useLanguage();

  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState(null);
  const [supplierCode, setSupplierCode] = useState('');
  const [name, setName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [mobile, setMobile] = useState('');
  const [address, setAddress] = useState('');
  const [creditLimit, setCreditLimit] = useState('');
  const [creditPeriod, setCreditPeriod] = useState('');
  const [discount, setDiscount] = useState('');

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const openNew = () => {
    setEditing(null);
    setSupplierCode('');
    setName('');
    setContactPerson('');
    setMobile('');
    setAddress('');
    setCreditLimit('');
    setCreditPeriod('');
    setDiscount('');
    setFormError('');
    setModalVisible(true);
  };

  const openEdit = (sup) => {
    setEditing(sup);
    setSupplierCode(sup.supplierCode || '');
    setName(sup.name || '');
    setContactPerson(sup.contactPerson || '');
    setMobile(sup.mobile || '');
    setAddress(sup.address || '');
    setCreditLimit(sup.creditLimit > 0 ? String(sup.creditLimit) : '');
    setCreditPeriod(sup.creditPeriod > 0 ? String(sup.creditPeriod) : '');
    setDiscount(sup.discount > 0 ? String(sup.discount) : '');
    setFormError('');
    setModalVisible(true);
  };

  const handleSave = async () => {
    setFormError('');
    if (!name.trim()) {
      setFormError('Supplier name is required.');
      return;
    }

    const payload = {
      supplierCode: supplierCode.trim().toUpperCase() || undefined,
      name: name.trim(),
      contactPerson: contactPerson.trim(),
      mobile: mobile.trim(),
      address: address.trim(),
      creditLimit: Number.parseFloat(creditLimit) || 0,
      creditPeriod: Number.parseInt(creditPeriod, 10) || 0,
      discount: Number.parseFloat(discount) || 0,
    };

    try {
      setSaving(true);
      if (editing?._id) {
        await supplierApi.update(editing._id, payload);
      } else {
        await supplierApi.create(payload);
      }
      setModalVisible(false);
      setFeedback({ type: 'success', message: t('inventoryErp.supplierSavedMsg') });
      await onChanged?.();
    } catch (err) {
      setFormError(err.message || 'Could not save the supplier. Please check the details and try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (sup) => {
    try {
      await supplierApi.remove(sup._id);
      setFeedback({ type: 'info', message: t('inventoryErp.supplierDeletedMsg') });
      await onChanged?.();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    }
  };

  return (
    <View style={styles.wrap}>
      <StatusBanner type={feedback.type} message={feedback.message} />

      <AppButton
        title={t('inventoryErp.addSupplierBtn')}
        icon="add-circle-outline"
        onPress={openNew}
      />

      {suppliers.length === 0 ? (
        <View style={styles.emptyCard}>
          <Ionicons name="business-outline" size={32} color={COLORS.primary} />
          <Text style={styles.emptyText}>{t('inventoryErp.suppliersEmpty')}</Text>
        </View>
      ) : (
        suppliers.map((sup) => (
          <View key={sup._id} style={styles.supCard}>
            <View style={styles.supTopRow}>
              <View style={styles.supInfo}>
                <View style={styles.codeBadge}>
                  <Text style={styles.codeBadgeText}>{sup.supplierCode}</Text>
                </View>
                <Text style={styles.supName}>{sup.name}</Text>
                <Text style={styles.supMeta}>
                  {sup.contactPerson ? `${sup.contactPerson} · ` : ''}
                  {sup.mobile || sup.address || '—'}
                </Text>
              </View>
              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={styles.iconBtn}
                  onPress={() => openEdit(sup)}
                >
                  <Ionicons name="create-outline" size={18} color={COLORS.primary} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.iconBtn, styles.delBtn]}
                  onPress={() => handleDelete(sup)}
                >
                  <Ionicons name="trash-outline" size={17} color={COLORS.error} />
                </TouchableOpacity>
              </View>
            </View>

            {sup.creditLimit > 0 || sup.creditPeriod > 0 || sup.discount > 0 ? (
              <View style={styles.termsRow}>
                {sup.creditLimit > 0 ? (
                  <Text style={styles.termChip}>
                    Limit: {formatLKR(sup.creditLimit)}
                  </Text>
                ) : null}
                {sup.creditPeriod > 0 ? (
                  <Text style={styles.termChip}>{sup.creditPeriod} days</Text>
                ) : null}
                {sup.discount > 0 ? (
                  <Text style={styles.termChip}>{sup.discount}% disc</Text>
                ) : null}
              </View>
            ) : null}
          </View>
        ))
      )}

      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.backdrop}
        >
          <View style={styles.sheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editing
                  ? t('inventoryErp.editSupplierTitle')
                  : t('inventoryErp.addSupplierBtn')}
              </Text>
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={() => setModalVisible(false)}
              >
                <Ionicons name="close" size={20} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.modalScroll}
            >
              <StatusBanner type="error" message={formError} />

              <AppInput
                label={t('inventoryErp.supplierCodeLabel')}
                value={supplierCode}
                onChangeText={setSupplierCode}
                placeholder="Auto (e.g. SUP-001)"
                icon="code-outline"
                autoCapitalize="characters"
              />
              <AppInput
                label={t('inventoryErp.supplierNameLabel')}
                value={name}
                onChangeText={setName}
                placeholder="e.g. Lanka Distributors"
                icon="business-outline"
                autoCapitalize="words"
              />
              <AppInput
                label={t('inventoryErp.contactPersonLabel')}
                value={contactPerson}
                onChangeText={setContactPerson}
                placeholder="e.g. Sunil Perera"
                icon="person-outline"
                autoCapitalize="words"
              />
              <AppInput
                label={t('inventoryErp.mobileLabel')}
                value={mobile}
                onChangeText={setMobile}
                placeholder="0771234567"
                icon="call-outline"
                keyboardType="phone-pad"
              />
              <AppInput
                label={t('inventoryErp.addressLabel')}
                value={address}
                onChangeText={setAddress}
                placeholder="Colombo"
                icon="location-outline"
              />
              <View style={styles.twoCol}>
                <View style={styles.col}>
                  <AppInput
                    label={t('inventoryErp.creditLimitLabel')}
                    value={creditLimit}
                    onChangeText={setCreditLimit}
                    placeholder="0"
                    keyboardType="decimal-pad"
                  />
                </View>
                <View style={styles.col}>
                  <AppInput
                    label={t('inventoryErp.creditPeriodLabel')}
                    value={creditPeriod}
                    onChangeText={setCreditPeriod}
                    placeholder="30"
                    keyboardType="number-pad"
                  />
                </View>
              </View>
              <AppInput
                label={t('inventoryErp.discountPctLabel')}
                value={discount}
                onChangeText={setDiscount}
                placeholder="0"
                keyboardType="decimal-pad"
              />

              <View style={styles.footerRow}>
                <AppButton
                  title={t('inventory.cancelBtn')}
                  variant="outline"
                  onPress={() => setModalVisible(false)}
                  style={styles.halfBtn}
                />
                <AppButton
                  title={t('common.save')}
                  onPress={handleSave}
                  loading={saving}
                  style={styles.halfBtn}
                />
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    gap: 12,
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 28,
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyText: {
    fontSize: 13.5,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  supCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  supTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  supInfo: {
    flex: 1,
  },
  codeBadge: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginBottom: 4,
  },
  codeBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  supName: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.text,
  },
  supMeta: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 6,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  delBtn: {
    backgroundColor: COLORS.errorSoft,
  },
  termsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  termChip: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.accentDark,
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 30, 69, 0.58)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '88%',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.text,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalScroll: {
    padding: 20,
    paddingBottom: 32,
  },
  twoCol: {
    flexDirection: 'row',
    gap: 10,
  },
  col: {
    flex: 1,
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

export default SuppliersPanel;
