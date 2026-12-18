import React from 'react';
import {
  CommitmentStatus,
  CommitmentType,
  GatewaySettlementStatus,
} from '../types/promisekeeper';

export const STATUS_CONFIG: Record<
  CommitmentStatus,
  { label: string; icon: string; textClass: string; bgClass: string }
> = {
  verified: {
    label: 'Verified Completed',
    icon: 'verified',
    textClass: 'text-primary',
    bgClass: 'bg-primary-container/60 border-border-strong',
  },
  pending_verification: {
    label: 'Pending Verification',
    icon: 'schedule',
    textClass: 'text-warning',
    bgClass: 'bg-warning-container/60 border-warning/35',
  },
  at_risk: {
    label: 'At Risk',
    icon: 'warning',
    textClass: 'text-warning',
    bgClass: 'bg-warning-container/70 border-warning/35',
  },
  breached: {
    label: 'Overdue',
    icon: 'error',
    textClass: 'text-danger',
    bgClass: 'bg-danger-container/70 border-danger/40',
  },
};

export const TYPE_LABELS: Record<CommitmentType, string> = {
  refund: 'Refund',
  replacement: 'Replacement',
  expedited_shipping: 'Express Replacement',
  fee_waiver: 'Store Credit',
  escalation_callback: 'Escalation Callback',
};

export const GATEWAY_STATUS_META: Record<
  GatewaySettlementStatus,
  { label: string; textClass: string; badgeClass: string; icon: string }
> = {
  settled: {
    label: 'Verified · Paid / Settled',
    textClass: 'text-primary',
    badgeClass: 'bg-primary-container/70 border-primary/40 text-primary',
    icon: 'verified',
  },
  pending_settlement: {
    label: 'Refund Pending (gatewayVerified: false)',
    textClass: 'text-warning',
    badgeClass: 'bg-warning-container/60 border-warning/40 text-warning',
    icon: 'hourglass_top',
  },
  hold_requires_approval: {
    label: 'Refund Pending (gatewayVerified: false)',
    textClass: 'text-warning',
    badgeClass: 'bg-warning-container/60 border-warning/40 text-warning',
    icon: 'gpp_maybe',
  },
  not_initiated: {
    label: 'Refund Pending · Not Initiated',
    textClass: 'text-danger',
    badgeClass: 'bg-danger-container/60 border-danger/40 text-danger',
    icon: 'cancel',
  },
};

export const StatusLabel: React.FC<{
  status: CommitmentStatus;
  subtleOverdue?: boolean;
}> = ({ status, subtleOverdue = false }) => {
  const cfg = STATUS_CONFIG[status];
  const textClass =
    subtleOverdue && status === 'breached' ? 'text-warning' : cfg.textClass;
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-[12px] font-medium whitespace-nowrap ${textClass}`}
    >
      <span
        className="material-symbols-outlined text-[15px]"
        aria-hidden="true"
      >
        {cfg.icon}
      </span>
      <span>{cfg.label}</span>
    </span>
  );
};

export const GatewayStatusBadge: React.FC<{
  status: GatewaySettlementStatus;
  verified: boolean;
}> = ({ status, verified }) => {
  const meta = GATEWAY_STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border font-mono text-[11px] font-medium whitespace-nowrap ${
        verified ? GATEWAY_STATUS_META.settled.badgeClass : meta.badgeClass
      }`}
    >
      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
        {verified ? 'verified' : meta.icon}
      </span>
      <span>{verified ? 'Gateway Verified · Completed' : meta.label}</span>
    </span>
  );
};

export function formatUsd(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}
