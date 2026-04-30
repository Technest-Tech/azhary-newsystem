'use client';

// ===================================================================
// AZHARY ACADEMY — Badge & StatusBadge Components
// Pill-shaped with status-specific colors and subtle glow
// ===================================================================

import React from 'react';
import styles from './Badge.module.css';
import { cn } from '@/lib/utils';

export interface BadgeProps {
  children: React.ReactNode;
  variant?: 'default' | 'primary' | 'secondary' | 'success' | 'warning' | 'danger' | 'info';
  size?: 'sm' | 'md';
  glow?: boolean;
  dot?: boolean;
  className?: string;
  id?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'default',
  size = 'sm',
  glow = false,
  dot = false,
  className,
  id,
}) => {
  return (
    <span
      id={id}
      className={cn(
        styles.badge,
        styles[variant],
        styles[size],
        glow && styles.glow,
        className
      )}
    >
      {dot && <span className={styles.dot} />}
      {children}
    </span>
  );
};

// ===== Status Badge =====
export interface StatusBadgeProps {
  status: string;
  customColor?: string;
  id?: string;
}

const statusConfig: Record<string, { variant: BadgeProps['variant']; label?: string }> = {
  // Course Status
  Present: { variant: 'success' },
  Absent: { variant: 'danger' },
  Free: { variant: 'info' },
  // Admin Status
  approved: { variant: 'success' },
  pending: { variant: 'warning' },
  rejected: { variant: 'danger' },
  // Activity Status
  active: { variant: 'success' },
  inactive: { variant: 'warning' },
  suspended: { variant: 'danger' },
  archived: { variant: 'default' },
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, customColor, id }) => {
  const config = statusConfig[status] || { variant: 'default' as const };

  if (customColor) {
    return (
      <span
        id={id}
        className={cn(styles.badge, styles.sm, styles.custom)}
        style={{
          backgroundColor: `${customColor}20`,
          color: customColor,
          borderColor: `${customColor}40`,
        }}
      >
        <span className={styles.dot} style={{ backgroundColor: customColor }} />
        {status}
      </span>
    );
  }

  return (
    <Badge id={id} variant={config.variant} size="sm" dot glow>
      {config.label || status}
    </Badge>
  );
};

export default Badge;
