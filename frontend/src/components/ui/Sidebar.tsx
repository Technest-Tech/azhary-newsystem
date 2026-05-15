'use client';

// ===================================================================
// AZHARY ACADEMY — Sidebar Component
// Collapsible, icons, active indicator, smooth slide, bottom nav on mobile
// ===================================================================

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import styles from './Sidebar.module.css';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/lib/auth';

export interface NavItem {
  key: string;
  href: string;
  icon: React.ReactNode;
  roles?: ('admin' | 'teacher')[];
  badge?: number;
}

export interface SidebarProps {
  items: NavItem[];
  id?: string;
}

const Sidebar: React.FC<SidebarProps> = ({ items, id }) => {
  const { t } = useTranslation();
  const pathname = usePathname();
  const { user, logout } = useAuthStore();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  // Handle responsive behavior
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth <= 768) {
        setIsMobile(true);
        setIsCollapsed(false); // Mobile uses bottom nav or full overlay
      } else {
        setIsMobile(false);
      }
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Filter items based on role
  const visibleItems = items.filter(
    (item) => !item.roles || (user && item.roles.includes(user.role))
  );

  const handleLogout = async () => {
    await logout();
    window.location.href = '/login';
  };

  // Mobile Bottom Nav
  if (isMobile) {
    return (
      <nav className={styles.mobileNav} id={id}>
        {visibleItems.slice(0, 4).map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.key}
              href={item.href}
              className={cn(styles.mobileNavItem, isActive && styles.mobileNavItemActive)}
            >
              <div className={styles.mobileNavIcon}>{item.icon}</div>
              <span className={styles.mobileNavLabel}>{t(`nav.${item.key}`)}</span>
              {isActive && (
                <motion.div
                  layoutId="mobileActiveIndicator"
                  className={styles.mobileActiveIndicator}
                  transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                />
              )}
            </Link>
          );
        })}
        {/* Mobile Menu Button to open full sidebar - simplified for now */}
      </nav>
    );
  }

  // Desktop Sidebar
  return (
    <motion.aside
      className={cn(styles.sidebar, isCollapsed && styles.collapsed)}
      initial={false}
      animate={{ width: isCollapsed ? 80 : 260 }}
      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
      id={id}
    >
      <div className={styles.header}>
        <div className={styles.logo}>
          <div className={styles.logoIcon}>A</div>
          <AnimatePresence>
            {!isCollapsed && (
              <motion.span
                className={styles.logoText}
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: 'auto' }}
                exit={{ opacity: 0, width: 0 }}
                transition={{ duration: 0.2 }}
              >
                Azhary
              </motion.span>
            )}
          </AnimatePresence>
        </div>
        <button
          className={styles.collapseButton}
          onClick={() => setIsCollapsed(!isCollapsed)}
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            className={isCollapsed ? styles.rotate180 : ''}
          >
            {/* RTL aware icon */}
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>
      </div>

      <nav className={styles.nav}>
        <ul className={styles.navList}>
          {visibleItems.map((item) => {
            const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <li key={item.key} className={styles.navItem}>
                <Link
                  href={item.href}
                  className={cn(styles.navLink, isActive && styles.navLinkActive)}
                  title={isCollapsed ? t(`nav.${item.key}`) : undefined}
                >
                  <div className={cn(styles.navIcon, item.badge && isCollapsed ? styles.navIconBadged : '')}>
                    {item.icon}
                    {item.badge && isCollapsed ? <span className={styles.collapsedDot} /> : null}
                  </div>
                  <AnimatePresence>
                    {!isCollapsed && (
                      <motion.span
                        className={styles.navLabel}
                        initial={{ opacity: 0, width: 0 }}
                        animate={{ opacity: 1, width: 'auto' }}
                        exit={{ opacity: 0, width: 0 }}
                        transition={{ duration: 0.2 }}
                      >
                        {t(`nav.${item.key}`)}
                      </motion.span>
                    )}
                  </AnimatePresence>
                  {!isCollapsed && item.badge ? (
                    <span className={styles.navBadge}>{item.badge > 99 ? '99+' : item.badge}</span>
                  ) : null}
                  {isActive && (
                    <motion.div
                      layoutId="activeIndicator"
                      className={styles.activeIndicator}
                      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                    />
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className={styles.footer}>
        <button
          className={styles.logoutButton}
          onClick={handleLogout}
          title={isCollapsed ? t('auth.logout') : undefined}
        >
          <div className={styles.navIcon}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
          </div>
          <AnimatePresence>
            {!isCollapsed && (
              <motion.span
                className={styles.navLabel}
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: 'auto' }}
                exit={{ opacity: 0, width: 0 }}
                transition={{ duration: 0.2 }}
              >
                {t('auth.logout')}
              </motion.span>
            )}
          </AnimatePresence>
        </button>
      </div>
    </motion.aside>
  );
};

export default Sidebar;
