import React from 'react';
import {
  BottleneckCluster,
  Commitment,
  OrderRecord,
  ReflectRule,
} from '../types/promisekeeper';
import { reflectOnResolutions } from '../utils/hindsightEngine';
import { formatUsd } from './StatusHelpers';

interface ResolutionIntelligenceViewProps {
  commitments: Commitment[];
  orders: OrderRecord[];
  reflectRules: ReflectRule[];
  bottlenecks: BottleneckCluster[];
  onToggleReflectRule: (ruleId: string) => void;
  onToggleGuardrail: (bottleneckId: string) => void;
  onInspectCluster: (title: string) => void;
  onRunReflectSynthesis: () => Promise<void>;
  reflectLoading: boolean;
  reflectError: string | null;
}

export const ResolutionIntelligenceView: React.FC<
  ResolutionIntelligenceViewProps
> = ({
  commitments,
  orders,
  reflectRules,
  bottlenecks,
  onToggleReflectRule,
  onToggleGuardrail,
  onInspectCluster,
  onRunReflectSynthesis,
  reflectLoading,
  reflectError,
}) => {
  const analysis = reflectOnResolutions({
    commitments,
    orders,
    existingRules: reflectRules,
  });

  return (
    <div className="flex flex-col gap-6">
      {/* Header + Live Gemini Reflect Trigger */}
      <section className="bg-surface-card border border-border-strong rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-headline text-[18px] font-semibold text-on-surface">
              Resolution Intelligence (Hindsight Reflect)
            </h2>
            <span className="px-2 py-0.5 rounded bg-primary-container/70 text-primary font-mono text-[11px]">
              Explainable Policy Engine
            </span>
          </div>
          <p className="font-body text-[13px] text-on-surface-muted mt-1">
            Compares failed vs. verified resolutions across live gateway records
            to synthesize guardrails before support replies are sent.
          </p>
        </div>

        <button
          type="button"
          onClick={onRunReflectSynthesis}
          disabled={reflectLoading}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded bg-primary text-on-primary hover:bg-secondary disabled:opacity-60 font-label text-[13px] font-semibold cursor-pointer whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-[18px]">
            auto_awesome
          </span>
          <span>
            {reflectLoading
              ? 'Synthesizing New Rule...'
              : 'Analyze & Synthesize with Gemini 2.5'}
          </span>
        </button>
      </section>

      {reflectError && (
        <div
          role="alert"
          className="p-3.5 rounded bg-danger-container/80 border border-danger/40 text-[13px] text-on-danger-container"
        >
          {reflectError}
        </div>
      )}

      {/* Resolution Outcome Counts (Baseline + Live Store Delta) */}
      <section
        aria-label="Resolution outcome summary"
        className="grid grid-cols-1 sm:grid-cols-3 gap-4"
      >
        <div className="bg-surface-card border border-primary/35 rounded-lg p-4 flex items-center justify-between gap-3">
          <div>
            <span className="font-label text-[12px] text-on-surface-muted block">
              Successful Resolutions
            </span>
            <span className="font-headline text-[26px] font-bold text-primary tabular-nums">
              {analysis.baselineSuccessfulCount}
            </span>
          </div>
          <span className="font-mono text-[11px] text-soft-green">
            Gateway Verified
          </span>
        </div>

        <div className="bg-surface-card border border-warning/35 rounded-lg p-4 flex items-center justify-between gap-3">
          <div>
            <span className="font-label text-[12px] text-on-surface-muted block">
              Partial / Pending Verification
            </span>
            <span className="font-headline text-[26px] font-bold text-warning tabular-nums">
              {analysis.baselinePartialCount}
            </span>
          </div>
          <span className="font-mono text-[11px] text-warning">
            Awaiting Settlement
          </span>
        </div>

        <div className="bg-surface-card border border-danger/35 rounded-lg p-4 flex items-center justify-between gap-3">
          <div>
            <span className="font-label text-[12px] text-on-surface-muted block">
              Failed / SLA Breached
            </span>
            <span className="font-headline text-[26px] font-bold text-danger tabular-nums">
              {analysis.baselineFailedCount}
            </span>
          </div>
          <span className="font-mono text-[11px] text-danger">
            Rule #RL-108 Target
          </span>
        </div>
      </section>

      {/* Failed vs Successful Side-by-Side Comparison */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-surface-card border border-danger/35 rounded-lg p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="font-headline text-[15px] font-semibold text-danger flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]">
                report
              </span>
              Failed / Unverified Pattern ({analysis.failedCases.length})
            </span>
            <span className="font-mono text-[11px] text-warning tabular-nums">
              {formatUsd(analysis.unverifiedRefundExposureUsd)} unverified
            </span>
          </div>
          <div className="flex flex-col gap-2.5">
            {analysis.failedCases.slice(0, 3).map((fc) => (
              <div
                key={fc.id}
                className="p-3 rounded bg-surface-secondary border border-border-subtle flex flex-col gap-1"
              >
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="text-warning">
                    {fc.id} · {fc.customerName} ({fc.orderId})
                  </span>
                  <span className="text-danger">{fc.status.toUpperCase()}</span>
                </div>
                <p className="font-body text-[12px] text-on-surface-muted">
                  {fc.recordCheck.actualState} — {fc.promiseQuote}
                </p>
              </div>
            ))}
            {analysis.failedCases.length === 0 && (
              <div className="p-3 rounded bg-surface-secondary border border-border-subtle text-[12px] text-primary">
                All active commitments are currently verified or awaiting normal SLA settlement.
              </div>
            )}
          </div>
        </div>

        <div className="bg-surface-card border border-primary/35 rounded-lg p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="font-headline text-[15px] font-semibold text-primary flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]">
                verified
              </span>
              Verified Benchmark Pattern ({analysis.successfulCases.length})
            </span>
            <span className="font-mono text-[11px] text-soft-green">
              Gateway Checked First
            </span>
          </div>
          <div className="flex flex-col gap-2.5">
            {analysis.successfulCases.slice(0, 3).map((sc) => (
              <div
                key={sc.id}
                className="p-3 rounded bg-surface-secondary border border-border-subtle flex flex-col gap-1"
              >
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="text-soft-green">
                    {sc.id} · {sc.customerName} ({sc.orderId})
                  </span>
                  <span className="text-primary">VERIFIED</span>
                </div>
                <p className="font-body text-[12px] text-on-surface-muted">
                  {sc.recordCheck.actualState} — {sc.promiseQuote}
                </p>
              </div>
            ))}
            {analysis.successfulCases.length === 0 && (
              <div className="p-3 rounded bg-surface-secondary border border-border-subtle text-[12px] text-on-surface-muted">
                No verified benchmark settlements recorded yet.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Explainable Reflect Rules */}
      <section className="flex flex-col gap-4">
        <h3 className="font-headline text-[16px] font-semibold text-on-surface">
          Explainable Resolution Rules Learned ({reflectRules.length})
        </h3>
        <div className="flex flex-col gap-4">
          {reflectRules.map((rule) => (
            <article
              key={rule.id}
              className="bg-surface-card border border-border-subtle rounded-lg p-5 flex flex-col gap-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 font-mono text-[11px] text-soft-green">
                    <span>{rule.id}</span>
                    <span>·</span>
                    <span>{rule.department}</span>
                    <span>·</span>
                    <span className="text-primary">
                      {rule.confidencePct}% confidence
                    </span>
                    <span>·</span>
                    <span>{rule.impactMetric}</span>
                  </div>
                  <h4 className="font-headline text-[16px] font-semibold text-on-surface mt-1">
                    {rule.title}
                  </h4>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleReflectRule(rule.id)}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded border font-label text-[12px] font-semibold cursor-pointer ${
                    rule.guardrailEnabled
                      ? 'bg-primary-container/70 border-primary/50 text-primary'
                      : 'bg-surface-secondary border-border-strong text-on-surface-muted'
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px]">
                    {rule.guardrailEnabled ? 'toggle_on' : 'toggle_off'}
                  </span>
                  <span>
                    {rule.guardrailEnabled ? 'Enforced in Chat' : 'Disabled'}
                  </span>
                </button>
              </div>

              <p className="font-body text-[13px] text-on-surface leading-[20px]">
                {rule.ruleStatement}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[12px]">
                <div className="p-3 rounded bg-surface-secondary border border-danger/25">
                  <span className="font-mono text-[11px] text-danger block mb-1">
                    Failed Evidence: {rule.failedCaseRef}
                  </span>
                  <p className="text-on-surface-muted">{rule.failedSummary}</p>
                </div>
                <div className="p-3 rounded bg-surface-secondary border border-primary/25">
                  <span className="font-mono text-[11px] text-primary block mb-1">
                    Successful Evidence: {rule.successfulCaseRef}
                  </span>
                  <p className="text-on-surface-muted">
                    {rule.successfulSummary}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Bottleneck Clusters */}
      <section className="flex flex-col gap-4">
        <h3 className="font-headline text-[16px] font-semibold text-on-surface">
          Recurring Operational Bottleneck Clusters
        </h3>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {bottlenecks.map((cluster) => (
            <article
              key={cluster.id}
              className="bg-surface-card border border-border-subtle rounded-lg p-4 flex flex-col justify-between gap-4"
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span
                    className={
                      cluster.severity === 'critical'
                        ? 'text-danger'
                        : 'text-warning'
                    }
                  >
                    {cluster.severity.toUpperCase()} · {cluster.category}
                  </span>
                  <span className="text-warning tabular-nums">
                    {formatUsd(cluster.exposureUsd)}
                  </span>
                </div>
                <h4 className="font-headline text-[14px] font-semibold text-on-surface">
                  {cluster.title}
                </h4>
                <p className="font-body text-[12px] text-on-surface-muted">
                  {cluster.rootCause}
                </p>
              </div>
              <div className="flex items-center justify-between gap-2 pt-3 border-t border-border-subtle">
                <button
                  type="button"
                  onClick={() => onToggleGuardrail(cluster.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border font-label text-[11px] font-semibold cursor-pointer ${
                    cluster.guardrailEnabled
                      ? 'bg-primary-container/70 border-primary/45 text-primary'
                      : 'bg-surface-secondary border-border-strong text-on-surface-muted'
                  }`}
                >
                  <span>
                    {cluster.guardrailEnabled ? 'Guardrail On' : 'Enable'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onInspectCluster(cluster.title)}
                  className="font-label text-[11px] font-semibold text-soft-green hover:text-primary cursor-pointer"
                >
                  Filter Tickets →
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};
