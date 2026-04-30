'use client';

import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { usePaymentStatuses, useDeletePaymentStatus } from '@/hooks/useSettings';
import { PaymentStatus } from '@/types';
import Table from '@/components/ui/Table';
import Button from '@/components/ui/Button';
import { StatusBadge } from '@/components/ui/Badge';
import PaymentStatusFormModal from './PaymentStatusFormModal';
import styles from '../settings.module.css';

export default function PaymentStatusesTab() {
  const { t } = useTranslation();
  const { data: statuses, isLoading } = usePaymentStatuses();
  const deleteMutation = useDeletePaymentStatus();
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<PaymentStatus | null>(null);

  const handleEdit = (status: PaymentStatus) => {
    setSelectedStatus(status);
    setIsModalOpen(true);
  };

  const handleAdd = () => {
    setSelectedStatus(null);
    setIsModalOpen(true);
  };

  const handleDelete = async (id: number) => {
    if (confirm(t('settings.delete_payment_confirm'))) {
      await deleteMutation.mutateAsync(id);
    }
  };

  const columns = [
    {
      key: 'name',
      title: t('settings.status_code'),
      render: (val: any, row: PaymentStatus) => (
        <code style={{ 
          padding: '4px 8px', 
          background: 'rgba(0,0,0,0.05)', 
          borderRadius: '6px',
          color: 'var(--text-primary)',
          fontSize: '13px'
        }}>
          {row.name}
        </code>
      )
    },
    {
      key: 'display_name',
      title: t('settings.display_name_col'),
      render: (val: any, row: PaymentStatus) => <span style={{ fontWeight: 600 }}>{row.display_name}</span>
    },
    {
      key: 'color',
      title: t('settings.badge_preview'),
      render: (val: any, row: PaymentStatus) => (
        <div 
          className={styles.colorBadge} 
          style={{ background: row.color || 'var(--accent-primary)' }}
        >
          {row.display_name}
        </div>
      )
    },
    {
      key: 'is_active',
      title: t('common.status'),
      render: (val: any, row: PaymentStatus) => <StatusBadge status={row.is_active ? 'Active' : 'Inactive'} />
    },
    {
      key: 'actions',
      title: t('common.actions'),
      align: 'end' as const,
      render: (val: any, row: PaymentStatus) => (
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
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="4" width="22" height="16" rx="2" ry="2"></rect><line x1="1" y1="10" x2="23" y2="10"></line></svg>
            </span>
            {t('settings.payment_status_mgmt')}
          </h2>
          <p className={styles.tabDesc}>{t('settings.payment_status_mgmt_subtitle')}</p>
        </div>
        <Button onClick={handleAdd}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '8px' }}><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
          {t('settings.add_status_btn')}
        </Button>
      </div>

      <Table 
        columns={columns} 
        data={statuses || []} 
        isLoading={isLoading} 
        rowKey="id" 
      />

      <PaymentStatusFormModal 
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        status={selectedStatus}
      />
    </div>
  );
}
