'use client';

// ===================================================================
// AZHARY ACADEMY — Spinner Component
// Loading indicator with sizes
// ===================================================================

import React from 'react';
import styles from './Spinner.module.css';
import { cn } from '@/lib/utils';

export interface SpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  id?: string;
}

const Spinner: React.FC<SpinnerProps> = ({ size = 'md', className, id }) => {
  return (
    <div id={id} className={cn(styles.spinner, styles[size], className)} role="status">
      <svg viewBox="0 0 50 50" className={styles.svg}>
        <circle
          cx="25"
          cy="25"
          r="20"
          fill="none"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray="80 200"
          className={styles.circle}
        />
      </svg>
      <span className="sr-only">Loading...</span>
    </div>
  );
};

export default Spinner;
