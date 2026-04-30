'use client';

import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Course } from '@/types';
import { useSubmitEvaluation } from '@/hooks/useTeacherDashboard';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Select from '@/components/ui/Select';
import Modal from '@/components/ui/Modal';

interface EvaluationModalProps {
  isOpen: boolean;
  onClose: () => void;
  course: Course | null;
}

export default function EvaluationModal({ isOpen, onClose, course }: EvaluationModalProps) {
  const { t } = useTranslation();
  const submitMutation = useSubmitEvaluation();

  const [formData, setFormData] = useState({
    status: 'Present',
    content: '',
    homework: '',
    notes: '',
  });

  const [image, setImage] = useState<File | null>(null);

  useEffect(() => {
    if (course) {
      setFormData({
        status: course.status || 'Present',
        content: course.content || '',
        homework: course.homework || '',
        notes: course.notes || '',
      });
      setImage(null);
    }
  }, [course, isOpen]);

  const handleChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!course) return;

    // Use FormData to allow image uploads
    const payload = new FormData();
    payload.append('_method', 'POST'); // Laravel workaround for file uploads if needed, or normal POST
    payload.append('status', formData.status);
    payload.append('content', formData.content);
    payload.append('homework', formData.homework);
    payload.append('notes', formData.notes);

    if (image) {
      payload.append('souvenir_image', image);
    }

    await submitMutation.mutateAsync({ id: course.id, data: payload });
    onClose();
  };

  if (!course) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`${t('evaluation_modal.title_prefix')}${course.student?.name}`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">

        <Select
          label={t('evaluation_modal.attendance')}
          options={[
            { value: 'Present', label: t('evaluation_modal.present') },
            { value: 'Absent', label: t('evaluation_modal.absent') },
            { value: 'Free', label: t('evaluation_modal.free_trial') },
          ]}
          value={formData.status}
          onChange={(val) => handleChange('status', val)}
        />

        <div className="space-y-1">
          <label className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>{t('evaluation_modal.lesson_content')}</label>
          <textarea
            value={formData.content}
            onChange={(e) => handleChange('content', e.target.value)}
            className="w-full px-3 py-2 bg-transparent border rounded-lg focus:outline-none focus:ring-2 transition-all duration-200"
            style={{ borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
            rows={3}
            placeholder={t('evaluation_modal.content_placeholder')}
          />
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>{t('evaluation_modal.homework')}</label>
          <textarea
            value={formData.homework}
            onChange={(e) => handleChange('homework', e.target.value)}
            className="w-full px-3 py-2 bg-transparent border rounded-lg focus:outline-none focus:ring-2 transition-all duration-200"
            style={{ borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
            rows={2}
          />
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>{t('evaluation_modal.notes')}</label>
          <textarea
            value={formData.notes}
            onChange={(e) => handleChange('notes', e.target.value)}
            className="w-full px-3 py-2 bg-transparent border rounded-lg focus:outline-none focus:ring-2 transition-all duration-200"
            style={{ borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
            rows={2}
          />
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>{t('evaluation_modal.souvenir')}</label>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => {
              if (e.target.files && e.target.files[0]) {
                setImage(e.target.files[0]);
              }
            }}
            className="w-full text-sm file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
          />
        </div>

        <div className="flex justify-end gap-3 mt-6 pt-4 border-t" style={{ borderColor: 'var(--glass-border)' }}>
          <Button variant="secondary" onClick={onClose} type="button">
            {t('common.cancel')}
          </Button>
          <Button variant="primary" type="submit" isLoading={submitMutation.isPending}>
            {t('evaluation_modal.submit')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
