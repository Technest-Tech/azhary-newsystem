'use client';

import React, { useState, useMemo, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import {
  AreaChart, Area,
  BarChart, Bar,
  PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import { useAnalytics, FinancialStat } from '@/hooks/useAnalytics';
import styles from './page.module.css';

/* ── Icons ──────────────────────────────────────────────────────── */
const IcClock = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
  </svg>
);
const IcDollar = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <line x1="12" y1="1" x2="12" y2="23" />
    <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
  </svg>
);
const IcBook = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
    <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
  </svg>
);
const IcTrend = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
    <polyline points="16 7 22 7 22 13" />
  </svg>
);
const IcFilter = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
  </svg>
);
const IcReset = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <polyline points="1 4 1 10 7 10" />
    <path d="M3.51 15a9 9 0 1 0 .49-4" />
  </svg>
);
const IcDownload = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="7 10 12 15 17 10" />
    <line x1="12" y1="15" x2="12" y2="3" />
  </svg>
);

/* ── Constants ──────────────────────────────────────────────────── */
const CHART_COLORS = {
  primary : '#6366f1',
  success : '#10b981',
  warning : '#f59e0b',
  info    : '#3b82f6',
  pink    : '#ec4899',
  teal    : '#14b8a6',
};

const DAY_COLORS: Record<string, string> = {
  Sunday   : '#ec4899',
  Monday   : '#3b82f6',
  Tuesday  : '#fbbf24',
  Wednesday: '#14b8a6',
  Thursday : '#8b5cf6',
  Friday   : '#f97316',
  Saturday : '#6b7280',
};

const BAR_COLORS = [
  CHART_COLORS.primary,
  CHART_COLORS.success,
  CHART_COLORS.warning,
  CHART_COLORS.pink,
  CHART_COLORS.teal,
];

/* ── Animation variants ─────────────────────────────────────────── */
const fadeUp = { hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0 } };
const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.07 } } };

/* ── Helpers ────────────────────────────────────────────────────── */
function fmt(n: number) {
  return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function today() {
  return new Date().toISOString().split('T')[0];
}

function twelveMonthsAgo() {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 1);
  d.setDate(1);
  return d.toISOString().split('T')[0];
}

/* ── Custom recharts tooltips ───────────────────────────────────── */
const AreaTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className={styles.customTooltip}>
      <div className={styles.tooltipLabel}>{label}</div>
      {payload.map((p: any, i: number) => (
        <div key={i} className={styles.tooltipRow}>
          <span className={styles.tooltipDot} style={{ background: p.color }} />
          {p.name}: {p.name === 'Revenue' ? `$${p.value.toFixed(2)}` : `${p.value.toFixed(2)}h`}
        </div>
      ))}
    </div>
  );
};

const BarTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className={styles.customTooltip}>
      <div className={styles.tooltipLabel}>{label}</div>
      {payload.map((p: any, i: number) => (
        <div key={i} className={styles.tooltipRow}>
          <span className={styles.tooltipDot} style={{ background: p.fill || p.color }} />
          {p.name}: {`${p.value.toFixed(2)}h`}
        </div>
      ))}
    </div>
  );
};

/* ── Main Component ─────────────────────────────────────────────── */
export default function AnalyticsPage() {
  const { t } = useTranslation();

  const [dateFrom, setDateFrom]   = useState(twelveMonthsAgo());
  const [dateTo,   setDateTo]     = useState(today());
  const [teacherId, setTeacherId] = useState('');

  const [applied, setApplied] = useState({
    date_from  : twelveMonthsAgo(),
    date_to    : today(),
    teacher_id : '',
  });

  const [extras, setExtras] = useState<Record<number, { expenses: number; ads: number }>>({});

  const { data, isLoading } = useAnalytics(applied);

  /* ── derived arrays ── */
  const monthlyData = useMemo(() => {
    if (!data?.hours_by_month) return [];
    return Object.entries(data.hours_by_month).map(([month, v]) => ({
      month,
      Hours  : v.hours,
      Revenue: v.revenue,
    }));
  }, [data]);

  const topTeachersData = useMemo(() => {
    if (!data?.top_teachers) return [];
    return data.top_teachers.map(t => ({ name: t.name, Hours: t.hours }));
  }, [data]);

  const pieData = useMemo(() => {
    if (!data?.courses_by_day) return [];
    return data.courses_by_day.map(d => ({ name: d.day, value: d.count, hours: d.hours }));
  }, [data]);

  /* ── live financial rows ── */
  const financials = useMemo(() => {
    if (!data?.financial_stats) return [];
    return data.financial_stats.map((s: FinancialStat) => {
      const ex = extras[s.teacher_id] ?? { expenses: 0, ads: 0 };
      return {
        ...s,
        expenses : ex.expenses,
        ads      : ex.ads,
        netProfit: s.income - s.teacher_rate_cost - ex.expenses - ex.ads,
      };
    });
  }, [data, extras]);

  const totals = useMemo(() => financials.reduce(
    (acc, r) => ({
      income   : acc.income    + r.income,
      hours    : acc.hours     + r.hours,
      expenses : acc.expenses  + r.expenses,
      ads      : acc.ads       + r.ads,
      rate     : acc.rate      + r.teacher_rate_cost,
      net      : acc.net       + r.netProfit,
    }),
    { income: 0, hours: 0, expenses: 0, ads: 0, rate: 0, net: 0 },
  ), [financials]);

  /* ── handlers ── */
  const applyFilters = useCallback(() => {
    setApplied({ date_from: dateFrom, date_to: dateTo, teacher_id: teacherId });
  }, [dateFrom, dateTo, teacherId]);

  const resetFilters = useCallback(() => {
    const df = twelveMonthsAgo();
    const dt = today();
    setDateFrom(df); setDateTo(dt); setTeacherId('');
    setApplied({ date_from: df, date_to: dt, teacher_id: '' });
  }, []);

  const setExtra = useCallback((id: number, field: 'expenses' | 'ads', val: string) => {
    setExtras(prev => ({
      ...prev,
      [id]: { ...(prev[id] ?? { expenses: 0, ads: 0 }), [field]: parseFloat(val) || 0 },
    }));
  }, []);

  const exportCSV = useCallback(() => {
    const rows = [
      ['Teacher', 'Revenue', 'Hours', 'Courses', 'Expenses', 'Advertisements', 'Teacher Rate', 'Net Profit'],
      ...financials.map(r => [
        r.name,
        r.income.toFixed(2),
        r.hours.toFixed(2),
        String(r.courses),
        r.expenses.toFixed(2),
        r.ads.toFixed(2),
        r.teacher_rate_cost.toFixed(2),
        r.netProfit.toFixed(2),
      ]),
      ['TOTAL', totals.income.toFixed(2), totals.hours.toFixed(2), '',
        totals.expenses.toFixed(2), totals.ads.toFixed(2), totals.rate.toFixed(2), totals.net.toFixed(2)],
    ];
    const csv  = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url;
    a.download = `analytics-${applied.date_from}-to-${applied.date_to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }, [financials, totals, applied]);

  const summary = data?.summary;

  /* ── render ── */
  return (
    <div className={styles.page}>

      {/* Header */}
      <motion.div className={styles.header} initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <div className={styles.headerText}>
          <h1 className={styles.pageTitle}>{t('analytics.page_title')}</h1>
          <p className={styles.pageSubtitle}>{t('analytics.page_subtitle')}</p>
        </div>
      </motion.div>

      {/* Filters */}
      <motion.div
        className={styles.filtersCard}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
      >
        <div className={styles.filtersRow}>
          <div className={styles.filterGroup}>
            <label className={styles.filterLabel}>{t('teachers.title')}</label>
            <select
              className={styles.filterSelect}
              value={teacherId}
              onChange={e => setTeacherId(e.target.value)}
            >
              <option value="">{t('analytics.all_teachers')}</option>
              {data?.teachers?.map(t => (
                <option key={t.id} value={String(t.id)}>{t.name}</option>
              ))}
            </select>
          </div>

          <div className={styles.filterGroup}>
            <label className={styles.filterLabel}>{t('analytics.date_from')}</label>
            <input
              type="date"
              className={styles.filterInput}
              value={dateFrom}
              onChange={e => setDateFrom(e.target.value)}
            />
          </div>

          <div className={styles.filterGroup}>
            <label className={styles.filterLabel}>{t('analytics.date_to')}</label>
            <input
              type="date"
              className={styles.filterInput}
              value={dateTo}
              onChange={e => setDateTo(e.target.value)}
            />
          </div>

          <button className={styles.applyBtn} onClick={applyFilters}>
            <IcFilter /> {t('analytics.apply_filters')}
          </button>
          <button className={styles.resetBtn} onClick={resetFilters}>
            <IcReset /> {t('analytics.reset')}
          </button>
        </div>
      </motion.div>

      {isLoading ? (
        <div className={styles.loading}>
          <div className={styles.spinner} />
          <span>{t('analytics.loading')}</span>
        </div>
      ) : (
        <>
          {/* Summary stat cards */}
          <motion.div className={styles.statsGrid} variants={stagger} initial="hidden" animate="show">
            {([
              { label: t('analytics.total_hours'),   value: summary ? `${summary.total_hours.toFixed(1)}h`           : '—', icon: <IcClock  />, color: 'primary' },
              { label: t('analytics.total_revenue'),  value: summary ? `$${fmt(summary.total_revenue)}`               : '—', icon: <IcDollar />, color: 'success' },
              { label: t('analytics.total_courses'),  value: summary ? summary.total_courses                           : '—', icon: <IcBook   />, color: 'warning' },
              { label: t('analytics.avg_hours'),      value: summary ? `${summary.avg_hours_per_course.toFixed(1)}h`  : '—', icon: <IcTrend  />, color: 'info'    },
            ] as const).map((s, i) => (
              <motion.div key={i} className={styles.statCard} variants={fadeUp}>
                <div
                  className={styles.statGlow}
                  style={{ background: { primary: '#6366f1', success: '#10b981', warning: '#f59e0b', info: '#3b82f6' }[s.color] }}
                />
                <div className={styles.statTop}>
                  <div className={`${styles.statIcon} ${styles[`statIcon_${s.color}`]}`}>{s.icon}</div>
                  <span className={styles.statLabel}>{s.label}</span>
                </div>
                <div className={styles.statValue}>{s.value}</div>
              </motion.div>
            ))}
          </motion.div>

          {/* Area Chart + Bar Chart row */}
          <motion.div className={styles.chartsRow} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>

            <div className={styles.chartCard}>
              <div className={styles.cardHeader}>
                <h2 className={styles.cardTitle}>{t('analytics.hours_revenue_title')}</h2>
                <span className={styles.cardBadge}>{t('analytics.period_overview')}</span>
              </div>
              <div className={styles.chartWrap}>
                {monthlyData.length === 0
                  ? <div className={styles.loading} style={{ minHeight: 200 }}>{t('analytics.no_data_period')}</div>
                  : (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={monthlyData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                        <defs>
                          <linearGradient id="gHours" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%"  stopColor={CHART_COLORS.primary} stopOpacity={0.35} />
                            <stop offset="95%" stopColor={CHART_COLORS.primary} stopOpacity={0} />
                          </linearGradient>
                          <linearGradient id="gRevenue" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%"  stopColor={CHART_COLORS.success} stopOpacity={0.35} />
                            <stop offset="95%" stopColor={CHART_COLORS.success} stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.08)" vertical={false} />
                        <XAxis dataKey="month" tick={{ fill: '#64748b', fontSize: 11 }} tickLine={false} axisLine={false} />
                        <YAxis yAxisId="left"  tick={{ fill: '#64748b', fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={v => `${v}h`} />
                        <YAxis yAxisId="right" orientation="right" tick={{ fill: '#64748b', fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={v => `$${v}`} />
                        <Tooltip content={<AreaTooltip />} />
                        <Legend wrapperStyle={{ fontSize: 12, color: '#94a3b8', paddingTop: 8 }} />
                        <Area yAxisId="left"  type="monotone" dataKey="Hours"   stroke={CHART_COLORS.primary} fill="url(#gHours)"   strokeWidth={2.5} dot={false} activeDot={{ r: 5 }} />
                        <Area yAxisId="right" type="monotone" dataKey="Revenue" stroke={CHART_COLORS.success} fill="url(#gRevenue)" strokeWidth={2.5} dot={false} activeDot={{ r: 5 }} />
                      </AreaChart>
                    </ResponsiveContainer>
                  )}
              </div>
            </div>

            <div className={styles.chartCard}>
              <div className={styles.cardHeader}>
                <h2 className={styles.cardTitle}>{t('analytics.top_teachers_title')}</h2>
                <span className={styles.cardBadge}>{t('analytics.top_5')}</span>
              </div>
              <div className={styles.chartWrap}>
                {topTeachersData.length === 0
                  ? <div className={styles.loading} style={{ minHeight: 200 }}>{t('analytics.no_data')}</div>
                  : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={topTeachersData} layout="vertical" margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.08)" horizontal={false} />
                        <XAxis type="number" tick={{ fill: '#64748b', fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={v => `${v}h`} />
                        <YAxis type="category" dataKey="name" tick={{ fill: '#94a3b8', fontSize: 12 }} tickLine={false} axisLine={false} width={90} />
                        <Tooltip content={<BarTooltip />} cursor={{ fill: 'rgba(99,102,241,0.06)' }} />
                        <Bar dataKey="Hours" radius={[0, 6, 6, 0]} maxBarSize={22}>
                          {topTeachersData.map((_, i) => (
                            <Cell key={i} fill={BAR_COLORS[i % BAR_COLORS.length]} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  )}
              </div>
            </div>
          </motion.div>

          {/* Donut Chart — Best Days */}
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.22 }}>
            <div className={styles.chartCard}>
              <div className={styles.cardHeader}>
                <h2 className={styles.cardTitle}>{t('analytics.best_days_title')}</h2>
                <span className={styles.cardBadge}>{t('analytics.by_weekday')}</span>
              </div>
              <div className={styles.daysRow}>
                <div className={styles.donutWrap}>
                  {pieData.length === 0
                    ? <div className={styles.loading} style={{ minHeight: 200 }}>{t('analytics.no_data')}</div>
                    : (
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={pieData}
                            cx="50%"
                            cy="50%"
                            innerRadius={60}
                            outerRadius={110}
                            paddingAngle={3}
                            dataKey="value"
                          >
                            {pieData.map((entry, i) => (
                              <Cell key={i} fill={DAY_COLORS[entry.name] ?? '#6b7280'} />
                            ))}
                          </Pie>
                          <Tooltip
                            content={({ active, payload }: any) => {
                              if (!active || !payload?.length) return null;
                              const d = payload[0].payload;
                              return (
                                <div className={styles.customTooltip}>
                                  <div className={styles.tooltipLabel}>{d.name}</div>
                                  <div className={styles.tooltipRow}>
                                    <span className={styles.tooltipDot} style={{ background: DAY_COLORS[d.name] }} />
                                    {t('analytics.courses_label')}{d.value} &nbsp;·&nbsp; {d.hours}h
                                  </div>
                                </div>
                              );
                            }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    )}
                </div>

                <div className={styles.legendGrid}>
                  {pieData.map((d, i) => (
                    <div key={i} className={styles.legendItem}>
                      <span className={styles.legendDot} style={{ background: DAY_COLORS[d.name] ?? '#6b7280' }} />
                      <span>{d.name}</span>
                      <span className={styles.legendCount}>{d.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>

          {/* Financial Statistics Table */}
          <motion.div className={styles.tableCard} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
            <div className={styles.tableHeader}>
              <div>
                <h2 className={styles.tableTitle}>{t('analytics.financial_title')}</h2>
                <p className={styles.tableSubtitle}>{t('analytics.financial_subtitle')}</p>
              </div>
              <button className={styles.exportBtn} onClick={exportCSV}>
                <IcDownload /> {t('analytics.export_csv')}
              </button>
            </div>

            <div className={styles.tableScroll}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>{t('teachers.name')}</th>
                    <th>{t('analytics.revenue_col')}</th>
                    <th>{t('analytics.hours_col')}</th>
                    <th>{t('analytics.courses_col')}</th>
                    <th>{t('analytics.expenses_col')}</th>
                    <th>{t('analytics.ads_col')}</th>
                    <th>{t('analytics.teacher_rate_col')}</th>
                    <th>{t('analytics.net_profit_col')}</th>
                  </tr>
                </thead>
                <tbody>
                  {financials.length === 0 ? (
                    <tr className={styles.emptyRow}>
                      <td colSpan={8}>{t('analytics.no_financial_data')}</td>
                    </tr>
                  ) : financials.map(row => (
                    <tr key={row.teacher_id}>
                      <td>
                        <div className={styles.teacherName}>
                          <div className={styles.teacherAvatar}>{row.name.charAt(0).toUpperCase()}</div>
                          {row.name}
                        </div>
                      </td>
                      <td>${fmt(row.income)}</td>
                      <td>{fmt(row.hours)}h</td>
                      <td>{row.courses}</td>
                      <td>
                        <input
                          type="number"
                          className={styles.numberInput}
                          min={0}
                          step={0.01}
                          placeholder="0.00"
                          value={extras[row.teacher_id]?.expenses ?? ''}
                          onChange={e => setExtra(row.teacher_id, 'expenses', e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          className={styles.numberInput}
                          min={0}
                          step={0.01}
                          placeholder="0.00"
                          value={extras[row.teacher_id]?.ads ?? ''}
                          onChange={e => setExtra(row.teacher_id, 'ads', e.target.value)}
                        />
                      </td>
                      <td>${fmt(row.teacher_rate_cost)}</td>
                      <td
                        className={row.netProfit >= 0 ? styles.cellGreen : styles.cellRed}
                        style={{ fontWeight: 700 }}
                      >
                        ${fmt(row.netProfit)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                {financials.length > 0 && (
                  <tfoot>
                    <tr>
                      <td>{t('analytics.total_net')}</td>
                      <td>${fmt(totals.income)}</td>
                      <td>{fmt(totals.hours)}h</td>
                      <td></td>
                      <td>${fmt(totals.expenses)}</td>
                      <td>${fmt(totals.ads)}</td>
                      <td>${fmt(totals.rate)}</td>
                      <td className={totals.net >= 0 ? styles.totalNetPositive : styles.totalNetNegative}>
                        ${fmt(totals.net)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </motion.div>
        </>
      )}
    </div>
  );
}
