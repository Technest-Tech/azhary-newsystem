'use client';

import React from 'react';
import styles from './Input.module.css';
import { cn } from '@/lib/utils';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  icon?: React.ReactNode;
  iconPosition?: 'start' | 'end';
  fullWidth?: boolean;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      error,
      hint,
      icon,
      iconPosition = 'start',
      fullWidth = true,
      className,
      id,
      type = 'text',
      placeholder,
      ...props
    },
    ref
  ) => {
    return (
      <div
        className={cn(
          styles.wrapper,
          fullWidth && styles.fullWidth,
          error && styles.hasError,
          className
        )}
        dir={props.dir}
      >
        {label && (
          <label htmlFor={id} className={styles.label}>
            {label}
            {props.required && <span className={styles.required}>*</span>}
          </label>
        )}
        <div className={cn(styles.inputContainer, error && styles.error)}>
          {icon && iconPosition === 'start' && (
            <span className={styles.iconStart}>{icon}</span>
          )}
          <input
            ref={ref}
            id={id}
            type={type}
            className={cn(
              styles.input,
              icon && iconPosition === 'start' ? styles.hasIconStart : undefined,
              icon && iconPosition === 'end' ? styles.hasIconEnd : undefined
            )}
            placeholder={placeholder}
            {...props}
          />
          {icon && iconPosition === 'end' && (
            <span className={styles.iconEnd}>{icon}</span>
          )}
        </div>
        {error && <p className={styles.errorMessage}>{error}</p>}
        {hint && !error && <p className={styles.hint}>{hint}</p>}
      </div>
    );
  }
);

Input.displayName = 'Input';
export default Input;
