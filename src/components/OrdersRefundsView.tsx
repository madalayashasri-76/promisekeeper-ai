import React, { useMemo } from 'react';
import { Commitment, OrderRecord } from '../types/promisekeeper';
import { GatewayStatusBadge, StatusLabel, formatUsd } from './StatusHelpers';

interface OrdersRefundsViewProps {
  orders: OrderRecord[];
  commitments: Commitment[];
  selectedOrderId: string;
  onSelectOrder: (orderId: string) => void;
  onVerifyGatewayOrder: (orderId: string) => void;
  onOpenCustomer: (customerId: string) => void;
  searchQuery: string;
}

export const OrdersRefundsView: React.FC<OrdersRefundsViewProps> = ({
  orders,
  commitments,
  selectedOrderId,
  onSelectOrder,
  onVerifyGatewayOrder,
  onOpenCustomer,
  searchQuery,
}) => {
  const [statusFilter, setStatusFilter] = React.useState<
    'all' | 'pending' | 'completed' | 'verified'
  >('all');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter === 'pending' && o.gatewayVerified) return false;
      if (
        statusFilter === 'completed' &&
        (!o.gatewayVerified || o.refundRequestedUsd <= 0)
      ) {
        return false;
      }
      if (statusFilter === 'verified' && !o.gatewayVerified) return false;
      if (!q) return true;
      return (
        o.id.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.itemSummary.toLowerCase().includes(q) ||
        o.gatewayReferenceId.toLowerCase().includes(q)
      );
    });
  }, [orders, searchQuery, statusFilter]);

  const selectedOrder = useMemo(
    () =>
      orders.find((o) => o.id === selectedOrderId) ||
      filtered[0] ||
      orders[0],
    [orders, filtered, selectedOrderId]
  );

  const linkedCommitments = useMemo(
    () => commitments.filter((c) => c.orderId === selectedOrder.id),
    [commitments, selectedOrder.id]
  );

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left: Orders & Refunds Table */}
      <section className="xl:col-span-7 bg-surface-card border border-border-subtle rounded-lg overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-border-subtle flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-headline text-[16px] font-semibold text-on-surface">
                Orders &amp; Refund Gateway Ledger
              </h2>
              <span className="px-2 py-0.5 rounded bg-surface-glass border border-border-subtle font-mono text-[11px] text-soft-green">
                Synthetic Demo
              </span>
            </div>
            <p className="font-body text-[12px] text-on-surface-muted mt-0.5">
              Click any order row to inspect authoritative Payment Gateway
              settlement separated from AI recommendations.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded bg-surface-secondary border border-border-subtle overflow-x-auto">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'pending', label: 'Refund Pending' },
                { id: 'completed', label: 'Refund Completed' },
                { id: 'verified', label: 'Verified' },
              ] as const
            ).map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setStatusFilter(pill.id)}
                className={`px-2.5 py-1 rounded-sm font-label text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                  statusFilter === pill.id
                    ? 'bg-primary-container text-primary'
                    : 'text-on-surface-muted hover:text-on-surface'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border-subtle bg-surface-secondary text-[12px] font-label font-semibold text-on-surface-muted">
                <th className="py-3 px-4 whitespace-nowrap">Order</th>
                <th className="py-3 px-4 whitespace-nowrap">Customer &amp; Item</th>
                <th className="py-3 px-4 whitespace-nowrap">Payment</th>
                <th className="py-3 px-4 whitespace-nowrap">Gateway State</th>
                <th className="py-3 px-4 whitespace-nowrap text-right">
                  Amount
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle text-[13px]">
              {filtered.map((ord) => {
                const isSelected = ord.id === selectedOrder.id;
                return (
                  <tr
                    key={ord.id}
                    onClick={() => onSelectOrder(ord.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-surface-glass/90'
                        : 'hover:bg-surface-hover/70'
                    }`}
                  >
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-mono text-[12px] font-semibold text-soft-green tabular-nums">
                        {ord.id}
                      </div>
                      <div className="text-[11px] text-on-surface-dim">
                        {ord.orderDate}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-label font-semibold text-on-surface">
                        {ord.customerName}
                      </div>
                      <div className="text-[11px] text-on-surface-muted truncate max-w-[200px]">
                        {ord.itemSummary}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap font-mono text-[12px] text-on-surface-muted">
                      {ord.paymentMethod}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <GatewayStatusBadge
                        status={ord.gatewaySettlementStatus}
                        verified={ord.gatewayVerified}
                      />
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-on-surface">
                      {formatUsd(ord.amountUsd)}
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="py-8 px-4 text-center text-[13px] text-on-surface-muted"
                  >
                    No orders match the current filter or search query.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Right: Orders & Refunds Detail Panel (Authoritative Gateway Record vs AI Recommendation) */}
      <aside className="xl:col-span-5 flex flex-col gap-5">
        <div className="bg-surface-card border border-border-strong rounded-lg p-5 flex flex-col gap-4">
          <header className="flex items-start justify-between gap-3 pb-4 border-b border-border-subtle">
            <div>
              <span className="font-mono text-[12px] text-soft-green tabular-nums">
                {selectedOrder.id} · {selectedOrder.paymentMethod}
              </span>
              <h3 className="font-headline text-[18px] font-semibold text-on-surface mt-1">
                {selectedOrder.itemSummary}
              </h3>
              <button
                type="button"
                onClick={() => onOpenCustomer(selectedOrder.customerId)}
                className="font-label text-[12px] text-primary hover:underline mt-0.5 cursor-pointer"
              >
                {selectedOrder.customerName} ({selectedOrder.customerId}) →
              </button>
            </div>
            <span className="font-headline text-[18px] font-bold text-on-surface tabular-nums">
              {formatUsd(selectedOrder.amountUsd)}
            </span>
          </header>

          {/* Strictly Separated Authoritative Payment Gateway Record */}
          <section className="p-4 rounded-md bg-surface-secondary border border-border-strong flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-label text-[12px] font-semibold text-on-surface flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[16px] text-primary">
                  account_balance
                </span>
                Authoritative Gateway Record
              </span>
              <GatewayStatusBadge
                status={selectedOrder.gatewaySettlementStatus}
                verified={selectedOrder.gatewayVerified}
              />
            </div>

            <div className="divide-y divide-border-subtle/70 text-[12px]">
              <div className="py-1.5 flex items-center justify-between">
                <span className="text-on-surface-dim">Gateway Provider</span>
                <span className="font-mono text-on-surface">
                  {selectedOrder.gatewaySystem}
                </span>
              </div>
              <div className="py-1.5 flex items-center justify-between">
                <span className="text-on-surface-dim">Transaction Ref</span>
                <span className="font-mono text-on-surface tabular-nums">
                  {selectedOrder.gatewayReferenceId}
                </span>
              </div>
              <div className="py-1.5 flex items-center justify-between">
                <span className="text-on-surface-dim">gatewayVerified</span>
                <span
                  className={`font-mono font-semibold ${
                    selectedOrder.gatewayVerified ? 'text-primary' : 'text-warning'
                  }`}
                >
                  {selectedOrder.gatewayVerified ? 'true (Settled)' : 'false (Refund Pending)'}
                </span>
              </div>
              <div className="py-1.5 flex items-center justify-between">
                <span className="text-on-surface-dim">Order / Fulfillment</span>
                <span className="font-mono text-on-surface-muted">
                  {selectedOrder.fulfillmentStatus}
                </span>
              </div>
            </div>

            <p className="font-body text-[12px] text-on-surface-muted pt-1">
              {selectedOrder.gatewayAuditNote}
            </p>

            {!selectedOrder.gatewayVerified && (
              <div className="p-3 rounded bg-warning-container/60 border border-warning/40 text-[12px] text-on-warning-container">
                <strong>Refund Pending Lock:</strong> Refund cannot be marked
                completed while <code className="font-mono">gatewayVerified === false</code>.
              </div>
            )}

            {!selectedOrder.gatewayVerified && (
              <button
                type="button"
                onClick={() => onVerifyGatewayOrder(selectedOrder.id)}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded bg-primary text-on-primary hover:bg-secondary font-label text-[13px] font-semibold cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">
                  verified
                </span>
                <span>Verify Settlement in Finance Gateway</span>
              </button>
            )}
          </section>
        </div>

        {/* Separated AI Recommendation & Retained Promises Panel */}
        <section className="bg-surface-glass/65 border border-border-subtle rounded-lg p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between border-b border-border-subtle pb-2.5">
            <div>
              <span className="font-headline text-[14px] font-semibold text-on-surface">
                AI Recommendation &amp; Linked Commitments
              </span>
              <span className="font-mono text-[10px] text-soft-green block uppercase tracking-wider">
                Hindsight AI Context · Separate from Gateway Truth
              </span>
            </div>
          </div>

          <div className="p-3 rounded bg-surface-secondary border border-border-subtle text-[12px] text-on-surface-muted">
            {selectedOrder.gatewayVerified
              ? 'AI Recommendation: Settlement verified in payment gateway. Safe to confirm completion.'
              : 'AI Recommendation (Rule #RL-108): Refund Pending in gateway. Do not promise another 48h wait and do not mark completed; escalate Finance settlement check.'}
          </div>

          {linkedCommitments.map((c) => (
            <div
              key={c.id}
              className="p-3 rounded bg-surface-secondary border border-border-subtle flex flex-col gap-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[12px] text-soft-green">
                  {c.id} · {c.department}
                </span>
                <StatusLabel status={c.status} />
              </div>
              <p className="font-body text-[12px] text-on-surface-muted">
                {c.promiseQuote}
              </p>
            </div>
          ))}
          {linkedCommitments.length === 0 && (
            <div className="p-3 rounded bg-surface-secondary border border-border-subtle text-[12px] text-on-surface-muted">
              No active commitments linked to {selectedOrder.id}.
            </div>
          )}
        </section>
      </aside>
    </div>
  );
};
