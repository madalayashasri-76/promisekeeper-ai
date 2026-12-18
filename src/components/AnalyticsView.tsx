import React, { useMemo, useState } from 'react';
import { DAILY_METRICS } from '../data/syntheticData';
import { Commitment, OrderRecord } from '../types/promisekeeper';
import { formatUsd } from './StatusHelpers';

interface AnalyticsViewProps {
  commitments: Commitment[];
  orders: OrderRecord[];
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  commitments,
  orders,
}) => {
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);

  const maxTotal = Math.max(
    ...DAILY_METRICS.map((d) => d.verified + d.atRisk + d.breached)
  );
  const activeDay =
    DAILY_METRICS.find((d) => d.day === hoveredDay) ||
    DAILY_METRICS[DAILY_METRICS.length - 1];

  const deptStats = useMemo(() => {
    const map = new Map<
      string,
      { dept: string; total: number; verified: number; exposure: number }
    >();
    for (const c of commitments) {
      const curr = map.get(c.department) || {
        dept: c.department,
        total: 0,
        verified: 0,
        exposure: 0,
      };
      curr.total += 1;
      if (c.status === 'verified') curr.verified += 1;
      curr.exposure += c.amountUsd;
      map.set(c.department, curr);
    }
    return Array.from(map.values());
  }, [commitments]);

  const gatewayParityPct = useMemo(() => {
    if (orders.length === 0) return 100;
    const verifiedCount = orders.filter((o) => o.gatewayVerified).length;
    return Math.round((verifiedCount / orders.length) * 100);
  }, [orders]);

  return (
    <div className="flex flex-col gap-6">
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-surface-card border border-border-subtle rounded-lg p-5">
          <span className="font-label text-[12px] text-on-surface-muted block">
            7-Day Promises Verified
          </span>
          <span className="font-headline text-[28px] font-bold text-primary tabular-nums">
            1,293
          </span>
          <span className="font-body text-[12px] text-on-surface-dim block mt-1">
            Synthetic demo telemetry baseline
          </span>
        </div>
        <div className="bg-surface-card border border-border-subtle rounded-lg p-5">
          <span className="font-label text-[12px] text-on-surface-muted block">
            Gateway Settlement Parity
          </span>
          <span className="font-headline text-[28px] font-bold text-on-surface tabular-nums">
            {gatewayParityPct}%
          </span>
          <span className="font-body text-[12px] text-on-surface-dim block mt-1">
            Live across {orders.length} active orders
          </span>
        </div>
        <div className="bg-surface-card border border-border-subtle rounded-lg p-5">
          <span className="font-label text-[12px] text-on-surface-muted block">
            48h Repeat Wait Intercepts
          </span>
          <span className="font-headline text-[28px] font-bold text-soft-green tabular-nums">
            14 blocked
          </span>
          <span className="font-body text-[12px] text-on-surface-dim block mt-1">
            Protected by Rule #RL-108
          </span>
        </div>
      </section>

      {/* 7-Day Telemetry Chart */}
      <section className="bg-surface-card border border-border-subtle rounded-lg p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-headline text-[16px] font-semibold text-on-surface">
              7-Day Commitment Verification &amp; Hold Telemetry
            </h2>
            <p className="font-body text-[12px] text-on-surface-muted">
              Hover any day column to inspect verified resolutions vs. holds
              intercepted.
            </p>
          </div>
          <div className="flex items-center gap-4 text-[12px] font-mono tabular-nums">
            <span className="text-primary">
              {activeDay.day}: {activeDay.verified} Verified
            </span>
            <span className="text-warning">{activeDay.atRisk} At Risk</span>
            <span className="text-danger">{activeDay.breached} Breached</span>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-3 pt-2 items-end h-48 bg-surface-secondary border border-border-subtle rounded-lg p-4">
          {DAILY_METRICS.map((m) => {
            const total = m.verified + m.atRisk + m.breached;
            const totalPct = Math.round((total / maxTotal) * 100);
            const verifiedPct = Math.round((m.verified / total) * 100);
            const riskPct = Math.round((m.atRisk / total) * 100);
            const breachPct = Math.max(0, 100 - verifiedPct - riskPct);
            const isActive = activeDay.day === m.day;

            return (
              <button
                key={m.day}
                type="button"
                onMouseEnter={() => setHoveredDay(m.day)}
                onFocus={() => setHoveredDay(m.day)}
                className="flex flex-col items-center justify-end h-full gap-2 group cursor-pointer focus:outline-none"
              >
                <div
                  style={{ height: `${Math.max(18, totalPct)}%` }}
                  className={`w-full max-w-[44px] rounded-sm overflow-hidden flex flex-col justify-end border transition-colors ${
                    isActive ? 'border-primary' : 'border-border-subtle'
                  }`}
                >
                  {breachPct > 0 && (
                    <div
                      style={{ height: `${breachPct}%` }}
                      className="w-full bg-danger/85"
                    />
                  )}
                  {riskPct > 0 && (
                    <div
                      style={{ height: `${riskPct}%` }}
                      className="w-full bg-warning/85"
                    />
                  )}
                  <div
                    style={{ height: `${verifiedPct}%` }}
                    className="w-full bg-primary/80 group-hover:bg-primary transition-colors"
                  />
                </div>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    isActive
                      ? 'text-on-surface font-semibold'
                      : 'text-on-surface-dim'
                  }`}
                >
                  {m.day}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Department Breakdown */}
      <section className="bg-surface-card border border-border-subtle rounded-lg p-5 flex flex-col gap-4">
        <h3 className="font-headline text-[16px] font-semibold text-on-surface">
          Department SLA Ownership &amp; Financial Exposure
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {deptStats.map((d) => {
            const pct =
              d.total > 0 ? Math.round((d.verified / d.total) * 100) : 0;
            return (
              <div
                key={d.dept}
                className="p-4 rounded bg-surface-secondary border border-border-subtle flex flex-col gap-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-label text-[13px] font-semibold text-on-surface">
                    {d.dept}
                  </span>
                  <span className="font-mono text-[12px] text-primary tabular-nums">
                    {pct}% verified
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-surface-base overflow-hidden">
                  <div
                    style={{ width: `${pct}%` }}
                    className="h-full bg-primary transition-all"
                  />
                </div>
                <div className="flex items-center justify-between text-[12px] font-mono text-on-surface-muted tabular-nums">
                  <span>
                    {d.verified}/{d.total} promises
                  </span>
                  <span>{formatUsd(d.exposure)}</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Anonymized Aggregate Root-Cause Breakdown (Zero Customer PII) */}
      <section className="bg-surface-card border border-border-subtle rounded-lg p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-headline text-[16px] font-semibold text-on-surface">
              Anonymized Aggregate Root-Cause Breakdown
            </h3>
            <p className="font-body text-[12px] text-on-surface-muted">
              Aggregated systemic SLA friction drivers across operational cohorts (no customer PII).
            </p>
          </div>
          <span className="font-mono text-[11px] text-soft-green">
            Privacy-Safe Telemetry
          </span>
        </div>

        <div className="flex flex-col gap-3">
          {[
            {
              cause: 'Finance Gateway Settlement Pending (UPI / NetBanking)',
              sharePct: 54,
              count: 14,
              barClass: 'bg-warning',
            },
            {
              cause: 'Logistics Express Carrier Origin Scan Delay',
              sharePct: 29,
              count: 9,
              barClass: 'bg-secondary',
            },
            {
              cause: 'Unverified 48h Wait Quotes Before Ledger Check (Rule #RL-108)',
              sharePct: 17,
              count: 7,
              barClass: 'bg-danger',
            },
          ].map((item) => (
            <div
              key={item.cause}
              className="p-3.5 rounded bg-surface-secondary border border-border-subtle flex flex-col gap-2"
            >
              <div className="flex items-center justify-between gap-2 text-[12px]">
                <span className="font-label font-semibold text-on-surface">
                  {item.cause}
                </span>
                <span className="font-mono text-on-surface-muted tabular-nums shrink-0">
                  {item.count} events · {item.sharePct}%
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-surface-base overflow-hidden">
                <div
                  style={{ width: `${item.sharePct}%` }}
                  className={`h-full ${item.barClass}`}
                />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
