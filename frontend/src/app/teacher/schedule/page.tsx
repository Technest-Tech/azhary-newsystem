'use client';

import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import {
  useTeacherSchedule,
  useCreateRecurringCourse,
  useCreateTeacherCourse,
} from '@/hooks/useTeacherDashboard';
import { Course } from '@/types';
import Table from '@/components/ui/Table';
import Button from '@/components/ui/Button';
import { StatusBadge } from '@/components/ui/Badge';
import Calendar, { CalendarEvent, ViewMode, CellSelection } from '@/components/ui/Calendar';
import { addMonths, subMonths, addWeeks, subWeeks, addDays, subDays } from 'date-fns';
import EvaluationModal from './components/EvaluationModal';
import CourseRecurrentsModal from './components/CourseRecurrentsModal';
import CourseFormModal, { CourseFormInitial, CourseFormPayload } from '@/components/forms/CourseFormModal';
import styles from './schedule.module.css';

/* ── tiny icon set ── */
const IcSearch = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
  </svg>
);
const IcEvaluate = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
    <polyline points="14 2 14 8 20 8"></polyline>
    <line x1="16" y1="13" x2="8" y2="13"></line>
    <line x1="16" y1="17" x2="8" y2="17"></line>
    <polyline points="10 9 9 9 8 9"></polyline>
  </svg>
);
const IcCalendar = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </svg>
);
const IcList = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="8" y1="6" x2="21" y2="6" />
    <line x1="8" y1="12" x2="21" y2="12" />
    <line x1="8" y1="18" x2="21" y2="18" />
    <line x1="3" y1="6" x2="3.01" y2="6" />
    <line x1="3" y1="12" x2="3.01" y2="12" />
    <line x1="3" y1="18" x2="3.01" y2="18" />
  </svg>
);

export default function TeacherSchedulePage() {
  const { t } = useTranslation();

  const [view, setView] = useState<'calendar' | 'list'>('calendar');
  const [calendarViewMode, setCalendarViewMode] = useState<ViewMode>('week');
  const [currentDate, setCurrentDate] = useState(new Date());

  const [page, setPage] = useState(1);
  const { data, isLoading } = useTeacherSchedule(page, 100);
  const createRecurringCourse = useCreateRecurringCourse();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isRecurrentsModalOpen, setIsRecurrentsModalOpen] = useState(false);
  const [isAddCourseOpen, setIsAddCourseOpen] = useState(false);
  const [addCourseInitial, setAddCourseInitial] = useState<CourseFormInitial | null>(null);
  const createTeacherCourse = useCreateTeacherCourse();
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const handleEvaluate = (course: Course) => {
    setSelectedCourse(course);
    setIsModalOpen(true);
  };

  const handleGenerateRecurring = async (formData: any) => {
    try {
      // Map frontend form data to backend API requirements
      const payload = {
        student_id: formData.student, // assuming this is the select value
        subject_id: formData.course || null,
        day_of_week: formData.dayOfWeek,
        class_time: formData.time,
        duration_minutes: parseInt(formData.durationH) * 60 + parseInt(formData.durationM),
        is_active: true
      };

      await createRecurringCourse.mutateAsync(payload);
      setIsRecurrentsModalOpen(false);
    } catch (err) {
      console.error('Failed to create recurring course', err);
      alert('Error creating recurring courses. Please ensure all fields are correctly filled.');
    }
  };

  /* ── Derived Data & Filtering ── */
  const rawData: Course[] = data?.data || [];

  const filteredData = rawData.filter(course => {
    const matchesSearch = course.student?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          course.course_date?.includes(searchQuery);
    const matchesStatus = statusFilter === 'all' || course.status?.toLowerCase() === statusFilter.toLowerCase();

    return matchesSearch && matchesStatus;
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Present': return 'success';
      case 'Absent': return 'danger';
      case 'Free': return 'info';
      case 'Pending': return 'warning';
      default: return 'default';
    }
  };

  const calendarEvents: CalendarEvent[] = useMemo(() => {
    return filteredData.map(course => ({
      id: course.id,
      date: course.course_date,
      title: course.student?.name || 'Session',
      time: course.class_time || undefined,
      statusColor: getStatusColor(course.status),
      onClick: () => handleEvaluate(course)
    }));
  }, [filteredData]);

  const columns = [
    {
      key: 'student',
      title: t('courses.student'),
      render: (val: any, course: Course) => (
        <div className={styles.studentCell}>
          <div className={styles.studentAvatar}>
            {(course.student?.name || 'S').charAt(0).toUpperCase()}
          </div>
          <div className={styles.studentInfo}>
            <span className={styles.studentName}>{course.student?.name || '-'}</span>
            <span className={styles.studentId}>ID: {course.student_id}</span>
          </div>
        </div>
      )
    },
    {
      key: 'date',
      title: t('teacher_schedule.calendar'),
      render: (val: any, course: Course) => (
        <div className={styles.dateCell}>
          <span className={styles.dateText}>{course.course_date}</span>
          <span className={styles.timePill} dir="ltr">
            {course.class_time}
          </span>
        </div>
      )
    },
    {
      key: 'duration',
      title: t('courses.duration'),
      render: (val: any, course: Course) => (
        <span className={styles.durationText}>{course.total_hours} hrs</span>
      )
    },
    {
      key: 'status',
      title: t('courses.status'),
      render: (val: any, course: Course) => (
        <StatusBadge status={course.status || 'Pending'} />
      )
    },
    {
      key: 'actions',
      title: t('teacher_schedule.action'),
      align: 'end' as const,
      render: (val: any, course: Course) => (
        <button
          className={styles.actionBtn}
          onClick={(e) => {
            e.stopPropagation();
            handleEvaluate(course);
          }}
        >
          <div className={styles.actionBtnIcon}><IcEvaluate /></div>
          {t('teacher_schedule.evaluate')}
        </button>
      )
    }
  ];

  return (
    <div className={styles.page}>

      {/* ── Page Header ── */}
      <div className={styles.header}>
        <div className={styles.titleGroup}>
          <h1 className={styles.pageTitle}>
            <span className={styles.pageTitleGradient}>{t('teacher_schedule.page_title')}</span>
          </h1>
          <p className={styles.pageSubtitle}>{t('teacher_schedule.page_subtitle')}</p>
        </div>
        <div className={styles.viewToggles}>
          <button
            className={`${styles.toggleBtn} ${view === 'calendar' ? styles.toggleBtnActive : styles.toggleBtnInactive}`}
            onClick={() => setView('calendar')}
          >
            <div className={styles.toggleBtnIcon}><IcCalendar /></div>
            {t('teacher_schedule.calendar')}
          </button>
          <button
            className={`${styles.toggleBtn} ${view === 'list' ? styles.toggleBtnActive : styles.toggleBtnInactive}`}
            onClick={() => setView('list')}
          >
            <div className={styles.toggleBtnIcon}><IcList /></div>
            {t('teacher_schedule.list')}
          </button>
        </div>
      </div>

      {/* ── Filters & Controls ── */}
      <div className={styles.filtersCard}>
        <div className={styles.searchWrapper}>
          <div className={styles.searchIcon}>
            <IcSearch />
          </div>
          <input
            type="text"
            placeholder={t('teacher_schedule.search_placeholder')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={styles.searchInput}
          />
        </div>

        <div className={styles.controlsGroup}>
          <div className={styles.statusFilter}>
            {['all', 'Present', 'Absent', 'Pending'].map((status) => {
              const isActive = statusFilter === status.toLowerCase();
              return (
                <button
                  key={status}
                  onClick={() => setStatusFilter(status.toLowerCase())}
                  className={`${styles.statusBtn} ${isActive ? styles.statusBtnActive : styles.statusBtnInactive}`}
                >
                  {status.charAt(0).toUpperCase() + status.slice(1)}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── Views Container ── */}
      <AnimatePresence mode="wait">
        {view === 'calendar' ? (
          <motion.div
            key="calendar-view"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            <Calendar
              currentDate={currentDate}
              events={calendarEvents}
              viewMode={calendarViewMode}
              onViewChange={setCalendarViewMode}
              onNext={() => {
                if (calendarViewMode === 'month') setCurrentDate(addMonths(currentDate, 1));
                else if (calendarViewMode === 'week') setCurrentDate(addWeeks(currentDate, 1));
                else setCurrentDate(addDays(currentDate, 1));
              }}
              onPrev={() => {
                if (calendarViewMode === 'month') setCurrentDate(subMonths(currentDate, 1));
                else if (calendarViewMode === 'week') setCurrentDate(subWeeks(currentDate, 1));
                else setCurrentDate(subDays(currentDate, 1));
              }}
              onToday={() => setCurrentDate(new Date())}
              onAddRecurrents={() => setIsRecurrentsModalOpen(true)}
              onRefresh={() => setPage(1)}
              onCellSelect={(sel: CellSelection) => {
                setAddCourseInitial({
                  course_date: sel.date,
                  class_time: `${String(sel.startHour).padStart(2, '0')}:00`,
                  duration_hours: Math.max(0, Math.min(8, sel.durationHours)),
                  duration_minutes: 0,
                });
                setIsAddCourseOpen(true);
              }}
            />
          </motion.div>
        ) : (
          <motion.div
            key="list-view"
            className={styles.viewContainer}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            <Table
              columns={columns}
              data={filteredData}
              rowKey="id"
              isLoading={isLoading}
              onRowClick={(row) => handleEvaluate(row as Course)}
              rowClassName={() => "cursor-pointer"}
              emptyMessage={t('teacher_schedule.no_sessions')}
            />

            {/* Pagination info for List view */}
            {!isLoading && data?.last_page > 1 && (
              <div className={styles.paginationInfo}>
                <span className={styles.paginationText}>
                  {t('teacher_schedule.showing_page')} {data.current_page} of {data.last_page}
                </span>
                <div className={styles.paginationControls}>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    disabled={page === 1}
                  >
                    {t('common.previous')}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage(p => Math.min(data.last_page, p + 1))}
                    disabled={page === data.last_page}
                  >
                    {t('common.next')}
                  </Button>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <EvaluationModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        course={selectedCourse}
      />

      <CourseRecurrentsModal
        isOpen={isRecurrentsModalOpen}
        onClose={() => setIsRecurrentsModalOpen(false)}
        onSubmit={handleGenerateRecurring}
      />

      <CourseFormModal
        isOpen={isAddCourseOpen}
        onClose={() => setIsAddCourseOpen(false)}
        role="teacher"
        title={t('teacher_schedule.add_course') || 'Add a course'}
        initial={addCourseInitial}
        isLoading={createTeacherCourse.isPending}
        onSubmit={async (payload: CourseFormPayload) => {
          try {
            await createTeacherCourse.mutateAsync({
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
            setIsAddCourseOpen(false);
          } catch {
            /* toast handled in hook */
          }
        }}
      />
    </div>
  );
}
