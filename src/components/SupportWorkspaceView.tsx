import React, { useMemo, useState } from 'react';
import {
  Commitment,
  CommitmentType,
  Customer,
  DepartmentName,
  HindsightMemoryEntry,
  OrderRecord,
  ReflectRule,
  SupportThread,
} from '../types/promisekeeper';
import { apiUrl } from '../utils/api';
import { recallRelevantMemories } from '../utils/hindsightEngine';
import { GatewayStatusBadge, StatusLabel, formatUsd } from './StatusHelpers';

interface SupportWorkspaceViewProps {
  customers: Customer[];
  orders: OrderRecord[];
  commitments: Commitment[];
  threads: SupportThread[];
  memories: HindsightMemoryEntry[];
  reflectRules: ReflectRule[];
  block48hEnabled?: boolean;
  selectedCustomerId: string;
  onSelectCustomer: (customerId: string) => void;
  onSendMessage: (params: {
    threadId: string;
    sender: 'customer' | 'agent' | 'ai_copilot';
    text: string;
    aiExtracted?: {
      complaintSummary?: string;
      hasPromise?: boolean;
      promiseSummary?: string;
      promiseType?: string;
      amountUsd?: number;
      slaHours?: number;
      department?: string;
      outcomeNote?: string;
    };
  }) => void;
  onCreateCommitmentFromChat: (params: {
    customer: Customer;
    order: OrderRecord;
    promiseQuote: string;
    type: CommitmentType;
    amountUsd: number;
    slaHours: number;
    department: DepartmentName;
  }) => void;
  onVerifyGatewayOrder: (orderId: string) => void;
  onVerifyCommitment: (commitmentId: string) => void;
  onOpenOrder: (orderId: string) => void;
  onOpenCustomerProfile: (customerId: string) => void;
}

interface GeminiReplyResponse {
  model: string;
  suggestedReply: string;
  suggestedQuickReplies: string[];
  retainedObservation: {
    complaintSummary: string;
    hasPromise: boolean;
    promiseSummary: string;
    promiseType: string;
    amountUsd: number;
    slaHours: number;
    department: string;
    outcomeNote: string;
  };
  guardrailChecks: string[];
}

export const SupportWorkspaceView: React.FC<SupportWorkspaceViewProps> = ({
  customers,
  orders,
  commitments,
  threads,
  memories,
  reflectRules,
  block48hEnabled = true,
  selectedCustomerId,
  onSelectCustomer,
  onSendMessage,
  onCreateCommitmentFromChat,
  onVerifyGatewayOrder,
  onVerifyCommitment,
  onOpenOrder,
  onOpenCustomerProfile,
}) => {
  const [composerText, setComposerText] = useState('');
  const [composerRole, setComposerRole] = useState<'agent' | 'customer'>('agent');
  const [queueFilter, setQueueFilter] = useState<'all' | 'unverified' | 'urgent'>('all');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiSuggestion, setAiSuggestion] = useState<GeminiReplyResponse | null>(
    null
  );

  const filteredThreads = useMemo(() => {
    return threads.filter((thr) => {
      if (queueFilter === 'urgent') return thr.priority === 'Urgent' || thr.priority === 'High';
      if (queueFilter === 'unverified') {
        const ord = orders.find((o) => o.id === thr.orderId);
        return Boolean(ord && !ord.gatewayVerified);
      }
      return true;
    });
  }, [threads, orders, queueFilter]);

  const activeThread = useMemo(() => {
    return (
      threads.find((t) => t.customerId === selectedCustomerId) || threads[0]
    );
  }, [threads, selectedCustomerId]);

  const activeCustomer = useMemo(() => {
    return (
      customers.find((c) => c.id === activeThread.customerId) || customers[0]
    );
  }, [customers, activeThread]);

  const activeOrder = useMemo(() => {
    return (
      orders.find((o) => o.id === activeThread.orderId) ||
      orders.find((o) => o.customerId === activeCustomer.id) ||
      orders[0]
    );
  }, [orders, activeThread, activeCustomer]);

  const customerCommitments = useMemo(
    () => commitments.filter((c) => c.customerId === activeCustomer.id),
    [commitments, activeCustomer]
  );

  const latestMessageText = useMemo(() => {
    const last = activeThread.messages[activeThread.messages.length - 1];
    return `${activeThread.subject} ${last?.text || ''} ${composerText}`;
  }, [activeThread, composerText]);

  const recalledMemories = useMemo(() => {
    return recallRelevantMemories({
      customerId: activeCustomer.id,
      orderId: activeOrder.id,
      queryText: latestMessageText,
      memories,
      commitments,
    });
  }, [activeCustomer.id, activeOrder.id, latestMessageText, memories, commitments]);

  const showWait48hWarning = useMemo(() => {
    const rl108Active = reflectRules.some(
      (r) => r.id === 'Rule #RL-108' && r.guardrailEnabled
    );
    if (!block48hEnabled || !rl108Active) return false;
    const lower = composerText.toLowerCase();
    return (
      !activeOrder.gatewayVerified &&
      (lower.includes('48 hour') ||
        lower.includes('48h') ||
        lower.includes('refund completed') ||
        lower.includes('refund is settled'))
    );
  }, [composerText, activeOrder.gatewayVerified, block48hEnabled, reflectRules]);

  const handleGenerateGeminiReply = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const response = await fetch(apiUrl('/api/support/reply'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer: activeCustomer,
          order: activeOrder,
          commitments: customerCommitments,
          recalledMemories,
          reflectRules: reflectRules.filter((r) => r.guardrailEnabled),
          conversation: activeThread.messages,
          draftInstruction: composerText.trim() || undefined,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to generate AI reply.');
      }
      setAiSuggestion(data as GeminiReplyResponse);
      if (data.suggestedReply) {
        setComposerText(data.suggestedReply);
        setComposerRole('agent');
      }
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : 'Unable to reach Gemini 2.5 Flash service.'
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!composerText.trim()) return;
    onSendMessage({
      threadId: activeThread.id,
      sender: composerRole === 'customer' ? 'customer' : aiSuggestion ? 'ai_copilot' : 'agent',
      text: composerText.trim(),
      aiExtracted: aiSuggestion?.retainedObservation,
    });
    setComposerText('');
    setAiSuggestion(null);
  };

  const handleExtractAndLogPromise = () => {
    const obs = aiSuggestion?.retainedObservation;
    const quote =
      composerText.trim() ||
      obs?.promiseSummary ||
      `Escalated Finance gateway verification for ${activeOrder.id} within 12 hours.`;

    const validType: CommitmentType =
      obs?.promiseType === 'replacement' ||
      obs?.promiseType === 'expedited_shipping' ||
      obs?.promiseType === 'fee_waiver' ||
      obs?.promiseType === 'escalation_callback'
        ? obs.promiseType
        : 'refund';

    const validDept: DepartmentName =
      obs?.department === 'Logistics & 3PL' ||
      obs?.department === 'Billing Ops' ||
      obs?.department === 'Customs & Trade' ||
      obs?.department === 'Support Tier-2'
        ? obs.department
        : 'Finance & Payouts';

    onCreateCommitmentFromChat({
      customer: activeCustomer,
      order: activeOrder,
      promiseQuote: `“${quote.replace(/^["“]|["”]$/g, '')}”`,
      type: validType,
      amountUsd: obs?.amountUsd && obs.amountUsd > 0 ? obs.amountUsd : activeOrder.refundRequestedUsd || activeOrder.amountUsd,
      slaHours: obs?.slaHours && obs.slaHours > 0 ? obs.slaHours : 12,
      department: validDept,
    });
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      {/* Left: Customer Thread List */}
      <aside className="xl:col-span-3 bg-surface-card border border-border-subtle rounded-lg overflow-hidden">
        <div className="p-4 border-b border-border-subtle flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-headline text-[15px] font-semibold text-on-surface">
                Support Conversations
              </h2>
              <span className="font-mono text-[11px] text-on-surface-dim">
                Synthetic Demo Queue · {filteredThreads.length}
              </span>
            </div>
            <span className="px-2 py-0.5 rounded bg-primary-container/70 text-primary font-mono text-[11px] shrink-0">
              Retain Live
            </span>
          </div>

          <div className="flex items-center gap-1 p-1 rounded bg-surface-secondary border border-border-subtle">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'unverified', label: 'Unverified' },
                { id: 'urgent', label: 'Urgent' },
              ] as const
            ).map((qf) => (
              <button
                key={qf.id}
                type="button"
                onClick={() => setQueueFilter(qf.id)}
                className={`flex-1 px-2 py-1 rounded-sm font-label text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                  queueFilter === qf.id
                    ? 'bg-primary-container text-primary'
                    : 'text-on-surface-muted hover:text-on-surface'
                }`}
              >
                {qf.label}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-border-subtle">
          {filteredThreads.map((thr) => {
            const cust = customers.find((c) => c.id === thr.customerId);
            const ord = orders.find((o) => o.id === thr.orderId);
            const isActive = thr.id === activeThread.id;
            return (
              <button
                key={thr.id}
                type="button"
                onClick={() => {
                  onSelectCustomer(thr.customerId);
                  setComposerText('');
                  setAiSuggestion(null);
                  setAiError(null);
                }}
                className={`w-full text-left p-3.5 transition-colors cursor-pointer flex flex-col gap-1.5 ${
                  isActive ? 'bg-surface-glass/90' : 'hover:bg-surface-hover/70'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-headline text-[13px] font-semibold text-on-surface truncate">
                    {cust?.name || thr.customerId}
                  </span>
                  <span
                    className={`font-mono text-[11px] tabular-nums shrink-0 ${
                      thr.priority === 'Urgent'
                        ? 'text-danger'
                        : thr.priority === 'High'
                          ? 'text-warning'
                          : 'text-soft-green'
                    }`}
                  >
                    {thr.priority}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 font-mono text-[11px] text-soft-green tabular-nums">
                  <span>{thr.orderId}</span>
                  <span className="text-on-surface-dim">·</span>
                  <span>{thr.channel}</span>
                  {ord && !ord.gatewayVerified && (
                    <span className="text-warning">· Unverified</span>
                  )}
                </div>
                <p className="font-body text-[12px] text-on-surface-muted line-clamp-2">
                  {thr.subject}
                </p>
              </button>
            );
          })}
          {filteredThreads.length === 0 && (
            <div className="p-6 text-center text-[12px] text-on-surface-muted">
              No conversations match this filter.
            </div>
          )}
        </div>
      </aside>

      {/* Center: Live Chat Timeline & Gemini 2.5 Flash Composer */}
      <section className="xl:col-span-5 bg-surface-card border border-border-subtle rounded-lg flex flex-col overflow-hidden">
        <header className="p-4 border-b border-border-subtle flex flex-wrap items-center justify-between gap-3 bg-surface-secondary">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => onOpenCustomerProfile(activeCustomer.id)}
                className="font-headline text-[16px] font-semibold text-on-surface hover:text-primary cursor-pointer"
              >
                {activeCustomer.name}
              </button>
              <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-surface-card border border-border-strong text-soft-green">
                {activeCustomer.tier}
              </span>
              <span className="font-mono text-[11px] text-on-surface-dim tabular-nums">
                {activeThread.ticketId}
              </span>
            </div>
            <p className="font-body text-[12px] text-on-surface-muted truncate mt-0.5">
              {activeThread.subject}
            </p>
          </div>

          <button
            type="button"
            onClick={handleGenerateGeminiReply}
            disabled={aiLoading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-primary text-on-primary hover:bg-secondary disabled:opacity-60 font-label text-[12px] font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-[16px]">
              auto_awesome
            </span>
            <span>
              {aiLoading ? 'Recalling & Drafting...' : 'Draft with Gemini 2.5'}
            </span>
          </button>
        </header>

        {/* Messages Stream */}
        <div className="p-4 flex flex-col gap-3 max-h-[380px] overflow-y-auto bg-surface-base/40">
          {activeThread.messages.map((msg) => {
            const isCustomer = msg.sender === 'customer';
            return (
              <div
                key={msg.id}
                className={`flex flex-col gap-1 max-w-[90%] ${
                  isCustomer ? 'self-start' : 'self-end items-end'
                }`}
              >
                <div
                  className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono text-on-surface-dim ${
                    isCustomer ? '' : 'justify-end'
                  }`}
                >
                  <span
                    className={
                      isCustomer
                        ? 'text-on-surface-muted'
                        : msg.sender === 'ai_copilot'
                          ? 'text-primary'
                          : 'text-soft-green'
                    }
                  >
                    {msg.senderName}
                  </span>
                  <span>·</span>
                  <span className="tabular-nums">{msg.timestamp}</span>
                  {msg.retainedMemoryId && (
                    <span className="text-primary">· Retained</span>
                  )}
                </div>
                <div
                  className={`px-3.5 py-2.5 rounded-md border text-[13px] leading-[19px] font-body ${
                    isCustomer
                      ? 'bg-surface-secondary border-border-subtle text-on-surface'
                      : 'bg-primary-container/55 border-border-strong text-on-surface'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            );
          })}
        </div>

        {/* Gemini Error Banner */}
        {aiError && (
          <div
            role="alert"
            className="mx-4 mt-3 p-3 rounded bg-danger-container/80 border border-danger/40 text-[12px] text-on-danger-container flex items-start gap-2"
          >
            <span className="material-symbols-outlined text-[16px] shrink-0 mt-0.5">
              error
            </span>
            <span>{aiError}</span>
          </div>
        )}

        {/* Gemini Suggested Quick Replies & Retained Signal Preview */}
        {aiSuggestion && (
          <div className="mx-4 mt-3 p-3 rounded-md bg-surface-glass/80 border border-border-strong flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
              <span className="text-primary">
                {aiSuggestion.model === 'synthetic-demo-fallback'
                  ? 'Synthetic Demo Reply (Add GEMINI_API_KEY in Secrets for live Gemini 2.5)'
                  : `Gemini (${aiSuggestion.model}) · Grounded in Gateway + Hindsight`}
              </span>
              {aiSuggestion.retainedObservation.hasPromise && (
                <span className="text-soft-green">
                  Promise Detected: {formatUsd(aiSuggestion.retainedObservation.amountUsd)} ·{' '}
                  {aiSuggestion.retainedObservation.slaHours}h
                </span>
              )}
            </div>
            {aiSuggestion.suggestedQuickReplies.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {aiSuggestion.suggestedQuickReplies.map((qr, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setComposerText(qr)}
                    className="px-2.5 py-1 rounded bg-surface-secondary border border-border-subtle hover:border-primary text-[11px] text-on-surface-muted hover:text-on-surface text-left cursor-pointer"
                  >
                    {qr}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Reflect Guardrail Warning if Agent types 48h wait / completed refund while unverified */}
        {showWait48hWarning && (
          <div className="mx-4 mt-3 p-3 rounded bg-warning-container/70 border border-warning/45 text-[12px] text-on-warning-container flex items-start gap-2">
            <span className="material-symbols-outlined text-[17px] text-warning shrink-0">
              shield
            </span>
            <span>
              <strong>Hindsight Reflect Guardrail:</strong> Order{' '}
              {activeOrder.id} is{' '}
              <span className="font-mono">{activeOrder.gatewaySettlementStatus}</span>{' '}
              (unverified). Do not promise a 48-hour wait or mark this refund
              completed before checking Finance gateway settlement.
            </span>
          </div>
        )}

        {/* Message Composer */}
        <form
          onSubmit={handleSend}
          className="p-4 border-t border-border-subtle flex flex-col gap-3 bg-surface-secondary"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 p-1 rounded bg-surface-base border border-border-subtle">
              <button
                type="button"
                onClick={() => setComposerRole('agent')}
                className={`px-2.5 py-1 rounded-sm font-label text-[11px] font-semibold cursor-pointer ${
                  composerRole === 'agent'
                    ? 'bg-primary-container text-primary'
                    : 'text-on-surface-muted hover:text-on-surface'
                }`}
              >
                Reply as Agent
              </button>
              <button
                type="button"
                onClick={() => setComposerRole('customer')}
                className={`px-2.5 py-1 rounded-sm font-label text-[11px] font-semibold cursor-pointer ${
                  composerRole === 'customer'
                    ? 'bg-surface-glass text-soft-green'
                    : 'text-on-surface-muted hover:text-on-surface'
                }`}
              >
                Simulate Customer Message
              </button>
            </div>

            <button
              type="button"
              onClick={handleExtractAndLogPromise}
              className="inline-flex items-center gap-1 text-[12px] font-label font-semibold text-soft-green hover:text-primary cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[15px]">
                add_task
              </span>
              <span>Create Commitment</span>
            </button>
          </div>

          <textarea
            rows={3}
            value={composerText}
            onChange={(e) => setComposerText(e.target.value)}
            placeholder={
              composerRole === 'agent'
                ? 'Write verified reply or click "Draft with Gemini 2.5"...'
                : 'Simulate follow-up complaint from customer to test Hindsight Retain...'
            }
            className="w-full px-3.5 py-2.5 rounded bg-surface-base border border-border-subtle text-on-surface placeholder:text-on-surface-dim font-body text-[13px] focus:outline-none focus:border-primary"
          />

          <div className="flex items-center justify-between gap-3">
            <span className="font-mono text-[11px] text-on-surface-dim">
              Retain extracts complaints, promises &amp; SLAs automatically on send.
            </span>
            <button
              type="submit"
              disabled={!composerText.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-primary text-on-primary hover:bg-secondary disabled:opacity-50 disabled:cursor-not-allowed font-label text-[12px] font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Send &amp; Retain</span>
              <span className="material-symbols-outlined text-[16px]">send</span>
            </button>
          </div>
        </form>
      </section>

      {/* Right: Separated Authoritative Gateway Record vs. AI-Recalled Hindsight Memory */}
      <aside className="xl:col-span-4 flex flex-col gap-4">
        {/* Panel 1: AUTHORITATIVE BUSINESS / GATEWAY RECORD */}
        <section className="bg-surface-card border border-border-strong rounded-lg p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-border-subtle">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px] text-primary">
                verified_user
              </span>
              <div>
                <h3 className="font-headline text-[14px] font-semibold text-on-surface">
                  Verified Business &amp; Gateway Record
                </h3>
                <span className="font-mono text-[10px] text-on-surface-dim uppercase tracking-wider">
                  Authoritative Ledger · Not AI Memory
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenOrder(activeOrder.id)}
              className="font-label text-[11px] font-semibold text-soft-green hover:text-primary cursor-pointer whitespace-nowrap"
            >
              Open Order →
            </button>
          </div>

          <div className="bg-surface-secondary border border-border-subtle rounded p-3 flex flex-col gap-2 text-[12px]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-soft-green tabular-nums">
                {activeOrder.id}
              </span>
              <GatewayStatusBadge
                status={activeOrder.gatewaySettlementStatus}
                verified={activeOrder.gatewayVerified}
              />
            </div>

            <div className="text-on-surface font-medium">
              {activeOrder.itemSummary}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-border-subtle/70 font-mono text-[11px]">
              <div>
                <span className="text-on-surface-dim block">Gateway</span>
                <span className="text-on-surface">{activeOrder.gatewaySystem}</span>
              </div>
              <div>
                <span className="text-on-surface-dim block">Refund Request</span>
                <span className="text-on-surface tabular-nums">
                  {formatUsd(activeOrder.refundRequestedUsd)}
                </span>
              </div>
              <div className="col-span-2">
                <span className="text-on-surface-dim block">Reference ID</span>
                <span className="text-on-surface tabular-nums">
                  {activeOrder.gatewayReferenceId}
                </span>
              </div>
            </div>

            <p className="font-body text-[12px] text-on-surface-muted pt-1 border-t border-border-subtle/70">
              {activeOrder.gatewayAuditNote}
            </p>
          </div>

          {!activeOrder.gatewayVerified && (
            <button
              type="button"
              onClick={() => onVerifyGatewayOrder(activeOrder.id)}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded bg-surface-glass border border-primary/45 text-primary hover:bg-primary-container font-label text-[12px] font-semibold cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">
                account_balance
              </span>
              <span>Verify Settlement in Finance Gateway</span>
            </button>
          )}

          {/* Linked Active Commitments */}
          {customerCommitments.length > 0 && (
            <div className="flex flex-col gap-2 pt-2 border-t border-border-subtle">
              <span className="font-label text-[11px] font-semibold text-on-surface-muted">
                Active Commitments ({customerCommitments.length})
              </span>
              {customerCommitments.map((c) => {
                const cmtOrder =
                  orders.find((o) => o.id === c.orderId) || activeOrder;
                const cmtGatewayLocked =
                  !cmtOrder.gatewayVerified &&
                  (c.type === 'refund' || c.type === 'fee_waiver');
                return (
                  <div
                    key={c.id}
                    className="p-3 rounded bg-surface-secondary border border-border-subtle flex flex-col gap-2 text-[12px]"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 font-mono text-[11px] min-w-0 whitespace-nowrap">
                        <span className="text-soft-green font-semibold">{c.id}</span>
                        <span className="text-on-surface-dim">·</span>
                        <span className="tabular-nums text-on-surface">
                          {formatUsd(c.amountUsd)}
                        </span>
                      </div>
                      <div className="shrink-0">
                        <StatusLabel status={c.status} />
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-[11px] text-on-surface-muted truncate min-w-0">
                        {c.orderId} · {c.department} · {c.slaHours}h SLA
                      </div>
                      {c.status !== 'verified' && (
                        <button
                          type="button"
                          onClick={() =>
                            cmtGatewayLocked
                              ? onOpenOrder(cmtOrder.id)
                              : onVerifyCommitment(c.id)
                          }
                          className={`px-2.5 py-1 rounded font-label text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                            cmtGatewayLocked
                              ? 'bg-warning-container/70 border border-warning/40 text-warning'
                              : 'bg-primary text-on-primary'
                          }`}
                        >
                          {cmtGatewayLocked ? 'Verify Gateway' : 'Verify'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Panel 2: RECALLED FROM HINDSIGHT MEMORY (AI CONTEXT) */}
        <section className="bg-surface-glass/65 border border-border-subtle rounded-lg p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-border-subtle">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px] text-soft-green">
                neurology
              </span>
              <div>
                <h3 className="font-headline text-[14px] font-semibold text-on-surface">
                  Recalled from Hindsight Memory
                </h3>
                <span className="font-mono text-[10px] text-soft-green uppercase tracking-wider">
                  AI Episodic Context · Cited &amp; Scored
                </span>
              </div>
            </div>
            <span className="font-mono text-[11px] text-primary tabular-nums">
              {recalledMemories.length} hits
            </span>
          </div>

          <div className="flex flex-col gap-2.5">
            {recalledMemories.map((mem) => (
              <div
                key={mem.id}
                className="p-3 rounded bg-surface-secondary/90 border border-border-subtle flex flex-col gap-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                  <span className="text-primary font-semibold">
                    {mem.phase} · {mem.category}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-primary-container/80 text-primary tabular-nums">
                    {mem.relevanceScore}% match
                  </span>
                </div>
                <div className="font-label text-[12px] font-semibold text-on-surface">
                  {mem.summary}
                </div>
                <p className="font-body text-[12px] text-on-surface-muted leading-[17px]">
                  {mem.detail}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1.5 border-t border-border-subtle/70 text-[11px] font-mono text-soft-green">
                  <span className="truncate">{mem.sourceCitation}</span>
                  <span className="text-on-surface-dim">
                    {mem.matchReasons[0]}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </aside>
    </div>
  );
};
