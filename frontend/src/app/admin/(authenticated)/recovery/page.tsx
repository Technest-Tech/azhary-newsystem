'use client';

import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import {
  useRecoveryDashboard,
  useRestoreStudent,
  useRestoreTeacher,
  useAuditLog,
} from '@/hooks/useRecovery';
import { useRestoreCourse } from '@/hooks/useCourses';
import styles from './recovery.module.css';

// ────────────────────────────────────────────────────────────────────
// Stat card
// ────────────────────────────────────────────────────────────────────
interface StatCardProps {
  icon: React.ReactNode;
  label: string;
  value: number | string;
  sub?: string;
  color: 'rose' | 'amber' | 'purple' | 'teal';
  delay?: number;
}
function StatCard({ icon, label, value, sub, color, delay = 0 }: StatCardProps) {
  return (
    <motion.div
      className={`${styles.statCard} ${styles[`statCard_${color}`]}`}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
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
export default function RecoveryPage() {
  const { t } = useTranslation();
  const dashboard = useRecoveryDashboard();
  const restoreCourse = useRestoreCourse();
  const restoreStudent = useRestoreStudent();
  const restoreTeacher = useRestoreTeacher();

  const data = dashboard.data;
  const isLoading = dashboard.isLoading;

  const totalDeleted = data
    ? data.soft_deleted_courses.length + data.soft_deleted_students.length + data.soft_deleted_teachers.length
    : 0;
  const staleCount = data?.stale_awaiting_cycles.length ?? 0;
  const failedCount = data?.failed_whatsapp_deliveries.length ?? 0;
  const pendingNotifs = data?.pending_notifications.length ?? 0;

  return (
    <div className={styles.page}>
      <motion.div className={styles.header}
        initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
        <div className={styles.headerText}>
          <h1 className={styles.pageTitle}><span className={styles.pageTitleGradient}>{t('recovery.title')}</span></h1>
          <p className={styles.pageSubtitle}>
            {t('recovery.subtitle_long')}
          </p>
        </div>
      </motion.div>

      {/* Stats */}
      <div className={styles.statsGrid}>
        <StatCard
          color="rose" delay={0.05}
          icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-2 14a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2L5 6"/></svg>}
          label={t('recovery.soft_deleted')}
          value={isLoading ? '—' : totalDeleted}
          sub={data ? t('recovery.soft_deleted_sub', { c: data.soft_deleted_courses.length, s: data.soft_deleted_students.length, t: data.soft_deleted_teachers.length }) : t('recovery.restorable_records')}
        />
        <StatCard
          color="amber" delay={0.1}
          icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>}
          label={t('recovery.stale_cycles')}
          value={isLoading ? '—' : staleCount}
          sub={t('recovery.stale_cycles_sub')}
        />
        <StatCard
          color="purple" delay={0.15}
          icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>}
          label={t('recovery.whatsapp_failures')}
          value={isLoading ? '—' : failedCount}
          sub={t('recovery.whatsapp_failures_sub')}
        />
        <StatCard
          color="teal" delay={0.2}
          icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 11H5a2 2 0 0 0-2 2v7h18v-7a2 2 0 0 0-2-2h-4"/><path d="M16 6l-4-4-4 4"/><line x1="12" y1="2" x2="12" y2="14"/></svg>}
          label={t('recovery.old_pending')}
          value={isLoading ? '—' : pendingNotifs}
          sub={t('recovery.old_pending_sub')}
        />
      </div>

      {/* Soft-deleted courses */}
      <Section
        title={t('recovery.section_courses')}
        count={data?.soft_deleted_courses.length ?? 0}
        isLoading={isLoading}
        empty={t('recovery.empty_courses')}
        icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2"/></svg>}
      >
        <AnimatePresence>
          {data?.soft_deleted_courses.map((c) => (
            <motion.div key={c.id} className={styles.row} layout
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <div>
                <div className={styles.rowMain}>{c.student_name} · {new Date(c.course_date).toLocaleDateString()} {c.class_time?.slice(0, 5)}</div>
                <div className={styles.rowMeta}>{t('recovery.deleted_at', { date: c.deleted_at ? new Date(c.deleted_at).toLocaleString() : '' })} · {c.duration_total_minutes}min</div>
              </div>
              <button className={styles.restoreBtn} onClick={() => restoreCourse.mutate(c.id)}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>
                {t('recovery.restore')}
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </Section>

      {/* Soft-deleted students */}
      <Section
        title={t('recovery.section_students')}
        count={data?.soft_deleted_students.length ?? 0}
        isLoading={isLoading}
        empty={t('recovery.empty_students')}
        icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>}
      >
        <AnimatePresence>
          {data?.soft_deleted_students.map((s) => (
            <motion.div key={s.id} className={styles.row} layout
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <div>
                <div className={styles.rowMain}>{s.name}</div>
                <div className={styles.rowMeta}>{t('recovery.deleted_at', { date: s.deleted_at ? new Date(s.deleted_at).toLocaleString() : '' })}</div>
              </div>
              <button className={styles.restoreBtn} onClick={() => restoreStudent.mutate(s.id)}>{t('recovery.restore')}</button>
            </motion.div>
          ))}
        </AnimatePresence>
      </Section>

      {/* Soft-deleted teachers */}
      <Section
        title={t('recovery.section_teachers')}
        count={data?.soft_deleted_teachers.length ?? 0}
        isLoading={isLoading}
        empty={t('recovery.empty_teachers')}
        icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/></svg>}
      >
        <AnimatePresence>
          {data?.soft_deleted_teachers.map((tch) => (
            <motion.div key={tch.id} className={styles.row} layout
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <div>
                <div className={styles.rowMain}>{tch.name}</div>
                <div className={styles.rowMeta}>{t('recovery.deleted_at', { date: tch.deleted_at ? new Date(tch.deleted_at).toLocaleString() : '' })}</div>
              </div>
              <button className={styles.restoreBtn} onClick={() => restoreTeacher.mutate(tch.id)}>{t('recovery.restore')}</button>
            </motion.div>
          ))}
        </AnimatePresence>
      </Section>

      {/* Stale awaiting cycles */}
      <Section
        title={t('recovery.section_stale')}
        count={data?.stale_awaiting_cycles.length ?? 0}
        isLoading={isLoading}
        empty={t('recovery.empty_stale')}
        icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>}
      >
        {data?.stale_awaiting_cycles.map((cycle) => (
          <div key={cycle.id} className={styles.row}>
            <div>
              <div className={styles.rowMain}>
                {cycle.student?.name ?? `Student #${cycle.student_id}`} — {t('recovery.round_short', { n: cycle.round_number })}
              </div>
              <div className={styles.rowMeta}>
                {cycle.status} · {t('payment.completed_label', { date: cycle.completed_at ? new Date(cycle.completed_at).toLocaleDateString() : '' })}
                {' · '}{t('recovery.due_amount', { amount: `$${(Number(cycle.package_rate_amount) - Number(cycle.amount_paid)).toFixed(2)}` })}
              </div>
            </div>
            <a href="/admin/payment" className={styles.reviewBtn}>{t('recovery.review')}</a>
          </div>
        ))}
      </Section>

      {/* Failed WhatsApp deliveries */}
      <Section
        title={t('recovery.section_whatsapp')}
        count={data?.failed_whatsapp_deliveries.length ?? 0}
        isLoading={isLoading}
        empty={t('recovery.empty_whatsapp')}
        icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>}
      >
        {data?.failed_whatsapp_deliveries.map((d) => (
          <div key={d.id} className={styles.row}>
            <div>
              <div className={styles.rowMain}>{d.phone}</div>
              <div className={styles.rowMeta}>{t('recovery.attempts', { count: d.attempts, error: d.error })}</div>
            </div>
          </div>
        ))}
      </Section>

      <AuditLogSection />
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────
// Section wrapper
// ────────────────────────────────────────────────────────────────────
function Section({
  title,
  count,
  isLoading,
  empty,
  icon,
  children,
}: {
  title: string;
  count: number;
  isLoading: boolean;
  empty: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <motion.div className={styles.section}
      initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
      <div className={styles.sectionHeader}>
        <span className={styles.sectionTitle}>
          <span className={styles.sectionIcon}>{icon}</span>
          {title}
        </span>
        <span className={styles.sectionCount}>{count}</span>
      </div>
      <div className={styles.sectionBody}>
        {isLoading ? (
          Array.from({ length: 2 }).map((_, i) => <div key={i} className={styles.skeleton} />)
        ) : count === 0 ? (
          <div className={styles.empty}>{empty}</div>
        ) : (
          children
        )}
      </div>
    </motion.div>
  );
}

// ────────────────────────────────────────────────────────────────────
// Audit log
// ────────────────────────────────────────────────────────────────────
function AuditLogSection() {
  const { t } = useTranslation();
  const [action, setAction] = useState('');
  const [actorType, setActorType] = useState('');
  const auditQuery = useAuditLog({
    action: action || undefined,
    actor_type: actorType || undefined,
    per_page: 30,
  });

  const entries = auditQuery.data?.data ?? [];

  return (
    <motion.div className={styles.section}
      initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
      <div className={styles.sectionHeader}>
        <span className={styles.sectionTitle}>
          <span className={styles.sectionIcon}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
            </svg>
          </span>
          {t('recovery.section_audit')}
        </span>
        <span className={styles.sectionCount}>{auditQuery.data?.total ?? 0}</span>
      </div>

      <div className={styles.auditFilter}>
        <select value={action} onChange={(e) => setAction(e.target.value)}>
          <option value="">{t('recovery.all_actions')}</option>
          <option value="created">created</option>
          <option value="approved">approved</option>
          <option value="rejected">rejected</option>
          <option value="auto_approved">auto_approved</option>
          <option value="reverted_approval">reverted_approval</option>
          <option value="split_completed">split_completed</option>
          <option value="split_overflow">split_overflow</option>
          <option value="n_value_overridden">n_value_overridden</option>
          <option value="lesson_name_overridden">lesson_name_overridden</option>
          <option value="manually_moved_cycle">manually_moved_cycle</option>
          <option value="cycle_promoted">cycle_promoted</option>
          <option value="payment_rollback">payment_rollback</option>
          <option value="force_payment_activated">force_payment_activated</option>
          <option value="deleted">deleted</option>
          <option value="restored_from_trash">restored_from_trash</option>
        </select>
        <select value={actorType} onChange={(e) => setActorType(e.target.value)}>
          <option value="">{t('recovery.all_actors')}</option>
          <option value="App\Models\Admin">{t('recovery.actor_admin')}</option>
          <option value="App\Models\Teacher">{t('recovery.actor_teacher')}</option>
        </select>
      </div>

      <div className={styles.auditTimeline}>
        {auditQuery.isLoading ? (
          <div className={styles.empty}>{t('recovery.loading')}</div>
        ) : entries.length === 0 ? (
          <div className={styles.empty}>{t('recovery.no_audit_match')}</div>
        ) : (
          entries.map((e) => (
            <div key={e.id} className={styles.auditEntry}>
              <div className={styles.auditDot} />
              <div className={styles.auditAction}>{e.action.replace(/_/g, ' ')}</div>
              <div className={styles.auditMeta}>
                <span>{new Date(e.created_at).toLocaleString()}</span>
                <span className={styles.metaDot} />
                <span>{e.actor_type ? `${e.actor_type.split('\\').pop()} #${e.actor_id}` : t('audit_log.system')}</span>
                {e.course_id && <><span className={styles.metaDot} /><span>{t('audit_log.course_ref')} #{e.course_id}</span></>}
                {e.payment_cycle_id && <><span className={styles.metaDot} /><span>{t('audit_log.cycle_ref')} #{e.payment_cycle_id}</span></>}
              </div>
              {e.reason && <div className={styles.auditReason}>“{e.reason}”</div>}
            </div>
          ))
        )}
      </div>
    </motion.div>
  );
}
