'use client';

import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import styles from './settings.module.css';

import SubjectsTab from './components/SubjectsTab';
import EvaluationsTab from './components/EvaluationsTab';
import PaymentStatusesTab from './components/PaymentStatusesTab';

type Tab = 'subjects' | 'evaluations' | 'payment-statuses';

export default function SettingsPage() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<Tab>('subjects');

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.pageTitle}>
          <span className={styles.pageTitleGradient}>{t('settings.page_title')}</span>
        </h1>
        <p className={styles.pageSubtitle}>
          {t('settings.page_subtitle')}
        </p>
      </header>

      {/* Premium Tab Navigation */}
      <div className={styles.tabsContainer}>
        <button
          className={`${styles.tabBtn} ${activeTab === 'subjects' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('subjects')}
        >
          {activeTab === 'subjects' && (
            <motion.div layoutId="activeTabBg" className={styles.tabActiveBg} />
          )}
          <span className={styles.tabIcon}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"></path>
            </svg>
          </span>
          {t('settings.subjects')}
        </button>

        <button
          className={`${styles.tabBtn} ${activeTab === 'evaluations' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('evaluations')}
        >
          {activeTab === 'evaluations' && (
            <motion.div layoutId="activeTabBg" className={styles.tabActiveBg} />
          )}
          <span className={styles.tabIcon}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
            </svg>
          </span>
          {t('settings.evaluations')}
        </button>

        <button
          className={`${styles.tabBtn} ${activeTab === 'payment-statuses' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('payment-statuses')}
        >
          {activeTab === 'payment-statuses' && (
            <motion.div layoutId="activeTabBg" className={styles.tabActiveBg} />
          )}
          <span className={styles.tabIcon}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="1" y="4" width="22" height="16" rx="2" ry="2"></rect>
              <line x1="1" y1="10" x2="23" y2="10"></line>
            </svg>
          </span>
          {t('settings.payment_statuses')}
        </button>
      </div>

      {/* Tab Content */}
      <div className={styles.contentCard}>
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            {activeTab === 'subjects' && <SubjectsTab />}
            {activeTab === 'evaluations' && <EvaluationsTab />}
            {activeTab === 'payment-statuses' && <PaymentStatusesTab />}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
