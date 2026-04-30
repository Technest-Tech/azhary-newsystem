'use client';

import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import { useTeacherStudents } from '@/hooks/useTeacherDashboard';
import { Student } from '@/types';
import Button from '@/components/ui/Button';
import SearchBar from '@/components/ui/SearchBar';
import Select from '@/components/ui/Select';
import { StatusBadge } from '@/components/ui/Badge';
import styles from './students.module.css';

// ─── Stat Card Component ──────────────────────────────────────────────────────
interface StatCardProps {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  sub?: string;
  color: 'purple' | 'teal' | 'amber' | 'rose';
  delay?: number;
}
function StatCard({ icon, label, value, sub, color, delay = 0 }: StatCardProps) {
  return (
    <motion.div
      className={`${styles.statCard} ${styles[`statCard_${color}`]}`}
      initial={{ opacity: 0, y: 20 }}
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

// ─── Avatar ───────────────────────────────────────────────────────────────────
function StudentAvatar({ name, photo }: { name: string; photo?: string | null }) {
  const initials = name
    .split(' ')
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase();

  const hue = name.charCodeAt(0) % 360;

  if (photo) {
    return (
      <div className={styles.avatar}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo} alt={name} className={styles.avatarImg} />
      </div>
    );
  }

  return (
    <div
      className={styles.avatar}
      style={{
        background: `linear-gradient(135deg, hsl(${hue}, 65%, 45%), hsl(${(hue + 40) % 360}, 65%, 35%))`,
      }}
    >
      <span className={styles.avatarInitials}>{initials}</span>
    </div>
  );
}

export default function TeacherStudentsPage() {
  const { t } = useTranslation();

  // State
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [subject, setSubject] = useState('');

  // Data
  const { data, isLoading } = useTeacherStudents(page, 15);

  const rawData: Student[] = data?.data ?? [];
  const total: number = data?.meta?.total ?? data?.total ?? 0;
  const currentPage: number = data?.meta?.current_page ?? data?.current_page ?? 1;
  const lastPage: number = data?.meta?.last_page ?? data?.last_page ?? 1;

  // Frontend filtering since backend for teacher/students might not support full filter params yet
  const students = rawData.filter(student => {
    const matchesSearch = student.name.toLowerCase().includes(search.toLowerCase()) ||
                          (student.email && student.email.toLowerCase().includes(search.toLowerCase()));
    const matchesSubject = subject === '' || student.subject?.name === subject;
    return matchesSearch && matchesSubject;
  });

  // Unique subjects for the filter dropdown
  const uniqueSubjects = useMemo(() => {
    const subjects = new Set<string>();
    rawData.forEach(s => {
      if (s.subject?.name) subjects.add(s.subject.name);
    });
    return Array.from(subjects).map(s => ({ value: s, label: s }));
  }, [rawData]);

  return (
    <div className={styles.page}>
      {/* ── Header ── */}
      <motion.div
        className={styles.header}
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <div className={styles.headerText}>
          <h1 className={styles.pageTitle}>
            <span className={styles.pageTitleGradient}>{t('teacher_students.page_title')}</span>
          </h1>
          <p className={styles.pageSubtitle}>
            {t('teacher_students.page_subtitle')}
          </p>
        </div>
      </motion.div>

      {/* ── Stats Row ── */}
      <div className={styles.statsGrid}>
        <StatCard
          icon={
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          }
          label={t('teacher_students.total_students')}
          value={total}
          sub={t('teacher_students.assigned_to')}
          color="purple"
          delay={0.05}
        />
        <StatCard
          icon={
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
            </svg>
          }
          label={t('teacher_students.subjects')}
          value={uniqueSubjects.length}
          sub={t('teacher_students.different_curriculums')}
          color="teal"
          delay={0.1}
        />
        <StatCard
          icon={
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
          }
          label={t('teacher_students.page_label')}
          value={`${currentPage} / ${lastPage}`}
          sub={`${total} ${t('teacher_students.records_total')}`}
          color="rose"
          delay={0.15}
        />
      </div>

      {/* ── Filters ── */}
      <motion.div
        className={styles.filtersCard}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25, duration: 0.35 }}
      >
        <div className={styles.filtersIcon}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
          </svg>
          {t('common.filter')}
        </div>
        <div className={styles.searchWrapper}>
          <SearchBar
            placeholder={t('teacher_students.search_placeholder')}
            onChange={(val) => { setSearch(val); setPage(1); }}
            value={search}
          />
        </div>
        <div className={styles.filterSelects}>
          <Select
            label=""
            options={[{ value: '', label: t('teacher_students.all_subjects') }, ...uniqueSubjects]}
            value={subject}
            onChange={(val) => { setSubject(val); setPage(1); }}
          />
        </div>
        {(search || subject) && (
          <button
            className={styles.clearFiltersBtn}
            onClick={() => { setSearch(''); setSubject(''); setPage(1); }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
            {t('teacher_students.clear')}
          </button>
        )}
      </motion.div>

      {/* ── Table Card ── */}
      <motion.div
        className={styles.tableCard}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3, duration: 0.4 }}
      >
        <div className={styles.tableHeader}>
          <span className={styles.tableHeaderTitle}>
            {t('teacher_students.roster')}
            {total > 0 && <span className={styles.recordsBadge}>{total}</span>}
          </span>
        </div>

        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr className={styles.thead}>
                <th className={styles.th}>{t('students.name')}</th>
                <th className={styles.th}>{t('teacher_students.contact')}</th>
                <th className={styles.th}>{t('students.subject')}</th>
                <th className={styles.th}>{t('teacher_students.package_plan')}</th>
                <th className={styles.th}>{t('common.status')}</th>
                <th className={styles.th} style={{ textAlign: 'center' }}>{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody>
              <AnimatePresence>
                {isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className={styles.skeletonRow}>
                      {Array.from({ length: 6 }).map((_, j) => (
                        <td key={j} className={styles.td}>
                          <div className={styles.skeletonCell} style={{ width: j === 0 ? 200 : j === 5 ? 100 : 120 }} />
                        </td>
                      ))}
                    </tr>
                  ))
                ) : students.length === 0 ? (
                  <tr>
                    <td colSpan={6}>
                      <div className={styles.emptyState}>
                        <div className={styles.emptyIconWrap}>
                          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                            <circle cx="9" cy="7" r="4" />
                            <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                          </svg>
                        </div>
                        <div className={styles.emptyTitle}>{t('teacher_students.no_students')}</div>
                        <div className={styles.emptySubtitle}>{t('teacher_students.no_students_criteria')}</div>
                      </div>
                    </td>
                  </tr>
                ) : (
                  students.map((student, index) => (
                    <motion.tr
                      key={student.id}
                      className={styles.tr}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 8 }}
                      transition={{ delay: index * 0.035, duration: 0.25 }}
                    >
                      {/* Student info */}
                      <td className={styles.td}>
                        <div className={styles.teacherCell}>
                          <StudentAvatar name={student.name} photo={student.photo} />
                          <div className={styles.teacherInfo}>
                            <span className={styles.teacherName}>{student.name}</span>
                            <span className={styles.teacherEmail}>{student.email || '—'}</span>
                          </div>
                        </div>
                      </td>

                      {/* Contact */}
                      <td className={styles.td}>
                        <div className={styles.contactCell}>
                          {student.phone ? (
                            <span className={styles.phonePill}>
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 13 19.79 19.79 0 0 1 1.61 4.36 2 2 0 0 1 3.6 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 9.91a16 16 0 0 0 6.16 6.16l1-1a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
                              </svg>
                              {student.phone}
                            </span>
                          ) : (
                            <span className={styles.noPhone}>—</span>
                          )}
                        </div>
                      </td>

                      {/* Subject */}
                      <td className={styles.td}>
                        <span className={styles.countryCell}>
                          {student.subject?.name || '—'}
                        </span>
                      </td>

                      {/* Package Rate */}
                      <td className={styles.td}>
                        <div className={styles.rateCell}>
                          <span className={styles.rateValue}>{student.package_number}</span>
                          <span className={styles.rateLabel}> hrs/pkg</span>
                        </div>
                      </td>

                      {/* Status */}
                      <td className={styles.td}>
                        {student.payment_status && (
                          <StatusBadge
                            status={student.payment_status.display_name}
                            customColor={student.payment_status.color}
                          />
                        )}
                      </td>

                      {/* Actions */}
                      <td className={styles.td} style={{ textAlign: 'center' }}>
                        <div className={styles.actionGroup}>
                          <button
                            className={styles.actionBtnEdit}
                            title={t('common.view')}
                          >
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                              <circle cx="12" cy="12" r="3" />
                            </svg>
                            {t('common.view')}
                          </button>
                        </div>
                      </td>
                    </motion.tr>
                  ))
                )}
              </AnimatePresence>
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {lastPage > 1 && (
          <div className={styles.pagination}>
            <button
              className={styles.pageBtn}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={currentPage <= 1}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="15 18 9 12 15 6" />
              </svg>
              {t('common.previous')}
            </button>
            <div className={styles.pageNumbers}>
              {Array.from({ length: Math.min(lastPage, 7) }, (_, i) => {
                const p = i + 1;
                return (
                  <button
                    key={p}
                    className={`${styles.pageNum} ${p === currentPage ? styles.pageNumActive : ''}`}
                    onClick={() => setPage(p)}
                  >
                    {p}
                  </button>
                );
              })}
            </div>
            <button
              className={styles.pageBtn}
              onClick={() => setPage((p) => Math.min(lastPage, p + 1))}
              disabled={currentPage >= lastPage}
            >
              {t('common.next')}
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
}
