'use client';

import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import {
  useNotifications,
  useNotificationStats,
  useApproveNotification,
  useRejectNotification,
  useMarkNotificationRead,
  useDismissNotification,
} from '@/hooks/useNotifications';
import { Notification, NotificationType } from '@/types';
import styles from './notifications.module.css';

// ────────────────────────────────────────────────────────────────────
// Tab definitions
// ────────────────────────────────────────────────────────────────────
type TabKey = NotificationType | 'all';
const TABS: { key: TabKey; labelKey: string }[] = [
  { key: 'package_completion', labelKey: 'notifications.tab_packages' },
  { key: 'absence_approval', labelKey: 'notifications.tab_absences' },
  { key: 'cycle_activated', labelKey: 'notifications.tab_cycles' },
  { key: 'progress_update', labelKey: 'notifications.tab_progress' },
  { key: 'auto_approval', labelKey: 'notifications.tab_auto' },
  { key: 'all', labelKey: 'notifications.tab_all' },
];

const ICON: Record<string, { svg: React.ReactNode; cls: string }> = {
  absence_approval: {
    cls: 'absence',
    svg: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>,
  },
  progress_update: {
    cls: 'progress',
    svg: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 17 9 11 13 15 21 7"/><polyline points="14 7 21 7 21 14"/></svg>,
  },
  package_completion: {
    cls: 'package',
    svg: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>,
  },
  cycle_activated: {
    cls: 'cycle',
    svg: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>,
  },
  auto_approval: {
    cls: 'auto',
    svg: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"/></svg>,
  },
  birthday: {
    cls: 'birthday',
    svg: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-8a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v8"/><line x1="2" y1="21" x2="22" y2="21"/><path d="M12 9V3"/></svg>,
  },
};

// ────────────────────────────────────────────────────────────────────
// Stat card
// ────────────────────────────────────────────────────────────────────
interface StatCardProps {
  icon: React.ReactNode;
  label: string;
  value: number | string;
  sub?: string;
  color: 'amber' | 'purple' | 'teal' | 'rose';
  delay?: number;
  active?: boolean;
  onClick?: () => void;
}
function StatCard({ icon, label, value, sub, color, delay = 0, active, onClick }: StatCardProps) {
  return (
    <motion.div
      className={`${styles.statCard} ${styles[`statCard_${color}`]} ${active ? styles.statCardActive : ''}`}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
      onClick={onClick}
      whileHover={onClick ? { scale: 1.015 } : undefined}
      whileTap={onClick ? { scale: 0.99 } : undefined}
    >
      <div className={styles.statIcon}>{icon}</div>
      <div className={styles.statInfo}>
        <div className={styles.statValue}>{value}</div>
        <div className={styles.statLabel}>{label}</div>
        {sub && <div className={styles.statSub}>{sub}</div>}
      </div>
      <div className={styles.statGlow} />
    </motion.div>
  );
}

// ────────────────────────────────────────────────────────────────────
// Page
// ────────────────────────────────────────────────────────────────────
export default function NotificationsPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<TabKey>('package_completion');

  const params = tab === 'all'
    ? { per_page: 50 }
    : { type: tab as NotificationType, per_page: 50 };

  const query = useNotifications(params);
  const statsQuery = useNotificationStats();
  const approve = useApproveNotification();
  const reject = useRejectNotification();
  const markRead = useMarkNotificationRead();
  const dismiss = useDismissNotification();

  const items = query.data?.data ?? [];
  const stats = statsQuery.data;

  return (
    <div className={styles.page}>
      <motion.div className={styles.header}
        initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
        <div className={styles.headerText}>
          <h1 className={styles.pageTitle}><span className={styles.pageTitleGradient}>{t('notifications.title')}</span></h1>
          <p className={styles.pageSubtitle}>
            {t('notifications.subtitle_long')}
          </p>
        </div>
      </motion.div>

      {/* Stats */}
      <div className={styles.statsGrid}>
        <StatCard
          color="amber"
          delay={0.05}
          icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>}
          label={t('notifications.stat_pending_absences')}
          value={statsQuery.isLoading ? '—' : (stats?.pending_absences ?? 0)}
          sub={t('notifications.stat_pending_absences_sub')}
          active={tab === 'absence_approval'}
          onClick={() => setTab('absence_approval')}
        />
        <StatCard
          color="purple"
          delay={0.1}
          icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>}
          label={t('notifications.stat_package_completions')}
          value={statsQuery.isLoading ? '—' : (stats?.package_completions ?? 0)}
          sub={t('notifications.stat_package_completions_sub')}
          active={tab === 'package_completion'}
          onClick={() => setTab('package_completion')}
        />
        <StatCard
          color="teal"
          delay={0.15}
          icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"/></svg>}
          label={t('notifications.stat_auto_approvals')}
          value={statsQuery.isLoading ? '—' : (stats?.auto_approvals ?? 0)}
          sub={t('notifications.stat_auto_approvals_sub')}
          active={tab === 'auto_approval'}
          onClick={() => setTab('auto_approval')}
        />
        <StatCard
          color="rose"
          delay={0.2}
          icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 13.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L2 23l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6"/><circle cx="18" cy="6" r="3"/></svg>}
          label={t('notifications.stat_unread')}
          value={statsQuery.isLoading ? '—' : (stats?.unread ?? 0)}
          sub={t('notifications.stat_unread_sub', { total: stats?.total ?? 0 })}
        />
      </div>

      {/* Tabs */}
      <motion.div
        className={styles.tabsCard}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25, duration: 0.35 }}
      >
        {TABS.map((tabDef) => (
          <button
            key={tabDef.key}
            className={`${styles.tab} ${tab === tabDef.key ? styles.active : ''}`}
            onClick={() => setTab(tabDef.key)}
          >
            {t(tabDef.labelKey)}
            {tabDef.key === 'package_completion' && stats?.package_completions ? <span className={styles.tabBadge}>{stats.package_completions}</span> : null}
            {tabDef.key === 'absence_approval' && stats?.pending_absences ? <span className={styles.tabBadge}>{stats.pending_absences}</span> : null}
            {tabDef.key === 'auto_approval' && stats?.auto_approvals ? <span className={styles.tabBadge}>{stats.auto_approvals}</span> : null}
          </button>
        ))}
      </motion.div>

      {/* Cards grid */}
      <motion.div
        className={styles.list}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3, duration: 0.4 }}
      >
        {query.isLoading ? (
          Array.from({ length: 6 }).map((_, i) => <div key={i} className={styles.skeleton} />)
        ) : items.length === 0 ? (
          <div className={styles.empty}>
            <div className={styles.emptyIconWrap}>
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M22 13.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L2 23l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6"/><circle cx="18" cy="6" r="3"/></svg>
            </div>
            <div className={styles.emptyTitle}>{t('notifications.empty_title')}</div>
            <div className={styles.emptySubtitle}>{t('notifications.empty_subtitle')}</div>
          </div>
        ) : (
          <AnimatePresence>
            {items.map((n, i) => (
              <motion.div
                key={n.id}
                layout
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ delay: i * 0.03 }}
              >
                <NotificationCard
                  notification={n}
                  onApprove={() => approve.mutate(n.id)}
                  onReject={() => {
                    const reason = window.prompt(t('notifications.rejection_reason_prompt')) ?? undefined;
                    reject.mutate({ id: n.id, reason });
                  }}
                  onMarkRead={() => markRead.mutate(n.id)}
                  onDismiss={() => dismiss.mutate(n.id)}
                />
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </motion.div>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────
// Notification card
// ────────────────────────────────────────────────────────────────────
function NotificationCard({
  notification,
  onApprove,
  onReject,
  onMarkRead,
  onDismiss,
}: {
  notification: Notification;
  onApprove: () => void;
  onReject: () => void;
  onMarkRead: () => void;
  onDismiss: () => void;
}) {
  const { t } = useTranslation();
  const icon = ICON[notification.type] ?? { cls: 'progress', svg: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/></svg> };
  const isPending = notification.is_approved === null && notification.type === 'absence_approval';
  const isPaymentType = notification.type === 'package_completion' || notification.type === 'cycle_activated';
  const isPaid = isPaymentType && notification.is_read;

  const TYPE_LABELS: Record<string, string> = {
    absence_approval: t('notifications.tab_absences'),
    progress_update: t('notifications.tab_progress'),
    package_completion: t('notifications.tab_packages'),
    cycle_activated: t('notifications.tab_cycles'),
    auto_approval: t('notifications.tab_auto'),
    birthday: 'Birthday',
  };

  const cls = [
    styles.notifCard,
    !notification.is_read && styles.unread,
    notification.is_approved === true && styles.approved,
    notification.is_approved === false && styles.rejected,
  ].filter(Boolean).join(' ');

  const renderMetadata = () => {
    const meta = notification.metadata ?? {};
    if (!meta || Object.keys(meta).length === 0) return null;
    const niceLabels: Record<string, string> = {
      duration_minutes: t('notifications.meta_duration'),
      hours_completed: t('notifications.meta_hours_done'),
      package_rate: t('notifications.meta_package_rate'),
      due_amount: t('notifications.meta_due'),
      round_number: t('notifications.meta_round'),
      payment_cycle_id: t('notifications.meta_cycle_id'),
      previous_cycle_id: t('notifications.meta_prev_cycle'),
      new_cycle_id: t('notifications.meta_new_cycle'),
      triggered_by_course_id: t('notifications.meta_triggered_by_course'),
      course_date: t('notifications.meta_course_date'),
      class_time: t('notifications.meta_class_time'),
    };
    const formatValue = (k: string, v: unknown): string => {
      if (typeof v === 'number') {
        if (k.includes('rate') || k.includes('amount') || k === 'due_amount') return `$${v.toFixed(2)}`;
        if (k === 'duration_minutes') {
          const h = Math.floor(v / 60);
          const m = v % 60;
          return m === 0 ? `${h}h` : `${h}h ${m}m`;
        }
        if (k === 'hours_completed') return `${v.toFixed(2)}h`;
      }
      return String(v);
    };
    return (
      <div className={styles.metadata}>
        {Object.entries(meta).map(([k, v]) => (
          <div key={k}>
            <div className={styles.metadataKey}>{niceLabels[k] ?? k.replace(/_/g, ' ')}</div>
            <div className={styles.metadataValue}>{formatValue(k, v)}</div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className={cls}>
      {/* Card header */}
      <div className={styles.cardHeader}>
        <div className={`${styles.iconCol} ${styles[icon.cls]}`}>{icon.svg}</div>
        <div className={styles.cardTypeInfo}>
          <span className={styles.cardTypeName}>
            {TYPE_LABELS[notification.type] ?? notification.type.replace(/_/g, ' ')}
          </span>
          <span className={styles.cardTimestamp}>
            {new Date(notification.created_at).toLocaleString()}
          </span>
        </div>
        {!notification.is_read && <span className={styles.unreadDot} />}
        <button
          className={`${styles.iconAction} ${styles.danger}`}
          title={t('notifications.dismiss')}
          onClick={onDismiss}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-2 14a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2L5 6"/></svg>
        </button>
      </div>

      {/* Message */}
      <p className={styles.cardMessage}>{notification.message}</p>

      {/* Metadata */}
      {renderMetadata()}

      {/* Footer */}
      <div className={styles.cardFooter}>
        <div className={styles.footerPills}>
          {isPaid && (
            <span className={`${styles.statePill} ${styles.statePaid}`}>{t('notifications.pill_paid')}</span>
          )}
          {!isPaid && isPaymentType && (
            <span className={`${styles.statePill} ${styles.statePending}`}>{t('notifications.pill_pending')}</span>
          )}
          {notification.is_approved === true && (
            <span className={`${styles.statePill} ${styles.stateApproved}`}>{t('notifications.pill_approved')}</span>
          )}
          {notification.is_approved === false && (
            <span className={`${styles.statePill} ${styles.stateRejected}`}>{t('notifications.pill_rejected')}</span>
          )}
          {isPending && (
            <span className={`${styles.statePill} ${styles.statePending}`}>{t('notifications.pill_pending')}</span>
          )}
        </div>
        <div className={styles.footerActions}>
          {isPending && (
            <>
              <button className={`${styles.actionBtn} ${styles.actionApprove}`} onClick={onApprove}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                {t('notifications.approve')}
              </button>
              <button className={`${styles.actionBtn} ${styles.actionReject}`} onClick={onReject}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                {t('notifications.reject')}
              </button>
            </>
          )}
          {!notification.is_read && (
            <button className={styles.iconAction} title={t('notifications.mark_read')} onClick={onMarkRead}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
