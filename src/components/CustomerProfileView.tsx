import React, { useMemo, useState } from 'react';
import { HINDSIGHT_CASES } from '../data/syntheticData';
import {
  Commitment,
  Customer,
  HindsightMemoryEntry,
  OrderRecord,
} from '../types/promisekeeper';
import { recallRelevantMemories } from '../utils/hindsightEngine';
import {
  GatewayStatusBadge,
  StatusLabel,
  TYPE_LABELS,
  formatUsd,
} from './StatusHelpers';

interface CustomerProfileViewProps {
  customers: Customer[];
  selectedCustomerId: string;
  onSelectCustomer: (customerId: string) => void;
  orders: OrderRecord[];
  commitments: Commitment[];
  memories: HindsightMemoryEntry[];
  onOpenOrder: (orderId: string) => void;
  onOpenSupport: (customerId: string) => void;
  onVerifyCommitment: (id: string) => void;
}

type ProfileSectionTab = 'all' | 'orders' | 'commitments' | 'resolutions';

export const CustomerProfileView: React.FC<CustomerProfileViewProps> = ({
  customers,
  selectedCustomerId,
  onSelectCustomer,
  orders,
  commitments,
  memories,
  onOpenOrder,
  onOpenSupport,
  onVerifyCommitment,
}) => {
  const [sectionTab, setSectionTab] = useState<ProfileSectionTab>('all');
  const [filterText, setFilterText] = useState('');

  const customer = useMemo(
    () =>
      customers.find((c) => c.id === selectedCustomerId) || customers[0],
    [customers, selectedCustomerId]
  );

  const customerOrders = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return orders.filter((o) => {
      if (o.customerId !== customer.id) return false;
      if (!q) return true;
      return (
        o.id.toLowerCase().includes(q) ||
        o.itemSummary.toLowerCase().includes(q) ||
        o.gatewayReferenceId.toLowerCase().includes(q)
      );
    });
  }, [orders, customer.id, filterText]);

  const customerCommitments = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return commitments.filter((c) => {
      if (c.customerId !== customer.id) return false;
      if (!q) return true;
      return (
        c.id.toLowerCase().includes(q) ||
        c.orderId.toLowerCase().includes(q) ||
        c.promiseQuote.toLowerCase().includes(q) ||
        c.department.toLowerCase().includes(q)
      );
    });
  }, [commitments, customer.id, filterText]);

  const recalledMemories = useMemo(() => {
    return recallRelevantMemories({
      customerId: customer.id,
      orderId: customerOrders[0]?.id || '',
      queryText: `${customer.name} ${filterText}`,
      memories,
      commitments,
    });
  }, [customer, customerOrders, filterText, memories, commitments]);

  const sixStepTimeline = useMemo(() => {
    const matchedCase = HINDSIGHT_CASES.find(
      (hc) => hc.customerName === customer.name
    );
    if (matchedCase) return matchedCase.nodes;
    const primaryOrder = orders.find((o) => o.customerId === customer.id);
    const primaryCmt = commitments.find((c) => c.customerId === customer.id);
    return [
      {
        id: 'complaint' as const,
        label: '1. Complaint',
        phase: 'Retain' as const,
        timestamp: primaryOrder?.orderDate || '2026-12-16',
        title: `Inbound Contact · ${primaryOrder?.itemSummary || 'Order Support'}`,
        summary: `Customer contacted support regarding ${primaryOrder?.id || 'recent order'}.`,
        sourceSystem: 'Omnichannel Support',
        payload: {},
      },
      {
        id: 'promise' as const,
        label: '2. Promise Made',
        phase: 'Retain' as const,
        timestamp: primaryCmt?.createdAt || '2026-12-17',
        title: primaryCmt ? `${primaryCmt.id} · ${TYPE_LABELS[primaryCmt.type]}` : 'Support Resolution',
        summary: primaryCmt?.promiseQuote || 'Resolution timeline retained.',
        sourceSystem: 'Commitments Ledger',
        payload: {},
      },
      {
        id: 'order' as const,
        label: '3. Order Record',
        phase: 'Recall' as const,
        timestamp: primaryOrder?.orderDate || '2026-12-17',
        title: `${primaryOrder?.id || 'Order'} · ${primaryOrder?.paymentMethod || 'Paid'}`,
        summary: primaryOrder?.gatewayAuditNote || 'Gateway record synced.',
        sourceSystem: primaryOrder?.gatewaySystem || 'Gateway',
        payload: {},
      },
      {
        id: 'recall' as const,
        label: '4. Hindsight Recall',
        phase: 'Recall' as const,
        timestamp: '2026-12-18',
        title: 'Episodic Context Retrieved',
        summary: 'Recalled prior SLA commitments and channel history before agent reply.',
        sourceSystem: 'Hindsight Memory Engine',
        payload: {},
      },
      {
        id: 'verified' as const,
        label: '5. Verification Gate',
        phase: 'Reflect' as const,
        timestamp: primaryOrder?.gatewayVerifiedAt || 'Pending Verification',
        title: primaryOrder?.gatewayVerified ? 'Verified Completed' : 'Awaiting Verification',
        summary: primaryOrder?.gatewayVerified
          ? 'Authoritative gateway or carrier scan verified.'
          : 'Locked until Finance/Logistics confirms completion.',
        sourceSystem: 'Verification Gate',
        payload: {},
      },
      {
        id: 'learned' as const,
        label: '6. Learned Rule',
        phase: 'Reflect' as const,
        timestamp: 'Rule #RL-108 Active',
        title: 'Check Gateway Before Quoting SLA',
        summary: 'Applied across support copilot and commitments tracker.',
        sourceSystem: 'Resolution Intelligence',
        payload: {},
      },
    ];
  }, [customer, orders, commitments]);

  return (
    <div className="flex flex-col gap-6">
      {/* Top Customer Selector & Profile Banner */}
      <section className="bg-surface-card border border-border-strong rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-12 h-12 rounded-md bg-primary-container border border-border-strong flex items-center justify-center font-headline text-[18px] font-bold text-primary shrink-0">
            {customer.name
              .split(' ')
              .map((n) => n[0])
              .join('')}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-headline text-[20px] font-bold text-on-surface">
                {customer.name}
              </h2>
              <span className="px-2 py-0.5 rounded bg-surface-glass border border-border-strong font-mono text-[11px] text-soft-green">
                {customer.tier}
              </span>
              <span className="px-2 py-0.5 rounded bg-surface-secondary border border-border-subtle font-mono text-[11px] text-on-surface-dim">
                {customer.id} · Synthetic Demo
              </span>
            </div>
            <p className="font-body text-[13px] text-on-surface-muted mt-0.5 break-all sm:break-normal">
              {customer.email} · {customer.phone} · {customer.city} · Member since{' '}
              {customer.openSince}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Switch customer profile"
            value={customer.id}
            onChange={(e) => onSelectCustomer(e.target.value)}
            className="px-3 py-2 rounded bg-surface-secondary border border-border-subtle text-on-surface font-body text-[13px] focus:outline-none focus:border-primary"
          >
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.tier})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => onOpenSupport(customer.id)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-primary text-on-primary hover:bg-secondary font-label text-[12px] font-semibold cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[16px]">
              support_agent
            </span>
            <span>Open Support Chat</span>
          </button>
        </div>
      </section>

      {/* Customer Metrics Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface-card border border-border-subtle rounded-lg p-4">
          <span className="text-[12px] text-on-surface-muted block">
            Lifetime Value
          </span>
          <span className="font-headline text-[22px] font-bold text-on-surface tabular-nums">
            {formatUsd(customer.lifetimeValueUsd)}
          </span>
        </div>
        <div className="bg-surface-card border border-border-subtle rounded-lg p-4">
          <span className="text-[12px] text-on-surface-muted block">
            Orders Tracked
          </span>
          <span className="font-headline text-[22px] font-bold text-on-surface tabular-nums">
            {customerOrders.length}
          </span>
        </div>
        <div className="bg-surface-card border border-border-subtle rounded-lg p-4">
          <span className="text-[12px] text-on-surface-muted block">
            Commitments
          </span>
          <span className="font-headline text-[22px] font-bold text-soft-green tabular-nums">
            {customerCommitments.length}
          </span>
        </div>
        <div className="bg-surface-card border border-border-subtle rounded-lg p-4">
          <span className="text-[12px] text-on-surface-muted block">
            Churn Risk
          </span>
          <span
            className={`font-headline text-[22px] font-bold ${
              customer.churnRisk === 'High'
                ? 'text-danger'
                : customer.churnRisk === 'Elevated'
                  ? 'text-warning'
                  : 'text-primary'
            }`}
          >
            {customer.churnRisk}
          </span>
        </div>
      </section>

      {/* Profile Section Tabs + Local Search */}
      <section className="bg-surface-card border border-border-subtle rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded bg-surface-secondary border border-border-subtle overflow-x-auto">
          {(
            [
              { id: 'all', label: 'All Records' },
              { id: 'orders', label: 'Orders' },
              { id: 'commitments', label: 'Commitments' },
              { id: 'resolutions', label: 'Resolutions & 6-Step Timeline' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSectionTab(tab.id)}
              className={`px-3 py-1.5 rounded-sm font-label text-[12px] font-semibold whitespace-nowrap cursor-pointer ${
                sectionTab === tab.id
                  ? 'bg-primary-container text-primary'
                  : 'text-on-surface-muted hover:text-on-surface'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <input
          type="search"
          value={filterText}
          onChange={(e) => setFilterText(e.target.value)}
          placeholder="Filter orders, CMT IDs, or timelines..."
          className="w-full sm:w-64 px-3 py-2 rounded bg-surface-secondary border border-border-subtle text-on-surface placeholder:text-on-surface-dim font-body text-[12px] focus:outline-none focus:border-primary"
        />
      </section>

      {/* Two Visually Separated Columns: Authoritative Records vs AI Hindsight Memory + Preferences */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Authoritative Orders, Commitments & 6-Step Timeline */}
        <section className="lg:col-span-7 flex flex-col gap-5">
          {(sectionTab === 'all' || sectionTab === 'orders') && (
            <div className="bg-surface-card border border-border-strong rounded-lg p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between border-b border-border-subtle pb-3">
                <div>
                  <h3 className="font-headline text-[16px] font-semibold text-on-surface">
                    Authoritative Orders &amp; Gateway Records ({customerOrders.length})
                  </h3>
                  <span className="font-mono text-[11px] text-on-surface-dim">
                    Verified Business Ledger · Strictly separated from AI memory
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-3">
                {customerOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-4 rounded bg-surface-secondary border border-border-subtle flex flex-col gap-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-mono text-[12px]">
                        <button
                          type="button"
                          onClick={() => onOpenOrder(ord.id)}
                          className="text-primary font-semibold hover:underline cursor-pointer"
                        >
                          {ord.id}
                        </button>
                        <span className="text-on-surface-dim">·</span>
                        <span className="text-on-surface-muted">{ord.orderDate}</span>
                      </div>
                      <GatewayStatusBadge
                        status={ord.gatewaySettlementStatus}
                        verified={ord.gatewayVerified}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[13px]">
                      <span className="font-semibold text-on-surface">
                        {ord.itemSummary}
                      </span>
                      <span className="font-mono text-on-surface tabular-nums">
                        {formatUsd(ord.amountUsd)}
                      </span>
                    </div>
                    <p className="font-body text-[12px] text-on-surface-muted">
                      {ord.gatewayAuditNote}
                    </p>
                  </div>
                ))}
                {customerOrders.length === 0 && (
                  <div className="p-4 rounded bg-surface-secondary border border-border-subtle text-center text-[12px] text-on-surface-muted">
                    No orders match the current profile filter.
                  </div>
                )}
              </div>
            </div>
          )}

          {(sectionTab === 'all' || sectionTab === 'commitments') && (
            <div className="bg-surface-card border border-border-subtle rounded-lg p-5 flex flex-col gap-4">
              <h3 className="font-headline text-[16px] font-semibold text-on-surface border-b border-border-subtle pb-3">
                Customer Commitments History ({customerCommitments.length})
              </h3>
              <div className="flex flex-col gap-3">
                {customerCommitments.map((c) => {
                  const linkedOrd = orders.find((o) => o.id === c.orderId);
                  const locked = Boolean(
                    linkedOrd &&
                      !linkedOrd.gatewayVerified &&
                      (c.type === 'refund' || c.type === 'fee_waiver')
                  );
                  return (
                    <div
                      key={c.id}
                      className="p-4 rounded bg-surface-secondary border border-border-subtle flex flex-col gap-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-mono text-[12px] text-soft-green">
                          <span>{c.id}</span>
                          <span className="text-on-surface-dim">·</span>
                          <span>{TYPE_LABELS[c.type]}</span>
                          <span className="text-on-surface-dim">·</span>
                          <span>{c.department}</span>
                        </div>
                        <StatusLabel status={c.status} />
                      </div>
                      <p className="font-body text-[13px] text-on-surface">
                        {c.promiseQuote}
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] font-mono text-on-surface-dim">
                        <span>
                          {formatUsd(c.amountUsd)} · {c.slaHours}h SLA ({c.slaRemainingLabel})
                        </span>
                        {c.status !== 'verified' &&
                          (locked ? (
                            <button
                              type="button"
                              onClick={() => onOpenOrder(c.orderId)}
                              className="px-2.5 py-1 rounded bg-warning-container/70 border border-warning/40 text-warning font-label text-[11px] font-semibold cursor-pointer"
                            >
                              Locked · Verify Gateway ({c.orderId})
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onVerifyCommitment(c.id)}
                              className="px-2.5 py-1 rounded bg-primary text-on-primary font-label text-[11px] font-semibold cursor-pointer"
                            >
                              Verify &amp; Settle
                            </button>
                          ))}
                      </div>
                    </div>
                  );
                })}
                {customerCommitments.length === 0 && (
                  <div className="p-4 rounded bg-surface-secondary border border-border-subtle text-center text-[12px] text-on-surface-muted">
                    No commitments match the current profile filter.
                  </div>
                )}
              </div>
            </div>
          )}

          {(sectionTab === 'all' || sectionTab === 'resolutions') && (
            <div className="bg-surface-card border border-border-subtle rounded-lg p-5 flex flex-col gap-4">
              <div className="border-b border-border-subtle pb-3">
                <h3 className="font-headline text-[16px] font-semibold text-on-surface">
                  6-Step Chronological Resolution Timeline
                </h3>
                <span className="font-mono text-[11px] text-soft-green">
                  Retain → Recall → Authoritative Verification → Reflect
                </span>
              </div>
              <ol className="flex flex-col gap-3">
                {sixStepTimeline.map((step, index) => (
                  <li
                    key={step.id}
                    className="p-3.5 rounded bg-surface-secondary border border-border-subtle flex items-start gap-3"
                  >
                    <span className="w-6 h-6 rounded-full bg-primary-container border border-border-strong text-primary font-mono text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                        <span className="text-primary font-semibold">
                          {step.phase} · {step.label}
                        </span>
                        <span className="text-on-surface-dim tabular-nums">
                          {step.timestamp}
                        </span>
                      </div>
                      <div className="font-label text-[13px] font-semibold text-on-surface mt-0.5">
                        {step.title}
                      </div>
                      <p className="font-body text-[12px] text-on-surface-muted mt-0.5">
                        {step.summary}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </section>

        {/* Right: AI-Recalled Hindsight Memory Timeline + Communication Preferences */}
        <aside className="lg:col-span-5 flex flex-col gap-5">
          <section className="bg-surface-glass/60 border border-border-subtle rounded-lg p-5 flex flex-col gap-4">
            <div className="border-b border-border-subtle pb-3">
              <h3 className="font-headline text-[16px] font-semibold text-on-surface flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px] text-soft-green">
                  neurology
                </span>
                Hindsight Episodic Memory
              </h3>
              <span className="font-mono text-[11px] text-soft-green">
                AI-Recalled Context · Cited &amp; Relevance Scored
              </span>
            </div>

            <div className="flex flex-col gap-3">
              {recalledMemories.map((mem) => (
                <div
                  key={mem.id}
                  className="p-3.5 rounded bg-surface-secondary border border-border-subtle flex flex-col gap-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="text-primary">
                      {mem.phase} · {mem.channel}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-primary-container text-primary tabular-nums">
                      {mem.relevanceScore}% match
                    </span>
                  </div>
                  <div className="font-label text-[13px] font-semibold text-on-surface">
                    {mem.summary}
                  </div>
                  <p className="font-body text-[12px] text-on-surface-muted">
                    {mem.detail}
                  </p>
                  <div className="text-[11px] font-mono text-soft-green pt-1 border-t border-border-subtle/70">
                    Source: {mem.sourceCitation}
                  </div>
                </div>
              ))}
              {recalledMemories.length === 0 && (
                <div className="p-4 rounded bg-surface-secondary border border-border-subtle text-center text-[12px] text-on-surface-muted">
                  No Hindsight memories match the current filter.
                </div>
              )}
            </div>
          </section>

          <section className="bg-surface-card border border-border-subtle rounded-lg p-5 flex flex-col gap-3">
            <h3 className="font-headline text-[15px] font-semibold text-on-surface border-b border-border-subtle pb-2.5">
              Communication Preferences &amp; Guardrails
            </h3>
            <div className="divide-y divide-border-subtle/70 text-[12px]">
              <div className="py-2 flex items-center justify-between gap-2">
                <span className="text-on-surface-dim">Preferred Channel</span>
                <span className="font-mono text-on-surface">
                  {customer.tier === 'VIP' ? 'Live Chat + WhatsApp' : 'Email + Priority Callback'}
                </span>
              </div>
              <div className="py-2 flex items-center justify-between gap-2">
                <span className="text-on-surface-dim">Gateway Verification Notice</span>
                <span className="font-mono text-primary">
                  Only after gatewayVerified: true
                </span>
              </div>
              <div className="py-2 flex items-center justify-between gap-2">
                <span className="text-on-surface-dim">SLA Escalation Tier</span>
                <span className="font-mono text-soft-green">
                  {customer.churnRisk === 'High'
                    ? 'Immediate Finance Lead Routing'
                    : 'Standard SLA Monitoring'}
                </span>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
};
