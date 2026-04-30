'use client';

import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Teacher } from '@/types';
import { useCreateTeacher, useUpdateTeacher } from '@/hooks/useTeachers';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Select from '@/components/ui/Select';
import Modal from '@/components/ui/Modal';
import styles from '../teachers.module.css';

interface TeacherFormProps {
  isOpen: boolean;
  onClose: () => void;
  teacher?: Teacher | null;
}

export default function TeacherForm({ isOpen, onClose, teacher }: TeacherFormProps) {
  const { t } = useTranslation();

  const createMutation = useCreateTeacher();
  const updateMutation = useUpdateTeacher();

  const isEditing = !!teacher;
  const isLoading = createMutation.isPending || updateMutation.isPending;

  const [formData, setFormData] = useState<Partial<Teacher>>({
    name: '',
    email: '',
    phone: '',
    date_of_birth: '',
    currency: 'USD',
    hourly_rate: 0
  });

  useEffect(() => {
    if (teacher) {
      setFormData({
        name: teacher.name || '',
        email: teacher.email || '',
        phone: teacher.phone || '',
        date_of_birth: teacher.date_of_birth ? teacher.date_of_birth.split('T')[0] : '',
        currency: teacher.currency || 'USD',
        hourly_rate: teacher.hourly_rate || 0,
      });
    } else {
      setFormData({
        name: '',
        email: '',
        phone: '',
        date_of_birth: '',
        currency: 'USD',
        hourly_rate: 0,
      });
    }
  }, [teacher, isOpen]);

  const handleChange = (field: keyof Teacher, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const payload = { ...formData };

    if (isEditing && teacher) {
      await updateMutation.mutateAsync({ id: teacher.id, data: payload });
    } else {
      await createMutation.mutateAsync(payload);
    }

    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? t('teachers.edit', 'Edit Teacher') : t('teachers.add_new', 'Add Teacher')}
      size="lg"
    >
      <form onSubmit={handleSubmit}>
        <div className={styles.formSectionTitle}>{t('teacher_form.personal_info')}</div>
        <div className={styles.formGrid}>
          <Input
            label={t('teachers.name', 'Name')}
            value={formData.name}
            onChange={(e) => handleChange('name', e.target.value)}
            required
            fullWidth
          />

          <Input
            type="email"
            label={t('teachers.email', 'Email')}
            value={formData.email}
            onChange={(e) => handleChange('email', e.target.value)}
            required
            dir="ltr"
            fullWidth
          />

          <Input
            label={t('teachers.phone', 'Phone Number')}
            value={formData.phone}
            onChange={(e) => handleChange('phone', e.target.value)}
            dir="ltr"
            fullWidth
          />

          <Input
            type="date"
            label={t('teacher_form.date_of_birth')}
            value={formData.date_of_birth}
            onChange={(e) => handleChange('date_of_birth', e.target.value)}
            fullWidth
          />
        </div>

        <div className={styles.formSectionTitle} style={{ marginTop: '1.5rem' }}>{t('teacher_form.details')}</div>
        <div className={styles.formGrid}>
          <Input
            type="number"
            label={t('teachers.hourly_rate', 'Hourly Rate')}
            value={formData.hourly_rate}
            onChange={(e) => handleChange('hourly_rate', e.target.value)}
            dir="ltr"
            fullWidth
          />

          <Select
            label={t('teacher_form.currency')}
            options={[
              { value: 'USD', label: t('teacher_form.usd') },
              { value: 'EUR', label: t('teacher_form.eur') },
              { value: 'EGP', label: t('teacher_form.egp') },
            ]}
            value={formData.currency}
            onChange={(val) => handleChange('currency', val)}
            fullWidth
          />

          {!isEditing && (
            <Input
              type="password"
              label={t('teacher_form.password')}
              onChange={(e) => handleChange('password' as keyof Teacher, e.target.value)}
              fullWidth
              required
            />
          )}
        </div>

        <div className={styles.formActions}>
          <Button variant="secondary" onClick={onClose} type="button">
            {t('common.cancel', 'Cancel')}
          </Button>
          <Button variant="primary" type="submit" isLoading={isLoading}>
            {t('common.save', 'Save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
