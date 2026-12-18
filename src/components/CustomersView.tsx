import React, { useMemo, useState } from 'react';
import {
  Commitment,
  Customer,
  HindsightMemoryEntry,
  OrderRecord,
} from '../types/promisekeeper';
import { formatUsd } from './StatusHelpers';

interface CustomersViewProps {
  customers: Customer[];
  orders: OrderRecord[];
  commitments: Commitment[];
  memories: HindsightMemoryEntry[];
  searchQuery: string;
  onSelectCustomer: (customerId: string) => void;
  onOpenSupport: (customerId: string) => void;
}

export const CustomersView: React.FC<CustomersViewProps> = ({
  customers,
  orders,
  commitments,
  memories,
  searchQuery,
  onSelectCustomer,
  onOpenSupport,
}) => {
  const [tierFilter, setTierFilter] = useState<'all' | Customer['tier']>('all');

  const rows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return customers
      .filter((c) => {
        if (tierFilter !== 'all' && c.tier !== tierFilter) return false;
        if (!q) return true;
        return (
          c.id.toLowerCase().includes(q) ||
          c.name.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q) ||
          c.city.toLowerCase().includes(q)
        );
      })
      .map((cust) => {
        const custOrders = orders.filter((o) => o.customerId === cust.id);
        const custCommitments = commitments.filter(
          (c) => c.customerId === cust.id
        );
        const atRisk = custCommitments.filter(
          (c) => c.status === 'at_risk' || c.status === 'breached'
        ).length;
        const memCount = memories.filter((m) => m.customerId === cust.id).length;
        return {
          cust,
          orderCount: custOrders.length,
          commitmentCount: custCommitments.length,
          atRisk,
          memCount,
        };
      });
  }, [customers, orders, commitments, memories, searchQuery, tierFilter]);

  return (
    <div className="flex flex-col gap-5">
      <div className="bg-surface-card border border-border-subtle rounded-lg overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-border-subtle flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-headline text-[16px] font-semibold text-on-surface">
                Customers Directory
              </h2>
              <span className="px-2 py-0.5 rounded bg-surface-glass border border-border-subtle font-mono text-[11px] text-soft-green">
                Synthetic Demo
              </span>
            </div>
            <p className="font-body text-[12px] text-on-surface-muted mt-0.5">
              Click any customer row to inspect their Profile, Orders, Gateway
              History, and Hindsight Episodic Memory.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded bg-surface-secondary border border-border-subtle">
            {(['all', 'VIP', 'Enterprise', 'Standard'] as const).map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => setTierFilter(tier)}
                className={`px-3 py-1.5 rounded-sm font-label text-[12px] font-semibold cursor-pointer whitespace-nowrap ${
                  tierFilter === tier
                    ? 'bg-primary-container text-primary'
                    : 'text-on-surface-muted hover:text-on-surface'
                }`}
              >
                {tier === 'all' ? 'All Tiers' : tier}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border-subtle bg-surface-secondary text-[12px] font-label font-semibold text-on-surface-muted">
                <th className="py-3 px-4 whitespace-nowrap">Customer</th>
                <th className="py-3 px-4 whitespace-nowrap">Tier</th>
                <th className="py-3 px-4 whitespace-nowrap">Location</th>
                <th className="py-3 px-4 whitespace-nowrap text-right">LTV</th>
                <th className="py-3 px-4 whitespace-nowrap text-right">Orders</th>
                <th className="py-3 px-4 whitespace-nowrap text-right">
                  Commitments
                </th>
                <th className="py-3 px-4 whitespace-nowrap text-right">
                  Hindsight Memories
                </th>
                <th className="py-3 px-4 whitespace-nowrap">Churn Risk</th>
                <th className="py-3 px-4 whitespace-nowrap text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle text-[13px]">
              {rows.map(({ cust, orderCount, commitmentCount, atRisk, memCount }) => (
                <tr
                  key={cust.id}
                  onClick={() => onSelectCustomer(cust.id)}
                  className="hover:bg-surface-hover/70 transition-colors cursor-pointer"
                >
                  <td className="py-3.5 px-4">
                    <div className="font-headline font-semibold text-on-surface">
                      {cust.name}
                    </div>
                    <div className="font-mono text-[11px] text-on-surface-dim">
                      {cust.email}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span className="px-2 py-0.5 rounded bg-surface-secondary border border-border-strong font-mono text-[11px] text-soft-green">
                      {cust.tier}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap text-on-surface-muted">
                    {cust.city}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-on-surface">
                    {formatUsd(cust.lifetimeValueUsd)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-on-surface-muted">
                    {orderCount}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                    <span className="text-on-surface">{commitmentCount}</span>
                    {atRisk > 0 && (
                      <span className="text-warning ml-1.5">
                        ({atRisk} risk)
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-primary">
                    {memCount}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span
                      className={`font-mono text-[12px] ${
                        cust.churnRisk === 'High'
                          ? 'text-danger'
                          : cust.churnRisk === 'Elevated'
                            ? 'text-warning'
                            : 'text-primary'
                      }`}
                    >
                      {cust.churnRisk}
                    </span>
                  </td>
                  <td
                    className="py-3.5 px-4 text-right whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onSelectCustomer(cust.id)}
                        className="font-label text-[12px] font-semibold text-primary hover:underline cursor-pointer"
                      >
                        Profile →
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenSupport(cust.id)}
                        className="font-label text-[12px] font-semibold text-soft-green hover:text-primary cursor-pointer"
                      >
                        Chat
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td
                    colSpan={9}
                    className="py-8 px-4 text-center text-[13px] text-on-surface-muted"
                  >
                    No customers match the current tier filter or search query.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
