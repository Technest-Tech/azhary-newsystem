'use client';

// ===================================================================
// AZHARY ACADEMY — Layout Components
// AdminLayout and TeacherLayout wrapping the Sidebar and Header
// ===================================================================

import React, { useEffect, useState } from 'react';
import Sidebar, { NavItem } from '../ui/Sidebar';
import Header from '../ui/Header';
import { useAuthStore } from '@/lib/auth';
import { useRouter } from 'next/navigation';
import Spinner from '../ui/Spinner';
import { useNotificationStats } from '@/hooks/useNotifications';
import { usePaymentCycleStats } from '@/hooks/usePaymentCycles';

// ===== Icons =====
const Icons = {
  Dashboard: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg>,
  Users: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>,
  Student: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>,
  Book: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>,
  Settings: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>,
  CreditCard: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>,
  BarChart: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="20" x2="12" y2="10"/><line x1="18" y1="20" x2="18" y2="4"/><line x1="6" y1="20" x2="6" y2="16"/></svg>,
  Shield: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>,
  Refresh: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="1 4 1 10 7 10"/><polyline points="23 20 23 14 17 14"/><path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15"/></svg>,
  Calendar: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>,
  History: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 3v6h6"/><path d="M3.51 15a9 9 0 1 0 .49-7.36L3 9"/><polyline points="12 7 12 12 15 14"/></svg>,
};

// ===== Navigation Configs =====
const adminNavItems: NavItem[] = [
  { key: 'dashboard', href: '/admin/dashboard', icon: Icons.Dashboard },
  { key: 'courses', href: '/admin/courses', icon: Icons.Book },
  { key: 'analytics', href: '/admin/analytics', icon: Icons.BarChart },
  { key: 'teachers', href: '/admin/teachers', icon: Icons.Users },
  { key: 'management', href: '/admin/students', icon: Icons.Student },
  { key: 'notifications', href: '/admin/notifications', icon: Icons.Shield },
  { key: 'payment', href: '/admin/payment', icon: Icons.CreditCard },
  { key: 'settings', href: '/admin/settings', icon: Icons.Settings },
  { key: 'audit_log', href: '/admin/audit-log', icon: Icons.History },
  { key: 'recovery', href: '/admin/recovery', icon: Icons.Refresh },
];

const teacherNavItems: NavItem[] = [
  { key: 'dashboard', href: '/teacher/dashboard', icon: Icons.Dashboard },
  { key: 'my_students', href: '/teacher/students', icon: Icons.Student },
  { key: 'my_courses', href: '/teacher/courses', icon: Icons.Book },
  { key: 'timetable', href: '/teacher/schedule', icon: Icons.Calendar },
];

// ===== Layout Components =====

export const AdminLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, user, fetchUser, isLoading } = useAuthStore();
  const router = useRouter();
  const [isReady, setIsReady] = useState(false);
  const { data: notifStats } = useNotificationStats();
  const { data: paymentStats } = usePaymentCycleStats();
  const unreadCount = notifStats?.unread ?? 0;
  const awaitingCount = paymentStats?.awaiting_count ?? 0;

  useEffect(() => {
    const init = async () => {
      if (!isAuthenticated) {
        try {
          await fetchUser('admin');
          setIsReady(true);
        } catch {
          router.push('/login');
        }
      } else if (user?.role !== 'admin') {
        router.push('/login');
      } else {
        setIsReady(true);
      }
    };
    init();
  }, [isAuthenticated, user, fetchUser, router]);

  if (!isReady || isLoading) {
    return <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Spinner size="lg" /></div>;
  }

  const navItems: NavItem[] = adminNavItems.map((item) => {
    if (item.key === 'notifications' && unreadCount > 0) return { ...item, badge: unreadCount };
    if (item.key === 'payment' && awaitingCount > 0) return { ...item, badge: awaitingCount };
    return item;
  });

  return (
    <div className="layout-wrapper">
      <Sidebar items={navItems} id="admin-sidebar" />
      <div className="layout-main">
        <Header id="admin-header" />
        <main className="layout-content">
          {children}
        </main>
      </div>
    </div>
  );
};

export const TeacherLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, user, fetchUser, isLoading } = useAuthStore();
  const router = useRouter();
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const init = async () => {
      if (!isAuthenticated) {
        try {
          await fetchUser('teacher');
          setIsReady(true);
        } catch {
          router.push('/login');
        }
      } else if (user?.role !== 'teacher') {
        router.push('/login');
      } else {
        setIsReady(true);
      }
    };
    init();
  }, [isAuthenticated, user, fetchUser, router]);

  if (!isReady || isLoading) {
    return <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Spinner size="lg" /></div>;
  }

  return (
    <div className="layout-wrapper">
      <Sidebar items={teacherNavItems} id="teacher-sidebar" />
      <div className="layout-main">
        <Header id="teacher-header" />
        <main className="layout-content">
          {children}
        </main>
      </div>
    </div>
  );
};
