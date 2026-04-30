'use client';

import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '@/lib/auth';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useTeachers } from '@/hooks/useTeachers';
import { useStudents } from '@/hooks/useStudents';
import { Student } from '@/types';
import { StatusBadge } from '@/components/ui/Badge';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from 'recharts';
import styles from './page.module.css';

/* ── tiny icon set ── */
const IcUsers = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);
const IcGraduationCap = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
    <path d="M6 12v5c3 3 9 3 12 0v-5" />
  </svg>
);
const IcBookOpen = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
    <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
  </svg>
);
const IcDollarSign = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <line x1="12" y1="1" x2="12" y2="23" />
    <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
  </svg>
);
const IcArrow = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
    <line x1="5" y1="12" x2="19" y2="12" />
    <polyline points="12 5 19 12 12 19" />
  </svg>
);
const IcSettings = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </svg>
);



/* ── mock chart data ── */
const chartData = [
  { name: 'Jan', revenue: 4000, students: 240 },
  { name: 'Feb', revenue: 3000, students: 139 },
  { name: 'Mar', revenue: 2000, students: 980 },
  { name: 'Apr', revenue: 2780, students: 390 },
  { name: 'May', revenue: 1890, students: 480 },
  { name: 'Jun', revenue: 2390, students: 380 },
  { name: 'Jul', revenue: 3490, students: 430 },
];

/* ── animation variants ── */
const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0 },
};
const staggerContainer = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08 } },
};

export default function AdminDashboardPage() {
  const { t } = useTranslation();
  const { user } = useAuthStore();

  const { data: teachersData, isLoading: loadingTeachers } = useTeachers(1, 1, true);
  const { data: studentsData, isLoading: loadingStudents } = useStudents(1, 5, true);

  /* derive stats */
  const totalTeachers = teachersData?.total || 0;
  const totalStudents = studentsData?.meta?.total || 0;
  const recentStudents = useMemo(() => studentsData?.data || [], [studentsData]);

  const stats = [
    {
      label: t('teachers.title') || 'Teachers',
      value: loadingTeachers ? '—' : totalTeachers,
      icon: <IcUsers />,
      color: 'primary',
      trend: { value: '+12%', isPositive: true },
      sub: t('dashboard.active_instructors'),
    },
    {
      label: t('students.title') || 'Students',
      value: loadingStudents ? '—' : totalStudents,
      icon: <IcGraduationCap />,
      color: 'success',
      trend: { value: '+5%', isPositive: true },
      sub: t('dashboard.enrolled_learners'),
    },
    {
      label: t('dashboard.active_courses'),
      value: '24', // mocked
      icon: <IcBookOpen />,
      color: 'warning',
      trend: { value: '+2', isPositive: true },
      sub: t('dashboard.ongoing_classes'),
    },
    {
      label: t('dashboard.revenue'),
      value: '$12,400', // mocked
      icon: <IcDollarSign />,
      color: 'purple',
      trend: { value: '+8%', isPositive: true },
      sub: t('dashboard.this_month'),
    },
  ];

  return (
    <div className={styles.page}>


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
            <div className={styles.statSub}>
              <span className={s.trend.isPositive ? styles.trendUp : styles.trendDown}>
                {s.trend.value}
              </span>
              {' '}{s.sub}
            </div>
            <div className={styles.statBar} />
          </motion.div>
        ))}
      </motion.div>

      {/* ── Analytics Chart ── */}
      <motion.div
        className={styles.chartSection}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
      >
        <div className={styles.cardHeader}>
          <h2 className={styles.cardTitle}>{t('dashboard.revenue_enrollments_overview')}</h2>
        </div>
        <div className={styles.chartContainer}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--accent-primary)" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="var(--accent-primary)" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="colorStudents" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--color-success)" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="var(--color-success)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="name" stroke="var(--text-tertiary)" tick={{ fill: 'var(--text-secondary)' }} />
              <YAxis yAxisId="left" stroke="var(--text-tertiary)" tick={{ fill: 'var(--text-secondary)' }} />
              <YAxis yAxisId="right" orientation="right" stroke="var(--text-tertiary)" tick={{ fill: 'var(--text-secondary)' }} />
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--glass-bg)',
                  borderColor: 'var(--glass-border)',
                  backdropFilter: 'blur(12px)',
                  borderRadius: 'var(--border-radius-md)',
                  color: 'var(--text-primary)'
                }}
                itemStyle={{ color: 'var(--text-primary)' }}
              />
              <Area yAxisId="left" type="monotone" dataKey="revenue" stroke="var(--accent-primary)" fillOpacity={1} fill="url(#colorRevenue)" name="Revenue ($)" />
              <Area yAxisId="right" type="monotone" dataKey="students" stroke="var(--color-success)" fillOpacity={1} fill="url(#colorStudents)" name="Enrollments" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </motion.div>

      {/* ── Two-column: Quick Actions + Recent ── */}
      <div className={styles.twoCol}>
        {/* Quick Actions */}
        <motion.div
          className={styles.actionsCard}
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.3 }}
        >
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>{t('dashboard.quick_actions')}</h2>
          </div>
          <div className={styles.actionsList}>
            <Link href="/admin/students" className={styles.actionItem}>
              <div className={`${styles.actionIcon} ${styles.actionIcon_success}`}><IcGraduationCap /></div>
              <div className={styles.actionText}>
                <span className={styles.actionLabel}>{t('dashboard.manage_students')}</span>
                <span className={styles.actionDesc}>{t('dashboard.manage_students_desc')}</span>
              </div>
              <div className={styles.actionArrow}><IcArrow /></div>
            </Link>
            <Link href="/admin/teachers" className={styles.actionItem}>
              <div className={`${styles.actionIcon} ${styles.actionIcon_primary}`}><IcUsers /></div>
              <div className={styles.actionText}>
                <span className={styles.actionLabel}>{t('dashboard.manage_teachers')}</span>
                <span className={styles.actionDesc}>{t('dashboard.manage_teachers_desc')}</span>
              </div>
              <div className={styles.actionArrow}><IcArrow /></div>
            </Link>
            <Link href="/admin/payment" className={styles.actionItem}>
              <div className={`${styles.actionIcon} ${styles.actionIcon_warning}`}><IcDollarSign /></div>
              <div className={styles.actionText}>
                <span className={styles.actionLabel}>{t('dashboard.billing_payments')}</span>
                <span className={styles.actionDesc}>{t('dashboard.billing_payments_desc')}</span>
              </div>
              <div className={styles.actionArrow}><IcArrow /></div>
            </Link>
            <Link href="/admin/settings" className={styles.actionItem}>
              <div className={`${styles.actionIcon} ${styles.actionIcon_info}`}><IcSettings /></div>
              <div className={styles.actionText}>
                <span className={styles.actionLabel}>{t('dashboard.system_settings')}</span>
                <span className={styles.actionDesc}>{t('dashboard.system_settings_desc')}</span>
              </div>
              <div className={styles.actionArrow}><IcArrow /></div>
            </Link>
          </div>
        </motion.div>

        {/* Recent Students */}
        <motion.div
          className={styles.recentCard}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.35 }}
        >
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>{t('dashboard.recent_registrations')}</h2>
            <Link href="/admin/students" className={styles.viewAll}>
              {t('dashboard.view_all')} <IcArrow />
            </Link>
          </div>

          {loadingStudents ? (
            <div className={styles.skeletonList}>
              {[1, 2, 3].map(i => <div key={i} className={styles.skeletonRow} />)}
            </div>
          ) : recentStudents.length === 0 ? (
            <div className={styles.emptyState}>
              <IcGraduationCap />
              <p>{t('dashboard.no_recent_students')}</p>
            </div>
          ) : (
            <div className={styles.sessionList}>
              {recentStudents.map((student: Student, i: number) => (
                <motion.div
                  key={student.id ?? i}
                  className={styles.sessionRow}
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.4 + i * 0.05 }}
                >
                  <div className={styles.sessionAvatar}>
                    {(student.name ?? 'S').charAt(0).toUpperCase()}
                  </div>
                  <div className={styles.sessionInfo}>
                    <span className={styles.sessionStudent}>{student.name ?? t('dashboard.unknown_student')}</span>
                    <span className={styles.sessionMeta} dir="ltr">
                      {student.email}
                    </span>
                  </div>
                  <StatusBadge status={student.activity_status || 'Active'} />
                </motion.div>
              ))}
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
