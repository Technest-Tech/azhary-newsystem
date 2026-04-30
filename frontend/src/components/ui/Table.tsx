'use client';

// ===================================================================
// AZHARY ACADEMY — Table Component
// Striped rows, sticky headers, row hover, responsive card-list on mobile
// ===================================================================

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import styles from './Table.module.css';
import { cn } from '@/lib/utils';
import Spinner from './Spinner';

export interface Column<T> {
  key: string;
  title: string;
  width?: string;
  align?: 'start' | 'center' | 'end';
  render?: (value: unknown, row: T, index: number) => React.ReactNode;
  sortable?: boolean;
  hideOnMobile?: boolean;
}

export interface TableProps<T> {
  columns: Column<T>[];
  data: T[];
  rowKey: keyof T | ((row: T) => string | number);
  isLoading?: boolean;
  emptyMessage?: string;
  onRowClick?: (row: T) => void;
  rowClassName?: (row: T) => string;
  rowStyle?: (row: T) => React.CSSProperties;
  id?: string;
}

function Table<T>({
  columns,
  data,
  rowKey,
  isLoading = false,
  emptyMessage = 'لا توجد بيانات',
  onRowClick,
  rowClassName,
  rowStyle,
  id,
}: TableProps<T>) {
  const getRowKey = (row: T, index: number): string | number => {
    if (typeof rowKey === 'function') return rowKey(row);
    return row[rowKey] as string | number || index;
  };

  if (isLoading) {
    return (
      <div className={styles.loadingWrapper}>
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className={styles.wrapper} id={id}>
      {/* Desktop Table */}
      <div className={styles.tableContainer}>
        <table className={styles.table}>
          <thead className={styles.thead}>
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={cn(
                    styles.th,
                    col.hideOnMobile && styles.hideOnMobile,
                    col.align && styles[`align-${col.align}`]
                  )}
                  style={col.width ? { width: col.width } : undefined}
                >
                  {col.title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <AnimatePresence>
              {data.length === 0 ? (
                <tr>
                  <td colSpan={columns.length} className={styles.emptyCell}>
                    {emptyMessage}
                  </td>
                </tr>
              ) : (
                data.map((row, index) => (
                  <motion.tr
                    key={getRowKey(row, index)}
                    className={cn(
                      styles.tr,
                      onRowClick && styles.clickableRow,
                      rowClassName?.(row)
                    )}
                    style={rowStyle?.(row)}
                    onClick={() => onRowClick?.(row)}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ delay: index * 0.03, duration: 0.2 }}
                  >
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={cn(
                          styles.td,
                          col.hideOnMobile && styles.hideOnMobile,
                          col.align && styles[`align-${col.align}`]
                        )}
                      >
                        {col.render
                          ? col.render((row as Record<string, unknown>)[col.key], row, index)
                          : String((row as Record<string, unknown>)[col.key] ?? '—')}
                      </td>
                    ))}
                  </motion.tr>
                ))
              )}
            </AnimatePresence>
          </tbody>
        </table>
      </div>

      {/* Mobile Card View */}
      <div className={styles.mobileCards}>
        <AnimatePresence>
          {data.length === 0 ? (
            <div className={styles.emptyMessage}>{emptyMessage}</div>
          ) : (
            data.map((row, index) => (
              <motion.div
                key={getRowKey(row, index)}
                className={cn(styles.mobileCard, onRowClick && styles.clickableRow)}
                style={rowStyle?.(row)}
                onClick={() => onRowClick?.(row)}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
              >
                {columns.map((col) => (
                  <div key={col.key} className={styles.mobileField}>
                    <span className={styles.mobileLabel}>{col.title}</span>
                    <span className={styles.mobileValue}>
                      {col.render
                        ? col.render((row as Record<string, unknown>)[col.key], row, index)
                        : String((row as Record<string, unknown>)[col.key] ?? '—')}
                    </span>
                  </div>
                ))}
              </motion.div>
            ))
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export default Table;
