'use client';

import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PaymentStatus } from '@/types';
import { useCreatePaymentStatus, useUpdatePaymentStatus } from '@/hooks/useSettings';
import Modal from '@/components/ui/Modal';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import styles from '../settings.module.css';

interface PaymentStatusFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  status?: PaymentStatus | null;
}

export default function PaymentStatusFormModal({ isOpen, onClose, status }: PaymentStatusFormModalProps) {
  const { t } = useTranslation();
  const createMutation = useCreatePaymentStatus();
  const updateMutation = useUpdatePaymentStatus();

  const [formData, setFormData] = useState<Partial<PaymentStatus>>({
    name: '',
    display_name: '',
    color: '#3b82f6',
    sort_order: 0,
    is_active: true,
  });

  useEffect(() => {
    if (status) {
      setFormData({
        name: status.name,
        display_name: status.display_name,
        color: status.color || '#3b82f6',
        sort_order: status.sort_order,
        is_active: status.is_active,
      });
    } else {
      setFormData({
        name: '',
        display_name: '',
        color: '#3b82f6',
        sort_order: 0,
        is_active: true,
      });
    }
  }, [status, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (status) {
        await updateMutation.mutateAsync({ id: status.id, data: formData });
      } else {
        await createMutation.mutateAsync(formData);
      }
      onClose();
    } catch (err) {
      // Handled in mutation
    }
  };

  const isLoading = createMutation.isPending || updateMutation.isPending;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={status ? t('settings.edit_payment_status') : t('settings.add_new_payment_status')}
      size="md"
    >
      <form onSubmit={handleSubmit} className={styles.formStack}>

        <div className={styles.formRow}>
          <Input
            label={t('settings.status_code_label')}
            value={formData.name || ''}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            required
            fullWidth
            placeholder={t('settings.status_code_placeholder')}
          />
          <Input
            label={t('settings.display_name_label')}
            value={formData.display_name || ''}
            onChange={(e) => setFormData({ ...formData, display_name: e.target.value })}
            required
            fullWidth
            placeholder={t('settings.display_name_placeholder')}
          />
        </div>

        <div className={styles.formRow}>
          <div className={styles.formField}>
            <label className={styles.formLabel}>{t('settings.color_badge')}</label>
            <input
              type="color"
              value={formData.color || '#3b82f6'}
              onChange={(e) => setFormData({ ...formData, color: e.target.value })}
              className={styles.formColorPicker}
            />
          </div>
          <Input
            type="number"
            label={t('settings.sort_order_label')}
            value={formData.sort_order ?? 0}
            onChange={(e) => setFormData({ ...formData, sort_order: Number(e.target.value) })}
            fullWidth
          />
        </div>

        <div className={styles.checkboxRow}>
          <input
            type="checkbox"
            id="status_is_active"
            checked={formData.is_active}
            onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
          />
          <label htmlFor="status_is_active" style={{ color: 'var(--text-primary)', fontWeight: 500 }}>
            {t('settings.active_status')}
          </label>
        </div>

        <div className={styles.formFooter}>
          <Button variant="secondary" onClick={onClose} type="button" disabled={isLoading}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" disabled={isLoading}>
            {isLoading ? t('settings.saving') : t('settings.save_payment_status')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
