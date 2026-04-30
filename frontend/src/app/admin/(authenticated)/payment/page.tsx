'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  usePaymentCycles,
  usePaymentCycleStats,
  useActivatePayment,
  useRollbackActivation,
  useUpdatePaymentCycle,
} from '@/hooks/usePaymentCycles';
import { PaymentCycle, PaymentCycleStatus } from '@/types';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import styles from './payment.module.css';

// ────────────────────────────────────────────────────────────────────
// Helpers
// ────────────────────────────────────────────────────────────────────
function formatCurrency(amount: number | string): string {
  return `$${Number(amount || 0).toFixed(2)}`;
}
function avatarHue(name: string): number {
  return (name.charCodeAt(0) + (name.charCodeAt(1) || 0)) % 360;
}
function initialsOf(name: string): string {
  return name.split(' ').slice(0, 2).map((n) => n[0] ?? '').join('').toUpperCase();
}

const TABS: { key: 'awaiting' | 'paid' | 'all'; label: string; statuses: PaymentCycleStatus[] }[] = [
  { key: 'awaiting', label: 'Awaiting payment', statuses: ['awaiting_payment', 'partial', 'overdue'] },
  { key: 'paid', label: 'Paid history', statuses: ['paid'] },
  { key: 'all', label: 'All cycles', statuses: [] },
];

// ────────────────────────────────────────────────────────────────────
// Stat card
// ────────────────────────────────────────────────────────────────────
interface StatCardProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
  color: 'amber' | 'purple' | 'teal' | 'indigo';
  delay?: number;
  active?: boolean;
  onClick?: () => void;
}
function StatCard({ icon, label, value, sub, color, delay = 0, active, onClick }: StatCardProps) {
  return (
    <motion.div
      className={`${styles.statCard} ${styles[`statCard_${color}`]} ${active ? styles.statCardActive : ''}`}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
      onClick={onClick}
      whileHover={onClick ? { scale: 1.015 } : undefined}
      whileTap={onClick ? { scale: 0.99 } : undefined}
    >
      <div className={styles.statIcon}>{icon}</div>
      <div className={styles.statInfo}>
        <div className={styles.statValue}>{value}</div>
        <div className={styles.statLabel}>{label}</div>
        {sub && <div className={styles.statSub}>{sub}</div>}
      </div>
      <div className={styles.statGlow} />
    </motion.div>
  );
}

// ────────────────────────────────────────────────────────────────────
// Page
// ────────────────────────────────────────────────────────────────────
export default function PaymentPage() {
  const [tab, setTab] = useState<'awaiting' | 'paid' | 'all'>('awaiting');
  const [activateTarget, setActivateTarget] = useState<PaymentCycle | null>(null);
  const [editTarget, setEditTarget] = useState<PaymentCycle | null>(null);

  const params = tab === 'all'
    ? { per_page: 50 }
    : { per_page: 50, status: TABS.find((t) => t.key === tab)!.statuses[0] };

  const cyclesQuery = usePaymentCycles(params);
  const statsQuery = usePaymentCycleStats();
  const activateMutation = useActivatePayment();
  const rollbackMutation = useRollbackActivation();

  let cycles = cyclesQuery.data?.data ?? [];
  if (tab === 'awaiting') {
    cycles = cycles.filter((c) => ['awaiting_payment', 'partial', 'overdue'].includes(c.status));
  }

  const stats = statsQuery.data;

  return (
    <div className={styles.page}>
      <motion.div className={styles.header}
        initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
        <div className={styles.headerText}>
          <h1 className={styles.pageTitle}><span className={styles.pageTitleGradient}>Payment</span></h1>
          <p className={styles.pageSubtitle}>
            Activate payments, record partial deposits, edit cycle terms, and roll back mistakes.
          </p>
        </div>
      </motion.div>

      {/* Stats */}
      <div className={styles.statsGrid}>
        <StatCard
          color="amber"
          delay={0.05}
          icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>}
          label="Awaiting payment"
          value={statsQuery.isLoading ? '—' : formatCurrency(stats?.awaiting_due ?? 0)}
          sub={
            stats
              ? `${stats.awaiting_count} cycle${stats.awaiting_count === 1 ? '' : 's'} due`
              : 'cumulative outstanding'
          }
          active={tab === 'awaiting'}
          onClick={() => setTab('awaiting')}
        />
        <StatCard
          color="purple"
          delay={0.1}
          icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>}
          label="Partial"
          value={statsQuery.isLoading ? '—' : (stats?.partial_count ?? 0).toString()}
          sub="cycles with partial payment"
        />
        <StatCard
          color="teal"
          delay={0.15}
          icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>}
          label={`Paid · ${stats?.paid_this_month_label ?? 'this month'}`}
          value={statsQuery.isLoading ? '—' : formatCurrency(stats?.paid_this_month ?? 0)}
          sub={
            stats
              ? `Last month ${formatCurrency(stats.paid_last_month)}`
              : 'collected revenue'
          }
        />
        <StatCard
          color="indigo"
          delay={0.2}
          icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>}
          label="Active cycles"
          value={statsQuery.isLoading ? '—' : (stats?.active_count ?? 0).toString()}
          sub={`${stats?.paid_count ?? 0} paid all-time`}
        />
      </div>

      {/* Tabs */}
      <motion.div
        className={styles.tabsCard}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25, duration: 0.35 }}
      >
        {TABS.map((t) => (
          <button key={t.key} className={`${styles.tab} ${tab === t.key ? styles.active : ''}`} onClick={() => setTab(t.key)}>
            {t.label}
            {t.key === 'awaiting' && stats?.awaiting_count ? <span className={styles.tabBadge}>{stats.awaiting_count}</span> : null}
            {t.key === 'paid' && stats?.paid_count ? <span className={styles.tabBadge}>{stats.paid_count}</span> : null}
          </button>
        ))}
      </motion.div>

      {/* List */}
      <motion.div
        className={styles.cycleList}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3, duration: 0.4 }}
      >
        {cyclesQuery.isLoading ? (
          Array.from({ length: 3 }).map((_, i) => <div key={i} className={styles.skeleton} />)
        ) : cycles.length === 0 ? (
          <div className={styles.empty}>
            <div className={styles.emptyIconWrap}>
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
            </div>
            <div className={styles.emptyTitle}>No cycles in this state</div>
            <div className={styles.emptySubtitle}>Try a different tab or wait for new activity.</div>
          </div>
        ) : (
          <AnimatePresence>
            {cycles.map((cycle) => (
              <motion.div key={cycle.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
                <CycleCard
                  cycle={cycle}
                  onActivate={() => setActivateTarget(cycle)}
                  onEdit={() => setEditTarget(cycle)}
                  onRollback={() => {
                    const reason = window.prompt('Reason for rollback?');
                    if (reason) rollbackMutation.mutate({ id: cycle.id, reason });
                  }}
                />
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </motion.div>

      {/* Modals */}
      <ActivateModal
        cycle={activateTarget}
        onClose={() => setActivateTarget(null)}
        onSubmit={(payload) => {
          activateMutation.mutate(
            { id: activateTarget!.id, ...payload },
            { onSuccess: () => setActivateTarget(null) },
          );
        }}
        isLoading={activateMutation.isPending}
      />
      <EditCycleModal cycle={editTarget} onClose={() => setEditTarget(null)} />
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────
// Cycle card
// ────────────────────────────────────────────────────────────────────
function CycleCard({
  cycle,
  onActivate,
  onRollback,
  onEdit,
}: {
  cycle: PaymentCycle;
  onActivate: () => void;
  onRollback: () => void;
  onEdit: () => void;
}) {
  const consumedPct = Math.min(100, (cycle.total_minutes_consumed / Math.max(1, cycle.package_limit_minutes)) * 100);
  const due = Math.max(0, Number(cycle.package_rate_amount) - Number(cycle.amount_paid));
  const studentName = cycle.student?.name ?? `Student #${cycle.student_id}`;
  const studentColor = (cycle.student as any)?.color;
  const statusKey = cycle.status;

  // Map status to a CSS class qualifier on the card border.
  const cardStatusClass = {
    active: styles.statusActive,
    awaiting_payment: styles.statusAwaiting,
    partial: styles.statusPartial,
    overdue: styles.statusOverdue,
    paid: styles.statusPaid,
    cancelled: styles.statusCancelled,
  }[statusKey] ?? '';

  return (
    <div className={`${styles.cycleCard} ${cardStatusClass}`}>
      {/* Header */}
      <div className={styles.cycleHeader}>
        <div className={styles.studentBlock}>
          <div
            className={styles.avatar}
            style={{
              background: studentColor
                ? `linear-gradient(135deg, ${studentColor}, ${studentColor}cc)`
                : `linear-gradient(135deg, hsl(${avatarHue(studentName)},60%,45%), hsl(${(avatarHue(studentName)+30)%360},60%,35%))`,
            }}
          >
            {initialsOf(studentName)}
          </div>
          <div>
            <h3 className={styles.cycleStudent}>{studentName}</h3>
            <div className={styles.cycleMeta}>
              <span><strong>Round {cycle.round_number}</strong></span>
              <span className={styles.metaDot} />
              <span>
                {cycle.opened_at ? `Opened ${new Date(cycle.opened_at).toLocaleDateString()}` : 'unopened'}
              </span>
              {cycle.completed_at && (
                <>
                  <span className={styles.metaDot} />
                  <span>Completed {new Date(cycle.completed_at).toLocaleDateString()}</span>
                </>
              )}
              {cycle.paid_at && (
                <>
                  <span className={styles.metaDot} />
                  <span>Paid {new Date(cycle.paid_at).toLocaleDateString()}</span>
                </>
              )}
            </div>
          </div>
        </div>
        <span className={`${styles.statusPill} ${styles[statusKey]}`}>
          <span className={styles.pillDot} />
          {statusKey.replace('_', ' ')}
        </span>
      </div>

      {/* Progress */}
      <div>
        <div className={styles.progressLabelRow}>
          <span><strong>{Number(cycle.total_hours_consumed).toFixed(2)}h</strong> of {Number(cycle.package_limit_hours).toFixed(0)}h consumed</span>
          <span>{consumedPct.toFixed(0)}%</span>
        </div>
        <div className={styles.progressBar}>
          <div
            className={`${styles.progressFill} ${consumedPct >= 100 ? styles.full : ''} ${cycle.status === 'paid' ? styles.paid : ''}`}
            style={{ width: `${consumedPct}%` }}
          />
        </div>
      </div>

      {/* Amounts */}
      <div className={styles.amountsGrid}>
        <div className={styles.amountCell}>
          <div className={styles.amountLabel}>Package rate</div>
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
          <div className={styles.amountLabel}>Total income</div>
          <div className={styles.amountValue}>{formatCurrency(cycle.total_income)}</div>
        </div>
      </div>

      {/* Actions */}
      <div className={styles.actions}>
        {(cycle.status === 'awaiting_payment' || cycle.status === 'partial' || cycle.status === 'overdue') && (
          <Button onClick={onActivate}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ marginInlineEnd: 6 }}><polyline points="20 6 9 17 4 12"/></svg>
            Record payment
          </Button>
        )}
        {cycle.status === 'paid' && (
          <Button variant="outline" onClick={onRollback}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ marginInlineEnd: 6 }}><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>
            Rollback activation
          </Button>
        )}
        <Button variant="ghost" onClick={onEdit}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ marginInlineEnd: 6 }}><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          Edit terms
        </Button>
      </div>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────
// Activate modal
// ────────────────────────────────────────────────────────────────────
function ActivateModal({
  cycle,
  onClose,
  onSubmit,
  isLoading,
}: {
  cycle: PaymentCycle | null;
  onClose: () => void;
  onSubmit: (payload: { amount?: number; method?: string; reference?: string; note?: string }) => void;
  isLoading: boolean;
}) {
  const [amount, setAmount] = useState<string>('');
  const [method, setMethod] = useState('cash');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');

  React.useEffect(() => {
    if (cycle) {
      const due = Math.max(0, Number(cycle.package_rate_amount) - Number(cycle.amount_paid));
      setAmount(due.toFixed(2));
      setMethod('cash');
      setReference('');
      setNote('');
    }
  }, [cycle]);

  if (!cycle) return null;

  return (
    <Modal isOpen={!!cycle} onClose={onClose} title={`Record payment · Round ${cycle.round_number}`} size="md">
      <div className={styles.formField}>
        <label>Amount</label>
        <input type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <span className={styles.formHint}>
          Threshold for full payment: {formatCurrency(cycle.package_rate_amount)}
          {' · '}already paid: {formatCurrency(cycle.amount_paid)}
        </span>
      </div>
      <div className={styles.formRow}>
        <div className={styles.formField}>
          <label>Method</label>
          <select value={method} onChange={(e) => setMethod(e.target.value)}>
            <option value="cash">Cash</option>
            <option value="bank">Bank transfer</option>
            <option value="card">Card</option>
            <option value="other">Other</option>
          </select>
        </div>
        <div className={styles.formField}>
          <label>Reference</label>
          <input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Transaction ID, receipt #..." />
        </div>
      </div>
      <div className={styles.formField}>
        <label>Note</label>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <div className={styles.formActions}>
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button isLoading={isLoading} onClick={() => onSubmit({
          amount: amount ? Number(amount) : undefined,
          method,
          reference: reference || undefined,
          note: note || undefined,
        })}>Record payment</Button>
      </div>
    </Modal>
  );
}

// ────────────────────────────────────────────────────────────────────
// Edit cycle modal
// ────────────────────────────────────────────────────────────────────
function EditCycleModal({ cycle, onClose }: { cycle: PaymentCycle | null; onClose: () => void }) {
  const update = useUpdatePaymentCycle();
  const [packageLimitHours, setPackageLimitHours] = useState<string>('');
  const [packageRate, setPackageRate] = useState<string>('');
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
      <div className={styles.formRow}>
        <div className={styles.formField}>
          <label>Package limit (hours)</label>
          <input type="number" step="0.5" value={packageLimitHours} onChange={(e) => setPackageLimitHours(e.target.value)} />
        </div>
        <div className={styles.formField}>
          <label>Package rate</label>
          <input type="number" step="0.01" value={packageRate} onChange={(e) => setPackageRate(e.target.value)} />
        </div>
      </div>
      <div className={styles.formField}>
        <label>Reason (required)</label>
        <textarea value={reason} onChange={(e) => setReason(e.target.value)} required />
      </div>
      <div className={styles.formActions}>
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button
          isLoading={update.isPending}
          disabled={!reason.trim()}
          onClick={() => update.mutate({
            id: cycle.id,
            package_limit_hours: Number(packageLimitHours),
            package_rate_amount: Number(packageRate),
            reason,
          }, { onSuccess: onClose })}
        >Save</Button>
      </div>
    </Modal>
  );
}
