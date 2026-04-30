// ===================================================================
// AZHARY ACADEMY — Utility Functions
// Formatting helpers for dates, currencies, numbers
// ===================================================================

import { format, formatDistanceToNow, parseISO, isValid } from 'date-fns';
import { fr, enUS } from 'date-fns/locale';

// ===== Date Formatting =====
export function formatDate(date: string | Date, formatStr: string = 'yyyy-MM-dd'): string {
  const parsedDate = typeof date === 'string' ? parseISO(date) : date;
  if (!isValid(parsedDate)) return '—';
  return format(parsedDate, formatStr);
}

export function formatDateTime(date: string | Date): string {
  return formatDate(date, 'yyyy-MM-dd HH:mm');
}

export function formatDateFrench(date: string | Date): string {
  const parsedDate = typeof date === 'string' ? parseISO(date) : date;
  if (!isValid(parsedDate)) return '—';
  return format(parsedDate, 'dd MMMM yyyy', { locale: fr });
}

export function formatTimeAgo(date: string | Date, locale: 'fr' | 'en' = 'fr'): string {
  const parsedDate = typeof date === 'string' ? parseISO(date) : date;
  if (!isValid(parsedDate)) return '—';
  return formatDistanceToNow(parsedDate, {
    addSuffix: true,
    locale: locale === 'fr' ? fr : enUS,
  });
}

export function formatTime(time: string): string {
  // Convert "HH:mm:ss" to "HH:mm"
  return time?.substring(0, 5) || '—';
}

// ===== Currency Formatting =====
export function formatCurrency(amount: number, currency: string = 'EUR'): string {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatNumber(num: number, locale: string = 'fr'): string {
  return new Intl.NumberFormat(locale === 'fr' ? 'fr-FR' : 'en-US').format(num);
}

// ===== Duration Formatting =====
export function formatDuration(hours: number, minutes: number): string {
  const totalHours = hours + minutes / 60;
  return `${totalHours.toFixed(2)}h`;
}

export function formatDurationText(hours: number, minutes: number, locale: 'fr' | 'en' = 'fr'): string {
  const parts: string[] = [];
  if (locale === 'fr') {
    if (hours > 0) parts.push(`${hours}h`);
    if (minutes > 0) parts.push(`${minutes}min`);
  } else {
    if (hours > 0) parts.push(`${hours}h`);
    if (minutes > 0) parts.push(`${minutes}m`);
  }
  return parts.join(' ') || '0';
}

// ===== String Helpers =====
export function truncate(str: string, length: number = 50): string {
  if (!str) return '';
  return str.length > length ? str.substring(0, length) + '...' : str;
}

export function getInitials(name: string): string {
  if (!name) return '';
  return name
    .split(' ')
    .map(word => word[0])
    .join('')
    .toUpperCase()
    .substring(0, 2);
}

// ===== Color Helpers =====
export function hexToRgba(hex: string, alpha: number = 1): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function generateStudentColor(existingColors: string[]): string {
  const palette = [
    '#6366f1', '#8b5cf6', '#a78bfa', '#ec4899', '#f43f5e',
    '#ef4444', '#f97316', '#f59e0b', '#eab308', '#84cc16',
    '#22c55e', '#10b981', '#14b8a6', '#06b6d4', '#0ea5e9',
    '#3b82f6', '#6366f1', '#8b5cf6', '#d946ef', '#f472b6',
  ];
  
  const available = palette.filter(c => !existingColors.includes(c));
  if (available.length > 0) {
    return available[Math.floor(Math.random() * available.length)];
  }
  
  // Generate random if palette exhausted
  return `#${Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0')}`;
}

// ===== Status Helpers =====
export function getActivityStatus(lastActivityDate: string | null): 'active' | 'inactive' | 'suspended' | 'archived' {
  if (!lastActivityDate) return 'suspended';
  const daysSince = Math.floor(
    (Date.now() - new Date(lastActivityDate).getTime()) / (1000 * 60 * 60 * 24)
  );
  if (daysSince <= 30) return 'active';
  if (daysSince <= 60) return 'inactive';
  return 'suspended';
}

// ===== Validation =====
export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function isValidPhone(phone: string): boolean {
  return /^\+?[0-9]{7,20}$/.test(phone.replace(/\s/g, ''));
}

// ===== Misc =====
export function cn(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(' ');
}

export function debounce<T extends (...args: unknown[]) => unknown>(
  fn: T,
  delay: number
): (...args: Parameters<T>) => void {
  let timeoutId: NodeJS.Timeout;
  return (...args: Parameters<T>) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => fn(...args), delay);
  };
}
