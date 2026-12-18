import React, { useEffect, useRef, useState } from 'react';
import {
  Commitment,
  CommitmentType,
  Customer,
  DepartmentName,
  OrderRecord,
} from '../types/promisekeeper';

interface LogCommitmentModalProps {
  isOpen: boolean;
  customers: Customer[];
  orders: OrderRecord[];
  defaultSlaHours?: number;
  onClose: () => void;
  onCreate: (commitment: Commitment) => void;
}

export const LogCommitmentModal: React.FC<LogCommitmentModalProps> = ({
  isOpen,
  customers,
  orders,
  defaultSlaHours = 24,
  onClose,
  onCreate,
}) => {
  const [selectedCustomerId, setSelectedCustomerId] = useState(
    customers[0]?.id || 'CUS-10428'
  );
  const [type, setType] = useState<CommitmentType>('refund');
  const [department, setDepartment] =
    useState<DepartmentName>('Finance & Payouts');
  const [amountUsd, setAmountUsd] = useState('1499');
  const [slaHours, setSlaHours] = useState(String(defaultSlaHours));
  const [promiseQuote, setPromiseQuote] = useState(
    `“Finance gateway settlement check prioritized for ORD-88421 (₹1,499) within ${defaultSlaHours} hours.”`
  );

  const wasOpenRef = useRef(false);

  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current;
    wasOpenRef.current = isOpen;
    if (!justOpened) return;
    const firstCust = customers[0];
    if (!firstCust) return;
    const firstOrd =
      orders.find((o) => o.customerId === firstCust.id) || orders[0];
    const amt = firstOrd ? firstOrd.refundRequestedUsd || firstOrd.amountUsd : 1499;
    setSelectedCustomerId(firstCust.id);
    setType('refund');
    setDepartment('Finance & Payouts');
    setAmountUsd(String(amt));
    setSlaHours(String(defaultSlaHours));
    if (firstOrd) {
      setPromiseQuote(
        `“Finance gateway settlement check prioritized for ${firstOrd.id} (₹${amt.toLocaleString('en-IN')}) within ${defaultSlaHours} hours.”`
      );
    }
  }, [isOpen, defaultSlaHours, customers, orders]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const selectedCustomer =
    customers.find((c) => c.id === selectedCustomerId) || customers[0];
  const linkedOrder =
    orders.find((o) => o.customerId === selectedCustomer.id) || orders[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Math.max(0, Number(amountUsd) || 0);
    const numericSla = Math.max(1, Number(slaHours) || 24);
    const idNum = Math.floor(4100 + Math.random() * 800);
    const ticketNum = Math.floor(98450 + Math.random() * 500);

    const isGatewayHold =
      (type === 'refund' || type === 'fee_waiver') && !linkedOrder.gatewayVerified;
    const isExpeditedHold = type === 'expedited_shipping';

    const status =
      isGatewayHold || isExpeditedHold ? 'at_risk' : 'pending_verification';

    const recordCheck = isGatewayHold
      ? {
          system: 'Finance Gateway' as const,
          referenceId: linkedOrder.gatewayReferenceId,
          expectedState: `Refund Settled (₹${numericAmount.toLocaleString('en-IN')})`,
          actualState: `${linkedOrder.gatewaySettlementStatus} (Awaiting Verification)`,
          matched: false,
          checkedAt: '2026-12-18 10:34 IST',
        }
      : isExpeditedHold
        ? {
            system: 'Carrier API' as const,
            referenceId: linkedOrder.carrierTracking || `FDX-${idNum}`,
            expectedState: 'Picked Up & In Transit',
            actualState: 'Awaiting Hub Origin Scan',
            matched: false,
            checkedAt: '2026-12-18 10:34 IST',
          }
        : {
            system: 'WMS Fulfillment' as const,
            referenceId: `WMS-EVT-${idNum}`,
            expectedState: 'Queued in Dispatch Batch',
            actualState: 'Queued in Batch #45',
            matched: true,
            checkedAt: '2026-12-18 10:34 IST',
          };

    const newCommitment: Commitment = {
      id: `CMT-${idNum}`,
      customerId: selectedCustomer.id,
      ticketId: `TKT-${ticketNum}`,
      orderId: linkedOrder.id,
      customerName: selectedCustomer.name,
      customerEmail: selectedCustomer.email,
      customerTier: selectedCustomer.tier,
      promisedBy: 'Ananya Rao (Support Manager)',
      promisedByType: 'human',
      promiseQuote: promiseQuote.trim(),
      type,
      amountUsd: numericAmount,
      slaHours: numericSla,
      department,
      status,
      createdAt: '2026-12-18 10:34 IST',
      dueAt: `Due Today (${numericSla}h SLA)`,
      slaRemainingLabel: `${numericSla}h 00m left`,
      bottleneckTag: isGatewayHold
        ? 'Finance Gateway Settlement Pending'
        : isExpeditedHold
          ? 'Logistics Express Replacement — Missing Carrier Scan'
          : undefined,
      recordCheck,
      recallHistory: [
        {
          id: `mem-new-${idNum}-${Date.now()}`,
          phase: 'Retain',
          timestamp: '2026-12-18 10:34 IST',
          channel: 'Live Chat',
          summary: `Retained ${type} commitment (${numericSla}h SLA · ${department})`,
          detail: promiseQuote.trim(),
        },
        {
          id: `mem-chk-${idNum}-${Date.now()}`,
          phase: 'Recall',
          timestamp: '2026-12-18 10:34 IST',
          channel: 'System Event',
          summary: recordCheck.matched
            ? `Matched live ${recordCheck.system} record`
            : `Flagged unverified gateway/carrier state: ${recordCheck.actualState}`,
          detail: `Reference ${recordCheck.referenceId} linked to ${linkedOrder.id}.`,
        },
      ],
      managerNotes: [],
      syntheticDemo: true,
    };

    onCreate(newCommitment);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="log-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-surface-card border border-border-strong rounded-lg p-6 flex flex-col gap-5">
        <div className="flex items-start justify-between gap-4 pb-3 border-b border-border-subtle">
          <div>
            <h2
              id="log-modal-title"
              className="font-headline text-[18px] font-semibold text-on-surface"
            >
              Log &amp; Verify Customer Commitment
            </h2>
            <p className="font-body text-[12px] text-on-surface-muted mt-0.5">
              Retains the commitment in Hindsight memory and updates Main
              Dashboard &amp; Tracker KPIs.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-on-surface-muted hover:text-on-surface p-1 cursor-pointer"
            aria-label="Close modal"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-[12px] font-semibold text-on-surface">
                Customer (Synthetic Demo)
              </span>
              <select
                value={selectedCustomerId}
                onChange={(e) => {
                  const cid = e.target.value;
                  setSelectedCustomerId(cid);
                  const ord = orders.find((o) => o.customerId === cid);
                  if (ord) {
                    const amt = ord.refundRequestedUsd || ord.amountUsd;
                    setAmountUsd(String(amt));
                    setPromiseQuote(
                      `“Finance gateway settlement check prioritized for ${ord.id} (₹${amt.toLocaleString('en-IN')}) within ${slaHours} hours.”`
                    );
                  }
                }}
                className="px-3 py-2 rounded bg-surface-secondary border border-border-subtle text-on-surface font-body text-[13px] focus:outline-none focus:border-primary"
              >
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.tier})
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-[12px] font-semibold text-on-surface">
                Linked Order
              </span>
              <div className="px-3 py-2 rounded bg-surface-secondary border border-border-subtle font-mono text-[13px] text-soft-green">
                {linkedOrder.id} ·{' '}
                {linkedOrder.gatewayVerified ? 'Verified' : 'Unverified'}
              </div>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-[12px] font-semibold text-on-surface">
                Commitment Type
              </span>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as CommitmentType)}
                className="px-3 py-2 rounded bg-surface-secondary border border-border-subtle text-on-surface font-body text-[13px] focus:outline-none focus:border-primary"
              >
                <option value="refund">Refund</option>
                <option value="replacement">Replacement</option>
                <option value="expedited_shipping">Expedited Shipping</option>
                <option value="fee_waiver">Fee Waiver</option>
                <option value="escalation_callback">Escalation Callback</option>
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-[12px] font-semibold text-on-surface">
                Department
              </span>
              <select
                value={department}
                onChange={(e) =>
                  setDepartment(e.target.value as DepartmentName)
                }
                className="px-3 py-2 rounded bg-surface-secondary border border-border-subtle text-on-surface font-body text-[13px] focus:outline-none focus:border-primary"
              >
                <option value="Finance & Payouts">Finance &amp; Payouts</option>
                <option value="Logistics & 3PL">Logistics &amp; 3PL</option>
                <option value="Support Tier-2">Support Tier-2</option>
                <option value="Billing Ops">Billing Ops</option>
                <option value="Customs & Trade">Customs &amp; Trade</option>
              </select>
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-[12px] font-semibold text-on-surface">
                  Amount (₹)
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={amountUsd}
                  onChange={(e) => setAmountUsd(e.target.value)}
                  className="px-2.5 py-2 rounded bg-surface-secondary border border-border-subtle text-on-surface font-mono text-[13px] tabular-nums focus:outline-none focus:border-primary"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-[12px] font-semibold text-on-surface">
                  SLA (h)
                </span>
                <input
                  type="number"
                  min="1"
                  max="168"
                  required
                  value={slaHours}
                  onChange={(e) => setSlaHours(e.target.value)}
                  className="px-2.5 py-2 rounded bg-surface-secondary border border-border-subtle text-on-surface font-mono text-[13px] tabular-nums focus:outline-none focus:border-primary"
                />
              </label>
            </div>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-[12px] font-semibold text-on-surface">
              Promise Statement (Retained Verbatim)
            </span>
            <textarea
              rows={3}
              required
              value={promiseQuote}
              onChange={(e) => setPromiseQuote(e.target.value)}
              className="px-3 py-2 rounded bg-surface-secondary border border-border-subtle text-on-surface font-body text-[13px] focus:outline-none focus:border-primary"
            />
          </label>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-border-subtle">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded bg-surface-secondary border border-border-subtle text-on-surface-muted hover:text-on-surface font-label text-[13px] font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-primary text-on-primary hover:bg-secondary font-label text-[13px] font-semibold cursor-pointer"
            >
              Retain &amp; Run Live Check
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
