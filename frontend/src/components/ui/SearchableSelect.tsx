'use client';

/**
 * Lightweight searchable dropdown. Used in forms where a `<select>` would be
 * unusable past 20+ options. Filters case-insensitively on the option label.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import styles from './SearchableSelect.module.css';

export interface SearchableSelectOption {
  value: string | number;
  label: string;
  hint?: string;
}

export interface SearchableSelectProps {
  options: SearchableSelectOption[];
  value: string | number | '';
  onChange: (value: string | number | '') => void;
  placeholder?: string;
  emptyMessage?: string;
  disabled?: boolean;
  required?: boolean;
  disabledHint?: string;
}

export default function SearchableSelect({
  options,
  value,
  onChange,
  placeholder = 'Select…',
  emptyMessage = 'No results',
  disabled = false,
  required = false,
  disabledHint,
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [highlight, setHighlight] = useState(0);

  const selected = useMemo(
    () => options.find((o) => o.value === value) ?? null,
    [options, value],
  );

  const filtered = useMemo(() => {
    if (!query.trim()) return options;
    const q = query.toLowerCase();
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, query]);

  // Close on outside click.
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Reset highlight on filter change.
  useEffect(() => {
    setHighlight(0);
  }, [query, open]);

  // Focus input when opening.
  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const handleSelect = (option: SearchableSelectOption) => {
    onChange(option.value);
    setQuery('');
    setOpen(false);
  };

  const handleKey = (e: React.KeyboardEvent) => {
    if (!open) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlight((h) => Math.min(h + 1, filtered.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlight((h) => Math.max(h - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filtered[highlight]) handleSelect(filtered[highlight]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div className={`${styles.wrap} ${disabled ? styles.disabled : ''}`} ref={ref}>
      <button
        type="button"
        className={`${styles.trigger} ${open ? styles.triggerOpen : ''}`}
        onClick={() => !disabled && setOpen((v) => !v)}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className={selected ? styles.value : styles.placeholder}>
          {disabled && disabledHint
            ? disabledHint
            : selected
              ? selected.label
              : placeholder}
        </span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className={styles.chevron}>
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {/* Hidden field so HTML form validation works when required */}
      {required && (
        <input
          tabIndex={-1}
          aria-hidden
          className={styles.hiddenRequired}
          value={value === '' ? '' : String(value)}
          onChange={() => {}}
          required
        />
      )}

      {open && (
        <div className={styles.popover} role="listbox">
          <div className={styles.searchBox}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input
              ref={inputRef}
              type="text"
              placeholder="Search…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKey}
            />
            {value !== '' && (
              <button
                type="button"
                className={styles.clearBtn}
                onClick={(e) => { e.stopPropagation(); onChange(''); setQuery(''); }}
                title="Clear selection"
              >
                ×
              </button>
            )}
          </div>
          <div className={styles.list}>
            {filtered.length === 0 ? (
              <div className={styles.empty}>{emptyMessage}</div>
            ) : (
              filtered.map((option, idx) => (
                <button
                  type="button"
                  key={option.value}
                  className={`${styles.option} ${option.value === value ? styles.selected : ''} ${idx === highlight ? styles.highlighted : ''}`}
                  onClick={() => handleSelect(option)}
                  onMouseEnter={() => setHighlight(idx)}
                >
                  <span className={styles.optionLabel}>{option.label}</span>
                  {option.hint && <span className={styles.optionHint}>{option.hint}</span>}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
