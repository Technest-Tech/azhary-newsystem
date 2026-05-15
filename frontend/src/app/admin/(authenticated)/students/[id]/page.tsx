'use client';

import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useStudent } from '@/hooks/useStudents';
import {
  usePaymentCycles,
  useActivatePayment,
  useRollbackActivation,
  useForcePay,
  useUpdatePaymentCycle,
} from '@/hooks/usePaymentCycles';
import { useCourses } from '@/hooks/useCourses';
import { Course, PaymentCycle, PaymentCycleStatus } from '@/types';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import styles from './student-detail.module.css';

// ────────────────────────────────────────────────────────────────────
// Helpers
// ────────────────────────────────────────────────────────────────────
function formatCurrency(amount: number | string): string {
  return `$${Number(amount || 0).toFixed(2)}`;
}
function formatMinutes(minutes: number): string {
  if (!minutes) return '0h';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}
function avatarHue(name: string): number {
  return (name.charCodeAt(0) + (name.charCodeAt(1) || 0)) % 360;
}
function initialsOf(name: string): string {
  return name.split(' ').slice(0, 2).map((n) => n[0] ?? '').join('').toUpperCase();
}

// ────────────────────────────────────────────────────────────────────
// Page
// ────────────────────────────────────────────────────────────────────
export default function StudentDetailPage() {
  const { t } = useTranslation();
  const params = useParams<{ id: string }>();
  const studentId = params?.id ? Number(params.id) : null;
  const studentQuery = useStudent(studentId);
  const cyclesQuery = usePaymentCycles({ student_id: studentId ?? undefined, per_page: 100 });

  // Modal state for cycle-level actions.
  const [activateTarget, setActivateTarget] = useState<PaymentCycle | null>(null);
  const [forcePayTarget, setForcePayTarget] = useState<PaymentCycle | null>(null);
  const [editTarget, setEditTarget] = useState<PaymentCycle | null>(null);
  const rollbackMutation = useRollbackActivation();

  const student = studentQuery.data;
  // Sort cycles by round_number desc so most recent activity shows first.
  const cycles = useMemo(
    () => [...(cyclesQuery.data?.data ?? [])].sort((a, b) => b.round_number - a.round_number),
    [cyclesQuery.data],
  );

  // Aggregate stats across all cycles.
  const totals = useMemo(() => {
    const t = { spent: 0, hours: 0, income: 0, currentRound: 0, paidCount: 0, awaitingDue: 0 };
    for (const c of cycles) {
      t.spent += Number(c.amount_paid || 0);
      t.hours += Number(c.total_hours_consumed || 0);
      t.income += Number(c.total_income || 0);
      if (c.status === 'active') t.currentRound = Math.max(t.currentRound, c.round_number);
      if (c.status === 'paid') t.paidCount++;
      if (['awaiting_payment', 'partial', 'overdue'].includes(c.status)) {
        t.awaitingDue += Math.max(0, Number(c.package_rate_amount || 0) - Number(c.amount_paid || 0));
      }
    }
    return t;
  }, [cycles]);

  if (!studentId) {
    return <div className={styles.empty}>{t('student_detail.invalid_id')}</div>;
  }
  if (studentQuery.isLoading) {
    return <div className={styles.empty}>{t('student_detail.loading')}</div>;
  }
  if (!student) {
    return <div className={styles.empty}>{t('student_detail.not_found')}</div>;
  }

  return (
    <div className={styles.page}>
      <Link href="/admin/students" className={styles.backLink}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="15 18 9 12 15 6"/></svg>
        {t('student_detail.back_to_students')}
      </Link>

      {/* Hero */}
      <motion.div className={styles.heroCard}
        initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
        <div
          className={styles.heroAvatar}
          style={{
            background: student.color
              ? `linear-gradient(135deg, ${student.color}, ${student.color}cc)`
              : `linear-gradient(135deg, hsl(${avatarHue(student.name)},60%,45%), hsl(${(avatarHue(student.name)+30)%360},60%,35%))`,
          }}
        >
          {initialsOf(student.name)}
        </div>
        <div className={styles.heroBody}>
          <h1 className={styles.heroName}>{student.name}</h1>
          <div className={styles.heroMeta}>
            <span>{student.email}</span>
            {student.phone && <><span className={styles.metaDot} /><span>{student.phone}</span></>}
            {student.section && <><span className={styles.metaDot} /><span>{t('student_detail.section', { section: student.section })}</span></>}
            {student.teacher && <><span className={styles.metaDot} /><span>{t('student_detail.teacher', { name: student.teacher.name })}</span></>}
            {student.payment_status && (
              <span className={styles.statusPill}>
                {student.payment_status.display_name ?? student.payment_status.name}
              </span>
            )}
          </div>
        </div>
      </motion.div>

      {/* Aggregate stats */}
      <div className={styles.statsGrid}>
        <StatCard color="purple"
          icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>}
          label={t('student_detail.stat_current_round')} value={totals.currentRound || '—'}
          sub={t('student_detail.stat_current_round_sub', { paid: totals.paidCount, total: cycles.length })}
        />
        <StatCard color="teal"
          icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>}
          label={t('student_detail.stat_total_spent')} value={formatCurrency(totals.spent)}
          sub={t('student_detail.stat_total_spent_sub')}
        />
        <StatCard color="amber"
          icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>}
          label={t('student_detail.stat_total_hours')} value={`${totals.hours.toFixed(2)}h`}
          sub={t('student_detail.stat_total_hours_sub')}
        />
        <StatCard color="rose"
          icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>}
          label={t('student_detail.stat_outstanding')} value={formatCurrency(totals.awaitingDue)}
          sub={t('student_detail.stat_outstanding_sub')}
        />
      </div>

      {/* Cycle history */}
      <div className={styles.cycleHeader2}>
        <h2 className={styles.sectionTitle}>{t('student_detail.cycle_history')}</h2>
        <span className={styles.sectionMeta}>{t('student_detail.cycle_count', { count: cycles.length })}</span>
      </div>

      <div className={styles.cycleAccordion}>
        {cyclesQuery.isLoading ? (
          Array.from({ length: 2 }).map((_, i) => <div key={i} className={styles.skeleton} />)
        ) : cycles.length === 0 ? (
          <div className={styles.empty}>{t('student_detail.no_cycles')}</div>
        ) : (
          cycles.map((cycle, idx) => (
            <CycleAccordionItem
              key={cycle.id}
              cycle={cycle}
              defaultOpen={idx === 0}
              onActivate={() => setActivateTarget(cycle)}
              onForcePay={() => setForcePayTarget(cycle)}
              onEdit={() => setEditTarget(cycle)}
              onRollback={() => {
                const reason = window.prompt(t('student_detail.rollback_prompt'));
                if (reason) rollbackMutation.mutate({ id: cycle.id, reason });
              }}
            />
          ))
        )}
      </div>

      <ActivateModal cycle={activateTarget} onClose={() => setActivateTarget(null)} />
      <ForcePayModal cycle={forcePayTarget} onClose={() => setForcePayTarget(null)} />
      <EditCycleModal cycle={editTarget} onClose={() => setEditTarget(null)} />
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────
// Stat card
// ────────────────────────────────────────────────────────────────────
function StatCard({
  icon, label, value, sub, color,
}: { icon: React.ReactNode; label: string; value: string | number; sub?: string; color: 'purple' | 'teal' | 'amber' | 'rose' }) {
  return (
    <div className={`${styles.statCard} ${styles[`statCard_${color}`]}`}>
      <div className={styles.statIcon}>{icon}</div>
      <div>
        <div className={styles.statValue}>{value}</div>
        <div className={styles.statLabel}>{label}</div>
        {sub && <div className={styles.statSub}>{sub}</div>}
      </div>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────
// Cycle accordion item
// ────────────────────────────────────────────────────────────────────
function CycleAccordionItem({
  cycle,
  defaultOpen,
  onActivate,
  onForcePay,
  onEdit,
  onRollback,
}: {
  cycle: PaymentCycle;
  defaultOpen?: boolean;
  onActivate: () => void;
  onForcePay: () => void;
  onEdit: () => void;
  onRollback: () => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(defaultOpen ?? false);
  const status = cycle.status as PaymentCycleStatus;
  const cardClass = {
    active: styles.statusActive,
    awaiting_payment: styles.statusAwaiting,
    partial: styles.statusPartial,
    overdue: styles.statusOverdue,
    paid: styles.statusPaid,
    cancelled: styles.statusCancelled,
  }[status] ?? '';

  const due = Math.max(0, Number(cycle.package_rate_amount || 0) - Number(cycle.amount_paid || 0));

  return (
    <div className={`${styles.cycle} ${cardClass}`}>
      <div className={styles.cycleSummary} onClick={() => setOpen(!open)} role="button" aria-expanded={open}>
        <span className={styles.roundBadge}>R{cycle.round_number}</span>
        <span className={`${styles.cycleStatusInline} ${styles[status]}`}>{t(`student_detail.status_${status}`)}</span>
        <span className={styles.cycleHours}>
          {t('student_detail.hours_consumed', { consumed: Number(cycle.total_hours_consumed).toFixed(2), limit: Number(cycle.package_limit_hours).toFixed(0) })}
        </span>
        <span className={styles.cycleAmount}>{formatCurrency(cycle.package_rate_amount)}</span>
        <svg className={`${styles.chevron} ${open ? styles.open : ''}`} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
          <polyline points="6 9 12 15 18 9"/>
        </svg>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            className={styles.cycleBody}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25 }}
          >
            <CycleBody cycle={cycle} due={due} />

            {/* Actions */}
            <div className={styles.cycleActions}>
              {(status === 'awaiting_payment' || status === 'partial' || status === 'overdue') && (
                <>
                  <Button size="sm" onClick={onActivate}>{t('student_detail.record_payment')}</Button>
                  <Button size="sm" variant="outline" onClick={onForcePay}>{t('student_detail.force_pay')}</Button>
                </>
              )}
              {status === 'paid' && (
                <Button size="sm" variant="outline" onClick={onRollback}>{t('student_detail.rollback_activation')}</Button>
              )}
              <Button size="sm" variant="ghost" onClick={onEdit}>{t('student_detail.edit_terms')}</Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function CycleBody({ cycle, due }: { cycle: PaymentCycle; due: number }) {
  const { t } = useTranslation();
  const coursesQuery = useCourses({ payment_cycle_id: cycle.id, per_page: 100 });
  const courses = coursesQuery.data?.data ?? [];

  return (
    <div>
      <div className={styles.amountsGrid}>
        <div className={styles.amountCell}>
          <div className={styles.amountLabel}>{t('student_detail.amount_rate')}</div>
          <div className={styles.amountValue}>{formatCurrency(cycle.package_rate_amount)}</div>
        </div>
        <div className={`${styles.amountCell} ${styles.paid}`}>
          <div className={styles.amountLabel}>{t('student_detail.amount_paid')}</div>
          <div className={styles.amountValue}>{formatCurrency(cycle.amount_paid)}</div>
        </div>
        <div className={`${styles.amountCell} ${styles.due}`}>
          <div className={styles.amountLabel}>{t('student_detail.amount_due')}</div>
          <div className={styles.amountValue}>{formatCurrency(due)}</div>
        </div>
        <div className={`${styles.amountCell} ${styles.income}`}>
          <div className={styles.amountLabel}>{t('student_detail.amount_income')}</div>
          <div className={styles.amountValue}>{formatCurrency(cycle.total_income)}</div>
        </div>
        <div className={styles.amountCell}>
          <div className={styles.amountLabel}>{t('student_detail.amount_opened')}</div>
          <div className={styles.amountValue} style={{ fontSize: '0.85rem' }}>
            {cycle.opened_at ? new Date(cycle.opened_at).toLocaleDateString() : '—'}
          </div>
        </div>
        {cycle.paid_at && (
          <div className={styles.amountCell}>
            <div className={styles.amountLabel}>{t('student_detail.amount_paid_on')}</div>
            <div className={styles.amountValue} style={{ fontSize: '0.85rem' }}>
              {new Date(cycle.paid_at).toLocaleDateString()}
            </div>
          </div>
        )}
      </div>

      {/* Courses inside this cycle */}
      <table className={styles.coursesTable} style={{ marginTop: '0.85rem' }}>
        <thead>
          <tr>
            <th>{t('student_detail.th_num')}</th>
            <th>{t('student_detail.th_date')}</th>
            <th>{t('student_detail.th_course')}</th>
            <th>{t('student_detail.th_duration')}</th>
            <th>{t('student_detail.th_n_value')}</th>
            <th>{t('student_detail.th_status')}</th>
            <th style={{ textAlign: 'end' }}>{t('student_detail.th_income')}</th>
          </tr>
        </thead>
        <tbody>
          {coursesQuery.isLoading ? (
            <tr><td colSpan={7} style={{ padding: '0.75rem 1rem', color: 'var(--text-tertiary)' }}>{t('student_detail.loading_courses')}</td></tr>
          ) : courses.length === 0 ? (
            <tr><td colSpan={7} style={{ padding: '0.75rem 1rem', color: 'var(--text-tertiary)', fontStyle: 'italic' }}>{t('student_detail.no_courses_in_cycle')}</td></tr>
          ) : (
            courses.map((c: Course) => (
              <tr key={c.id}>
                <td><span className={styles.lessonChip}>{c.name === '0' ? '—' : `#${c.name}`}</span></td>
                <td>{new Date(c.course_date).toLocaleDateString()}</td>
                <td>{c.course_type}</td>
                <td>{formatMinutes(c.duration_total_minutes)}</td>
                <td>{formatMinutes(c.n_value_minutes)}</td>
                <td><span className={`${styles.statusInline} ${styles[c.status]}`}>{c.status}</span></td>
                <td style={{ textAlign: 'end' }}>{c.status === 'Free' ? '—' : formatCurrency(c.income)}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      {/* Payment ledger */}
      <div className={styles.ledger} style={{ marginTop: '0.85rem' }}>
        <div className={styles.ledgerHeader}>{t('student_detail.payment_ledger')}</div>
        {(cycle.payments?.length ?? 0) === 0 ? (
          <div className={styles.ledgerEmpty}>{t('student_detail.no_payments')}</div>
        ) : (
          cycle.payments!.map((p) => (
            <div key={p.id} className={styles.ledgerRow}>
              <span>{new Date(p.received_at).toLocaleDateString()}</span>
              <span>{p.method ?? '—'}</span>
              <span>{p.note ?? p.reference ?? ''}</span>
              <span className={styles.ledgerAmount}>{formatCurrency(p.amount)}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────
// Modals (reuse the payment-page versions inline, scoped to this cycle)
// ────────────────────────────────────────────────────────────────────
function ActivateModal({ cycle, onClose }: { cycle: PaymentCycle | null; onClose: () => void }) {
  const { t } = useTranslation();
  const activate = useActivatePayment();
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('cash');

  React.useEffect(() => {
    if (cycle) {
      const due = Math.max(0, Number(cycle.package_rate_amount) - Number(cycle.amount_paid));
      setAmount(due.toFixed(2));
      setMethod('cash');
    }
  }, [cycle]);

  if (!cycle) return null;
  return (
    <Modal isOpen={!!cycle} onClose={onClose} title={t('student_detail.record_payment_title', { round: cycle.round_number })} size="sm">
      <FormField label={t('student_detail.amount')}>
        <input type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <Hint>{t('student_detail.threshold_hint', { rate: formatCurrency(cycle.package_rate_amount), paid: formatCurrency(cycle.amount_paid) })}</Hint>
      </FormField>
      <FormField label={t('student_detail.method')}>
        <select value={method} onChange={(e) => setMethod(e.target.value)}>
          <option value="cash">{t('student_detail.method_cash')}</option>
          <option value="bank">{t('student_detail.method_bank')}</option>
          <option value="card">{t('student_detail.method_card')}</option>
          <option value="other">{t('student_detail.method_other')}</option>
        </select>
      </FormField>
      <Actions>
        <Button variant="ghost" onClick={onClose}>{t('student_detail.cancel')}</Button>
        <Button isLoading={activate.isPending}
          onClick={() => activate.mutate(
            { id: cycle.id, amount: amount ? Number(amount) : undefined, method },
            { onSuccess: onClose },
          )}>
          {t('student_detail.record_payment')}
        </Button>
      </Actions>
    </Modal>
  );
}

function ForcePayModal({ cycle, onClose }: { cycle: PaymentCycle | null; onClose: () => void }) {
  const { t } = useTranslation();
  const forcePay = useForcePay();
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('cash');
  const [reason, setReason] = useState('');

  React.useEffect(() => {
    if (cycle) {
      setAmount('0'); setMethod('cash'); setReason('');
    }
  }, [cycle]);

  if (!cycle) return null;
  return (
    <Modal isOpen={!!cycle} onClose={onClose} title={t('student_detail.force_pay_title', { round: cycle.round_number })} size="sm">
      <p style={{ fontSize: '0.82rem', color: 'var(--text-tertiary)', marginBottom: '1rem' }}>
        {t('student_detail.force_pay_desc')}
      </p>
      <Row>
        <FormField label={t('student_detail.amount_received')}>
          <input type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </FormField>
        <FormField label={t('student_detail.method')}>
          <select value={method} onChange={(e) => setMethod(e.target.value)}>
            <option value="cash">{t('student_detail.method_cash')}</option>
            <option value="bank">{t('student_detail.method_bank')}</option>
            <option value="card">{t('student_detail.method_card')}</option>
            <option value="other">{t('student_detail.method_other')}</option>
          </select>
        </FormField>
      </Row>
      <FormField label={t('student_detail.reason_required')}>
        <textarea value={reason} onChange={(e) => setReason(e.target.value)} required />
      </FormField>
      <Actions>
        <Button variant="ghost" onClick={onClose}>{t('student_detail.cancel')}</Button>
        <Button isLoading={forcePay.isPending} disabled={!reason.trim()}
          onClick={() => forcePay.mutate({
            id: cycle.id,
            amount: Number(amount || 0),
            method,
            reason,
          }, { onSuccess: onClose })}>
          {t('student_detail.force_pay')}
        </Button>
      </Actions>
    </Modal>
  );
}

function EditCycleModal({ cycle, onClose }: { cycle: PaymentCycle | null; onClose: () => void }) {
  const { t } = useTranslation();
  const update = useUpdatePaymentCycle();
  const [packageLimitHours, setPackageLimitHours] = useState('');
  const [packageRate, setPackageRate] = useState('');
  const [reason, setReason] = useState('');

  React.useEffect(() => {
    if (cycle) {
      setPackageLimitHours(String(cycle.package_limit_hours));
      setPackageRate(String(cycle.package_rate_amount));
      setReason('');
    }
  }, [cycle]);

  if (!cycle) return null;
  return (
    <Modal isOpen={!!cycle} onClose={onClose} title={t('student_detail.edit_terms_title', { round: cycle.round_number })} size="sm">
      <Row>
        <FormField label={t('student_detail.package_limit_hours')}>
          <input type="number" step="0.5" value={packageLimitHours} onChange={(e) => setPackageLimitHours(e.target.value)} />
        </FormField>
        <FormField label={t('student_detail.package_rate')}>
          <input type="number" step="0.01" value={packageRate} onChange={(e) => setPackageRate(e.target.value)} />
        </FormField>
      </Row>
      <FormField label={t('student_detail.reason_required')}>
        <textarea value={reason} onChange={(e) => setReason(e.target.value)} required />
      </FormField>
      <Actions>
        <Button variant="ghost" onClick={onClose}>{t('student_detail.cancel')}</Button>
        <Button isLoading={update.isPending} disabled={!reason.trim()}
          onClick={() => update.mutate({
            id: cycle.id,
            package_limit_hours: Number(packageLimitHours),
            package_rate_amount: Number(packageRate),
            reason,
          }, { onSuccess: onClose })}>
          {t('student_detail.save')}
        </Button>
      </Actions>
    </Modal>
  );
}

// Tiny inline form helpers shared across the modals.
function FormField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: '0.85rem' }}>
      <label style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)' }}>{label}</label>
      {children}
    </div>
  );
}
function Hint({ children }: { children: React.ReactNode }) {
  return <span style={{ fontSize: '0.72rem', color: 'var(--text-tertiary)' }}>{children}</span>;
}
function Row({ children }: { children: React.ReactNode }) {
  return <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>{children}</div>;
}
function Actions({ children }: { children: React.ReactNode }) {
  return (
    <div style={{
      display: 'flex', gap: '0.6rem', justifyContent: 'flex-end',
      marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid var(--glass-border)',
    }}>
      {children}
    </div>
  );
}
