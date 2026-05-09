'use client';

import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import { useTeachers, useDeleteTeacher } from '@/hooks/useTeachers';
import { Teacher } from '@/types';
import Button from '@/components/ui/Button';
import SearchBar from '@/components/ui/SearchBar';
import Select from '@/components/ui/Select';
import TeacherForm from './components/TeacherForm';
import styles from './teachers.module.css';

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
function TeacherAvatar({ name, photo }: { name: string; photo?: string | null }) {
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

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function TeachersPage() {
  const { t } = useTranslation();

  // State
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [currency, setCurrency] = useState('');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<Teacher | null>(null);

  // Data
  const { data, isLoading } = useTeachers(page, 15, true, { search, status, currency });
  const deleteMutation = useDeleteTeacher();

  const teachers: Teacher[] = data?.data ?? [];
  const total: number = data?.meta?.total ?? data?.total ?? 0;
  const currentPage: number = data?.meta?.current_page ?? data?.current_page ?? 1;
  const lastPage: number = data?.meta?.last_page ?? data?.last_page ?? 1;

  // Computed stats
  const activeCount = useMemo(
    () => teachers.length,
    [teachers]
  );

  const handleEdit = (teacher: Teacher) => {
    setEditingTeacher(teacher);
    setIsFormOpen(true);
  };

  const handleAddNew = () => {
    setEditingTeacher(null);
    setIsFormOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteConfirm) return;
    await deleteMutation.mutateAsync(deleteConfirm.id);
    setDeleteConfirm(null);
  };

  // Currency symbol map
  const currencySymbol: Record<string, string> = { USD: '$', EUR: '€', EGP: 'E£' };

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
            <span className={styles.pageTitleGradient}>{t('teachers.page_title')}</span>
          </h1>
          <p className={styles.pageSubtitle}>
            {t('teachers.manage_subtitle')}
          </p>
        </div>
        <Button variant="primary" onClick={handleAddNew} id="add-teacher-btn">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ marginRight: 6 }}>
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          {t('teachers.add_teacher')}
        </Button>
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
          label={t('dashboard.total_teachers')}
          value={total}
          sub={t('teachers.across_subjects')}
          color="purple"
          delay={0.05}
        />
        <StatCard
          icon={
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
            </svg>
          }
          label={t('teachers.recent_signups')}
          value={total > 0 ? 1 : 0}
          sub={t('teachers.last_30_days')}
          color="teal"
          delay={0.1}
        />
        <StatCard
          icon={
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="12" y1="1" x2="12" y2="23" />
              <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
            </svg>
          }
          label={t('teachers.avg_hourly_rate')}
          value={
            teachers.length
              ? `$${(teachers.reduce((s, t) => s + (t.hourly_rate ?? 0), 0) / teachers.length).toFixed(0)}`
              : '$—'
          }
          sub={t('teachers.across_records')}
          color="amber"
          delay={0.15}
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
          label={t('teachers.page')}
          value={`${currentPage} / ${lastPage}`}
          sub={t('teachers.records_total', { total })}
          color="rose"
          delay={0.2}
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
          {t('teachers.filters')}
        </div>
        <div className={styles.searchWrapper}>
          <SearchBar
            placeholder={t('teachers.search_placeholder')}
            onChange={(val) => { setSearch(val); setPage(1); }}
            value={search}
          />
        </div>
        <div className={styles.filterSelects}>
          <Select
            label=""
            options={[
              { value: '', label: t('teachers.all_status') },
              { value: 'active', label: t('teachers.active') },
              { value: 'inactive', label: t('teachers.inactive') },
            ]}
            value={status}
            onChange={(val) => { setStatus(val); setPage(1); }}
          />

        </div>
        {(search || status || currency) && (
          <button
            className={styles.clearFiltersBtn}
            onClick={() => { setSearch(''); setStatus(''); setCurrency(''); setPage(1); }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
            {t('teachers.clear')}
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
        {/* Table Header bar */}
        <div className={styles.tableHeader}>
          <span className={styles.tableHeaderTitle}>
            {t('teachers.teaching_staff')}
            {total > 0 && <span className={styles.recordsBadge}>{total}</span>}
          </span>
        </div>

        {/* Table */}
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr className={styles.thead}>
                <th className={styles.th}>{t('teachers.table_teacher')}</th>
                <th className={styles.th}>{t('teachers.contact')}</th>
                <th className={styles.th}>{t('teachers.table_hourly_rate')}</th>
                <th className={styles.th}>{t('teachers.table_currency')}</th>
                <th className={styles.th} style={{ textAlign: 'center' }}>{t('teachers.table_actions')}</th>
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
                ) : teachers.length === 0 ? (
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
                        <div className={styles.emptyTitle}>{t('teachers.no_teachers')}</div>
                        <div className={styles.emptySubtitle}>{t('teachers.try_filters_teachers')}</div>
                        <Button variant="primary" onClick={handleAddNew} id="empty-add-teacher-btn">
                          {t('teachers.add_first_teacher')}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  teachers.map((teacher, index) => (
                    <motion.tr
                      key={teacher.id}
                      className={styles.tr}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 8 }}
                      transition={{ delay: index * 0.035, duration: 0.25 }}
                    >
                      {/* Teacher info */}
                      <td className={styles.td}>
                        <div className={styles.teacherCell}>
                          <TeacherAvatar name={teacher.name} photo={teacher.photo} />
                          <div className={styles.teacherInfo}>
                            <span className={styles.teacherName}>{teacher.name}</span>
                            <span className={styles.teacherEmail}>{teacher.email}</span>
                          </div>
                        </div>
                      </td>

                      {/* Contact */}
                      <td className={styles.td}>
                        <div className={styles.contactCell}>
                          {teacher.phone ? (
                            <span className={styles.phonePill}>
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 13 19.79 19.79 0 0 1 1.61 4.36 2 2 0 0 1 3.6 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 9.91a16 16 0 0 0 6.16 6.16l1-1a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
                              </svg>
                              {teacher.phone}
                            </span>
                          ) : (
                            <span className={styles.noPhone}>—</span>
                          )}
                        </div>
                      </td>

                      {/* Hourly Rate */}
                      <td className={styles.td}>
                        <div className={styles.rateCell}>
                          <span className={styles.rateCurrencySymbol}>{currencySymbol[teacher.currency || 'USD']}</span>
                          <span className={styles.rateValue}>{teacher.hourly_rate}</span>
                          <span className={styles.rateLabel}>/ hr</span>
                        </div>
                      </td>

                      {/* Currency */}
                      <td className={styles.td}>
                        <span className={styles.countryCell}>
                          {teacher.currency}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className={styles.td} style={{ textAlign: 'center' }}>
                        <div className={styles.actionGroup}>
                          <button
                            className={styles.actionBtnEdit}
                            onClick={() => handleEdit(teacher)}
                            title={t('common.edit')}
                            id={`edit-teacher-${teacher.id}`}
                          >
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                            </svg>
                            {t('common.edit')}
                          </button>
                          <button
                            className={styles.actionBtnDelete}
                            onClick={() => setDeleteConfirm(teacher)}
                            title={t('common.delete')}
                            id={`delete-teacher-${teacher.id}`}
                          >
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <polyline points="3 6 5 6 21 6" />
                              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                            </svg>
                            {t('common.delete')}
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

      {/* ── Teacher Form Modal ── */}
      <TeacherForm
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        teacher={editingTeacher}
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
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                </svg>
              </div>
              <h3 className={styles.deleteModalTitle}>{t('teachers.delete_title')}</h3>
              <p className={styles.deleteModalText}>
                {t('teachers.delete_confirm_text', { name: deleteConfirm.name })} {t('teachers.cannot_undo')}
              </p>
              <div className={styles.deleteModalActions}>
                <Button variant="secondary" onClick={() => setDeleteConfirm(null)}>
                  {t('common.cancel')}
                </Button>
                <Button
                  variant="danger"
                  onClick={handleDeleteConfirm}
                  isLoading={deleteMutation.isPending}
                >
                  {t('common.delete')}
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
