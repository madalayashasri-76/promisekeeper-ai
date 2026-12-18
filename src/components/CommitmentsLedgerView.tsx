import React, { useEffect, useMemo, useState } from 'react';
import {
  Commitment,
  CommitmentStatus,
  CommitmentType,
  OrderRecord,
} from '../types/promisekeeper';
import { StatusLabel, TYPE_LABELS, formatUsd } from './StatusHelpers';

interface CommitmentsLedgerViewProps {
  commitments: Commitment[];
  orders: OrderRecord[];
  searchQuery: string;
  initialStatusFilter?: 'all' | CommitmentStatus;
  onStatusFilterChange?: (status: 'all' | CommitmentStatus) => void;
  initialBottleneckFilter?: string | null;
  onClearBottleneckFilter?: () => void;
  onInspectCommitment: (id: string) => void;
  onVerifyCommitment: (id: string) => void;
  onOpenCustomer: (customerId: string) => void;
  onOpenOrder: (orderId: string) => void;
  onBulkVerify: (ids: string[]) => void;
}

type SortField = 'dueAt' | 'amountUsd';

export const CommitmentsLedgerView: React.FC<CommitmentsLedgerViewProps> = ({
  commitments,
  orders,
  searchQuery,
  initialStatusFilter = 'all',
  onStatusFilterChange,
  initialBottleneckFilter,
  onClearBottleneckFilter,
  onInspectCommitment,
  onVerifyCommitment,
  onOpenCustomer,
  onOpenOrder,
  onBulkVerify,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | CommitmentStatus>(
    initialStatusFilter
  );

  useEffect(() => {
    setStatusFilter(initialStatusFilter);
  }, [initialStatusFilter]);
  const [typeFilter, setTypeFilter] = useState<'all' | CommitmentType>('all');
  const [sortField, setSortField] = useState<SortField>('amountUsd');
  const [sortDesc, setSortDesc] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [focusedId, setFocusedId] = useState<string>(
    commitments[0]?.id || 'CMT-4092'
  );

  const summaryCounts = useMemo(() => {
    return {
      total: commitments.length,
      pending: commitments.filter((c) => c.status === 'pending_verification').length,
      atRisk: commitments.filter((c) => c.status === 'at_risk').length,
      breached: commitments.filter((c) => c.status === 'breached').length,
      verified: commitments.filter((c) => c.status === 'verified').length,
    };
  }, [commitments]);

  const orderMap = useMemo(() => {
    const map = new Map<string, OrderRecord>();
    for (const o of orders) map.set(o.id, o);
    return map;
  }, [orders]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return commitments
      .filter((c) => {
        if (statusFilter !== 'all' && c.status !== statusFilter) return false;
        if (typeFilter !== 'all' && c.type !== typeFilter) return false;
        if (
          initialBottleneckFilter &&
          c.bottleneckTag !== initialBottleneckFilter
        ) {
          return false;
        }
        if (!q) return true;
        return (
          c.customerName.toLowerCase().includes(q) ||
          c.orderId.toLowerCase().includes(q) ||
          c.ticketId.toLowerCase().includes(q) ||
          c.id.toLowerCase().includes(q) ||
          c.department.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortField === 'amountUsd') {
          return sortDesc ? b.amountUsd - a.amountUsd : a.amountUsd - b.amountUsd;
        }
        return sortDesc
          ? b.dueAt.localeCompare(a.dueAt)
          : a.dueAt.localeCompare(b.dueAt);
      });
  }, [
    commitments,
    statusFilter,
    typeFilter,
    initialBottleneckFilter,
    searchQuery,
    sortField,
    sortDesc,
  ]);

  useEffect(() => {
    setSelectedIds([]);
  }, [statusFilter, typeFilter, initialBottleneckFilter, searchQuery]);

  const isLockedByGateway = (item: Commitment): boolean => {
    const ord = orderMap.get(item.orderId);
    if (!ord) return false;
    return (
      (item.type === 'refund' || item.type === 'fee_waiver') &&
      !ord.gatewayVerified
    );
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === filtered.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filtered.map((c) => c.id));
    }
  };

  const handleBulkVerify = () => {
    if (selectedIds.length === 0) return;
    onBulkVerify(selectedIds);
    setSelectedIds([]);
  };

  const handleExportCsv = () => {
    const headers = [
      'Commitment ID',
      'Ticket ID',
      'Order ID',
      'Customer',
      'Tier',
      'Type',
      'Department',
      'Amount INR',
      'Status',
      'Gateway Verified',
      'Due At',
    ];
    const rows = filtered.map((c) => {
      const ord = orderMap.get(c.orderId);
      return [
        c.id,
        c.ticketId,
        c.orderId,
        `"${c.customerName.replace(/"/g, '""')}"`,
        c.customerTier,
        TYPE_LABELS[c.type],
        c.department,
        c.amountUsd.toFixed(2),
        c.status,
        ord ? String(ord.gatewayVerified) : 'unknown',
        c.dueAt,
      ];
    });
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'promisekeeper-commitments.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const focusedCommitment = useMemo(
    () =>
      commitments.find((c) => c.id === focusedId) ||
      filtered[0] ||
      commitments[0] ||
      null,
    [commitments, filtered, focusedId]
  );
  const focusedOrder = focusedCommitment
    ? orderMap.get(focusedCommitment.orderId)
    : undefined;
  const focusedLocked = focusedCommitment
    ? isLockedByGateway(focusedCommitment)
    : false;

  return (
    <div className="flex flex-col gap-5">
      {/* 5 Summary KPIs */}
      <section
        aria-label="Commitments summary KPIs"
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3"
      >
        <div className="bg-surface-card border border-border-subtle rounded-lg p-3.5">
          <span className="font-label text-[11px] text-on-surface-muted block">
            Total Tracked
          </span>
          <span className="font-headline text-[22px] font-bold text-on-surface tabular-nums">
            {summaryCounts.total}
          </span>
        </div>
        <div className="bg-surface-card border border-border-subtle rounded-lg p-3.5">
          <span className="font-label text-[11px] text-on-surface-muted block">
            Pending Verification
          </span>
          <span className="font-headline text-[22px] font-bold text-warning tabular-nums">
            {summaryCounts.pending}
          </span>
        </div>
        <div className="bg-surface-card border border-border-subtle rounded-lg p-3.5">
          <span className="font-label text-[11px] text-on-surface-muted block">
            At Risk / Escalated
          </span>
          <span className="font-headline text-[22px] font-bold text-warning tabular-nums">
            {summaryCounts.atRisk}
          </span>
        </div>
        <div className="bg-surface-card border border-border-subtle rounded-lg p-3.5">
          <span className="font-label text-[11px] text-on-surface-muted block">
            Overdue Promises
          </span>
          <span className="font-headline text-[22px] font-bold text-danger tabular-nums">
            {summaryCounts.breached}
          </span>
        </div>
        <div className="bg-surface-card border border-border-subtle rounded-lg p-3.5 col-span-2 sm:col-span-1">
          <span className="font-label text-[11px] text-on-surface-muted block">
            Verified Completed
          </span>
          <span className="font-headline text-[22px] font-bold text-primary tabular-nums">
            {summaryCounts.verified}
          </span>
        </div>
      </section>

      <div className="px-4 py-2.5 rounded-md bg-surface-glass/75 border border-border-subtle flex flex-wrap items-center justify-between gap-3 text-[12px]">
        <div className="flex items-center gap-2 text-on-surface-muted">
          <span className="material-symbols-outlined text-[16px] text-warning">
            lock
          </span>
          <span>
            <strong className="text-on-surface font-semibold">
              Gateway Verification Lock:
            </strong>{' '}
            Refund commitments with{' '}
            <code className="font-mono text-warning">gatewayVerified: false</code>{' '}
            stay Pending Verification and cannot be marked Verified Completed
            until settled in Orders &amp; Refunds.
          </span>
        </div>
      </div>

      <div className="bg-surface-card border border-border-subtle rounded-lg overflow-hidden flex flex-col">
        {/* Filter Toolbar */}
        <div className="p-4 sm:p-5 border-b border-border-subtle flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 rounded bg-surface-secondary border border-border-subtle overflow-x-auto">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'pending_verification', label: 'Pending Verification' },
                  { id: 'breached', label: 'Overdue' },
                  { id: 'verified', label: 'Verified Completed' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setStatusFilter(tab.id);
                    onStatusFilterChange?.(tab.id);
                  }}
                  className={`px-2.5 py-1.5 rounded-sm font-label text-[12px] font-semibold whitespace-nowrap cursor-pointer ${
                    statusFilter === tab.id
                      ? 'bg-primary-container text-primary'
                      : 'text-on-surface-muted hover:text-on-surface'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <select
              aria-label="Filter by commitment type"
              value={typeFilter}
              onChange={(e) =>
                setTypeFilter(e.target.value as 'all' | CommitmentType)
              }
              className="px-3 py-2 rounded bg-surface-secondary border border-border-subtle text-on-surface font-body text-[12px] focus:outline-none focus:border-primary"
            >
              <option value="all">All Types</option>
              <option value="refund">Refund</option>
              <option value="replacement">Replacement</option>
              <option value="expedited_shipping">Express Replacement</option>
              <option value="fee_waiver">Store Credit</option>
              <option value="escalation_callback">Escalation Callback</option>
            </select>

            {initialBottleneckFilter && (
              <button
                type="button"
                onClick={onClearBottleneckFilter}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-warning-container/70 border border-warning/40 text-warning font-label text-[12px] cursor-pointer"
              >
                <span>Cluster: {initialBottleneckFilter}</span>
                <span className="material-symbols-outlined text-[14px]">
                  close
                </span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={handleBulkVerify}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-primary text-on-primary font-label text-[12px] font-semibold hover:bg-secondary cursor-pointer whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[16px]">
                  verified
                </span>
                <span>Verify Selected ({selectedIds.length})</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-surface-secondary border border-border-strong text-on-surface hover:bg-surface-hover font-label text-[12px] font-semibold cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[16px] text-soft-green">
                download
              </span>
              <span>Download CSV</span>
            </button>
          </div>
        </div>

        {/* High-Density Data Grid */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border-subtle bg-surface-secondary text-[12px] font-label font-semibold text-on-surface-muted">
                <th className="py-3 px-4 w-10">
                  <input
                    type="checkbox"
                    aria-label="Select all rows"
                    checked={
                      filtered.length > 0 &&
                      selectedIds.length === filtered.length
                    }
                    onChange={toggleSelectAll}
                    className="w-4 h-4 rounded accent-primary"
                  />
                </th>
                <th className="py-3 px-4 whitespace-nowrap">
                  Commitment / Order
                </th>
                <th className="py-3 px-4 whitespace-nowrap">Customer</th>
                <th className="py-3 px-4 whitespace-nowrap">Type &amp; Dept</th>
                <th className="py-3 px-4 whitespace-nowrap">Gateway Truth</th>
                <th className="py-3 px-4 whitespace-nowrap">Status</th>
                <th className="py-3 px-4 whitespace-nowrap text-right">
                  <button
                    type="button"
                    onClick={() => {
                      if (sortField === 'amountUsd') setSortDesc(!sortDesc);
                      else {
                        setSortField('amountUsd');
                        setSortDesc(true);
                      }
                    }}
                    className="inline-flex items-center gap-1 hover:text-on-surface cursor-pointer"
                  >
                    <span>Amount</span>
                    <span className="material-symbols-outlined text-[14px]">
                      swap_vert
                    </span>
                  </button>
                </th>
                <th className="py-3 px-4 whitespace-nowrap text-right">
                  <button
                    type="button"
                    onClick={() => {
                      if (sortField === 'dueAt') setSortDesc(!sortDesc);
                      else {
                        setSortField('dueAt');
                        setSortDesc(false);
                      }
                    }}
                    className="inline-flex items-center gap-1 hover:text-on-surface cursor-pointer"
                  >
                    <span>SLA Window</span>
                    <span className="material-symbols-outlined text-[14px]">
                      swap_vert
                    </span>
                  </button>
                </th>
                <th className="py-3 px-4 whitespace-nowrap text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle text-[13px]">
              {filtered.map((item) => {
                const locked = isLockedByGateway(item);
                const ord = orderMap.get(item.orderId);
                return (
                  <tr
                    key={item.id}
                    onClick={() => setFocusedId(item.id)}
                    className={`cursor-pointer transition-colors duration-state-change ${
                      focusedCommitment?.id === item.id
                        ? 'bg-surface-glass/85'
                        : 'hover:bg-surface-hover/60'
                    }`}
                  >
                    <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        aria-label={`Select ${item.id}`}
                        checked={selectedIds.includes(item.id)}
                        onChange={() => toggleSelect(item.id)}
                        className="w-4 h-4 rounded accent-primary"
                      />
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-mono text-[12px] font-semibold text-soft-green tabular-nums">
                        {item.id}
                      </div>
                      <div className="font-mono text-[11px] text-on-surface-dim tabular-nums">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenOrder(item.orderId);
                          }}
                          className="text-soft-green hover:text-primary underline cursor-pointer"
                        >
                          {item.orderId}
                        </button>{' '}
                        · {item.ticketId}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenCustomer(item.customerId);
                        }}
                        className="font-label font-semibold text-on-surface hover:text-primary whitespace-nowrap cursor-pointer"
                      >
                        {item.customerName}
                      </button>
                      <div className="text-[11px] text-on-surface-dim whitespace-nowrap">
                        {item.customerId} · {item.customerTier}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="text-on-surface-muted">
                        {TYPE_LABELS[item.type]}
                      </div>
                      <div className="text-[11px] text-on-surface-dim">
                        {item.department}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-mono text-[12px] text-on-surface whitespace-nowrap">
                        {item.recordCheck.system}
                      </div>
                      <div
                        className={`font-mono text-[11px] truncate max-w-[230px] ${
                          ord?.gatewayVerified ? 'text-primary' : 'text-warning'
                        }`}
                      >
                        {ord
                          ? `gatewayVerified: ${ord.gatewayVerified}`
                          : item.recordCheck.actualState}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <StatusLabel status={item.status} />
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-on-surface whitespace-nowrap">
                      {formatUsd(item.amountUsd)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-[12px] tabular-nums whitespace-nowrap">
                      <span
                        className={
                          item.status === 'breached'
                            ? 'text-danger'
                            : item.status === 'pending_verification' ||
                                item.status === 'at_risk'
                              ? 'text-warning'
                              : 'text-primary'
                        }
                      >
                        {item.slaRemainingLabel}
                      </span>
                    </td>
                    <td
                      className="py-3 px-4 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-2">
                        {item.status !== 'verified' && (
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => onVerifyCommitment(item.id)}
                            title={
                              locked
                                ? `Locked while ${item.orderId} gatewayVerified is false`
                                : 'Mark Verified Completed'
                            }
                            className={`px-2 py-1 rounded font-label text-[11px] font-semibold whitespace-nowrap ${
                              locked
                                ? 'bg-surface-secondary border border-warning/35 text-warning/80 cursor-not-allowed opacity-75'
                                : 'bg-primary text-on-primary hover:bg-secondary cursor-pointer'
                            }`}
                          >
                            {locked ? 'Locked (Gateway)' : 'Mark Verified'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onInspectCommitment(item.id)}
                          className="font-label text-[12px] font-semibold text-primary hover:underline cursor-pointer"
                        >
                          Inspect
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={9}
                    className="py-8 px-4 text-center text-[13px] text-on-surface-muted"
                  >
                    No commitments match the current filter or search query.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4-Step Promise-vs-Gateway Verification Panel */}
      {focusedCommitment && (
        <section
          aria-label="4-step promise vs gateway verification"
          className="bg-surface-card border border-border-strong rounded-lg p-5 flex flex-col gap-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-3">
            <div>
              <span className="font-mono text-[11px] text-soft-green">
                4-Step Promise-vs-Gateway Verification · {focusedCommitment.id}
              </span>
              <h3 className="font-headline text-[16px] font-semibold text-on-surface mt-0.5">
                {focusedCommitment.customerName} — {focusedCommitment.orderId} (
                {formatUsd(focusedCommitment.amountUsd)})
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <StatusLabel status={focusedCommitment.status} />
              {focusedCommitment.status !== 'verified' && (
                <button
                  type="button"
                  onClick={() =>
                    focusedLocked
                      ? onOpenOrder(focusedCommitment.orderId)
                      : onVerifyCommitment(focusedCommitment.id)
                  }
                  className={`px-3 py-1.5 rounded font-label text-[12px] font-semibold cursor-pointer whitespace-nowrap ${
                    focusedLocked
                      ? 'bg-warning-container/70 border border-warning/40 text-warning'
                      : 'bg-primary text-on-primary hover:bg-secondary'
                  }`}
                >
                  {focusedLocked
                    ? `Verify Gateway in Orders (${focusedCommitment.orderId})`
                    : 'Verify & Mark Completed'}
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-[12px]">
            <div className="p-3.5 rounded bg-surface-secondary border border-border-subtle flex flex-col gap-1">
              <span className="font-mono text-[11px] text-primary font-semibold">
                Step 1 · Retain Promise
              </span>
              <span className="font-label font-semibold text-on-surface">
                {TYPE_LABELS[focusedCommitment.type]} · {focusedCommitment.slaHours}h SLA
              </span>
              <p className="text-on-surface-muted line-clamp-2">
                {focusedCommitment.promiseQuote}
              </p>
            </div>

            <div className="p-3.5 rounded bg-surface-secondary border border-border-subtle flex flex-col gap-1">
              <span className="font-mono text-[11px] text-primary font-semibold">
                Step 2 · Linked Order
              </span>
              <span className="font-label font-semibold text-on-surface">
                {focusedCommitment.orderId} · {focusedOrder?.paymentMethod || 'Paid'}
              </span>
              <p className="text-on-surface-muted">
                {focusedOrder?.itemSummary || focusedCommitment.department}
              </p>
            </div>

            <div className="p-3.5 rounded bg-surface-secondary border border-border-subtle flex flex-col gap-1">
              <span className="font-mono text-[11px] text-primary font-semibold">
                Step 3 · Gateway Truth
              </span>
              <span
                className={`font-mono font-semibold ${
                  focusedOrder?.gatewayVerified ? 'text-primary' : 'text-warning'
                }`}
              >
                {focusedOrder
                  ? `gatewayVerified: ${focusedOrder.gatewayVerified}`
                  : focusedCommitment.recordCheck.actualState}
              </span>
              <p className="text-on-surface-muted font-mono text-[11px]">
                Ref: {focusedCommitment.recordCheck.referenceId}
              </p>
            </div>

            <div className="p-3.5 rounded bg-surface-secondary border border-border-subtle flex flex-col gap-1">
              <span className="font-mono text-[11px] text-primary font-semibold">
                Step 4 · Unlock Gate
              </span>
              <span
                className={`font-label font-semibold ${
                  focusedCommitment.status === 'verified'
                    ? 'text-primary'
                    : focusedLocked
                      ? 'text-warning'
                      : 'text-soft-green'
                }`}
              >
                {focusedCommitment.status === 'verified'
                  ? 'Verified Completed'
                  : focusedLocked
                    ? 'Locked (Awaiting Gateway)'
                    : 'Ready to Verify'}
              </span>
              <p className="text-on-surface-muted">
                {focusedLocked
                  ? 'Rule #RL-108 blocks completion until settled.'
                  : 'Authoritative check satisfies SLA gate.'}
              </p>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
