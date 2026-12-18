import React, { useState } from 'react';
import { WorkspaceTab } from '../types/promisekeeper';

interface WorkspaceShellProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  userEmail: string;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onOpenLogModal: () => void;
  onResetDemo: () => void;
  onSignOut: () => void;
  atRiskCount: number;
  unverifiedOrdersCount: number;
  children: React.ReactNode;
}

const NAV_GROUPS: Array<{
  group: string;
  items: Array<{ id: WorkspaceTab; label: string; icon: string }>;
}> = [
  {
    group: 'Operations',
    items: [
      { id: 'dashboard', label: 'Main Dashboard', icon: 'space_dashboard' },
      { id: 'support', label: 'Support Workspace', icon: 'support_agent' },
      { id: 'commitments', label: 'Commitments Tracker', icon: 'fact_check' },
    ],
  },
  {
    group: 'Verified Records',
    items: [
      { id: 'customers', label: 'Customers Directory', icon: 'groups' },
      { id: 'customer-profile', label: 'Customer Profile', icon: 'badge' },
      { id: 'orders', label: 'Orders & Refunds', icon: 'receipt_long' },
    ],
  },
  {
    group: 'Hindsight AI',
    items: [
      { id: 'memory-center', label: 'AI Memory Center', icon: 'neurology' },
      {
        id: 'resolution-intelligence',
        label: 'Resolution Intelligence',
        icon: 'psychology',
      },
      { id: 'analytics', label: 'Analytics & Reports', icon: 'monitoring' },
    ],
  },
  {
    group: 'System',
    items: [{ id: 'settings', label: 'Settings', icon: 'tune' }],
  },
];

const TOP_QUICK_LINKS: Array<{ id: WorkspaceTab; label: string }> = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'support', label: 'Support' },
  { id: 'commitments', label: 'Commitments' },
  { id: 'orders', label: 'Orders' },
  { id: 'resolution-intelligence', label: 'Intelligence' },
];

const TAB_TITLES: Record<WorkspaceTab, string> = {
  dashboard: 'Main Dashboard',
  support: 'Customer Support Workspace',
  commitments: 'Commitments Tracker',
  customers: 'Customers Directory',
  'customer-profile': 'Customer Profile & History',
  orders: 'Orders & Refunds',
  'memory-center': 'AI Memory & Learning Center',
  'resolution-intelligence': 'Resolution Intelligence',
  analytics: 'Analytics & Reports',
  settings: 'Workspace Settings',
};

export const WorkspaceShell: React.FC<WorkspaceShellProps> = ({
  activeTab,
  onSelectTab,
  userEmail,
  searchQuery,
  onSearchChange,
  onOpenLogModal,
  onResetDemo,
  onSignOut,
  atRiskCount,
  unverifiedOrdersCount,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const displayName = userEmail.startsWith('ananya')
    ? 'Ananya Rao'
    : userEmail.split('@')[0].replace(/[._]/g, ' ');

  const sidebarContent = (
    <div className="flex flex-col h-full min-h-0 p-4 bg-surface-secondary border-r border-border-subtle overflow-hidden">
      {/* Brand Wordmark */}
      <div className="shrink-0 flex items-center justify-between gap-3 px-2 pt-1 pb-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-md bg-primary-container border border-border-strong flex items-center justify-center shrink-0">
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
          <div className="min-w-0">
            <span className="font-headline text-[16px] leading-tight font-bold text-on-surface block truncate">
              PromiseKeeper AI
            </span>
            <span className="font-label text-[11px] text-soft-green block truncate">
              Every Promise Remembered
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden text-on-surface-muted hover:text-on-surface p-1 cursor-pointer"
          aria-label="Close navigation"
        >
          <span className="material-symbols-outlined text-[20px]">close</span>
        </button>
      </div>

      {/* Scrollable Navigation Groups */}
      <nav
        aria-label="Workspace navigation"
        className="flex-1 overflow-y-auto min-h-0 pr-1 flex flex-col gap-3.5"
      >
          {NAV_GROUPS.map((grp) => (
            <div key={grp.group} className="flex flex-col gap-1">
              <span className="px-3 font-mono text-[10px] uppercase tracking-wider text-on-surface-dim">
                {grp.group}
              </span>
              {grp.items.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded text-left font-label text-[13px] font-semibold transition-colors duration-state-change cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-primary-container/75 text-primary border border-border-strong'
                        : 'text-on-surface-muted hover:text-on-surface hover:bg-surface-hover border border-transparent'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`material-symbols-outlined text-[18px] shrink-0 ${
                          isActive ? 'text-primary' : 'text-on-surface-muted'
                        }`}
                        aria-hidden="true"
                      >
                        {item.icon}
                      </span>
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.id === 'commitments' && atRiskCount > 0 && (
                      <span className="font-mono text-[11px] tabular-nums text-warning">
                        {atRiskCount}
                      </span>
                    )}
                    {item.id === 'orders' && unverifiedOrdersCount > 0 && (
                      <span className="font-mono text-[11px] tabular-nums text-danger">
                        {unverifiedOrdersCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
      </nav>

      {/* Bottom User & Workspace Actions */}
      <div className="shrink-0 flex flex-col gap-3 pt-3 mt-3 border-t border-border-subtle">
        <div className="flex items-center gap-3 px-2">
          <div className="w-8 h-8 rounded-full bg-primary-container border border-border-strong flex items-center justify-center font-headline text-[12px] font-bold text-primary shrink-0">
            AR
          </div>
          <div className="min-w-0">
            <div className="font-label text-[13px] font-semibold text-on-surface truncate capitalize">
              {displayName}
            </div>
            <div className="font-body text-[11px] text-on-surface-muted truncate">
              Support Manager · Demo
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onResetDemo}
            className="px-2.5 py-2 rounded bg-surface-card border border-border-subtle text-on-surface-muted hover:text-on-surface hover:border-border-strong font-label text-[12px] font-medium transition-colors duration-state-change cursor-pointer whitespace-nowrap"
          >
            Reset Demo
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="px-2.5 py-2 rounded bg-surface-card border border-border-subtle text-on-surface-muted hover:text-danger hover:border-danger/40 font-label text-[12px] font-medium transition-colors duration-state-change cursor-pointer whitespace-nowrap"
          >
            Login / Exit
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-surface-base text-on-surface flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 sticky top-0 h-screen overflow-hidden">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative flex flex-col w-72 max-w-[85vw] h-full overflow-hidden z-10">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-30 bg-surface-base/95 backdrop-blur-md border-b border-border-subtle px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-1 rounded bg-surface-card border border-border-subtle text-on-surface-muted hover:text-on-surface cursor-pointer"
              aria-label="Open navigation"
            >
              <span className="material-symbols-outlined text-[20px]">menu</span>
            </button>
            <div className="flex items-center gap-2 text-[13px] shrink-0">
              <span className="text-on-surface-dim hidden 2xl:inline whitespace-nowrap">
                PromiseKeeper AI
              </span>
              <span
                className="text-on-surface-dim hidden 2xl:inline"
                aria-hidden="true"
              >
                /
              </span>
              <h1 className="font-headline text-[16px] sm:text-[18px] font-semibold text-on-surface whitespace-nowrap">
                {TAB_TITLES[activeTab]}
              </h1>
            </div>

            <nav
              aria-label="Quick route tabs"
              className="hidden xl:flex items-center gap-0.5 ml-2 pl-2 border-l border-border-subtle shrink-0"
            >
              {TOP_QUICK_LINKS.map((link) => (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => onSelectTab(link.id)}
                  className={`px-2 py-1 rounded-sm font-label text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    activeTab === link.id
                      ? 'bg-primary-container/70 text-primary'
                      : 'text-on-surface-muted hover:text-on-surface'
                  }`}
                >
                  {link.label}
                </button>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <label className="relative hidden md:flex items-center">
              <span
                className="material-symbols-outlined text-on-surface-dim text-[18px] absolute left-3 pointer-events-none"
                aria-hidden="true"
              >
                search
              </span>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search Rahul, ORD-88421..."
                className="w-56 2xl:w-64 pl-9 pr-3 py-2 rounded bg-surface-secondary border border-border-subtle text-on-surface placeholder:text-on-surface-dim font-body text-[13px] focus:outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change"
              />
            </label>

            <button
              type="button"
              onClick={onOpenLogModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-primary text-on-primary font-label text-[13px] font-semibold hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span
                className="material-symbols-outlined text-[18px]"
                aria-hidden="true"
              >
                add
              </span>
              <span>Log Commitment</span>
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1440px] w-full mx-auto">
          <label className="relative flex md:hidden items-center mb-4">
            <span
              className="material-symbols-outlined text-on-surface-dim text-[18px] absolute left-3 pointer-events-none"
              aria-hidden="true"
            >
              search
            </span>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search Rahul, ORD-88421..."
              className="w-full pl-9 pr-3 py-2 rounded bg-surface-secondary border border-border-subtle text-on-surface placeholder:text-on-surface-dim font-body text-[13px] focus:outline-none focus:border-primary"
            />
          </label>
          {children}
        </main>
      </div>
    </div>
  );
};
