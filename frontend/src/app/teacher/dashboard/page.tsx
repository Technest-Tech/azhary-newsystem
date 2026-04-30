'use client';

import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '@/lib/auth';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useTeacherSchedule } from '@/hooks/useTeacherDashboard';
import { StatusBadge } from '@/components/ui/Badge';
import { Course } from '@/types';
import styles from './page.module.css';

/* ── tiny icon set ── */
const IcCalendar = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
  </svg>
);
const IcCheck = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <polyline points="20 6 9 17 4 12"/>
  </svg>
);
const IcClock = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
  </svg>
);
const IcUser = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>
  </svg>
);
const IcArrow = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
    <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
  </svg>
);
const IcStar = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
  </svg>
);

/* ── animation variants ── */
const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  show:   { opacity: 1, y: 0 },
};
const staggerContainer = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08 } },
};

export default function TeacherDashboardPage() {
  const { t } = useTranslation();
  const { user } = useAuthStore();
  const { data, isLoading } = useTeacherSchedule(1, 100);

  /* derive stats */
  const sessions: Course[] = data?.data ?? [];
  const totalSessions  = sessions.length;
  const completedCount = sessions.filter((s) => s.status === 'Present').length;
  const absentCount    = sessions.filter((s) => s.status === 'Absent').length;
  const uniqueStudents = new Set(sessions.map((s) => s.student?.id)).size;

  /* upcoming = sessions without evaluation / status = pending */
  const upcoming = useMemo(
    () => sessions.slice(0, 5),
    [sessions],
  );

  /* ── helpers ── */
  function getGreeting() {
    const h = new Date().getHours();
    if (h < 12) return t('teacher_dashboard.good_morning');
    if (h < 17) return t('teacher_dashboard.good_afternoon');
    return t('teacher_dashboard.good_evening');
  }

  const stats = [
    {
      label: t('teacher_dashboard.total_sessions'),
      value: isLoading ? '—' : totalSessions,
      icon: <IcCalendar />,
      color: 'primary',
      sub: t('teacher_dashboard.all_time'),
    },
    {
      label: t('teacher_dashboard.completed'),
      value: isLoading ? '—' : completedCount,
      icon: <IcCheck />,
      color: 'success',
      sub: t('teacher_dashboard.present_sessions'),
    },
    {
      label: t('teacher_dashboard.absences'),
      value: isLoading ? '—' : absentCount,
      icon: <IcClock />,
      color: 'warning',
      sub: t('teacher_dashboard.absent_sessions'),
    },
    {
      label: t('teacher_dashboard.my_students'),
      value: isLoading ? '—' : uniqueStudents,
      icon: <IcUser />,
      color: 'info',
      sub: t('teacher_dashboard.active_learners'),
    },
  ];

  return (
    <div className={styles.page}>

      {/* ── Hero Banner ── */}
      <motion.div
        className={styles.hero}
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
      >
        <div className={styles.heroContent}>
          <p className={styles.heroGreeting}>{getGreeting()} 👋</p>
          <h1 className={styles.heroName}>{user?.name || 'Teacher'}</h1>
          <p className={styles.heroSub}>{t('teacher_dashboard.welcome_subtitle')}</p>
        </div>
        <div className={styles.heroDecor} aria-hidden="true">
          <div className={styles.heroCircle1} />
          <div className={styles.heroCircle2} />
          <div className={styles.heroOrb} />
        </div>
      </motion.div>

      {/* ── Stat Cards ── */}
      <motion.div
        className={styles.statsGrid}
        variants={staggerContainer}
        initial="hidden"
        animate="show"
      >
        {stats.map((s, i) => (
          <motion.div key={i} className={`${styles.statCard} ${styles[`stat_${s.color}`]}`} variants={fadeUp}>
            <div className={styles.statTop}>
              <div className={`${styles.statIcon} ${styles[`icon_${s.color}`]}`}>{s.icon}</div>
              <span className={styles.statLabel}>{s.label}</span>
            </div>
            <div className={styles.statValue}>{s.value}</div>
            <div className={styles.statSub}>{s.sub}</div>
            <div className={styles.statBar} />
          </motion.div>
        ))}
      </motion.div>

      {/* ── Two-column: Quick Actions + Upcoming ── */}
      <div className={styles.twoCol}>

        {/* Quick Actions */}
        <motion.div
          className={styles.actionsCard}
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.35 }}
        >
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>{t('teacher_dashboard.quick_actions')}</h2>
          </div>
          <div className={styles.actionsList}>
            <Link href="/teacher/schedule" className={styles.actionItem}>
              <div className={`${styles.actionIcon} ${styles.actionIcon_primary}`}><IcCalendar /></div>
              <div className={styles.actionText}>
                <span className={styles.actionLabel}>{t('teacher_dashboard.my_schedule')}</span>
                <span className={styles.actionDesc}>{t('teacher_dashboard.schedule_desc')}</span>
              </div>
              <div className={styles.actionArrow}><IcArrow /></div>
            </Link>
            <Link href="/teacher/schedule" className={styles.actionItem}>
              <div className={`${styles.actionIcon} ${styles.actionIcon_success}`}><IcStar /></div>
              <div className={styles.actionText}>
                <span className={styles.actionLabel}>{t('teacher_dashboard.evaluate_session')}</span>
                <span className={styles.actionDesc}>{t('teacher_dashboard.evaluate_desc')}</span>
              </div>
              <div className={styles.actionArrow}><IcArrow /></div>
            </Link>
            <Link href="/teacher/schedule" className={styles.actionItem}>
              <div className={`${styles.actionIcon} ${styles.actionIcon_info}`}><IcUser /></div>
              <div className={styles.actionText}>
                <span className={styles.actionLabel}>{t('teacher_dashboard.my_students')}</span>
                <span className={styles.actionDesc}>{t('teacher_dashboard.view_students')}</span>
              </div>
              <div className={styles.actionArrow}><IcArrow /></div>
            </Link>
          </div>
        </motion.div>

        {/* Recent Sessions */}
        <motion.div
          className={styles.recentCard}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.4 }}
        >
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>{t('teacher_dashboard.recent_sessions')}</h2>
            <Link href="/teacher/schedule" className={styles.viewAll}>
              {t('dashboard.view_all')} <IcArrow />
            </Link>
          </div>

          {isLoading ? (
            <div className={styles.skeletonList}>
              {[1,2,3].map(i => <div key={i} className={styles.skeletonRow} />)}
            </div>
          ) : upcoming.length === 0 ? (
            <div className={styles.emptyState}>
              <IcCalendar />
              <p>{t('teacher_dashboard.no_sessions')}</p>
            </div>
          ) : (
            <div className={styles.sessionList}>
              {upcoming.map((session, i) => (
                <motion.div
                  key={session.id ?? i}
                  className={styles.sessionRow}
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.45 + i * 0.06 }}
                >
                  <div className={styles.sessionAvatar}>
                    {(session.student?.name ?? 'S').charAt(0).toUpperCase()}
                  </div>
                  <div className={styles.sessionInfo}>
                    <span className={styles.sessionStudent}>{session.student?.name ?? '—'}</span>
                    <span className={styles.sessionMeta} dir="ltr">
                      {session.course_date} · {session.class_time}
                    </span>
                  </div>
                  <StatusBadge status={session.status} />
                </motion.div>
              ))}
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
