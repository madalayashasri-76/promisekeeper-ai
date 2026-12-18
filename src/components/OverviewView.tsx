import React, { useMemo, useState } from 'react';
import {
  DAILY_METRICS,
  INITIAL_COMMITMENTS,
  INITIAL_CUSTOMERS,
} from '../data/syntheticData';
import {
  Commitment,
  CommitmentStatus,
  Customer,
  OrderRecord,
  ReflectRule,
  SupportThread,
} from '../types/promisekeeper';
import {
  GatewayStatusBadge,
  StatusLabel,
  TYPE_LABELS,
  formatUsd,
} from './StatusHelpers';

interface OverviewViewProps {
  customers: Customer[];
  commitments: Commitment[];
  orders: OrderRecord[];
  threads: SupportThread[];
  reflectRules: ReflectRule[];
  selectedId: string;
  onSelectCommitment: (id: string) => void;
  onVerifyCommitment: (id: string) => void;
  onEscalateCommitment: (id: string) => void;
  onAddNote: (id: string, note: string) => void;
  searchQuery: string;
  onOpenMemoryGraph: () => void;
  onOpenCommitments: (statusFilter?: 'all' | CommitmentStatus) => void;
  onOpenCustomer: (customerId: string) => void;
  onOpenOrder: (orderId: string) => void;
  onOpenSupportForCustomer: (customerId: string) => void;
}

type QueueFilter = 'all' | 'action' | 'verified';

const TiltCard3D: React.FC<{
  children: React.ReactNode;
  onClick?: () => void;
  ariaLabel?: string;
}> = ({ children, onClick, ariaLabel }) => {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, lift: 0 });

  const handleMove = (e: React.PointerEvent<HTMLElement>) => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -ny * 5, ry: nx * 5, lift: -3 });
  };

  const style = {
    transform: `perspective(900px) translate3d(0, ${tilt.lift}px, 0) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
  };
  const baseClass =
    'bg-surface-card border border-border-subtle hover:border-border-strong rounded-lg p-5 flex flex-col justify-between gap-2.5 transition-transform duration-150 ease-out will-change-transform motion-reduce:transition-none motion-reduce:transform-none';

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={ariaLabel}
        onPointerMove={handleMove}
        onPointerLeave={() => setTilt({ rx: 0, ry: 0, lift: 0 })}
        style={style}
        className={`${baseClass} w-full text-left cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-warning/60`}
      >
        {children}
      </button>
    );
  }

  return (
    <div
      onPointerMove={handleMove}
      onPointerLeave={() => setTilt({ rx: 0, ry: 0, lift: 0 })}
      style={style}
      className={baseClass}
    >
      {children}
    </div>
  );
};

interface SparklineProps {
  values: number[];
  stroke: string;
  gradientId: string;
  ariaLabel: string;
}

const MiniSparkline: React.FC<SparklineProps> = ({
  values,
  stroke,
  gradientId,
  ariaLabel,
}) => {
  const width = 112;
  const height = 34;
  const padX = 3;
  const padY = 4;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(1, max - min);

  const coords = values.map((v, idx) => {
    const x =
      padX + (idx / Math.max(1, values.length - 1)) * (width - padX * 2);
    const y =
      height - padY - ((v - min) / span) * (height - padY * 2);
    return { x, y };
  });

  const linePath = coords
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${height} L ${coords[0].x.toFixed(1)} ${height} Z`;
  const last = coords[coords.length - 1];

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-28 h-9 shrink-0 overflow-visible"
      role="img"
      aria-label={ariaLabel}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.32" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradientId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={stroke}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={last.x} cy={last.y} r="3" fill={stroke} />
    </svg>
  );
};

const RadialGaugeRing: React.FC<{ value: number }> = ({ value }) => {
  const clamped = Math.max(0, Math.min(100, value));
  const size = 68;
  const strokeWidth = 6;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);

  return (
    <div
      className="relative w-[68px] h-[68px] shrink-0 flex items-center justify-center"
      role="img"
      aria-label={`Resolution rate ${clamped}%`}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#1A3324"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#00E676"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-[stroke-dashoffset] duration-700 ease-out motion-reduce:transition-none"
        />
      </svg>
      <span className="absolute font-headline text-[16px] font-bold text-primary tabular-nums">
        {clamped}%
      </span>
    </div>
  );
};

export const OverviewView: React.FC<OverviewViewProps> = ({
  customers,
  commitments,
  orders,
  threads,
  reflectRules,
  selectedId,
  onSelectCommitment,
  onVerifyCommitment,
  onEscalateCommitment,
  onAddNote,
  searchQuery,
  onOpenMemoryGraph,
  onOpenCommitments,
  onOpenCustomer,
  onOpenOrder,
  onOpenSupportForCustomer,
}) => {
  const [filter, setFilter] = useState<QueueFilter>('all');
  const [noteDraft, setNoteDraft] = useState('');
  const [hoveredDayIndex, setHoveredDayIndex] = useState<number | null>(null);
  const [activeChannel, setActiveChannel] = useState<
    'Live Chat' | 'Email' | 'WhatsApp' | null
  >(null);

  const stats = useMemo(() => {
    // Anchor KPI deltas to initial seeded counts so baseline is strictly 1,248 / 86 / 24 (9 due today) / 7 / 312 / 92%
    const initialPendingCount = INITIAL_COMMITMENTS.filter(
      (c) => c.status === 'pending_verification' || c.status === 'at_risk'
    ).length;
    const initialOverdueCount = INITIAL_COMMITMENTS.filter(
      (c) => c.status === 'breached'
    ).length;
    const initialVerifiedCount = INITIAL_COMMITMENTS.filter(
      (c) => c.status === 'verified'
    ).length;

    const pendingDelta =
      commitments.filter(
        (c) => c.status === 'pending_verification' || c.status === 'at_risk'
      ).length - initialPendingCount;
    const overdueDelta =
      commitments.filter((c) => c.status === 'breached').length -
      initialOverdueCount;
    const verifiedDelta =
      commitments.filter((c) => c.status === 'verified').length -
      initialVerifiedCount;
    const customerDelta = customers.length - INITIAL_CUSTOMERS.length;
    const ticketDelta = commitments.length - INITIAL_COMMITMENTS.length;

    const totalCustomers = Math.max(0, 1248 + customerDelta);
    const activeTickets = Math.max(0, 86 + ticketDelta);
    const pendingCommitments = Math.max(0, 24 + pendingDelta);
    const dueTodayCount = Math.max(0, 9 + pendingDelta);
    const overduePromises = Math.max(0, 7 + overdueDelta);
    const successfulResolutions = Math.max(0, 312 + verifiedDelta);
    const totalOutcomePool =
      successfulResolutions + pendingCommitments + overduePromises;
    const denom = Math.max(
      1,
      successfulResolutions + 27 + pendingDelta + overdueDelta
    );
    const resolutionRate =
      totalOutcomePool > 0
        ? Math.min(100, Math.round((successfulResolutions / denom) * 100))
        : 92;

    const unverifiedOrders = orders.filter((o) => !o.gatewayVerified).length;

    return {
      totalCustomers,
      activeTickets,
      pendingCommitments,
      dueTodayCount,
      overduePromises,
      successfulResolutions,
      resolutionRate,
      unverifiedOrders,
    };
  }, [customers.length, commitments, orders]);

  const channelBreakdown = useMemo(() => {
    const defs: Array<{
      channel: 'Live Chat' | 'Email' | 'WhatsApp';
      color: string;
    }> = [
      { channel: 'Live Chat', color: '#00E676' },
      { channel: 'Email', color: '#20C878' },
      { channel: 'WhatsApp', color: '#8DE6B5' },
    ];
    const totalThreads = Math.max(1, threads.length);
    let allocated = 0;
    return defs.map((def, idx) => {
      const rawCnt = threads.filter((t) => t.channel === def.channel).length;
      const exactRatio = rawCnt / totalThreads;
      const pct = Math.round(exactRatio * 100);
      const count =
        idx === defs.length - 1
          ? Math.max(0, stats.activeTickets - allocated)
          : Math.round(exactRatio * stats.activeTickets);
      allocated += count;
      return {
        ...def,
        pct,
        exactRatio,
        count,
      };
    });
  }, [threads, stats.activeTickets]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return commitments.filter((c) => {
      if (filter === 'action') {
        if (
          c.status !== 'at_risk' &&
          c.status !== 'breached' &&
          c.status !== 'pending_verification'
        ) {
          return false;
        }
      } else if (filter === 'verified') {
        if (c.status !== 'verified') return false;
      }

      if (!q) return true;
      return (
        c.customerName.toLowerCase().includes(q) ||
        c.orderId.toLowerCase().includes(q) ||
        c.ticketId.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        c.promiseQuote.toLowerCase().includes(q)
      );
    });
  }, [commitments, filter, searchQuery]);

  const selected = useMemo(() => {
    return (
      commitments.find((c) => c.id === selectedId) ||
      filtered[0] ||
      commitments[0] ||
      null
    );
  }, [commitments, filtered, selectedId]);

  const linkedOrder = useMemo(() => {
    if (!selected) return null;
    return orders.find((o) => o.id === selected.orderId) || null;
  }, [orders, selected]);

  const isGatewayLocked = Boolean(
    selected &&
      linkedOrder &&
      (selected.type === 'refund' || selected.type === 'fee_waiver') &&
      !linkedOrder.gatewayVerified
  );

  const handleNoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !noteDraft.trim()) return;
    onAddNote(selected.id, noteDraft.trim());
    setNoteDraft('');
  };

  // Chart geometry for 7-Day Resolution & Gateway Verification Trend SVG
  const trendChart = useMemo(() => {
    const svgW = 560;
    const svgH = 188;
    const padL = 28;
    const padR = 16;
    const padT = 16;
    const padB = 26;
    const plotW = svgW - padL - padR;
    const plotH = svgH - padT - padB;
    const maxVal = Math.max(
      56,
      ...DAILY_METRICS.map((d) => d.verified + d.atRisk + d.breached)
    );
    const colW = plotW / DAILY_METRICS.length;

    const points = DAILY_METRICS.map((d, idx) => {
      const cx = padL + idx * colW + colW / 2;
      const total = d.verified + d.atRisk + d.breached;
      const verifiedH = (d.verified / maxVal) * plotH;
      const pendingH = (d.atRisk / maxVal) * plotH;
      const overdueH = (d.breached / maxVal) * plotH;
      const totalY = padT + plotH - (total / maxVal) * plotH;
      const verifiedY = padT + plotH - verifiedH;
      return {
        ...d,
        idx,
        cx,
        total,
        verifiedH,
        pendingH,
        overdueH,
        totalY,
        verifiedY,
        baseY: padT + plotH,
      };
    });

    const linePath = points
      .map(
        (p, i) =>
          `${i === 0 ? 'M' : 'L'} ${p.cx.toFixed(1)} ${p.verifiedY.toFixed(1)}`
      )
      .join(' ');
    const areaPath = `${linePath} L ${points[points.length - 1].cx.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${points[0].cx.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;

    return { svgW, svgH, padL, padT, plotW, plotH, colW, maxVal, points, linePath, areaPath };
  }, []);

  const activeDayPoint =
    hoveredDayIndex !== null
      ? trendChart.points[hoveredDayIndex]
      : trendChart.points[trendChart.points.length - 1];

  const slaSegmentsTotal = 8;
  const filledSlaSegments = Math.min(
    slaSegmentsTotal,
    Math.max(1, stats.overduePromises)
  );

  return (
    <div className="flex flex-col gap-6">
      {/* Synthetic Demo Notice Strip */}
      <div className="px-4 py-2.5 rounded-md bg-surface-glass/75 border border-border-subtle flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[12px] text-on-surface-muted">
          <span className="material-symbols-outlined text-[16px] text-primary">
            science
          </span>
          <span>
            <strong className="text-on-surface font-semibold">
              Synthetic Demo Baseline:
            </strong>{' '}
            All customer profiles (CUS-10428 Rahul Sharma, ORD-88421, CMT-4092)
            and gateway states are synthetic demo records synced across all views.
          </span>
        </div>
        <span className="font-mono text-[11px] text-warning tabular-nums">
          {stats.unverifiedOrders} unverified gateway refunds locked
        </span>
      </div>

      {/* 1. Visual KPI Cards (Top Row) */}
      <section
        aria-label="Key commitment metrics"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
      >
        {/* KPI 1: Total Customers */}
        <TiltCard3D>
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-[12px] font-medium text-on-surface-muted">
              Total Customers
            </span>
            <span className="font-mono text-[11px] text-soft-green tabular-nums">
              VIP &amp; Enterprise
            </span>
          </div>
          <div className="flex items-end justify-between gap-3">
            <span className="font-headline text-[28px] leading-tight font-bold text-on-surface tabular-nums">
              {stats.totalCustomers.toLocaleString()}
            </span>
            <div
              className="flex items-center gap-1 w-24 h-2 rounded-full bg-surface-secondary overflow-hidden p-0.5 border border-border-subtle"
              title="VIP 60% · Enterprise 20% · Standard 20%"
            >
              <div className="h-full rounded-l-full bg-primary" style={{ width: '60%' }} />
              <div className="h-full bg-secondary" style={{ width: '20%' }} />
              <div className="h-full rounded-r-full bg-soft-green/70" style={{ width: '20%' }} />
            </div>
          </div>
          <span className="font-body text-[12px] text-on-surface-dim">
            Synthetic Demo Baseline · 5 featured profiles
          </span>
        </TiltCard3D>

        {/* KPI 2: Active Support Tickets (86) with SVG sparkline */}
        <TiltCard3D>
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-[12px] font-medium text-on-surface-muted">
              Active Support Tickets
            </span>
            <span className="font-mono text-[11px] text-soft-green tabular-nums">
              Hindsight Retain Live
            </span>
          </div>
          <div className="flex items-end justify-between gap-3">
            <span className="font-headline text-[28px] leading-tight font-bold text-on-surface tabular-nums">
              {stats.activeTickets}
            </span>
            <MiniSparkline
              values={[72, 76, 74, 81, 79, 84, stats.activeTickets]}
              stroke="#00E676"
              gradientId="pk-grad-tickets"
              ariaLabel="7-day active support tickets trend"
            />
          </div>
          <span className="font-body text-[12px] text-on-surface-dim">
            Omnichannel Chat, Email &amp; WhatsApp
          </span>
        </TiltCard3D>

        {/* KPI 3: Pending Commitments (24) with SVG sparkline */}
        <TiltCard3D>
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-[12px] font-medium text-on-surface-muted">
              Pending Commitments
            </span>
            <span className="font-mono text-[11px] text-warning tabular-nums">
              {stats.dueTodayCount} due today
            </span>
          </div>
          <div className="flex items-end justify-between gap-3">
            <span className="font-headline text-[28px] leading-tight font-bold text-warning tabular-nums">
              {stats.pendingCommitments}
            </span>
            <MiniSparkline
              values={[29, 27, 28, 25, 26, 25, stats.pendingCommitments]}
              stroke="#FFB95F"
              gradientId="pk-grad-pending"
              ariaLabel="7-day pending commitments trend"
            />
          </div>
          <span className="font-body text-[12px] text-on-surface-dim">
            Awaiting Finance or Logistics verification
          </span>
        </TiltCard3D>

        {/* KPI 4: Overdue Promises (7) in Amber on #111A14 + Segmented SLA Bar + Clickable */}
        <TiltCard3D
          onClick={() => onOpenCommitments('breached')}
          ariaLabel={`Open Commitments Tracker filtered to ${stats.overduePromises} overdue promises`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-[12px] font-medium text-on-surface-muted">
              Overdue Promises
            </span>
            <span className="font-mono text-[11px] text-on-surface-muted group-hover:text-warning transition-colors">
              Filter in Tracker →
            </span>
          </div>
          <div className="flex items-end justify-between gap-3">
            <div className="flex items-baseline gap-2.5">
              <span className="font-headline text-[28px] leading-tight font-bold text-warning tabular-nums">
                {stats.overduePromises}
              </span>
              <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-surface-secondary border border-border-subtle text-on-surface-muted tabular-nums">
                SLA Breached
              </span>
            </div>
            <div
              className="flex items-center gap-1 w-24 shrink-0"
              aria-hidden="true"
            >
              {Array.from({ length: slaSegmentsTotal }).map((_, idx) => (
                <span
                  key={idx}
                  className={`h-2 flex-1 rounded-xs transition-colors ${
                    idx < filledSlaSegments ? 'bg-warning' : 'bg-border-subtle'
                  }`}
                />
              ))}
            </div>
          </div>
          <span className="font-body text-[12px] text-on-surface-dim">
            Click to review overdue promises in tracker
          </span>
        </TiltCard3D>

        {/* KPI 5: Successful Resolutions (312) with SVG sparkline */}
        <TiltCard3D>
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-[12px] font-medium text-on-surface-muted">
              Successful Resolutions
            </span>
            <span className="font-mono text-[11px] text-soft-green tabular-nums">
              Gateway Verified
            </span>
          </div>
          <div className="flex items-end justify-between gap-3">
            <span className="font-headline text-[28px] leading-tight font-bold text-primary tabular-nums">
              {stats.successfulResolutions}
            </span>
            <MiniSparkline
              values={[276, 284, 289, 295, 301, 307, stats.successfulResolutions]}
              stroke="#00E676"
              gradientId="pk-grad-resolved"
              ariaLabel="7-day successful resolutions trend"
            />
          </div>
          <span className="font-body text-[12px] text-on-surface-dim">
            Confirmed against live ledger records
          </span>
        </TiltCard3D>

        {/* KPI 6: Resolution Rate (92%) with Animated SVG Radial Gauge Ring */}
        <TiltCard3D>
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="font-label text-[12px] font-medium text-on-surface-muted">
                Resolution Rate
              </span>
              <span className="font-mono text-[12px] text-soft-green tabular-nums">
                Rule #RL-108 Active
              </span>
              <span className="font-body text-[12px] text-on-surface-dim">
                Zero unverified refunds marked done
              </span>
            </div>
            <RadialGaugeRing value={stats.resolutionRate} />
          </div>
        </TiltCard3D>
      </section>

      {/* 2. Visual Analytics Row (60% / 40% Split Directly Below KPIs) */}
      <section
        aria-label="Visual analytics overview"
        className="grid grid-cols-1 lg:grid-cols-5 gap-5"
      >
        {/* Left (60%): 7-Day Resolution & Gateway Verification Trend */}
        <div className="lg:col-span-3 bg-surface-card border border-border-subtle rounded-lg p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-headline text-[16px] font-semibold text-on-surface">
                7-Day Resolution &amp; Gateway Verification Trend
              </h2>
              <p className="font-body text-[12px] text-on-surface-muted">
                Hover or focus any day to inspect Verified vs. Pending vs.
                Overdue commitments.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 px-3 py-1.5 rounded bg-surface-secondary border border-border-subtle font-mono text-[11px] tabular-nums">
              <span className="text-on-surface font-semibold">
                {activeDayPoint.day}
              </span>
              <span className="text-primary">
                {activeDayPoint.verified} Verified
              </span>
              <span className="text-warning">
                {activeDayPoint.atRisk} Pending
              </span>
              <span className="text-on-surface-muted">
                {activeDayPoint.breached} Overdue
              </span>
            </div>
          </div>

          <div className="relative bg-surface-secondary border border-border-subtle rounded-lg p-3">
            {/* Floating Hover Tooltip */}
            {hoveredDayIndex !== null && (
              <div
                role="status"
                style={{
                  left: `${Math.min(80, Math.max(20, ((hoveredDayIndex + 0.5) / DAILY_METRICS.length) * 100))}%`,
                }}
                className="pointer-events-none absolute top-2.5 -translate-x-1/2 z-10 px-3 py-1.5 rounded bg-[#050706]/95 border border-border-strong shadow-lg flex items-center gap-2.5 font-mono text-[11px] whitespace-nowrap"
              >
                <span className="text-on-surface font-semibold">
                  {activeDayPoint.day}
                </span>
                <span className="text-primary">
                  Verified: {activeDayPoint.verified}
                </span>
                <span className="text-warning">
                  Pending: {activeDayPoint.atRisk}
                </span>
                <span className="text-on-surface-muted">
                  Overdue: {activeDayPoint.breached}
                </span>
              </div>
            )}

            <svg
              viewBox={`0 0 ${trendChart.svgW} ${trendChart.svgH}`}
              className="w-full h-48 overflow-visible"
              role="img"
              aria-label="7-Day Resolution and Gateway Verification Trend chart"
            >
              <defs>
                <linearGradient
                  id="pk-grad-trend-area"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor="#00E676" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="#00E676" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {/* Horizontal guide lines */}
              {[0.25, 0.5, 0.75, 1].map((ratio) => {
                const y =
                  trendChart.padT + trendChart.plotH * (1 - ratio);
                const val = Math.round(trendChart.maxVal * ratio);
                return (
                  <g key={ratio}>
                    <line
                      x1={trendChart.padL}
                      x2={trendChart.svgW - 12}
                      y1={y}
                      y2={y}
                      stroke="#1A3324"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={trendChart.padL - 6}
                      y={y + 3}
                      textAnchor="end"
                      fill="#737874"
                      fontSize="10"
                      fontFamily="Source Code Pro, monospace"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              {/* Smooth Area + Line Overlay for Verified Resolutions */}
              <path
                d={trendChart.areaPath}
                fill="url(#pk-grad-trend-area)"
              />
              <path
                d={trendChart.linePath}
                fill="none"
                stroke="#8DE6B5"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Stacked Daily Bars + Interactive Hit Columns */}
              {trendChart.points.map((pt) => {
                const isHovered =
                  hoveredDayIndex === pt.idx ||
                  (hoveredDayIndex === null &&
                    pt.idx === trendChart.points.length - 1);
                const barW = 24;
                const barX = pt.cx - barW / 2;
                const verifiedTop = pt.baseY - pt.verifiedH;
                const pendingTop = verifiedTop - pt.pendingH;
                const overdueTop = pendingTop - pt.overdueH;

                return (
                  <g
                    key={pt.day}
                    tabIndex={0}
                    role="button"
                    aria-label={`${pt.day}: ${pt.verified} verified, ${pt.atRisk} pending, ${pt.breached} overdue`}
                    onMouseEnter={() => setHoveredDayIndex(pt.idx)}
                    onMouseLeave={() => setHoveredDayIndex(null)}
                    onFocus={() => setHoveredDayIndex(pt.idx)}
                    onBlur={() => setHoveredDayIndex(null)}
                    className="cursor-pointer focus:outline-none"
                  >
                    {/* Column highlight backdrop */}
                    <rect
                      x={pt.cx - trendChart.colW / 2 + 3}
                      y={trendChart.padT}
                      width={trendChart.colW - 6}
                      height={trendChart.plotH}
                      rx="6"
                      fill={
                        isHovered ? 'rgba(20, 34, 26, 0.72)' : 'transparent'
                      }
                    />

                    {/* Verified Bar */}
                    <rect
                      x={barX}
                      y={verifiedTop}
                      width={barW}
                      height={Math.max(2, pt.verifiedH)}
                      rx="3"
                      fill={isHovered ? '#00E676' : '#20C878'}
                      fillOpacity={isHovered ? 0.92 : 0.75}
                    />

                    {/* Pending Bar */}
                    {pt.atRisk > 0 && (
                      <rect
                        x={barX}
                        y={pendingTop}
                        width={barW}
                        height={Math.max(2, pt.pendingH)}
                        rx="2"
                        fill="#FFB95F"
                        fillOpacity={isHovered ? 0.95 : 0.8}
                      />
                    )}

                    {/* Overdue Bar (Muted Neutral Slate — No Harsh Red) */}
                    {pt.breached > 0 && (
                      <rect
                        x={barX}
                        y={overdueTop}
                        width={barW}
                        height={Math.max(2, pt.overdueH)}
                        rx="2"
                        fill="#A5AEA8"
                        fillOpacity={isHovered ? 0.9 : 0.65}
                      />
                    )}

                    {/* Line node marker */}
                    <circle
                      cx={pt.cx}
                      cy={pt.verifiedY}
                      r={isHovered ? 4.5 : 3}
                      fill="#00E676"
                      stroke="#050706"
                      strokeWidth="1.5"
                    />

                    {/* Day Label */}
                    <text
                      x={pt.cx}
                      y={trendChart.svgH - 6}
                      textAnchor="middle"
                      fill={isHovered ? '#FFFFFF' : '#737874'}
                      fontSize="10"
                      fontFamily="Source Code Pro, monospace"
                    >
                      {pt.day}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono text-on-surface-muted">
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-primary" />
                Verified ({DAILY_METRICS.reduce((s, d) => s + d.verified, 0)})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-warning" />
                Pending ({DAILY_METRICS.reduce((s, d) => s + d.atRisk, 0)})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-on-surface-muted" />
                Overdue ({DAILY_METRICS.reduce((s, d) => s + d.breached, 0)})
              </span>
            </div>
            <span className="text-soft-green">
              {stats.resolutionRate}% Resolution Rate
            </span>
          </div>
        </div>

        {/* Right (40%): Ticket & Channel Distribution Donut Chart */}
        <div className="lg:col-span-2 bg-surface-card border border-border-subtle rounded-lg p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-headline text-[16px] font-semibold text-on-surface">
                Ticket &amp; Channel Distribution
              </h2>
              <p className="font-body text-[12px] text-on-surface-muted">
                Live omnichannel intake share across {stats.activeTickets} tickets.
              </p>
            </div>
            <span className="font-mono text-[11px] text-soft-green whitespace-nowrap">
              {threads.length} threads
            </span>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-5 bg-surface-secondary border border-border-subtle rounded-lg p-4">
            {/* SVG Donut Chart */}
            <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
              <svg
                viewBox="0 0 140 140"
                className="w-36 h-36 -rotate-90"
                role="img"
                aria-label={`Channel distribution across ${stats.activeTickets} tickets`}
              >
                <circle
                  cx="70"
                  cy="70"
                  r="52"
                  fill="none"
                  stroke="#1A3324"
                  strokeWidth="16"
                />
                {(() => {
                  const radius = 52;
                  const circumference = 2 * Math.PI * radius;
                  let cumulativeRatio = 0;
                  return channelBreakdown.map((seg) => {
                    const segLen = seg.exactRatio * circumference;
                    const gap = 3;
                    const dashArray = `${Math.max(0, segLen - gap)} ${circumference}`;
                    const dashOffset = -cumulativeRatio * circumference;
                    cumulativeRatio += seg.exactRatio;
                    const isActive = activeChannel === seg.channel;
                    const dimmed =
                      activeChannel !== null && activeChannel !== seg.channel;
                    return (
                      <circle
                        key={seg.channel}
                        cx="70"
                        cy="70"
                        r={radius}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth={isActive ? 19 : 16}
                        strokeDasharray={dashArray}
                        strokeDashoffset={dashOffset}
                        strokeLinecap="butt"
                        opacity={dimmed ? 0.35 : 1}
                        className="transition-all duration-200 cursor-pointer motion-reduce:transition-none"
                        onMouseEnter={() => setActiveChannel(seg.channel)}
                        onMouseLeave={() => setActiveChannel(null)}
                        onClick={() =>
                          setActiveChannel((prev) =>
                            prev === seg.channel ? null : seg.channel
                          )
                        }
                      />
                    );
                  });
                })()}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                <span className="font-headline text-[24px] leading-none font-bold text-on-surface tabular-nums">
                  {activeChannel
                    ? channelBreakdown.find((c) => c.channel === activeChannel)
                        ?.count ?? stats.activeTickets
                    : stats.activeTickets}
                </span>
                <span className="font-mono text-[10px] text-soft-green uppercase tracking-wider mt-1">
                  {activeChannel ? activeChannel : 'Total Tickets'}
                </span>
              </div>
            </div>

            {/* Interactive Channel Legend */}
            <div className="flex-1 w-full flex flex-col gap-2">
              {channelBreakdown.map((seg) => {
                const isActive = activeChannel === seg.channel;
                return (
                  <button
                    key={seg.channel}
                    type="button"
                    onMouseEnter={() => setActiveChannel(seg.channel)}
                    onMouseLeave={() => setActiveChannel(null)}
                    onClick={() =>
                      setActiveChannel((prev) =>
                        prev === seg.channel ? null : seg.channel
                      )
                    }
                    className={`w-full text-left p-2.5 rounded border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                      isActive
                        ? 'bg-surface-glass border-primary/50'
                        : 'bg-surface-card border-border-subtle hover:border-border-strong'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 font-label text-[12px] font-semibold text-on-surface">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: seg.color }}
                      />
                      <span>{seg.channel}</span>
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-on-surface-muted">
                      <strong className="text-on-surface">{seg.count}</strong> ·{' '}
                      {seg.pct}%
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] font-mono text-on-surface-dim">
            <span>Auto-Retain active on all 3 channels</span>
            <span className="text-primary">100% cited</span>
          </div>
        </div>
      </section>

      {/* 3. Master-Detail Verification Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Live Commitment Verification Queue with 3-Step Progress Bar */}
        <section className="xl:col-span-7 bg-surface-card border border-border-subtle rounded-lg overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-border-subtle flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-[16px] font-semibold text-on-surface">
                Live Commitment Verification Queue
              </h2>
              <p className="font-body text-[12px] text-on-surface-muted">
                Select any commitment to inspect Hindsight recall and
                authoritative gateway verification.
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 rounded bg-surface-secondary border border-border-subtle">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'action', label: 'Needs Action' },
                  { id: 'verified', label: 'Verified' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-sm font-label text-[12px] font-semibold transition-colors duration-state-change whitespace-nowrap cursor-pointer ${
                    filter === tab.id
                      ? 'bg-primary-container text-primary'
                      : 'text-on-surface-muted hover:text-on-surface'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-border-subtle">
            {filtered.map((item) => {
              const isSelected = selected?.id === item.id;
              const cardOrder = orders.find((o) => o.id === item.orderId);
              const gatewayChecked =
                item.status === 'verified' ||
                (item.type === 'refund' || item.type === 'fee_waiver'
                  ? Boolean(cardOrder?.gatewayVerified)
                  : item.recordCheck.matched);
              const fullyVerified = item.status === 'verified';

              return (
                <div
                  key={item.id}
                  onClick={() => onSelectCommitment(item.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectCommitment(item.id);
                    }
                  }}
                  className={`w-full text-left p-4 sm:px-5 transition-colors duration-state-change cursor-pointer flex flex-col gap-3 ${
                    isSelected
                      ? 'bg-surface-glass/90'
                      : 'hover:bg-surface-hover/70'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenCustomer(item.customerId);
                          }}
                          className="font-headline text-[14px] font-semibold text-on-surface hover:text-primary cursor-pointer"
                        >
                          {item.customerName}
                        </button>
                        <span className="text-on-surface-dim text-[12px]">·</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenOrder(item.orderId);
                          }}
                          className="font-mono text-[12px] text-soft-green hover:text-primary tabular-nums cursor-pointer"
                        >
                          {item.orderId}
                        </button>
                        <span className="text-on-surface-dim text-[12px]">·</span>
                        <span className="font-mono text-[11px] text-on-surface-dim tabular-nums">
                          {item.id}
                        </span>
                      </div>
                      <p className="font-body text-[13px] text-on-surface-muted line-clamp-1 mt-1">
                        {item.promiseQuote}
                      </p>
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <StatusLabel status={item.status} subtleOverdue />
                      <span className="font-mono text-[12px] font-medium text-on-surface tabular-nums">
                        {formatUsd(item.amountUsd)}
                      </span>
                    </div>
                  </div>

                  {/* Visual 3-Step Verification Progress Bar */}
                  <div
                    className="p-2.5 rounded bg-surface-secondary/85 border border-border-subtle flex flex-col gap-1.5"
                    aria-label={`${item.id} verification progress`}
                  >
                    <div className="flex items-center gap-2">
                      {/* Step 1: Promise Logged */}
                      <span className="w-2.5 h-2.5 rounded-full bg-primary shrink-0" />
                      <span
                        className={`h-1 flex-1 rounded-full ${
                          gatewayChecked ? 'bg-primary' : 'bg-warning/75'
                        }`}
                      />
                      {/* Step 2: Gateway Check */}
                      <span
                        className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                          gatewayChecked ? 'bg-primary' : 'bg-warning'
                        }`}
                      />
                      <span
                        className={`h-1 flex-1 rounded-full ${
                          fullyVerified ? 'bg-primary' : 'bg-border-subtle'
                        }`}
                      />
                      {/* Step 3: Verified */}
                      <span
                        className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                          fullyVerified
                            ? 'bg-primary'
                            : 'bg-surface-base border border-border-strong'
                        }`}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                      <span className="text-soft-green">Promise Logged</span>
                      <span
                        className={
                          gatewayChecked ? 'text-soft-green' : 'text-warning'
                        }
                      >
                        {gatewayChecked ? 'Gateway Verified' : 'Gateway Check'}
                      </span>
                      <span
                        className={
                          fullyVerified ? 'text-primary' : 'text-on-surface-dim'
                        }
                      >
                        Verified
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-on-surface-dim">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span>{TYPE_LABELS[item.type]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.department}</span>
                    </div>
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        item.status === 'breached' ||
                        item.status === 'pending_verification' ||
                        item.status === 'at_risk'
                          ? 'text-warning'
                          : 'text-primary'
                      }`}
                    >
                      {item.slaRemainingLabel}
                    </span>
                  </div>
                </div>
              );
            })}
            {filtered.length === 0 && (
              <div className="p-8 text-center text-[13px] text-on-surface-muted">
                No commitments match the current filter or search query.
              </div>
            )}
          </div>
        </section>

        {/* Right: Authoritative Gateway Check + Hindsight Recall Inspector */}
        <aside className="xl:col-span-5 bg-surface-card border border-border-subtle rounded-lg p-5 flex flex-col gap-5">
          {selected ? (
            <>
              <header className="flex items-start justify-between gap-3 pb-4 border-b border-border-subtle">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[12px] font-mono text-soft-green tabular-nums">
                    <span>{selected.id}</span>
                    <span className="text-on-surface-dim">/</span>
                    <span>{selected.customerId}</span>
                    <span className="text-on-surface-dim">/</span>
                    <button
                      type="button"
                      onClick={() => onOpenOrder(selected.orderId)}
                      className="hover:text-primary underline cursor-pointer"
                    >
                      {selected.orderId}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenCustomer(selected.customerId)}
                    className="font-headline text-[18px] font-semibold text-on-surface hover:text-primary mt-1 text-left cursor-pointer"
                  >
                    {selected.customerName}
                  </button>
                  <p className="font-body text-[12px] text-on-surface-muted mt-0.5">
                    {selected.customerTier} · {selected.department} ·{' '}
                    {selected.slaHours}h SLA
                  </p>
                </div>
                <StatusLabel status={selected.status} subtleOverdue />
              </header>

              <div className="flex flex-col gap-1.5">
                <span className="font-label text-[12px] font-semibold text-on-surface-muted">
                  Extracted Customer Promise (Retained)
                </span>
                <p className="font-body text-[13px] leading-[20px] text-on-surface bg-surface-secondary border border-border-subtle rounded p-3.5">
                  {selected.promiseQuote}
                </p>
                <div className="flex items-center justify-between text-[12px] text-on-surface-dim font-mono tabular-nums">
                  <span>Amount: {formatUsd(selected.amountUsd)}</span>
                  <span>SLA: {selected.dueAt}</span>
                </div>
              </div>

              <div className="flex flex-col gap-2.5 p-3.5 rounded-md bg-surface-secondary border border-border-strong">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-label text-[12px] font-semibold text-on-surface flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[16px] text-primary">
                      account_balance
                    </span>
                    Authoritative Business &amp; Gateway Record
                  </span>
                  {linkedOrder && (
                    <GatewayStatusBadge
                      status={linkedOrder.gatewaySettlementStatus}
                      verified={linkedOrder.gatewayVerified}
                    />
                  )}
                </div>

                <div className="flex flex-col gap-1.5 text-[12px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-on-surface-dim">Gateway Ref</span>
                    <span className="font-mono text-on-surface tabular-nums">
                      {selected.recordCheck.referenceId}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-on-surface-dim">Live State</span>
                    <span
                      className={`font-mono text-right ${
                        linkedOrder?.gatewayVerified ? 'text-primary' : 'text-warning'
                      }`}
                    >
                      {linkedOrder
                        ? `gatewayVerified: ${linkedOrder.gatewayVerified}`
                        : selected.recordCheck.actualState}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2.5 pt-3 border-t border-border-subtle">
                <div className="flex items-center justify-between">
                  <span className="font-label text-[12px] font-semibold text-soft-green">
                    Recalled from Hindsight Memory (AI)
                  </span>
                  <button
                    type="button"
                    onClick={onOpenMemoryGraph}
                    className="font-label text-[12px] font-medium text-soft-green hover:text-primary transition-colors cursor-pointer"
                  >
                    Inspect 3D Graph →
                  </button>
                </div>
                <div className="flex flex-col gap-3">
                  {selected.recallHistory.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex flex-col gap-1 pb-2.5 border-b border-border-subtle/60 last:border-b-0 last:pb-0"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                        <span className="text-primary font-medium">
                          {ev.phase} · {ev.channel}
                        </span>
                        <span className="text-on-surface-dim tabular-nums">
                          {ev.timestamp}
                        </span>
                      </div>
                      <div className="font-label text-[13px] font-semibold text-on-surface">
                        {ev.summary}
                      </div>
                      <p className="font-body text-[12px] text-on-surface-muted">
                        {ev.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-3 border-t border-border-subtle">
                {selected.status !== 'verified' &&
                  (isGatewayLocked ? (
                    <button
                      type="button"
                      onClick={() => onOpenOrder(selected.orderId)}
                      className="flex-1 min-w-[160px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded bg-warning-container/70 border border-warning/40 text-warning hover:bg-warning-container font-label text-[12px] font-semibold cursor-pointer whitespace-nowrap"
                    >
                      <span className="material-symbols-outlined text-[17px]">
                        lock
                      </span>
                      <span>Verify Gateway in Orders ({selected.orderId})</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onVerifyCommitment(selected.id)}
                      className="flex-1 min-w-[160px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded bg-primary text-on-primary font-label text-[13px] font-semibold hover:bg-secondary transition-colors duration-state-change cursor-pointer whitespace-nowrap"
                    >
                      <span
                        className="material-symbols-outlined text-[18px]"
                        aria-hidden="true"
                      >
                        verified
                      </span>
                      <span>Mark Verified Completed</span>
                    </button>
                  ))}

                <button
                  type="button"
                  onClick={() => onOpenSupportForCustomer(selected.customerId)}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded bg-surface-secondary border border-border-strong text-on-surface font-label text-[13px] font-semibold hover:bg-surface-hover transition-colors duration-state-change cursor-pointer whitespace-nowrap"
                >
                  <span
                    className="material-symbols-outlined text-[17px] text-primary"
                    aria-hidden="true"
                  >
                    support_agent
                  </span>
                  <span>Support Chat</span>
                </button>

                {selected.status !== 'verified' && (
                  <button
                    type="button"
                    onClick={() => onEscalateCommitment(selected.id)}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded bg-surface-secondary border border-border-strong text-on-surface font-label text-[13px] font-semibold hover:bg-surface-hover transition-colors duration-state-change cursor-pointer whitespace-nowrap"
                  >
                    <span
                      className="material-symbols-outlined text-[17px] text-warning"
                      aria-hidden="true"
                    >
                      bolt
                    </span>
                    <span>Escalate</span>
                  </button>
                )}
              </div>

              <div className="flex flex-col gap-2 pt-3 border-t border-border-subtle">
                <span className="font-label text-[12px] font-semibold text-on-surface-muted">
                  Manager Verification Notes
                </span>
                {selected.managerNotes.length > 0 && (
                  <ul className="flex flex-col gap-1.5">
                    {selected.managerNotes.map((note, idx) => (
                      <li
                        key={idx}
                        className="font-body text-[12px] text-on-surface-muted bg-surface-secondary border border-border-subtle rounded px-3 py-2"
                      >
                        {note}
                      </li>
                    ))}
                  </ul>
                )}
                <form onSubmit={handleNoteSubmit} className="flex gap-2">
                  <input
                    type="text"
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    placeholder="Add audit note or dispatch instruction..."
                    className="flex-1 px-3 py-2 rounded bg-surface-secondary border border-border-subtle text-on-surface placeholder:text-on-surface-dim font-body text-[12px] focus:outline-none focus:border-primary"
                  />
                  <button
                    type="submit"
                    disabled={!noteDraft.trim()}
                    className="px-3 py-2 rounded bg-surface-secondary border border-border-strong text-soft-green hover:text-primary disabled:opacity-50 disabled:cursor-not-allowed font-label text-[12px] font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Save Note
                  </button>
                </form>
              </div>
            </>
          ) : null}
        </aside>
      </div>

      {/* 4. Recent Interactions & AI Reflect Recommendations */}
      <section
        aria-label="Recent support interactions and AI recommendations"
        className="grid grid-cols-1 lg:grid-cols-2 gap-5"
      >
        {/* Recent Customer Interactions */}
        <div className="bg-surface-card border border-border-subtle rounded-lg p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between border-b border-border-subtle pb-2.5">
            <h3 className="font-headline text-[15px] font-semibold text-on-surface">
              Recent Support Interactions
            </h3>
            <span className="font-mono text-[11px] text-soft-green">
              {threads.length} active threads
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {threads.slice(0, 4).map((thr) => (
              <button
                key={thr.id}
                type="button"
                onClick={() => onOpenSupportForCustomer(thr.customerId)}
                className="w-full text-left p-3 rounded bg-surface-secondary border border-border-subtle hover:border-border-strong transition-colors cursor-pointer flex flex-col gap-1"
              >
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                  <span className="text-soft-green">
                    {thr.orderId} · {thr.channel}
                  </span>
                  <span className="text-on-surface-dim tabular-nums">
                    {thr.lastUpdated}
                  </span>
                </div>
                <span className="font-body text-[12px] text-on-surface truncate">
                  {thr.subject}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* AI Guardrail Recommendations */}
        <div className="bg-surface-glass/65 border border-border-strong rounded-lg p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between border-b border-border-subtle pb-2.5">
            <h3 className="font-headline text-[15px] font-semibold text-on-surface flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[18px] text-primary">
                neurology
              </span>
              AI Reflect Recommendations
            </h3>
            <span className="font-mono text-[11px] text-primary">Live</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {reflectRules.slice(0, 2).map((rule) => (
              <div
                key={rule.id}
                className="p-3 rounded bg-surface-secondary/90 border border-border-subtle flex flex-col gap-1"
              >
                <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                  <span className="text-primary font-semibold">{rule.id}</span>
                  <span className="text-soft-green">
                    {rule.confidencePct}% conf.
                  </span>
                </div>
                <div className="font-label text-[12px] font-semibold text-on-surface">
                  {rule.title}
                </div>
                <p className="font-body text-[11px] text-on-surface-muted line-clamp-2">
                  {rule.ruleStatement}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
