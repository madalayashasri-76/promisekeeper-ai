import React, { useEffect, useState } from 'react';
import { WorkspaceSettings } from '../types/promisekeeper';
import { apiUrl } from '../utils/api';

interface SettingsViewProps {
  settings: WorkspaceSettings;
  onUpdateSettings: (next: WorkspaceSettings) => void;
  onResetDemo: () => void;
  userEmail: string;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onUpdateSettings,
  onResetDemo,
  userEmail,
}) => {
  const [serverHealth, setServerHealth] = useState<{
    model: string;
    geminiConfigured: boolean;
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetch(apiUrl('/api/health'))
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) {
          setServerHealth({
            model: data.model || 'gemini-2.5-flash',
            geminiConfigured: Boolean(data.geminiConfigured),
          });
        }
      })
      .catch(() => {
        // Ignore transient offline check
      });
    return () => {
      active = false;
    };
  }, []);

  const toggle = (key: keyof WorkspaceSettings) => {
    onUpdateSettings({
      ...settings,
      [key]: !settings[key],
    });
  };

  return (
    <div className="flex flex-col gap-6 max-w-4xl">
      <section className="bg-surface-card border border-border-subtle rounded-lg p-5 flex flex-col gap-4">
        <div className="border-b border-border-subtle pb-3">
          <h2 className="font-headline text-[18px] font-semibold text-on-surface">
            Verification &amp; Hindsight Guardrail Settings
          </h2>
          <p className="font-body text-[13px] text-on-surface-muted mt-0.5">
            Configure operational locks, SLA thresholds, and Hindsight memory
            automation.
          </p>
        </div>

        <div className="flex flex-col gap-3">
          <label className="p-4 rounded bg-surface-secondary border border-border-subtle flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <div className="font-label text-[14px] font-semibold text-on-surface">
                Require Finance Gateway Verification Before Completing Refunds
              </div>
              <p className="font-body text-[12px] text-on-surface-muted">
                Prevents agents or AI replies from marking any refund complete
                unless settled in the authoritative payment gateway record.
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.requireGatewayBeforeRefundComplete}
              onChange={() => toggle('requireGatewayBeforeRefundComplete')}
              className="w-5 h-5 accent-primary shrink-0"
            />
          </label>

          <label className="p-4 rounded bg-surface-secondary border border-border-subtle flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <div className="font-label text-[14px] font-semibold text-on-surface">
                Block Repeat 48-Hour Wait Promises (Rule #RL-108)
              </div>
              <p className="font-body text-[12px] text-on-surface-muted">
                Triggers an immediate guardrail warning if a draft quotes a 48h
                wait before checking Finance gateway settlement.
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.blockSecond48hWaitPromise}
              onChange={() => toggle('blockSecond48hWaitPromise')}
              className="w-5 h-5 accent-primary shrink-0"
            />
          </label>

          <label className="p-4 rounded bg-surface-secondary border border-border-subtle flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <div className="font-label text-[14px] font-semibold text-on-surface">
                Auto-Retain Support Chat Promises into Hindsight Memory
              </div>
              <p className="font-body text-[12px] text-on-surface-muted">
                Extracts complaints, promised amounts, SLAs, and departments
                whenever messages are sent in Customer Support Workspace.
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.autoRetainFromChat}
              onChange={() => toggle('autoRetainFromChat')}
              className="w-5 h-5 accent-primary shrink-0"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-[12px] font-semibold text-on-surface">
              Autonomous Refund Approval Threshold (INR ₹)
            </span>
            <input
              type="number"
              min={500}
              max={25000}
              value={settings.vipAutoApprovalThresholdUsd}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  vipAutoApprovalThresholdUsd: Math.max(
                    500,
                    Number(e.target.value) || 1500
                  ),
                })
              }
              className="px-3 py-2 rounded bg-surface-secondary border border-border-subtle text-on-surface font-mono text-[13px] focus:outline-none focus:border-primary"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-[12px] font-semibold text-on-surface">
              Default Commitment SLA (Hours)
            </span>
            <input
              type="number"
              min={4}
              max={72}
              value={settings.defaultSlaHours}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  defaultSlaHours: Math.max(4, Number(e.target.value) || 24),
                })
              }
              className="px-3 py-2 rounded bg-surface-secondary border border-border-subtle text-on-surface font-mono text-[13px] focus:outline-none focus:border-primary"
            />
          </label>
        </div>
      </section>

      {/* Server AI Integration & Synthetic Data Controls (Zero Secrets Exposed) */}
      <section className="bg-surface-card border border-border-subtle rounded-lg p-5 flex flex-col gap-4">
        <div className="border-b border-border-subtle pb-3">
          <h3 className="font-headline text-[16px] font-semibold text-on-surface">
            Workspace Runtime &amp; Synthetic Data Management
          </h3>
          <p className="font-body text-[12px] text-on-surface-muted">
            AI credentials are managed strictly server-side via environment
            secrets and are never displayed or stored in the browser.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[12px]">
          <div className="p-3.5 rounded bg-surface-secondary border border-border-subtle">
            <span className="text-on-surface-dim block">Signed-In Operator</span>
            <span className="font-mono text-on-surface mt-0.5 block">
              {userEmail}
            </span>
          </div>
          <div className="p-3.5 rounded bg-surface-secondary border border-border-subtle">
            <span className="text-on-surface-dim block">
              Server Gemini Proxy ({serverHealth ? serverHealth.model : 'gemini-2.5-flash'})
            </span>
            <span
              className={`font-mono mt-0.5 block ${
                serverHealth?.geminiConfigured ? 'text-primary' : 'text-warning'
              }`}
            >
              {serverHealth
                ? serverHealth.geminiConfigured
                  ? 'Connected · Token configured (redacted)'
                  : 'Not configured · Add GEMINI_API_KEY in Secrets'
                : 'Checking server proxy...'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <span className="font-body text-[12px] text-on-surface-muted">
            Restore Rahul Sharma (ORD-88421 / CMT-4092), Arjun Mehta, Meera
            Nair, Priya Kapoor, and Vikram Joshi to initial seeded state.
          </span>
          <button
            type="button"
            onClick={onResetDemo}
            className="px-4 py-2 rounded bg-surface-secondary border border-border-strong text-on-surface hover:text-primary font-label text-[12px] font-semibold cursor-pointer whitespace-nowrap"
          >
            Reset Synthetic Demo Data
          </button>
        </div>
      </section>
    </div>
  );
};
