'use client';

import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  useCourses,
  useCourseStats,
  useCreateCourse,
  useDeleteCourse,
  useOverrideNValue,
  useRevertCourseApproval,
  useCourseAuditLog,
  useResendWhatsApp,
  CreateCoursePayload,
} from '@/hooks/useCourses';
import { useStudents } from '@/hooks/useStudents';
import { useTeachers } from '@/hooks/useTeachers';
import { useSubjects, useEvaluations } from '@/hooks/useSettings';
import { Course, CourseAuditLog, PaymentCycleStatus } from '@/types';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import SearchableSelect from '@/components/ui/SearchableSelect';
import CourseFormModal from '@/components/forms/CourseFormModal';
import styles from './courses.module.css';

// ────────────────────────────────────────────────────────────────────
// Helpers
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
  active?: boolean;
  onClick?: () => void;
}
// ────────────────────────────────────────────────────────────────────
// Applied filter chip
// ────────────────────────────────────────────────────────────────────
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
// Draft of the user-editable filter form. Only commits to the live query when
// the user clicks "Show" or hits Enter — keeps the table from flashing on
// every keystroke.
interface FilterDraft {
  teacher_id: number | '';
  student_id: number | '';
  search: string;
  status: string;
  admin_status: string;
  month: string;       // "YYYY-MM" or ''
  date_from: string;
  date_to: string;
}

const EMPTY_FILTERS: FilterDraft = {
  teacher_id: '',
  student_id: '',
  search: '',
  status: '',
  admin_status: '',
  month: '',
  date_from: '',
  date_to: '',
};

export default function CoursesPage() {
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState<FilterDraft>(EMPTY_FILTERS);
  const [applied, setApplied] = useState<FilterDraft>(EMPTY_FILTERS);
  const [createOpen, setCreateOpen] = useState(false);
  const [overrideTarget, setOverrideTarget] = useState<Course | null>(null);
  const [auditTarget, setAuditTarget] = useState<Course | null>(null);

  const filterParams = useMemo(
    () => ({
      page,
      per_page: 25,
      teacher_id: applied.teacher_id || undefined,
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

  const coursesQuery = useCourses(filterParams);
  // Stats query mirrors the table filters so the cards summarise the same set
  // of rows. Strip pagination params — stats are aggregate.
  const statsQuery = useCourseStats({
    teacher_id: applied.teacher_id || undefined,
    student_id: applied.student_id || undefined,
    search: applied.search || undefined,
    status: applied.status || undefined,
    admin_status: applied.admin_status || undefined,
    month: applied.month || undefined,
    date_from: applied.date_from || undefined,
    date_to: applied.date_to || undefined,
  });
  const studentsQuery = useStudents(1, 200);
  const teachersQuery = useTeachers(1, 200);
  const subjectsQuery = useSubjects();
  const evaluationsQuery = useEvaluations();
  const createMutation = useCreateCourse();
  const deleteMutation = useDeleteCourse();
  const overrideMutation = useOverrideNValue();
  const revertMutation = useRevertCourseApproval();
  const resendWhatsAppMutation = useResendWhatsApp();

  const courses = coursesQuery.data?.data ?? [];
  const students = (studentsQuery.data as any)?.data ?? [];
  const teachers: any[] = (teachersQuery.data as any)?.data ?? [];
  const subjects: any[] = (subjectsQuery.data as any) ?? [];
  const evaluations: any[] = (evaluationsQuery.data as any) ?? [];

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

  // Lookups for chip rendering after filters are applied.
  const teacherById = useMemo(() => Object.fromEntries(teachers.map((t: any) => [t.id, t])), [teachers]);
  const studentById = useMemo(() => Object.fromEntries(students.map((s: any) => [s.id, s])), [students]);

  // Build the last-12-months options for the Month / Year dropdown.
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
          <h1 className={styles.pageTitle}><span className={styles.pageTitleGradient}>Courses</span></h1>
          <p className={styles.pageSubtitle}>
            Submit, edit, and override course sessions. Every change is tracked in the audit log.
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

      {/* Stats — finance + totals */}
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
          {/* Teacher */}
          <div className={styles.filterField}>
            <label>Teacher</label>
            <SearchableSelect
              options={teachers.map((t: any) => ({ value: t.id, label: t.name, hint: t.email }))}
              value={draft.teacher_id}
              onChange={(v) => setDraft({
                ...draft,
                teacher_id: v === '' ? '' : Number(v),
                // Reset student if its teacher no longer matches.
                student_id: v === '' ? draft.student_id : (
                  studentById[draft.student_id as number]?.teacher_id === Number(v) ? draft.student_id : ''
                ),
              })}
              placeholder="All teachers"
            />
          </div>

          {/* Student */}
          <div className={styles.filterField}>
            <label>Student</label>
            <SearchableSelect
              options={
                (draft.teacher_id
                  ? students.filter((s: any) => s.teacher_id === draft.teacher_id)
                  : students
                ).map((s: any) => ({ value: s.id, label: s.name, hint: s.section ? `Section ${s.section}` : s.email }))
              }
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

        {/* Applied chips */}
        {hasAppliedFilters && (
          <div className={styles.appliedChips}>
            {applied.teacher_id !== '' && teacherById[applied.teacher_id as number] && (
              <FilterChip label="Teacher" value={teacherById[applied.teacher_id as number].name} onRemove={() => { setDraft({ ...draft, teacher_id: '' }); setApplied({ ...applied, teacher_id: '' }); setPage(1); }} />
            )}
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
                        {/* No / Round */}
                        <td className={styles.td}>
                          <div className={styles.noRoundCell}>
                            <span className={`${styles.lessonChip} ${c.name === '0' ? styles.pending : ''}`}>
                              {c.name === '0' ? '—' : `#${c.name}`}
                            </span>
                            {round && <span className={styles.roundLabel}>R{round}</span>}
                          </div>
                          {c.is_manual_n_value && <div className={styles.manualPill}>manual</div>}
                        </td>
                        {/* Student */}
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
                        {/* Course Name */}
                        <td className={styles.td}>
                          <span className={styles.courseName}>
                            {c.evaluation?.name ?? c.course_type ?? 'Course'}
                          </span>
                        </td>
                        {/* Type */}
                        <td className={styles.td}>
                          <span className={styles.typeBadge}>{c.course_type}</span>
                        </td>
                        {/* Date / Time */}
                        <td className={styles.td}>
                          <div className={styles.dateCell}>
                            <span className={styles.dateMain}>
                              {new Date(c.course_date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                            </span>
                            <span className={styles.dateSub}>{c.class_time?.slice(0, 5) ?? '—'}</span>
                          </div>
                        </td>
                        {/* Duration */}
                        <td className={styles.td}>
                          <span className={styles.durationCell}>{formatMinutes(c.duration_total_minutes)}</span>
                        </td>
                        {/* Status */}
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
                        {/* Income */}
                        <td className={styles.td}>
                          <span className={c.status === 'Free' ? styles.incomeFree : styles.incomeValue}>
                            {c.status === 'Free' ? 'Free' : formatCurrency(c.income, teacherCurrency)}
                          </span>
                        </td>
                        {/* Actions */}
                        <td className={styles.td} style={{ textAlign: 'end' }}>
                          <div className={styles.actionGroup}>
                            <button className={styles.iconBtn} title="Send WhatsApp report"
                              onClick={() => resendWhatsAppMutation.mutate(c.id)}>
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
                              </svg>
                            </button>
                            <button className={styles.iconBtn} title="Override n_value" onClick={() => setOverrideTarget(c)}>
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                              </svg>
                            </button>
                            {c.admin_status === 'approved' && (
                              <button className={`${styles.iconBtn} ${styles.warn}`} title="Revert approval"
                                onClick={() => {
                                  const reason = window.prompt('Reason for revert?');
                                  if (reason) revertMutation.mutate({ id: c.id, reason });
                                }}>
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                  <polyline points="1 4 1 10 7 10"/>
                                  <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/>
                                </svg>
                              </button>
                            )}
                            <button className={styles.iconBtn} title="Audit log" onClick={() => setAuditTarget(c)}>
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <circle cx="12" cy="12" r="10"/>
                                <polyline points="12 6 12 12 16 14"/>
                              </svg>
                            </button>
                            <button className={`${styles.iconBtn} ${styles.danger}`} title="Delete (soft)"
                              onClick={() => {
                                if (window.confirm('Delete this course? It will be soft-deleted and the cycle recalculated.')) {
                                  deleteMutation.mutate(c.id);
                                }
                              }}>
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

        {/* Pagination */}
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
        role="admin"
        title="New course session"
        onSubmit={(payload) =>
          createMutation.mutate(payload as CreateCoursePayload, {
            onSuccess: () => setCreateOpen(false),
          })
        }
        isLoading={createMutation.isPending}
      />
      <NValueOverrideModal
        course={overrideTarget}
        onClose={() => setOverrideTarget(null)}
        onSubmit={(n_value_minutes, reason) => {
          overrideMutation.mutate({ id: overrideTarget!.id, n_value_minutes, reason }, { onSuccess: () => setOverrideTarget(null) });
        }}
        isLoading={overrideMutation.isPending}
      />
      <AuditLogModal course={auditTarget} onClose={() => setAuditTarget(null)} />
    </div>
  );
}

// Create modal extracted to src/components/forms/CourseFormModal.tsx
// (admin uses role="admin"; teacher schedule uses role="teacher")

// ────────────────────────────────────────────────────────────────────
// n_value override modal
// ────────────────────────────────────────────────────────────────────
function NValueOverrideModal({
  course,
  onClose,
  onSubmit,
  isLoading,
}: {
  course: Course | null;
  onClose: () => void;
  onSubmit: (n_value_minutes: number, reason: string) => void;
  isLoading: boolean;
}) {
  const [minutes, setMinutes] = useState<number>(0);
  const [reason, setReason] = useState('');

  React.useEffect(() => {
    if (course) {
      setMinutes(course.n_value_minutes);
      setReason('');
    }
  }, [course]);

  if (!course) return null;
  return (
    <Modal isOpen={!!course} onClose={onClose} title={`Override n_value · course #${course.id}`} size="sm">
      <div className={styles.formField}>
        <label>n_value (minutes anchor)</label>
        <input type="number" min={0} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} />
        <span className={styles.formHint}>{formatMinutes(minutes)} · downstream lessons in the cycle will recompute relative to this anchor.</span>
      </div>
      <div className={styles.formField}>
        <label>Reason (required)</label>
        <textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why is the cumulative being changed?" required />
      </div>
      <div className={styles.formActions}>
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button isLoading={isLoading} disabled={!reason.trim()} onClick={() => onSubmit(minutes, reason)}>Apply override</Button>
      </div>
    </Modal>
  );
}

// ────────────────────────────────────────────────────────────────────
// Audit log modal
// ────────────────────────────────────────────────────────────────────
function AuditLogModal({ course, onClose }: { course: Course | null; onClose: () => void }) {
  const auditQuery = useCourseAuditLog(course?.id ?? null);
  if (!course) return null;
  const entries = auditQuery.data?.data ?? [];

  return (
    <Modal isOpen={!!course} onClose={onClose} title={`Audit log · course #${course.id}`} size="lg">
      {auditQuery.isLoading ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-tertiary)' }}>Loading…</div>
      ) : entries.length === 0 ? (
        <div className={styles.emptyState}>
          <div className={styles.emptyIconWrap}>
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          </div>
          <div className={styles.emptyTitle}>No audit entries</div>
          <div className={styles.emptySubtitle}>Nothing has happened to this course yet.</div>
        </div>
      ) : (
        <div className={styles.auditTimeline}>
          {entries.map((e: CourseAuditLog) => (
            <div key={e.id} className={styles.auditEntry}>
              <div className={styles.auditDot} />
              <div className={styles.auditAction}>{e.action.replace(/_/g, ' ')}</div>
              <div className={styles.auditMeta}>
                {new Date(e.created_at).toLocaleString()}
                {' · '}
                {e.actor_type ? `${e.actor_type.split('\\').pop()} #${e.actor_id}` : 'system'}
              </div>
              {e.reason && <div className={styles.auditReason}>“{e.reason}”</div>}
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}
