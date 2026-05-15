'use client';

// ===================================================================
// AZHARY ACADEMY — Header Component
// Breadcrumb, notifications bell, user menu, language/theme toggles
// ===================================================================

import React, { useState } from 'react';
import { usePathname } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import styles from './Header.module.css';
import { useAuthStore } from '@/lib/auth';
import { getInitials } from '@/lib/utils';
import Link from 'next/link';
import { useNotificationStats } from '@/hooks/useNotifications';

export interface HeaderProps {
  id?: string;
}

function NotificationBell() {
  const { t } = useTranslation();
  const { data: stats } = useNotificationStats();
  const count = (stats?.unread ?? 0);

  return (
    <Link href="/admin/notifications" className={styles.iconButton} aria-label={t('nav.notifications')}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
      </svg>
      {count > 0 && (
        <span className={styles.notificationBadge}>{count > 99 ? '99+' : count}</span>
      )}
    </Link>
  );
}

const Header: React.FC<HeaderProps> = ({ id }) => {
  const { t, i18n } = useTranslation();
  const pathname = usePathname();
  const { user } = useAuthStore();
  const [showUserMenu, setShowUserMenu] = useState(false);
  
  // Minimal theme toggle (relies on data-theme attribute on body/html handled externally or here)
  const toggleTheme = () => {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('theme', next);
  };

  const toggleLanguage = () => {
    const next = i18n.language === 'fr' ? 'en' : 'fr';
    i18n.changeLanguage(next);
  };

  // Generate breadcrumb from pathname
  const generateBreadcrumb = () => {
    const parts = pathname.split('/').filter(Boolean);
    if (parts.length === 0) return null;

    // Skip the first part if it's 'admin' or 'teacher'
    const displayParts = (parts[0] === 'admin' || parts[0] === 'teacher') ? parts.slice(1) : parts;
    
    if (displayParts.length === 0) {
      return <span className={styles.breadcrumbActive}>{t('nav.dashboard')}</span>;
    }

    return displayParts.map((part, index) => {
      const isLast = index === displayParts.length - 1;
      // Try to translate, fallback to capitalized string
      const label = t(`nav.${part}`, { defaultValue: part.charAt(0).toUpperCase() + part.slice(1) });
      
      return (
        <React.Fragment key={part}>
          <span className={isLast ? styles.breadcrumbActive : styles.breadcrumbItem}>
            {label}
          </span>
          {!isLast && <span className={styles.breadcrumbSeparator}>/</span>}
        </React.Fragment>
      );
    });
  };

  return (
    <header className={styles.header} id={id}>
      <div className={styles.breadcrumb}>
        {generateBreadcrumb()}
      </div>

      <div className={styles.actions}>
        <button className={styles.iconButton} onClick={toggleTheme} aria-label={t('theme.toggle')} title={t('theme.toggle')}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
          </svg>
        </button>

        <button className={styles.langButton} onClick={toggleLanguage} aria-label={t('language.toggle')} title={t('language.toggle')}>
          {i18n.language === 'fr' ? 'EN' : 'FR'}
        </button>

        {user?.role === 'admin' && <NotificationBell />}

        <div className={styles.userMenuWrapper}>
          <button 
            className={styles.userAvatar} 
            onClick={() => setShowUserMenu(!showUserMenu)}
            aria-haspopup="true"
            aria-expanded={showUserMenu}
          >
            {getInitials(user?.name || 'User')}
          </button>
          
          <AnimatePresence>
            {showUserMenu && (
              <>
                <div className={styles.menuBackdrop} onClick={() => setShowUserMenu(false)} />
                <motion.div 
                  className={styles.userMenu}
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.95 }}
                  transition={{ duration: 0.15 }}
                >
                  <div className={styles.userInfo}>
                    <p className={styles.userName}>{user?.name}</p>
                    <p className={styles.userEmail}>{user?.email}</p>
                    <span className={styles.userRole}>
                      {user?.role === 'admin' ? 'Admin' : 'Teacher'}
                    </span>
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
};

export default Header;
