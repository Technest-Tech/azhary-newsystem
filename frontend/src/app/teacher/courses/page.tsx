'use client';

import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  useTeacherCourses,
  useTeacherCourseStats,
  useTeacherStudents,
  useCreateTeacherCourse,
  useUpdateTeacherCourse,
  useDeleteTeacherCourse,
} from '@/hooks/useTeacherDashboard';
import { Course, PaymentCycleStatus } from '@/types';
import Button from '@/components/ui/Button';
import SearchableSelect from '@/components/ui/SearchableSelect';
import CourseFormModal, { CourseFormPayload } from '@/components/forms/CourseFormModal';
// Reuse the admin courses stylesheet so the teacher page renders identically.
import styles from '@/app/admin/(authenticated)/courses/courses.module.css';

// ────────────────────────────────────────────────────────────────────
// Helpers (mirror admin/courses/page.tsx)
// ────────────────────────────────────────────────────────────────────
const CYCLE_CLASS: Record<PaymentCycleStatus, string> = {
  active: '',
  awaiting_payment: 'awaiting',
  partial: 'partial',
  overdue: 'awaiting',
  paid: 'paid',
  cancelled: 'cancelled',
};

function formatMinutes(minutes: number): string {
  if (!minutes) return '0h';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

function formatCurrency(amount: number, currency = '$'): string {
  return `${currency}${Number(amount || 0).toFixed(2)}`;
}

function avatarHue(name: string): number {
  return (name.charCodeAt(0) + (name.charCodeAt(1) || 0)) % 360;
}

function initialsOf(name: string): string {
  return name.split(' ').slice(0, 2).map((n) => n[0] ?? '').join('').toUpperCase();
}

// ────────────────────────────────────────────────────────────────────
// Stat card
// ────────────────────────────────────────────────────────────────────
interface StatCardProps {
  icon: React.ReactNode;
  label: string;
  value: number | string;
  sub?: string;
  color: 'purple' | 'amber' | 'teal' | 'rose';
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

function FilterChip({ label, value, onRemove }: { label: string; value: string; onRemove: () => void }) {
  return (
    <div className={styles.filterChip}>
      <span className={styles.chipLabel}>{label}:</span>
      <span className={styles.chipValue}>{value}</span>
      <button type="button" className={styles.chipRemove} onClick={onRemove} aria-label={`Remove ${label} filter`}>
        ×
      </button>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────
// Page
// ────────────────────────────────────────────────────────────────────
interface FilterDraft {
  student_id: number | '';
  search: string;
  status: string;
  admin_status: string;
  month: string;
  date_from: string;
  date_to: string;
}

const EMPTY_FILTERS: FilterDraft = {
  student_id: '',
  search: '',
  status: '',
  admin_status: '',
  month: '',
  date_from: '',
  date_to: '',
};

export default function TeacherCoursesPage() {
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState<FilterDraft>(EMPTY_FILTERS);
  const [applied, setApplied] = useState<FilterDraft>(EMPTY_FILTERS);
  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Course | null>(null);

  const filterParams = useMemo(
    () => ({
      page,
      per_page: 25,
      student_id: applied.student_id || undefined,
      search: applied.search || undefined,
      status: applied.status || undefined,
      admin_status: applied.admin_status || undefined,
      month: applied.month || undefined,
      date_from: applied.date_from || undefined,
      date_to: applied.date_to || undefined,
    }),
    [page, applied],
  );

  const coursesQuery = useTeacherCourses(filterParams);
  const statsQuery = useTeacherCourseStats({
    student_id: applied.student_id || undefined,
    search: applied.search || undefined,
    status: applied.status || undefined,
    admin_status: applied.admin_status || undefined,
    month: applied.month || undefined,
    date_from: applied.date_from || undefined,
    date_to: applied.date_to || undefined,
  });
  const studentsQuery = useTeacherStudents(1, 200);
  const createMutation = useCreateTeacherCourse();
  const updateMutation = useUpdateTeacherCourse();
  const deleteMutation = useDeleteTeacherCourse();

  const courses = coursesQuery.data?.data ?? [];
  const students: any[] = studentsQuery.data?.data ?? [];
  const stats = statsQuery.data;

  const totalRecords = coursesQuery.data?.total ?? 0;
  const currentPage = coursesQuery.data?.current_page ?? 1;
  const lastPage = coursesQuery.data?.last_page ?? 1;
  const hasAnyDraft = Object.values(draft).some((v) => v !== '' && v !== 0);
  const hasAppliedFilters = Object.values(applied).some((v) => v !== '' && v !== 0);

  const applyFilters = () => {
    setApplied(draft);
    setPage(1);
  };
  const clearFilters = () => {
    setDraft(EMPTY_FILTERS);
    setApplied(EMPTY_FILTERS);
    setPage(1);
  };

  const studentById = useMemo(
    () => Object.fromEntries(students.map((s) => [s.id, s])),
    [students],
  );

  const monthOptions = useMemo(() => {
    const opts: { value: string; label: string }[] = [];
    const now = new Date();
    for (let i = 0; i < 12; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
      opts.push({ value, label });
    }
    return opts;
  }, []);

  return (
    <div className={styles.page}>
      {/* Header */}
      <motion.div
        className={styles.header}
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <div className={styles.headerText}>
          <h1 className={styles.pageTitle}><span className={styles.pageTitleGradient}>My courses</span></h1>
          <p className={styles.pageSubtitle}>
            Submit, edit, and review your course sessions. Filters and totals match the active selection.
          </p>
        </div>
        <Button variant="primary" onClick={() => setCreateOpen(true)}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ marginInlineEnd: 6 }}>
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          New course
        </Button>
      </motion.div>

      {/* Stats */}
      <div className={styles.statsGrid}>
        <StatCard
          color="purple"
          delay={0.05}
          icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>}
          label="Total courses"
          value={statsQuery.isLoading ? '—' : (stats?.total_courses ?? 0).toLocaleString()}
          sub={
            stats
              ? `${stats.present_count} present · ${stats.absent_count} absent · ${stats.free_count} free`
              : 'matching the active filters'
          }
        />
        <StatCard
          color="teal"
          delay={0.1}
          icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>}
          label="Total income"
          value={statsQuery.isLoading ? '—' : formatCurrency(stats?.total_income ?? 0)}
          sub={stats ? `Avg ${formatCurrency(stats.avg_income_per_course)} / course` : 'cumulative across filter'}
        />
        <StatCard
          color="amber"
          delay={0.15}
          icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>}
          label="Total hours"
          value={statsQuery.isLoading ? '—' : `${(stats?.total_hours ?? 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}h`}
          sub={stats ? formatMinutes(stats.total_minutes) : 'time consumed in scope'}
        />
        <StatCard
          color="rose"
          delay={0.2}
          icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 3v18h18"/><polyline points="7 14 11 10 15 14 21 8"/></svg>}
          label="This month"
          value={statsQuery.isLoading ? '—' : formatCurrency(stats?.current_month_income ?? 0)}
          sub={stats?.current_month_label ?? 'income for the current month'}
        />
      </div>

      {/* Filters */}
      <motion.div
        className={styles.filtersCard}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25, duration: 0.35 }}
      >
        <div className={styles.filtersHeader}>
          <div className={styles.filtersTitle}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>
            </svg>
            Filters
          </div>
          {hasAppliedFilters && (
            <button type="button" className={styles.clearFiltersBtn} onClick={clearFilters}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
              Clear all
            </button>
          )}
        </div>

        <form
          className={styles.filtersGrid}
          onSubmit={(e) => { e.preventDefault(); applyFilters(); }}
        >
          {/* Student */}
          <div className={styles.filterField}>
            <label>Student</label>
            <SearchableSelect
              options={students.map((s) => ({
                value: s.id,
                label: s.name,
                hint: s.section ? `Section ${s.section}` : s.email,
              }))}
              value={draft.student_id}
              onChange={(v) => setDraft({ ...draft, student_id: v === '' ? '' : Number(v) })}
              placeholder="All students"
            />
          </div>

          {/* Search */}
          <div className={styles.filterField}>
            <label>Search</label>
            <div className={styles.searchInputWrap}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              <input
                type="text"
                value={draft.search}
                onChange={(e) => setDraft({ ...draft, search: e.target.value })}
                placeholder="Lesson, content, notes…"
              />
            </div>
          </div>

          {/* Status */}
          <div className={styles.filterField}>
            <label>Status</label>
            <select value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value })}>
              <option value="">All statuses</option>
              <option value="Present">Present</option>
              <option value="Absent">Absent</option>
              <option value="Late">Late</option>
              <option value="Free">Free</option>
            </select>
          </div>

          {/* Month / Year */}
          <div className={styles.filterField}>
            <label>Month / Year</label>
            <select value={draft.month} onChange={(e) => setDraft({ ...draft, month: e.target.value })}>
              <option value="">All months</option>
              {monthOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>

          {/* Approval state */}
          <div className={styles.filterField}>
            <label>Approval</label>
            <select value={draft.admin_status} onChange={(e) => setDraft({ ...draft, admin_status: e.target.value })}>
              <option value="">All approvals</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>

          {/* From date */}
          <div className={styles.filterField}>
            <label>From date</label>
            <input
              type="date"
              value={draft.date_from}
              onChange={(e) => setDraft({ ...draft, date_from: e.target.value })}
            />
          </div>

          {/* To date */}
          <div className={styles.filterField}>
            <label>To date</label>
            <input
              type="date"
              value={draft.date_to}
              onChange={(e) => setDraft({ ...draft, date_to: e.target.value })}
            />
          </div>

          {/* Show button */}
          <div className={`${styles.filterField} ${styles.filterShow}`}>
            <label aria-hidden="true">&nbsp;</label>
            <button type="submit" className={styles.showBtn} disabled={!hasAnyDraft && !hasAppliedFilters}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
              Show
            </button>
          </div>
        </form>

        {hasAppliedFilters && (
          <div className={styles.appliedChips}>
            {applied.student_id !== '' && studentById[applied.student_id as number] && (
              <FilterChip label="Student" value={studentById[applied.student_id as number].name} onRemove={() => { setDraft({ ...draft, student_id: '' }); setApplied({ ...applied, student_id: '' }); setPage(1); }} />
            )}
            {applied.search && <FilterChip label="Search" value={applied.search} onRemove={() => { setDraft({ ...draft, search: '' }); setApplied({ ...applied, search: '' }); setPage(1); }} />}
            {applied.status && <FilterChip label="Status" value={applied.status} onRemove={() => { setDraft({ ...draft, status: '' }); setApplied({ ...applied, status: '' }); setPage(1); }} />}
            {applied.admin_status && <FilterChip label="Approval" value={applied.admin_status} onRemove={() => { setDraft({ ...draft, admin_status: '' }); setApplied({ ...applied, admin_status: '' }); setPage(1); }} />}
            {applied.month && <FilterChip label="Month" value={monthOptions.find((m) => m.value === applied.month)?.label ?? applied.month} onRemove={() => { setDraft({ ...draft, month: '' }); setApplied({ ...applied, month: '' }); setPage(1); }} />}
            {applied.date_from && <FilterChip label="From" value={applied.date_from} onRemove={() => { setDraft({ ...draft, date_from: '' }); setApplied({ ...applied, date_from: '' }); setPage(1); }} />}
            {applied.date_to && <FilterChip label="To" value={applied.date_to} onRemove={() => { setDraft({ ...draft, date_to: '' }); setApplied({ ...applied, date_to: '' }); setPage(1); }} />}
          </div>
        )}
      </motion.div>

      {/* Table */}
      <motion.div className={styles.tableCard} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.4 }}>
        <div className={styles.tableHeader}>
          <span className={styles.tableHeaderTitle}>
            Sessions
            {totalRecords > 0 && <span className={styles.recordsBadge}>{totalRecords}</span>}
          </span>
          <span className={styles.tableHeaderMeta}>Showing {courses.length} of {totalRecords}</span>
        </div>

        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr className={styles.thead}>
                <th className={styles.th}>No / Round</th>
                <th className={styles.th}>Student</th>
                <th className={styles.th}>Course</th>
                <th className={styles.th}>Type</th>
                <th className={styles.th}>Date / Time</th>
                <th className={styles.th}>Duration</th>
                <th className={styles.th}>Status</th>
                <th className={styles.th}>Income</th>
                <th className={styles.th} style={{ textAlign: 'end' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              <AnimatePresence>
                {coursesQuery.isLoading ? (
                  Array.from({ length: 6 }).map((_, i) => (
                    <tr key={`skel-${i}`} className={`${styles.tr} ${styles.skeletonRow}`}>
                      {Array.from({ length: 9 }).map((__, j) => (
                        <td key={j} className={styles.td}>
                          <div className={styles.skeletonCell} style={{ width: j === 1 ? '70%' : j === 8 ? '90%' : '60%' }} />
                        </td>
                      ))}
                    </tr>
                  ))
                ) : courses.length === 0 ? (
                  <tr>
                    <td colSpan={9}>
                      <div className={styles.emptyState}>
                        <div className={styles.emptyIconWrap}>
                          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                            <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
                          </svg>
                        </div>
                        <div className={styles.emptyTitle}>No courses match this filter</div>
                        <div className={styles.emptySubtitle}>Adjust the filters above or create a new session.</div>
                        <Button variant="outline" onClick={() => setCreateOpen(true)}>+ New course</Button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  courses.map((c: Course) => {
                    const cycleStatus = (c.payment_cycle?.status ?? 'active') as PaymentCycleStatus;
                    const cycleClass = CYCLE_CLASS[cycleStatus];
                    const studentName = c.student?.name ?? c.student_name ?? '—';
                    const studentColor = (c.student as any)?.color;
                    const round = c.payment_cycle?.round_number;
                    const teacherCurrency = (c.teacher as any)?.currency ?? '$';
                    return (
                      <motion.tr key={c.id} className={styles.tr} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} layout>
                        <td className={styles.td}>
                          <div className={styles.noRoundCell}>
                            <span className={`${styles.lessonChip} ${c.name === '0' ? styles.pending : ''}`}>
                              {c.name === '0' ? '—' : `#${c.name}`}
                            </span>
                            {round && <span className={styles.roundLabel}>R{round}</span>}
                          </div>
                          {c.is_manual_n_value && <div className={styles.manualPill}>manual</div>}
                        </td>
                        <td className={styles.td}>
                          <div className={styles.studentCell}>
                            <div className={styles.avatar}
                              style={{
                                background: studentColor
                                  ? `linear-gradient(135deg, ${studentColor}, ${studentColor}cc)`
                                  : `linear-gradient(135deg, hsl(${avatarHue(studentName)},60%,45%), hsl(${(avatarHue(studentName)+30)%360},60%,35%))`,
                              }}>
                              <span className={styles.avatarInitials}>{initialsOf(studentName)}</span>
                            </div>
                            <div className={styles.studentInfo}>
                              <span className={styles.studentName}>{studentName}</span>
                              <span className={styles.studentMeta}>n_value {formatMinutes(c.n_value_minutes)}</span>
                            </div>
                          </div>
                        </td>
                        <td className={styles.td}>
                          <span className={styles.courseName}>
                            {c.evaluation?.name ?? c.course_type ?? 'Course'}
                          </span>
                        </td>
                        <td className={styles.td}>
                          <span className={styles.typeBadge}>{c.course_type}</span>
                        </td>
                        <td className={styles.td}>
                          <div className={styles.dateCell}>
                            <span className={styles.dateMain}>
                              {new Date(c.course_date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                            </span>
                            <span className={styles.dateSub}>{c.class_time?.slice(0, 5) ?? '—'}</span>
                          </div>
                        </td>
                        <td className={styles.td}>
                          <span className={styles.durationCell}>{formatMinutes(c.duration_total_minutes)}</span>
                        </td>
                        <td className={styles.td}>
                          <div className={styles.statusGroup}>
                            <span className={`${styles.statusBadge} ${styles[`status${c.status}`]}`}>
                              <span className={styles.dot} />
                              {c.status}
                            </span>
                            {c.admin_status !== 'approved' && (
                              <span className={`${styles.adminBadge} ${styles[`admin${c.admin_status.charAt(0).toUpperCase() + c.admin_status.slice(1)}`]}`}>
                                {c.admin_status}
                              </span>
                            )}
                            {c.payment_cycle && (
                              <span className={`${styles.cycleChip} ${styles[cycleClass] ?? ''}`}>
                                {cycleStatus.replace('_', ' ')}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className={styles.td}>
                          <span className={c.status === 'Free' ? styles.incomeFree : styles.incomeValue}>
                            {c.status === 'Free' ? 'Free' : formatCurrency(c.income, teacherCurrency)}
                          </span>
                        </td>
                        <td className={styles.td} style={{ textAlign: 'end' }}>
                          <div className={styles.actionGroup}>
                            <button
                              className={styles.iconBtn}
                              title="Edit course"
                              onClick={() => setEditTarget(c)}
                            >
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                              </svg>
                            </button>
                            <button
                              className={`${styles.iconBtn} ${styles.danger}`}
                              title="Delete (soft)"
                              onClick={() => {
                                if (window.confirm('Delete this course? It will be soft-deleted and the cycle recalculated.')) {
                                  deleteMutation.mutate(c.id);
                                }
                              }}
                            >
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <polyline points="3 6 5 6 21 6"/>
                                <path d="M19 6l-2 14a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2L5 6"/>
                                <path d="M10 11v6M14 11v6M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/>
                              </svg>
                            </button>
                          </div>
                        </td>
                      </motion.tr>
                    );
                  })
                )}
              </AnimatePresence>
            </tbody>
          </table>
        </div>

        {!coursesQuery.isLoading && courses.length > 0 && (
          <div className={styles.pagination}>
            <button className={styles.pageBtn} disabled={page <= 1} onClick={() => setPage(page - 1)}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="15 18 9 12 15 6"/></svg>
              Prev
            </button>
            <span className={styles.pageInfo}>Page {currentPage} of {lastPage}</span>
            <button className={styles.pageBtn} disabled={!coursesQuery.data?.next_page_url} onClick={() => setPage(page + 1)}>
              Next
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="9 18 15 12 9 6"/></svg>
            </button>
          </div>
        )}
      </motion.div>

      {/* Modals */}
      <CourseFormModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        role="teacher"
        title="New course session"
        isLoading={createMutation.isPending}
        onSubmit={async (payload: CourseFormPayload) => {
          try {
            await createMutation.mutateAsync({
              student_id: payload.student_id,
              course_date: payload.course_date,
              class_time: payload.class_time,
              duration_hours: payload.duration_hours,
              duration_minutes: payload.duration_minutes,
              course_type: payload.course_type,
              status: payload.status === 'Late' ? 'Present' : payload.status,
              homework: payload.homework,
              evaluation_id: payload.evaluation_id ?? null,
              content: payload.content,
              notes: payload.notes,
              souvenir_image: payload.souvenir_image,
            });
            setCreateOpen(false);
          } catch {
            /* toast handled in hook */
          }
        }}
      />

      <CourseFormModal
        isOpen={!!editTarget}
        onClose={() => setEditTarget(null)}
        role="teacher"
        title={editTarget ? `Edit course #${editTarget.id}` : 'Edit course'}
        initial={editTarget ? {
          course_date: editTarget.course_date?.slice(0, 10),
          class_time: editTarget.class_time?.slice(0, 5) ?? undefined,
          duration_hours: editTarget.duration_hours ?? 1,
          duration_minutes: editTarget.duration_minutes ?? 0,
        } : null}
        isLoading={updateMutation.isPending}
        onSubmit={async (payload: CourseFormPayload) => {
          if (!editTarget) return;
          try {
            await updateMutation.mutateAsync({
              id: editTarget.id,
              data: {
                course_date: payload.course_date,
                class_time: payload.class_time,
                duration_hours: payload.duration_hours,
                duration_minutes: payload.duration_minutes,
                course_type: payload.course_type,
                homework: payload.homework,
                content: payload.content,
                notes: payload.notes,
                evaluation_id: payload.evaluation_id ?? null,
              } as any,
            });
            setEditTarget(null);
          } catch {
            /* toast handled in hook */
          }
        }}
      />
    </div>
  );
}
