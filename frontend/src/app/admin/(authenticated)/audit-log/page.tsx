'use client';

import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { useAuditLog } from '@/hooks/useRecovery';
import { CourseAuditLog } from '@/types';
import styles from './audit.module.css';

const ACTION_OPTIONS = [
  '', 'created', 'updated', 'deleted', 'restored_from_trash',
  'approved', 'rejected', 'auto_approved', 'reverted_approval',
  'split_completed', 'split_overflow', 'n_value_overridden', 'lesson_name_overridden',
  'cycle_promoted', 'manually_moved_cycle', 'force_payment_activated', 'payment_rollback',
  'recalculated', 'cycle_terms_updated',
];

export default function AuditLogPage() {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const [action, setAction] = useState('');
  const [actorType, setActorType] = useState('');
  const [courseId, setCourseId] = useState('');
  const [cycleId, setCycleId] = useState('');
  const [since, setSince] = useState('');

  const query = useAuditLog({
    page,
    per_page: 50,
    action: action || undefined,
    actor_type: actorType || undefined,
    course_id: courseId ? Number(courseId) : undefined,
    payment_cycle_id: cycleId ? Number(cycleId) : undefined,
    since: since || undefined,
  });

  const entries = query.data?.data ?? [];
  const total = query.data?.total ?? 0;
  const currentPage = query.data?.current_page ?? 1;
  const lastPage = query.data?.last_page ?? 1;

  const hasFilters = !!(action || actorType || courseId || cycleId || since);
  const clear = () => {
    setAction(''); setActorType(''); setCourseId(''); setCycleId(''); setSince('');
    setPage(1);
  };

  return (
    <div className={styles.page}>
      <motion.div className={styles.header}
        initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
        <div className={styles.headerText}>
          <h1 className={styles.pageTitle}><span className={styles.pageTitleGradient}>{t('audit_log.title')}</span></h1>
          <p className={styles.pageSubtitle}>
            {t('audit_log.subtitle')}
          </p>
        </div>
      </motion.div>

      {/* Filters */}
      <motion.div className={styles.filtersCard}
        initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.35 }}>
        <div className={styles.filtersHeader}>
          <div className={styles.filtersTitle}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>
            </svg>
            {t('audit_log.filters')}
          </div>
          {hasFilters && (
            <button className={styles.clearBtn} onClick={clear}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
              {t('audit_log.clear_all')}
            </button>
          )}
        </div>
        <div className={styles.filtersGrid}>
          <div className={styles.filterField}>
            <label>{t('audit_log.action')}</label>
            <select value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }}>
              {ACTION_OPTIONS.map((a) => <option key={a} value={a}>{a || t('audit_log.all_actions')}</option>)}
            </select>
          </div>
          <div className={styles.filterField}>
            <label>{t('audit_log.actor')}</label>
            <select value={actorType} onChange={(e) => { setActorType(e.target.value); setPage(1); }}>
              <option value="">{t('audit_log.all_actors')}</option>
              <option value="App\Models\Admin">{t('audit_log.actor_admin')}</option>
              <option value="App\Models\Teacher">{t('audit_log.actor_teacher')}</option>
            </select>
          </div>
          <div className={styles.filterField}>
            <label>{t('audit_log.course_id')}</label>
            <input type="number" min={1} value={courseId} onChange={(e) => { setCourseId(e.target.value); setPage(1); }} placeholder={t('audit_log.any')} />
          </div>
          <div className={styles.filterField}>
            <label>{t('audit_log.cycle_id')}</label>
            <input type="number" min={1} value={cycleId} onChange={(e) => { setCycleId(e.target.value); setPage(1); }} placeholder={t('audit_log.any')} />
          </div>
          <div className={styles.filterField}>
            <label>{t('audit_log.since')}</label>
            <input type="date" value={since} onChange={(e) => { setSince(e.target.value); setPage(1); }} />
          </div>
        </div>
      </motion.div>

      {/* Timeline */}
      <motion.div className={styles.tableCard}
        initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.4 }}>
        <div className={styles.tableHeader}>
          <span className={styles.tableHeaderTitle}>
            {t('audit_log.events')}
            {total > 0 && <span className={styles.recordsBadge}>{total}</span>}
          </span>
          <span style={{ fontSize: '0.78rem', color: 'var(--text-tertiary)' }}>
            {t('audit_log.showing_of', { shown: entries.length, total })}
          </span>
        </div>

        {query.isLoading ? (
          Array.from({ length: 6 }).map((_, i) => <div key={i} className={styles.skeleton} />)
        ) : entries.length === 0 ? (
          <div className={styles.empty}>{t('audit_log.no_entries')}</div>
        ) : (
          entries.map((e: CourseAuditLog) => <Entry key={e.id} entry={e} />)
        )}

        {!query.isLoading && total > 0 && (
          <div className={styles.pagination}>
            <button className={styles.pageBtn} disabled={page <= 1} onClick={() => setPage(page - 1)}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="15 18 9 12 15 6"/></svg>
              {t('audit_log.prev')}
            </button>
            <span className={styles.pageInfo}>{t('audit_log.page_of', { current: currentPage, total: lastPage })}</span>
            <button className={styles.pageBtn} disabled={!query.data?.next_page_url} onClick={() => setPage(page + 1)}>
              {t('audit_log.next')}
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="9 18 15 12 9 6"/></svg>
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
}

function Entry({ entry }: { entry: CourseAuditLog }) {
  const { t } = useTranslation();
  const dotClass = styles[entry.action] ?? '';
  const before = entry.before as Record<string, unknown> | null;
  const after = entry.after as Record<string, unknown> | null;
  const showDiff = before && after && Object.keys(before).length > 0 && Object.keys(after).length > 0;

  // Show only keys that differ between before and after.
  const diffKeys = showDiff
    ? Object.keys({ ...before, ...after }).filter((k) => JSON.stringify((before as any)?.[k]) !== JSON.stringify((after as any)?.[k]))
    : [];

  return (
    <div className={styles.entry}>
      <div className={`${styles.dot} ${dotClass}`} />
      <div className={styles.entryRow}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className={styles.action}>{entry.action.replace(/_/g, ' ')}</div>
          <div className={styles.metaLine}>
            <span>
              {entry.actor_type
                ? `${(entry.actor_type.split('\\').pop() ?? entry.actor_type)} #${entry.actor_id}`
                : t('audit_log.system')}
            </span>
            <span className={styles.metaDot} />
            <div className={styles.refChips}>
              {entry.course_id && <span className={styles.refChip}>{t('audit_log.course_ref')} #{entry.course_id}</span>}
              {entry.payment_cycle_id && <span className={styles.refChip}>{t('audit_log.cycle_ref')} #{entry.payment_cycle_id}</span>}
            </div>
          </div>
          {entry.reason && <div className={styles.reason}>“{entry.reason}”</div>}
          {diffKeys.length > 0 && (
            <div className={styles.diff}>
              <div className={styles.diffSide}>
                <div className={styles.diffLabel}>{t('audit_log.before')}</div>
                {diffKeys.map((k) => (
                  <div key={k} className={styles.diffPair}>
                    <span className={styles.diffKey}>{k}:</span>
                    <span className={styles.diffValue}>{formatVal((before as any)?.[k])}</span>
                  </div>
                ))}
              </div>
              <div className={styles.diffSide}>
                <div className={styles.diffLabel}>{t('audit_log.after')}</div>
                {diffKeys.map((k) => (
                  <div key={k} className={styles.diffPair}>
                    <span className={styles.diffKey}>{k}:</span>
                    <span className={styles.diffValue}>{formatVal((after as any)?.[k])}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
        <div className={styles.timestamp}>
          {new Date(entry.created_at).toLocaleString()}
        </div>
      </div>
    </div>
  );
}

function formatVal(v: unknown): string {
  if (v === null || v === undefined) return '—';
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}
