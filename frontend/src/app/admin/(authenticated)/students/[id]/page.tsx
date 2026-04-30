'use client';

import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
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
    return <div className={styles.empty}>Invalid student id.</div>;
  }
  if (studentQuery.isLoading) {
    return <div className={styles.empty}>Loading…</div>;
  }
  if (!student) {
    return <div className={styles.empty}>Student not found.</div>;
  }

  return (
    <div className={styles.page}>
      <Link href="/admin/students" className={styles.backLink}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="15 18 9 12 15 6"/></svg>
        Back to students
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
            {student.section && <><span className={styles.metaDot} /><span>Section {student.section}</span></>}
            {student.teacher && <><span className={styles.metaDot} /><span>Teacher {student.teacher.name}</span></>}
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
          label="Current round" value={totals.currentRound || '—'}
          sub={`${totals.paidCount} paid · ${cycles.length} total`}
        />
        <StatCard color="teal"
          icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>}
          label="Total spent" value={formatCurrency(totals.spent)}
          sub="across all cycles"
        />
        <StatCard color="amber"
          icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>}
          label="Total hours" value={`${totals.hours.toFixed(2)}h`}
          sub="lessons consumed"
        />
        <StatCard color="rose"
          icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>}
          label="Outstanding due" value={formatCurrency(totals.awaitingDue)}
          sub="awaiting payment"
        />
      </div>

      {/* Cycle history */}
      <div className={styles.cycleHeader2}>
        <h2 className={styles.sectionTitle}>Payment cycle history</h2>
        <span className={styles.sectionMeta}>{cycles.length} cycle{cycles.length === 1 ? '' : 's'}</span>
      </div>

      <div className={styles.cycleAccordion}>
        {cyclesQuery.isLoading ? (
          Array.from({ length: 2 }).map((_, i) => <div key={i} className={styles.skeleton} />)
        ) : cycles.length === 0 ? (
          <div className={styles.empty}>No cycles yet.</div>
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
                const reason = window.prompt('Reason for rollback?');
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
        <span className={`${styles.cycleStatusInline} ${styles[status]}`}>{status.replace('_', ' ')}</span>
        <span className={styles.cycleHours}>
          {Number(cycle.total_hours_consumed).toFixed(2)}h / {Number(cycle.package_limit_hours).toFixed(0)}h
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
                  <Button size="sm" onClick={onActivate}>Record payment</Button>
                  <Button size="sm" variant="outline" onClick={onForcePay}>Force-pay</Button>
                </>
              )}
              {status === 'paid' && (
                <Button size="sm" variant="outline" onClick={onRollback}>Rollback activation</Button>
              )}
              <Button size="sm" variant="ghost" onClick={onEdit}>Edit terms</Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function CycleBody({ cycle, due }: { cycle: PaymentCycle; due: number }) {
  const coursesQuery = useCourses({ payment_cycle_id: cycle.id, per_page: 100 });
  const courses = coursesQuery.data?.data ?? [];

  return (
    <div>
      <div className={styles.amountsGrid}>
        <div className={styles.amountCell}>
          <div className={styles.amountLabel}>Rate</div>
          <div className={styles.amountValue}>{formatCurrency(cycle.package_rate_amount)}</div>
        </div>
        <div className={`${styles.amountCell} ${styles.paid}`}>
          <div className={styles.amountLabel}>Paid</div>
          <div className={styles.amountValue}>{formatCurrency(cycle.amount_paid)}</div>
        </div>
        <div className={`${styles.amountCell} ${styles.due}`}>
          <div className={styles.amountLabel}>Due</div>
          <div className={styles.amountValue}>{formatCurrency(due)}</div>
        </div>
        <div className={`${styles.amountCell} ${styles.income}`}>
          <div className={styles.amountLabel}>Income</div>
          <div className={styles.amountValue}>{formatCurrency(cycle.total_income)}</div>
        </div>
        <div className={styles.amountCell}>
          <div className={styles.amountLabel}>Opened</div>
          <div className={styles.amountValue} style={{ fontSize: '0.85rem' }}>
            {cycle.opened_at ? new Date(cycle.opened_at).toLocaleDateString() : '—'}
          </div>
        </div>
        {cycle.paid_at && (
          <div className={styles.amountCell}>
            <div className={styles.amountLabel}>Paid on</div>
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
            <th>#</th>
            <th>Date</th>
            <th>Course</th>
            <th>Duration</th>
            <th>n_value</th>
            <th>Status</th>
            <th style={{ textAlign: 'end' }}>Income</th>
          </tr>
        </thead>
        <tbody>
          {coursesQuery.isLoading ? (
            <tr><td colSpan={7} style={{ padding: '0.75rem 1rem', color: 'var(--text-tertiary)' }}>Loading courses…</td></tr>
          ) : courses.length === 0 ? (
            <tr><td colSpan={7} style={{ padding: '0.75rem 1rem', color: 'var(--text-tertiary)', fontStyle: 'italic' }}>No courses in this cycle.</td></tr>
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
        <div className={styles.ledgerHeader}>Payment ledger</div>
        {(cycle.payments?.length ?? 0) === 0 ? (
          <div className={styles.ledgerEmpty}>No payments recorded yet.</div>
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
  const activate = useActivatePayment();
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('cash');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');

  React.useEffect(() => {
    if (cycle) {
      const due = Math.max(0, Number(cycle.package_rate_amount) - Number(cycle.amount_paid));
      setAmount(due.toFixed(2));
      setMethod('cash'); setReference(''); setNote('');
    }
  }, [cycle]);

  if (!cycle) return null;
  return (
    <Modal isOpen={!!cycle} onClose={onClose} title={`Record payment · Round ${cycle.round_number}`} size="md">
      <FormField label="Amount">
        <input type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <Hint>Threshold: {formatCurrency(cycle.package_rate_amount)} · already paid {formatCurrency(cycle.amount_paid)}</Hint>
      </FormField>
      <Row>
        <FormField label="Method">
          <select value={method} onChange={(e) => setMethod(e.target.value)}>
            <option value="cash">Cash</option>
            <option value="bank">Bank transfer</option>
            <option value="card">Card</option>
            <option value="other">Other</option>
          </select>
        </FormField>
        <FormField label="Reference">
          <input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Receipt #" />
        </FormField>
      </Row>
      <FormField label="Note">
        <textarea value={note} onChange={(e) => setNote(e.target.value)} />
      </FormField>
      <Actions>
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button isLoading={activate.isPending}
          onClick={() => activate.mutate(
            { id: cycle.id, amount: amount ? Number(amount) : undefined, method, reference: reference || undefined, note: note || undefined },
            { onSuccess: onClose },
          )}>
          Record payment
        </Button>
      </Actions>
    </Modal>
  );
}

function ForcePayModal({ cycle, onClose }: { cycle: PaymentCycle | null; onClose: () => void }) {
  const forcePay = useForcePay();
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('cash');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [reason, setReason] = useState('');

  React.useEffect(() => {
    if (cycle) {
      setAmount('0'); setMethod('cash'); setReference(''); setNote(''); setReason('');
    }
  }, [cycle]);

  if (!cycle) return null;
  return (
    <Modal isOpen={!!cycle} onClose={onClose} title={`Force-pay · Round ${cycle.round_number}`} size="md">
      <p style={{ fontSize: '0.82rem', color: 'var(--text-tertiary)', marginBottom: '1rem' }}>
        Marks this cycle as fully paid regardless of the package rate. The amount is appended to the ledger and the action is audit-logged with your reason.
      </p>
      <Row>
        <FormField label="Amount received">
          <input type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </FormField>
        <FormField label="Method">
          <select value={method} onChange={(e) => setMethod(e.target.value)}>
            <option value="cash">Cash</option>
            <option value="bank">Bank transfer</option>
            <option value="card">Card</option>
            <option value="other">Other</option>
          </select>
        </FormField>
      </Row>
      <FormField label="Reference">
        <input value={reference} onChange={(e) => setReference(e.target.value)} />
      </FormField>
      <FormField label="Note">
        <textarea value={note} onChange={(e) => setNote(e.target.value)} />
      </FormField>
      <FormField label="Reason (required)">
        <textarea value={reason} onChange={(e) => setReason(e.target.value)} required />
      </FormField>
      <Actions>
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button isLoading={forcePay.isPending} disabled={!reason.trim()}
          onClick={() => forcePay.mutate({
            id: cycle.id,
            amount: Number(amount || 0),
            method,
            reference: reference || undefined,
            note: note || undefined,
            reason,
          }, { onSuccess: onClose })}>
          Force-pay
        </Button>
      </Actions>
    </Modal>
  );
}

function EditCycleModal({ cycle, onClose }: { cycle: PaymentCycle | null; onClose: () => void }) {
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
    <Modal isOpen={!!cycle} onClose={onClose} title={`Edit cycle terms · Round ${cycle.round_number}`} size="sm">
      <Row>
        <FormField label="Package limit (hours)">
          <input type="number" step="0.5" value={packageLimitHours} onChange={(e) => setPackageLimitHours(e.target.value)} />
        </FormField>
        <FormField label="Package rate">
          <input type="number" step="0.01" value={packageRate} onChange={(e) => setPackageRate(e.target.value)} />
        </FormField>
      </Row>
      <FormField label="Reason (required)">
        <textarea value={reason} onChange={(e) => setReason(e.target.value)} required />
      </FormField>
      <Actions>
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button isLoading={update.isPending} disabled={!reason.trim()}
          onClick={() => update.mutate({
            id: cycle.id,
            package_limit_hours: Number(packageLimitHours),
            package_rate_amount: Number(packageRate),
            reason,
          }, { onSuccess: onClose })}>
          Save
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
