'use client';

import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSubjects, useDeleteSubject } from '@/hooks/useSettings';
import { Subject } from '@/types';
import Table from '@/components/ui/Table';
import Button from '@/components/ui/Button';
import { StatusBadge } from '@/components/ui/Badge';
import SubjectFormModal from './SubjectFormModal';
import styles from '../settings.module.css';

export default function SubjectsTab() {
  const { t } = useTranslation();
  const { data: subjects, isLoading } = useSubjects();
  const deleteMutation = useDeleteSubject();
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState<Subject | null>(null);

  const handleEdit = (subject: Subject) => {
    setSelectedSubject(subject);
    setIsModalOpen(true);
  };

  const handleAdd = () => {
    setSelectedSubject(null);
    setIsModalOpen(true);
  };

  const handleDelete = async (id: number) => {
    if (confirm(t('settings.delete_subject_confirm'))) {
      await deleteMutation.mutateAsync(id);
    }
  };

  const columns = [
    { key: 'id', title: t('settings.id'), render: (val: any, row: Subject) => `#${row.id}` },
    {
      key: 'name',
      title: t('settings.subject_name'),
      render: (val: any, row: Subject) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div className={styles.iconPreview} style={{ background: 'linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%)' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"></path>
              <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"></path>
            </svg>
          </div>
          <span style={{ fontWeight: 600 }}>{row.name}</span>
        </div>
      )
    },
    { key: 'description', title: t('settings.description_label'), render: (val: any, row: Subject) => row.description || '-' },
    {
      key: 'is_active',
      title: t('common.status'),
      render: (val: any, row: Subject) => <StatusBadge status={row.is_active ? 'Active' : 'Inactive'} />
    },
    {
      key: 'actions',
      title: t('common.actions'),
      align: 'end' as const,
      render: (val: any, row: Subject) => (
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
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"></path><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"></path></svg>
            </span>
            {t('settings.subjects_mgmt')}
          </h2>
          <p className={styles.tabDesc}>{t('settings.subjects_mgmt_subtitle')}</p>
        </div>
        <Button onClick={handleAdd}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '8px' }}><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
          {t('settings.add_subject_btn')}
        </Button>
      </div>

      <Table 
        columns={columns} 
        data={subjects || []} 
        isLoading={isLoading} 
        rowKey="id" 
      />

      <SubjectFormModal 
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        subject={selectedSubject}
      />
    </div>
  );
}
