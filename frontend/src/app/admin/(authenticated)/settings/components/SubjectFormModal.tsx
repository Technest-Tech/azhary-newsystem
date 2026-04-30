'use client';

import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Subject } from '@/types';
import { useCreateSubject, useUpdateSubject } from '@/hooks/useSettings';
import Modal from '@/components/ui/Modal';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import styles from '../settings.module.css';

interface SubjectFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  subject?: Subject | null;
}

export default function SubjectFormModal({ isOpen, onClose, subject }: SubjectFormModalProps) {
  const { t } = useTranslation();
  const createMutation = useCreateSubject();
  const updateMutation = useUpdateSubject();

  const [formData, setFormData] = useState<Partial<Subject>>({
    name: '',
    description: '',
    is_active: true,
  });

  useEffect(() => {
    if (subject) {
      setFormData({
        name: subject.name,
        description: subject.description || '',
        is_active: subject.is_active,
      });
    } else {
      setFormData({
        name: '',
        description: '',
        is_active: true,
      });
    }
  }, [subject, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (subject) {
        await updateMutation.mutateAsync({ id: subject.id, data: formData });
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
      title={subject ? t('settings.edit_subject') : t('settings.add_new_subject')}
      size="md"
    >
      <form onSubmit={handleSubmit} className={styles.formStack}>
        <Input
          label={t('settings.subject_name_label')}
          value={formData.name || ''}
          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          required
          fullWidth
          placeholder={t('settings.subject_name_placeholder')}
        />

        <div className={styles.formField}>
          <label className={styles.formLabel}>{t('settings.description_label')}</label>
          <textarea
            className={styles.formTextarea}
            rows={3}
            value={formData.description || ''}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            placeholder={t('settings.brief_description')}
          />
        </div>

        <div className={styles.checkboxRow}>
          <input
            type="checkbox"
            id="is_active"
            checked={formData.is_active}
            onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
          />
          <label htmlFor="is_active" style={{ color: 'var(--text-primary)', fontWeight: 500 }}>
            {t('settings.active_subject')}
          </label>
        </div>

        <div className={styles.formFooter}>
          <Button variant="secondary" onClick={onClose} type="button" disabled={isLoading}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" disabled={isLoading}>
            {isLoading ? t('settings.saving') : t('settings.save_subject')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
