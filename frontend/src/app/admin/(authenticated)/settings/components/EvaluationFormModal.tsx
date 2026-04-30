'use client';

import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Evaluation } from '@/types';
import { useCreateEvaluation, useUpdateEvaluation } from '@/hooks/useSettings';
import Modal from '@/components/ui/Modal';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import styles from '../settings.module.css';

interface EvaluationFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  evaluation?: Evaluation | null;
}

export default function EvaluationFormModal({ isOpen, onClose, evaluation }: EvaluationFormModalProps) {
  const { t } = useTranslation();
  const createMutation = useCreateEvaluation();
  const updateMutation = useUpdateEvaluation();

  const [formData, setFormData] = useState<Partial<Evaluation>>({
    name: '',
    description: '',
    min_percentage: 0,
    max_percentage: 100,
    icon: 'star',
    color: '#8b5cf6',
    sort_order: 0,
    is_active: true,
  });

  useEffect(() => {
    if (evaluation) {
      setFormData({
        name: evaluation.name,
        description: evaluation.description || '',
        min_percentage: evaluation.min_percentage,
        max_percentage: evaluation.max_percentage,
        icon: evaluation.icon || 'star',
        color: evaluation.color || '#8b5cf6',
        sort_order: evaluation.sort_order,
        is_active: evaluation.is_active,
      });
    } else {
      setFormData({
        name: '',
        description: '',
        min_percentage: null,
        max_percentage: null,
        icon: 'star',
        color: '#8b5cf6',
        sort_order: 0,
        is_active: true,
      });
    }
  }, [evaluation, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (evaluation) {
        await updateMutation.mutateAsync({ id: evaluation.id, data: formData });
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
      title={evaluation ? t('settings.edit_evaluation') : t('settings.add_new_evaluation')}
      size="md"
    >
      <form onSubmit={handleSubmit} className={styles.formStack}>

        <div className={styles.formRow}>
          <Input
            label={t('settings.evaluation_name_label')}
            value={formData.name || ''}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            required
            fullWidth
            placeholder={t('settings.evaluation_name_placeholder')}
          />
          <Input
            label={t('settings.description_label')}
            value={formData.description || ''}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            fullWidth
            placeholder={t('settings.evaluation_desc_placeholder')}
          />
        </div>

        <div className={styles.formRow}>
          <Input
            type="number"
            label={t('settings.min_percentage')}
            value={formData.min_percentage ?? ''}
            onChange={(e) => setFormData({ ...formData, min_percentage: e.target.value ? Number(e.target.value) : null })}
            fullWidth
            placeholder="0"
            min={0}
            max={100}
          />
          <Input
            type="number"
            label={t('settings.max_percentage')}
            value={formData.max_percentage ?? ''}
            onChange={(e) => setFormData({ ...formData, max_percentage: e.target.value ? Number(e.target.value) : null })}
            fullWidth
            placeholder="100"
            min={0}
            max={100}
          />
        </div>

        <div className={styles.formRow}>
          <Input
            label={t('settings.icon_label')}
            value={formData.icon || ''}
            onChange={(e) => setFormData({ ...formData, icon: e.target.value })}
            fullWidth
            placeholder={t('settings.icon_placeholder')}
          />
          <div className={styles.formField}>
            <label className={styles.formLabel}>{t('settings.color')}</label>
            <input
              type="color"
              value={formData.color || '#8b5cf6'}
              onChange={(e) => setFormData({ ...formData, color: e.target.value })}
              className={styles.formColorPicker}
            />
          </div>
        </div>

        <div className={styles.formRow}>
          <Input
            type="number"
            label={t('settings.sort_order_label')}
            value={formData.sort_order ?? 0}
            onChange={(e) => setFormData({ ...formData, sort_order: Number(e.target.value) })}
            fullWidth
          />
          <div className={styles.formAlignEnd}>
            <div className={styles.checkboxRow}>
              <input
                type="checkbox"
                id="eval_is_active"
                checked={formData.is_active}
                onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
              />
              <label htmlFor="eval_is_active" style={{ color: 'var(--text-primary)', fontWeight: 500 }}>
                {t('settings.active_label')}
              </label>
            </div>
          </div>
        </div>

        <div className={styles.formFooter}>
          <Button variant="secondary" onClick={onClose} type="button" disabled={isLoading}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" disabled={isLoading}>
            {isLoading ? t('settings.saving') : t('settings.save_evaluation')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
