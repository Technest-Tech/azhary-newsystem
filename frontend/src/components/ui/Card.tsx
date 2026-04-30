'use client';

// ===================================================================
// AZHARY ACADEMY — Card & StatCard Components
// Glassmorphism effect, hover glow, stat card variant
// ===================================================================

import React from 'react';
import { motion } from 'framer-motion';
import styles from './Card.module.css';
import { cn } from '@/lib/utils';

export interface CardProps {
  children: React.ReactNode;
  className?: string;
  hover?: boolean;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  id?: string;
  onClick?: () => void;
}

export const Card: React.FC<CardProps> = ({
  children,
  className,
  hover = false,
  padding = 'md',
  id,
  onClick,
}) => {
  const Component = hover ? motion.div : 'div';
  const hoverProps = hover
    ? {
        whileHover: { y: -2, boxShadow: '0 12px 40px rgba(99, 102, 241, 0.12)' },
        transition: { type: 'spring', stiffness: 300, damping: 20 },
      }
    : {};

  return (
    <Component
      id={id}
      className={cn(styles.card, styles[`padding-${padding}`], onClick && styles.clickable, className)}
      onClick={onClick}
      {...hoverProps}
    >
      {children}
    </Component>
  );
};

// ===== Stat Card =====
export interface StatCardProps {
  title: string;
  value: string | number;
  icon?: React.ReactNode;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  color?: 'primary' | 'secondary' | 'success' | 'warning' | 'danger' | 'info';
  id?: string;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  icon,
  trend,
  color = 'primary',
  id,
}) => {
  return (
    <motion.div
      id={id}
      className={cn(styles.statCard, styles[`stat-${color}`])}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 200, damping: 20 }}
      whileHover={{ y: -4, transition: { duration: 0.2 } }}
    >
      <div className={styles.statHeader}>
        <span className={styles.statTitle}>{title}</span>
        {icon && <div className={styles.statIcon}>{icon}</div>}
      </div>
      <div className={styles.statValue}>{value}</div>
      {trend && (
        <div className={cn(styles.statTrend, trend.isPositive ? styles.trendUp : styles.trendDown)}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            {trend.isPositive ? (
              <polyline points="18 15 12 9 6 15" />
            ) : (
              <polyline points="6 9 12 15 18 9" />
            )}
          </svg>
          <span>{Math.abs(trend.value)}%</span>
        </div>
      )}
    </motion.div>
  );
};

export default Card;
