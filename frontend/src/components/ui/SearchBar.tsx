'use client';

// ===================================================================
// AZHARY ACADEMY — SearchBar Component
// Debounced search with icon, clear button
// ===================================================================

import React, { useState, useCallback, useEffect } from 'react';
import styles from './SearchBar.module.css';
import { cn } from '@/lib/utils';

export interface SearchBarProps {
  value?: string;
  onChange: (value: string) => void;
  placeholder?: string;
  debounceMs?: number;
  className?: string;
  id?: string;
}

const SearchBar: React.FC<SearchBarProps> = ({
  value: externalValue,
  onChange,
  placeholder = 'بحث...',
  debounceMs = 300,
  className,
  id,
}) => {
  const [internalValue, setInternalValue] = useState(externalValue || '');

  // Sync external value
  useEffect(() => {
    if (externalValue !== undefined) setInternalValue(externalValue);
  }, [externalValue]);

  // Debounced onChange
  const debouncedChange = useCallback(
    (() => {
      let timeout: NodeJS.Timeout;
      return (val: string) => {
        clearTimeout(timeout);
        timeout = setTimeout(() => onChange(val), debounceMs);
      };
    })(),
    [onChange, debounceMs]
  );

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setInternalValue(val);
    debouncedChange(val);
  };

  const handleClear = () => {
    setInternalValue('');
    onChange('');
  };

  return (
    <div className={cn(styles.wrapper, className)} id={id}>
      <span className={styles.icon}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
      </span>
      <input
        type="text"
        className={styles.input}
        value={internalValue}
        onChange={handleChange}
        placeholder={placeholder}
        id={id ? `${id}-input` : undefined}
      />
      {internalValue && (
        <button
          className={styles.clearButton}
          onClick={handleClear}
          aria-label="Clear search"
          type="button"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      )}
    </div>
  );
};

export default SearchBar;
