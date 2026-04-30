'use client';

// ===================================================================
// AZHARY ACADEMY — Pagination Component
// Page navigation with per-page selector
// ===================================================================

import React from 'react';
import styles from './Pagination.module.css';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';

export interface PaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  perPage: number;
  onPageChange: (page: number) => void;
  onPerPageChange?: (perPage: number) => void;
  perPageOptions?: number[];
  id?: string;
}

const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  totalPages,
  totalItems,
  perPage,
  onPageChange,
  onPerPageChange,
  perPageOptions = [10, 25, 50, 100],
  id,
}) => {
  const { t } = useTranslation();

  const getPageNumbers = (): (number | '...')[] => {
    const pages: (number | '...')[] = [];
    const maxVisible = 5;

    if (totalPages <= maxVisible + 2) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (currentPage > 3) pages.push('...');
      
      const start = Math.max(2, currentPage - 1);
      const end = Math.min(totalPages - 1, currentPage + 1);
      for (let i = start; i <= end; i++) pages.push(i);
      
      if (currentPage < totalPages - 2) pages.push('...');
      pages.push(totalPages);
    }

    return pages;
  };

  if (totalPages <= 1 && !onPerPageChange) return null;

  const from = (currentPage - 1) * perPage + 1;
  const to = Math.min(currentPage * perPage, totalItems);

  return (
    <div className={styles.wrapper} id={id}>
      <div className={styles.info}>
        <span className={styles.infoText}>
          {t('common.showing')} {from}–{to} {t('common.of')} {totalItems} {t('common.results')}
        </span>
        {onPerPageChange && (
          <select
            className={styles.perPageSelect}
            value={perPage}
            onChange={(e) => onPerPageChange(Number(e.target.value))}
            id={id ? `${id}-per-page` : undefined}
          >
            {perPageOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt} / {t('common.per_page')}
              </option>
            ))}
          </select>
        )}
      </div>

      {totalPages > 1 && (
        <div className={styles.pages}>
          <button
            className={cn(styles.pageButton, styles.navButton)}
            onClick={() => onPageChange(currentPage - 1)}
            disabled={currentPage === 1}
            aria-label="Previous page"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>

          {getPageNumbers().map((page, idx) =>
            page === '...' ? (
              <span key={`dots-${idx}`} className={styles.dots}>...</span>
            ) : (
              <button
                key={page}
                className={cn(
                  styles.pageButton,
                  currentPage === page && styles.active
                )}
                onClick={() => onPageChange(page)}
              >
                {page}
              </button>
            )
          )}

          <button
            className={cn(styles.pageButton, styles.navButton)}
            onClick={() => onPageChange(currentPage + 1)}
            disabled={currentPage === totalPages}
            aria-label="Next page"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
};

export default Pagination;
