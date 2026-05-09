'use client';

import React, { useState, useMemo, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import { useStudents, useDeleteStudent } from '@/hooks/useStudents';
import { Student, StudentStats } from '@/types';
import Button from '@/components/ui/Button';
import SearchBar from '@/components/ui/SearchBar';
import Select from '@/components/ui/Select';
import StudentForm from './components/StudentForm';
import styles from './students.module.css';


const STAT_FILTER_TABS = [
  { key: '',           labelKey: 'students.stat_filter_all'       },
  { key: 'Active',     labelKey: 'students.stat_filter_active'    },
  { key: 'Inactive',   labelKey: 'students.stat_filter_inactive'  },
  { key: 'Suspended',  labelKey: 'students.stat_filter_suspended' },
  { key: 'Archived',   labelKey: 'students.stat_filter_archived'  },
] as const;

// ─── Stat Card ────────────────────────────────────────────────────────────────
interface StatCardProps {
  icon: React.ReactNode;
  label: string;
  value: number | string;
  sub?: string;
  color: 'purple' | 'teal' | 'amber' | 'rose' | 'slate';
  delay?: number;
  active?: boolean;
  onClick?: () => void;
}
function StatCard({ icon, label, value, sub, color, delay = 0, active, onClick }: StatCardProps) {
  return (
    <motion.div
      className={`${styles.statCard} ${styles[`statCard_${color}`]} ${active ? styles.statCardActive : ''}`}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
      onClick={onClick}
      style={onClick ? { cursor: 'pointer' } : undefined}
      whileHover={onClick ? { scale: 1.02 } : undefined}
      whileTap={onClick ? { scale: 0.98 } : undefined}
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
  const initials = name.split(' ').slice(0, 2).map((n) => n[0]).join('').toUpperCase();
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
      style={{ background: `linear-gradient(135deg, hsl(${hue},65%,45%), hsl(${(hue + 40) % 360},65%,35%))` }}
    >
      <span className={styles.avatarInitials}>{initials}</span>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function ManagementPage() {
  const { t } = useTranslation();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [teacherFilter, setTeacherFilter] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [activityFilter, setActivityFilter] = useState('');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<Student | null>(null);

  const filters = useMemo(() => ({
    ...(search && { search }),
    ...(teacherFilter && { teacher_id: teacherFilter }),
    ...(subjectFilter && { subject_id: subjectFilter }),
    ...(activityFilter && { activity_status: activityFilter }),
  }), [search, teacherFilter, subjectFilter, activityFilter]);

  const { data, isLoading } = useStudents(page, 15, true, filters);
  const deleteMutation = useDeleteStudent();

  const students: Student[] = data?.data ?? [];
  const meta = data?.meta;
  const stats: StudentStats = data?.stats ?? { total: 0, active: 0, inactive: 0, suspended: 0, archived: 0 };
  const total = meta?.total ?? 0;
  const currentPage = meta?.current_page ?? 1;
  const lastPage = meta?.last_page ?? 1;

  const uniqueTeachers = useMemo(() => {
    const seen = new Set<number>();
    const teachers: { value: string; label: string }[] = [];
    students.forEach((s) => {
      if (s.teacher && !seen.has(s.teacher.id)) {
        seen.add(s.teacher.id);
        teachers.push({ value: String(s.teacher.id), label: s.teacher.name });
      }
    });
    return teachers;
  }, [students]);

  const uniqueSubjects = useMemo(() => {
    const seen = new Set<number>();
    const subjects: { value: string; label: string }[] = [];
    students.forEach((s) => {
      if (s.subject && !seen.has(s.subject.id)) {
        seen.add(s.subject.id);
        subjects.push({ value: String(s.subject.id), label: s.subject.name });
      }
    });
    return subjects;
  }, [students]);

  const handleEdit = useCallback((student: Student) => {
    setEditingStudent(student);
    setIsFormOpen(true);
  }, []);

  const handleAddNew = useCallback(() => {
    setEditingStudent(null);
    setIsFormOpen(true);
  }, []);

  const handleDeleteConfirm = useCallback(async () => {
    if (!deleteConfirm) return;
    await deleteMutation.mutateAsync(deleteConfirm.id);
    setDeleteConfirm(null);
  }, [deleteConfirm, deleteMutation]);

  const clearFilters = useCallback(() => {
    setSearch('');
    setTeacherFilter('');
    setSubjectFilter('');
    setActivityFilter('');
    setPage(1);
  }, []);

  const hasActiveFilters = search || teacherFilter || subjectFilter || activityFilter;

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
            <span className={styles.pageTitleGradient}>{t('students.page_title')}</span>
          </h1>
          <p className={styles.pageSubtitle}>
            {t('students.monitor_subtitle')}
          </p>
        </div>
        <Button variant="primary" onClick={handleAddNew} id="add-student-btn">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ marginRight: 6 }}>
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          {t('students.add_student')}
        </Button>
      </motion.div>

      {/* ── Stats Grid ── */}
      <div className={styles.statsGrid}>
        <StatCard
          icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>}
          label={t('dashboard.total_students')}
          value={stats.total}
          sub={t('students.registered_in_academy')}
          color="purple"
          delay={0.05}
        />
        <StatCard
          icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>}
          label={t('common.active')}
          value={stats.active}
          sub={t('students.lesson_last_30')}
          color="teal"
          delay={0.1}
          active={activityFilter === 'Active'}
          onClick={() => { setActivityFilter(activityFilter === 'Active' ? '' : 'Active'); setPage(1); }}
        />
        <StatCard
          icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>}
          label={t('common.inactive')}
          value={stats.inactive}
          sub={t('students.days_since_lesson')}
          color="amber"
          delay={0.15}
          active={activityFilter === 'Inactive'}
          onClick={() => { setActivityFilter(activityFilter === 'Inactive' ? '' : 'Inactive'); setPage(1); }}
        />
        <StatCard
          icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>}
          label={t('students.suspended_archived')}
          value={stats.suspended + stats.archived}
          sub={t('students.no_recent_activity')}
          color="rose"
          delay={0.2}
          active={activityFilter === 'Suspended' || activityFilter === 'Archived'}
          onClick={() => { setActivityFilter(activityFilter === 'Suspended' ? '' : 'Suspended'); setPage(1); }}
        />
      </div>

      {/* ── Activity Tab Filter ── */}
      <motion.div
        className={styles.tabRow}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.22, duration: 0.35 }}
      >
        {STAT_FILTER_TABS.map((tab) => (
          <button
            key={tab.key}
            className={`${styles.tabBtn} ${activityFilter === tab.key ? styles.tabBtnActive : ''}`}
            onClick={() => { setActivityFilter(tab.key); setPage(1); }}
          >
            {t(tab.labelKey)}
            {tab.key !== '' && (
              <span className={styles.tabCount}>
                {tab.key === 'Active' ? stats.active
                  : tab.key === 'Inactive' ? stats.inactive
                  : tab.key === 'Suspended' ? stats.suspended
                  : stats.archived}
              </span>
            )}
          </button>
        ))}
      </motion.div>

      {/* ── Filters Card ── */}
      <motion.div
        className={styles.filtersCard}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.28, duration: 0.35 }}
      >
        <div className={styles.filtersIcon}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>
          </svg>
          {t('students.filters')}
        </div>
        <div className={styles.searchWrapper}>
          <SearchBar
            placeholder={t('students.search_placeholder')}
            onChange={(val) => { setSearch(val); setPage(1); }}
            value={search}
          />
        </div>
        <div className={styles.filterSelects}>
          <Select
            label=""
            options={[{ value: '', label: t('students.all_teachers') }, ...uniqueTeachers]}
            value={teacherFilter}
            onChange={(val) => { setTeacherFilter(val); setPage(1); }}
          />
          {uniqueSubjects.length > 0 && (
            <Select
              label=""
              options={[{ value: '', label: t('students.all_subjects') }, ...uniqueSubjects]}
              value={subjectFilter}
              onChange={(val) => { setSubjectFilter(val); setPage(1); }}
            />
          )}
        </div>
        {hasActiveFilters && (
          <button className={styles.clearFiltersBtn} onClick={clearFilters}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
            {t('students.clear')}
          </button>
        )}
      </motion.div>

      {/* ── Table Card ── */}
      <motion.div
        className={styles.tableCard}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.33, duration: 0.4 }}
      >
        <div className={styles.tableHeader}>
          <span className={styles.tableHeaderTitle}>
            {t('students.roster')}
            {total > 0 && <span className={styles.recordsBadge}>{total}</span>}
          </span>
          <span className={styles.tableHeaderMeta}>
            {activityFilter ? (
              <span className={styles.filterActive}>{t('students.filter_only', { filter: activityFilter })}</span>
            ) : (
              <span>{t('students.showing_of', { shown: students.length, total })}</span>
            )}
          </span>
        </div>

        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr className={styles.thead}>
                <th className={styles.th}>#</th>
                <th className={styles.th}>{t('students.table_student')}</th>
                <th className={styles.th}>{t('students.table_email')}</th>
                <th className={styles.th}>{t('students.table_phone')}</th>
                <th className={styles.th}>{t('students.table_section')}</th>
                <th className={styles.th}>{t('students.package')}</th>
                <th className={styles.th}>{t('students.table_teacher')}</th>
                <th className={styles.th}>{t('students.rates')}</th>
                <th className={styles.th} style={{ textAlign: 'center' }}>{t('students.table_actions')}</th>
              </tr>
            </thead>
            <tbody>
              <AnimatePresence>
                {isLoading ? (
                  Array.from({ length: 6 }).map((_, i) => (
                    <tr key={i} className={styles.skeletonRow}>
                      {Array.from({ length: 9 }).map((_, j) => (
                        <td key={j} className={styles.td}>
                          <div className={styles.skeletonCell} style={{ width: j === 1 ? 160 : j === 8 ? 90 : 80 }} />
                        </td>
                      ))}
                    </tr>
                  ))
                ) : students.length === 0 ? (
                  <tr>
                    <td colSpan={9}>
                      <div className={styles.emptyState}>
                        <div className={styles.emptyIconWrap}>
                          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
                            <circle cx="9" cy="7" r="4"/>
                            <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
                            <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
                          </svg>
                        </div>
                        <div className={styles.emptyTitle}>{t('students.no_students')}</div>
                        <div className={styles.emptySubtitle}>
                          {hasActiveFilters ? t('students.try_filters') : t('students.add_first')}
                        </div>
                        {!hasActiveFilters && (
                          <Button variant="primary" onClick={handleAddNew} id="empty-add-btn">{t('students.add_student')}</Button>
                        )}
                        {hasActiveFilters && (
                          <Button variant="secondary" onClick={clearFilters} id="empty-clear-btn">{t('students.clear_filters')}</Button>
                        )}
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
                      transition={{ delay: index * 0.03, duration: 0.25 }}
                    >
                      {/* # ID */}
                      <td className={styles.td}>
                        <span className={styles.idCell}>#{student.id}</span>
                      </td>

                      {/* Student — avatar + name */}
                      <td className={styles.td}>
                        <div className={styles.teacherCell}>
                          <StudentAvatar name={student.name} photo={student.photo} />
                          <span className={styles.teacherName}>{student.name}</span>
                        </div>
                      </td>

                      {/* Email */}
                      <td className={styles.td}>
                        <div className={styles.emailCell}>
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                            <polyline points="22,6 12,13 2,6"/>
                          </svg>
                          {student.email}
                        </div>
                      </td>

                      {/* Phone */}
                      <td className={styles.td}>
                        {student.phone ? (
                          <div className={styles.emailCell}>
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 13 19.79 19.79 0 0 1 1.61 4.36 2 2 0 0 1 3.6 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 9.91a16 16 0 0 0 6.16 6.16l1-1a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/>
                            </svg>
                            {student.phone}
                          </div>
                        ) : (
                          <span className={styles.noPhone}>—</span>
                        )}
                      </td>

                      {/* Section — badge */}
                      <td className={styles.td}>
                        {student.section ? (
                          <span className={styles.sectionBadge}>
                            {t('students.section')} {student.section}
                          </span>
                        ) : (
                          <span className={styles.noPhone}>—</span>
                        )}
                      </td>

                      {/* Package */}
                      <td className={styles.td}>
                        <span className={styles.countryCell}>
                          {t('students.package')} #{student.package_number ?? 0}
                        </span>
                      </td>

                      {/* Teacher — avatar + name + rate */}
                      <td className={styles.td}>
                        {student.teacher ? (
                          <div className={styles.teacherCell}>
                            <div className={styles.teacherMiniAvatar}>
                              {student.teacher.name.charAt(0).toUpperCase()}
                            </div>
                            <div className={styles.teacherInfo}>
                              <span className={styles.teacherName}>{student.teacher.name}</span>
                              {student.teacher_rate ? (
                                <span className={styles.teacherEmail}>${Number(student.teacher_rate).toFixed(2)}/hr</span>
                              ) : null}
                            </div>
                          </div>
                        ) : (
                          <span className={styles.badgeInactive} style={{ fontSize: '0.72rem' }}>
                            {t('students.not_assigned')}
                          </span>
                        )}
                      </td>

                      {/* Rates — hour_rate/hr and package_rate/pkg stacked */}
                      <td className={styles.td}>
                        <div className={styles.ratesCell}>
                          <div>
                            <strong className={styles.rateAmount}>${Number(student.hour_rate ?? 0).toFixed(2)}</strong>
                            <span className={styles.rateUnit}>/hr</span>
                          </div>
                          <div>
                            <strong className={styles.rateAmount}>${Number(student.package_rate ?? 0).toFixed(2)}</strong>
                            <span className={styles.rateUnit}>/pkg</span>
                          </div>
                        </div>
                      </td>

                      {/* Actions */}
                      <td className={styles.td} style={{ textAlign: 'center' }}>
                        <div className={styles.actionGroup}>
                          <button
                            className={styles.actionBtnEdit}
                            onClick={() => handleEdit(student)}
                            title={t('common.edit')}
                          >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                            </svg>
                          </button>
                          <button
                            className={styles.actionBtnDelete}
                            onClick={() => setDeleteConfirm(student)}
                            title={t('common.delete')}
                          >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <polyline points="3 6 5 6 21 6"/>
                              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                            </svg>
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
                <polyline points="15 18 9 12 15 6"/>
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
                <polyline points="9 18 15 12 9 6"/>
              </svg>
            </button>
          </div>
        )}
      </motion.div>

      {/* ── Student Form Modal ── */}
      <StudentForm
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        student={editingStudent}
      />

      {/* ── Delete Confirm Modal ── */}
      <AnimatePresence>
        {deleteConfirm && (
          <motion.div
            className={styles.modalOverlay}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setDeleteConfirm(null)}
          >
            <motion.div
              className={styles.deleteModal}
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              transition={{ type: 'spring', stiffness: 400, damping: 30 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className={styles.deleteModalIcon}>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <polyline points="3 6 5 6 21 6"/>
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                </svg>
              </div>
              <h3 className={styles.deleteModalTitle}>{t('students.delete_title')}</h3>
              <p className={styles.deleteModalText}>
                {t('students.delete_confirm_text', { name: deleteConfirm.name })} {t('students.cannot_undo')}
              </p>
              <div className={styles.deleteModalActions}>
                <Button variant="secondary" onClick={() => setDeleteConfirm(null)}>{t('common.cancel')}</Button>
                <Button variant="danger" onClick={handleDeleteConfirm} isLoading={deleteMutation.isPending}>{t('common.delete')}</Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
