import React, { useState } from 'react';
import { LoginHindsight3D } from './LoginHindsight3D';

interface LoginScreenProps {
  onLogin: (email: string) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLogin }) => {
  const [email, setEmail] = useState('ananya.rao@velocecommerce.io');
  const [password, setPassword] = useState('demo-enterprise-pass');
  const [rememberMe, setRememberMe] = useState(true);
  const [showResetToast, setShowResetToast] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [cardTilt, setCardTilt] = useState({ rx: 0, ry: 0 });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setFormError('Please enter your work email and password to sign in.');
      return;
    }
    setFormError(null);
    onLogin(email.trim());
  };

  const handleDemoAccess = () => {
    onLogin('ananya.rao@velocecommerce.io');
  };

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setCardTilt({ rx: -ny * 4, ry: nx * 4 });
  };

  const resetCardTilt = () => setCardTilt({ rx: 0, ry: 0 });

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-surface-base text-on-surface font-body antialiased">
      {/* Left Brand & 3D Hindsight Memory Visual Panel */}
      <section className="lg:col-span-7 bg-surface-secondary border-b lg:border-b-0 lg:border-r border-border-subtle p-6 sm:p-10 lg:p-14 flex flex-col justify-between relative overflow-hidden">
        <div className="flex items-center justify-between gap-4 relative z-10">
          <button
            type="button"
            onClick={handleDemoAccess}
            className="inline-flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-md cursor-pointer"
          >
            <div className="w-10 h-10 rounded-md bg-primary-container border border-border-strong flex items-center justify-center shrink-0">
              <svg
                className="w-5 h-5 text-primary"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="M12 2L4 6v6c0 5.5 3.4 10.3 8 12 4.6-1.7 8-6.5 8-12V6l-8-4z" />
                <path d="M9 12l2 2 4-4" />
              </svg>
            </div>
            <div>
              <span className="font-headline text-[18px] leading-none tracking-[-0.1px] font-semibold text-on-surface block">
                PromiseKeeper AI
              </span>
              <span className="font-label text-[12px] leading-[16px] tracking-[0.25px] font-medium text-soft-green">
                Hindsight Operations Intelligence
              </span>
            </div>
          </button>

          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-card border border-border-subtle font-label text-[12px] leading-[16px] tracking-[0.25px] font-medium text-on-surface-muted whitespace-nowrap shrink-0">
            <span className="w-2 h-2 rounded-full bg-primary" aria-hidden="true" />
            Synthetic Demo Environment
          </span>
        </div>

        <div className="my-8 lg:my-0 flex flex-col gap-5 max-w-xl relative z-10">
          <div className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-full bg-primary-container/60 border border-border-strong">
            <span
              className="material-symbols-outlined text-primary text-[16px]"
              aria-hidden="true"
            >
              neurology
            </span>
            <span className="font-label text-[12px] leading-[16px] tracking-[0.25px] font-medium text-on-primary-container">
              Every Promise Remembered. Every Resolution Learned.
            </span>
          </div>

          <h1 className="font-headline text-[28px] leading-[34px] tracking-[-0.25px] lg:text-[36px] lg:leading-[42px] lg:tracking-[-0.5px] font-bold text-on-surface text-balance">
            Never Let a Customer Promise Be Forgotten.
          </h1>

          <p className="font-body text-[14px] leading-[21px] text-on-surface-muted text-pretty max-w-prose">
            PromiseKeeper AI pairs autonomous support agents with Hindsight
            memory to recall full customer histories, verify every refund and
            delivery commitment against live records, and surface recurring
            operational bottlenecks.
          </p>

          {/* 3D Animated Hindsight Memory Graph */}
          <LoginHindsight3D />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-6 border-t border-border-subtle relative z-10">
          <span className="font-body text-[13px] leading-[19px] text-on-surface-muted">
            Enterprise Support &amp; Commitment Verification
          </span>
          <span className="font-mono text-[12px] leading-[16px] font-medium text-on-surface-muted tabular-nums">
            v2.4 · SOC2 Type II Ready
          </span>
        </div>
      </section>

      {/* Right Sign-In Form Panel with subtle 3D Spatial Depth */}
      <main className="lg:col-span-5 bg-surface-base p-6 sm:p-10 lg:p-14 flex items-center justify-center [perspective:1200px]">
        <div
          onPointerMove={handleCardPointerMove}
          onPointerLeave={resetCardTilt}
          style={{
            transform: `rotateX(${cardTilt.rx}deg) rotateY(${cardTilt.ry}deg)`,
          }}
          className="w-full max-w-md bg-surface-glass/80 border border-border-strong rounded-lg p-6 sm:p-8 flex flex-col gap-6 transition-transform duration-200 ease-out will-change-transform motion-reduce:transition-none motion-reduce:transform-none shadow-[0_24px_60px_rgba(0,0,0,0.55)]"
        >
          <header className="flex flex-col gap-1.5">
            <h2 className="font-headline text-[24px] leading-[32px] tracking-[-0.25px] font-semibold text-on-surface">
              Sign in to workspace
            </h2>
            <p className="font-body text-[13px] leading-[19px] text-on-surface-muted">
              Access support operations, commitment tracking, and Hindsight
              memory.
            </p>
          </header>

          <form id="login-form" className="flex flex-col gap-4" onSubmit={handleSubmit}>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-[13px] leading-[18px] tracking-[0.1px] font-semibold text-on-surface">
                Work email
              </span>
              <div className="relative flex items-center">
                <span
                  className="material-symbols-outlined text-on-surface-muted text-[18px] absolute left-3 pointer-events-none"
                  aria-hidden="true"
                >
                  mail
                </span>
                <input
                  id="email-input"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="manager@company.com"
                  inputMode="email"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded bg-surface-secondary border border-border-subtle text-on-surface placeholder:text-on-surface-dim font-body text-[14px] leading-[21px] focus:outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change"
                />
              </div>
            </label>

            <label className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="font-label text-[13px] leading-[18px] tracking-[0.1px] font-semibold text-on-surface">
                  Password
                </span>
                <button
                  type="button"
                  onClick={() => setShowResetToast(true)}
                  className="font-label text-[12px] leading-[16px] tracking-[0.25px] font-medium text-soft-green hover:text-primary transition-colors duration-state-change cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative flex items-center">
                <span
                  className="material-symbols-outlined text-on-surface-muted text-[18px] absolute left-3 pointer-events-none"
                  aria-hidden="true"
                >
                  lock
                </span>
                <input
                  id="password-input"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded bg-surface-secondary border border-border-subtle text-on-surface placeholder:text-on-surface-dim font-body text-[14px] leading-[21px] focus:outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change"
                />
              </div>
            </label>

            <div className="flex items-center justify-between pt-1">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded bg-surface-secondary border border-border-strong accent-primary focus:ring-primary"
                />
                <span className="font-body text-[13px] leading-[19px] text-on-surface-muted">
                  Remember me for 14 days
                </span>
              </label>
            </div>

            {formError && (
              <div
                role="alert"
                className="p-3 rounded bg-danger-container/80 border border-danger/40 text-[13px] text-on-danger-container"
              >
                {formError}
              </div>
            )}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-primary text-on-primary font-label text-[13px] leading-[18px] tracking-[0.1px] font-semibold hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 transition-colors duration-state-change mt-2 cursor-pointer"
            >
              <span>Sign in</span>
              <span
                className="material-symbols-outlined text-[18px]"
                aria-hidden="true"
              >
                arrow_forward
              </span>
            </button>
          </form>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-border-subtle" />
            <span className="flex-shrink mx-3 font-label text-[12px] leading-[16px] tracking-[0.25px] font-medium text-on-surface-muted">
              Or explore synthetic demo
            </span>
            <div className="flex-grow border-t border-border-subtle" />
          </div>

          <button
            type="button"
            onClick={handleDemoAccess}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-surface-card text-on-surface border border-border-strong font-label text-[13px] leading-[18px] tracking-[0.1px] font-semibold hover:bg-surface-hover hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 transition-colors duration-state-change cursor-pointer"
          >
            <span
              className="material-symbols-outlined text-primary text-[18px]"
              aria-hidden="true"
            >
              play_circle
            </span>
            <span>Launch Demo Access (Support Manager)</span>
          </button>

          {showResetToast && (
            <div
              id="reset-toast"
              className="p-3 rounded bg-primary-container/70 border border-border-strong flex items-center justify-between gap-2"
            >
              <span className="font-body text-[13px] leading-[19px] text-on-primary-container">
                Demo mode: password reset is disabled for synthetic accounts.
              </span>
              <button
                type="button"
                onClick={() => setShowResetToast(false)}
                className="text-on-primary-container hover:text-on-surface cursor-pointer shrink-0"
                aria-label="Dismiss"
              >
                <span
                  className="material-symbols-outlined text-[16px]"
                  aria-hidden="true"
                >
                  close
                </span>
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
