'use client';

import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useEvaluations, useDeleteEvaluation } from '@/hooks/useSettings';
import { Evaluation } from '@/types';
import Table from '@/components/ui/Table';
import Button from '@/components/ui/Button';
import { StatusBadge } from '@/components/ui/Badge';
import EvaluationFormModal from './EvaluationFormModal';
import styles from '../settings.module.css';

export default function EvaluationsTab() {
  const { t } = useTranslation();
  const { data: evaluations, isLoading } = useEvaluations();
  const deleteMutation = useDeleteEvaluation();
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedEvaluation, setSelectedEvaluation] = useState<Evaluation | null>(null);

  const handleEdit = (evaluation: Evaluation) => {
    setSelectedEvaluation(evaluation);
    setIsModalOpen(true);
  };

  const handleAdd = () => {
    setSelectedEvaluation(null);
    setIsModalOpen(true);
  };

  const handleDelete = async (id: number) => {
    if (confirm(t('settings.delete_evaluation_confirm'))) {
      await deleteMutation.mutateAsync(id);
    }
  };

  const columns = [
    { key: 'sort_order', title: t('settings.order'), render: (val: any, row: Evaluation) => <span className="text-gray-500">{row.sort_order}</span> },
    {
      key: 'name',
      title: t('settings.evaluation_name'),
      render: (val: any, row: Evaluation) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div className={styles.iconPreview} style={{ background: row.color || 'var(--accent-primary)' }}>
            <i className={`fas fa-${row.icon || 'star'}`}></i>
          </div>
          <span style={{ fontWeight: 600 }}>{row.name}</span>
        </div>
      )
    },
    { key: 'description', title: t('settings.description_label'), render: (val: any, row: Evaluation) => row.description || '-' },
    {
      key: 'range',
      title: t('settings.range'),
      render: (val: any, row: Evaluation) => (
        <span style={{ color: 'var(--text-secondary)' }}>
          {row.min_percentage !== null && row.max_percentage !== null 
            ? `${row.min_percentage}% - ${row.max_percentage}%` 
            : 'N/A'}
        </span>
      )
    },
    {
      key: 'is_active',
      title: t('common.status'),
      render: (val: any, row: Evaluation) => <StatusBadge status={row.is_active ? 'Active' : 'Inactive'} />
    },
    {
      key: 'actions',
      title: t('common.actions'),
      align: 'end' as const,
      render: (val: any, row: Evaluation) => (
        <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
          <button className={`${styles.actionBtn} ${styles.editBtn}`} onClick={() => handleEdit(row)}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
            {t('common.edit')}
          </button>
          <button className={`${styles.actionBtn} ${styles.deleteBtn}`} onClick={() => handleDelete(row.id)}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
          </button>
        </div>
      )
    }
  ];

  return (
    <div>
      <div className={styles.tabHeader}>
        <div>
          <h2 className={styles.tabTitle}>
            <span className={styles.tabTitleIcon}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
            </span>
            {t('settings.evaluations_mgmt')}
          </h2>
          <p className={styles.tabDesc}>{t('settings.evaluations_mgmt_subtitle')}</p>
        </div>
        <Button onClick={handleAdd}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '8px' }}><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
          {t('settings.add_evaluation_btn')}
        </Button>
      </div>

      <Table 
        columns={columns} 
        data={evaluations || []} 
        isLoading={isLoading} 
        rowKey="id" 
      />

      <EvaluationFormModal 
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        evaluation={selectedEvaluation}
      />
    </div>
  );
}
