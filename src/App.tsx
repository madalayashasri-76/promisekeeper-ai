import React, { useEffect, useState } from 'react';
import { AnalyticsView } from './components/AnalyticsView';
import { CommitmentsLedgerView } from './components/CommitmentsLedgerView';
import { CustomerProfileView } from './components/CustomerProfileView';
import { CustomersView } from './components/CustomersView';
import { LogCommitmentModal } from './components/LogCommitmentModal';
import { LoginScreen } from './components/LoginScreen';
import { MemoryGraphView } from './components/MemoryGraphView';
import { OrdersRefundsView } from './components/OrdersRefundsView';
import { OverviewView } from './components/OverviewView';
import { ResolutionIntelligenceView } from './components/ResolutionIntelligenceView';
import { SettingsView } from './components/SettingsView';
import { SupportWorkspaceView } from './components/SupportWorkspaceView';
import { WorkspaceShell } from './components/WorkspaceShell';
import {
  DEFAULT_SETTINGS,
  INITIAL_BOTTLENECKS,
  INITIAL_COMMITMENTS,
  INITIAL_CUSTOMERS,
  INITIAL_MEMORIES,
  INITIAL_ORDERS,
  INITIAL_REFLECT_RULES,
  INITIAL_SUPPORT_THREADS,
} from './data/syntheticData';
import {
  BottleneckCluster,
  Commitment,
  CommitmentStatus,
  CommitmentType,
  Customer,
  DepartmentName,
  HindsightMemoryEntry,
  OrderRecord,
  ReflectRule,
  SupportThread,
  WorkspaceSettings,
  WorkspaceTab,
} from './types/promisekeeper';
import { apiUrl } from './utils/api';
import { retainFromMessage } from './utils/hindsightEngine';

const STORAGE_KEYS = {
  customers: 'pk_demo_store_v4_customers',
  orders: 'pk_demo_store_v4_orders',
  commitments: 'pk_demo_store_v4_commitments',
  threads: 'pk_demo_store_v4_threads',
  memories: 'pk_demo_store_v4_memories',
  reflectRules: 'pk_demo_store_v4_reflect_rules',
  bottlenecks: 'pk_demo_store_v4_bottlenecks',
  settings: 'pk_demo_store_v4_settings',
  authEmail: 'pk_v3_auth_email',
};

const VALID_TABS: WorkspaceTab[] = [
  'dashboard',
  'support',
  'commitments',
  'customers',
  'customer-profile',
  'orders',
  'memory-center',
  'resolution-intelligence',
  'analytics',
  'settings',
];

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(fallback)) {
      return Array.isArray(parsed) && parsed.length > 0
        ? (parsed as T)
        : fallback;
    }
    if (
      parsed &&
      typeof parsed === 'object' &&
      !Array.isArray(parsed) &&
      fallback &&
      typeof fallback === 'object'
    ) {
      return { ...fallback, ...(parsed as Record<string, unknown>) } as T;
    }
    return fallback;
  } catch {
    return fallback;
  }
}

const PATH_TO_TAB: Record<string, WorkspaceTab> = {
  '/': 'dashboard',
  '/dashboard': 'dashboard',
  '/support': 'support',
  '/promises': 'commitments',
  '/commitments': 'commitments',
  '/customers': 'customers',
  '/customer-profile': 'customer-profile',
  '/orders': 'orders',
  '/memory': 'memory-center',
  '/memory-center': 'memory-center',
  '/operations': 'resolution-intelligence',
  '/resolution-intelligence': 'resolution-intelligence',
  '/analytics': 'analytics',
  '/settings': 'settings',
};

const TAB_TO_PATH: Record<WorkspaceTab, string> = {
  dashboard: '/',
  support: '/support',
  commitments: '/promises',
  customers: '/customers',
  'customer-profile': '/customer-profile',
  orders: '/orders',
  'memory-center': '/memory',
  'resolution-intelligence': '/operations',
  analytics: '/analytics',
  settings: '/settings',
};

function getInitialTab(): WorkspaceTab {
  const hash = window.location.hash.replace('#', '') as WorkspaceTab;
  if (VALID_TABS.includes(hash)) return hash;
  const normalizedPath = window.location.pathname.replace(/\/+$/, '') || '/';
  return PATH_TO_TAB[normalizedPath] || 'dashboard';
}

export default function App() {
  const [userEmail, setUserEmail] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.authEmail);
    } catch {
      return null;
    }
  });

  const [customers, setCustomers] = useState<Customer[]>(() =>
    loadStored(STORAGE_KEYS.customers, INITIAL_CUSTOMERS)
  );
  const [orders, setOrders] = useState<OrderRecord[]>(() =>
    loadStored(STORAGE_KEYS.orders, INITIAL_ORDERS)
  );
  const [commitments, setCommitments] = useState<Commitment[]>(() =>
    loadStored(STORAGE_KEYS.commitments, INITIAL_COMMITMENTS)
  );
  const [threads, setThreads] = useState<SupportThread[]>(() =>
    loadStored(STORAGE_KEYS.threads, INITIAL_SUPPORT_THREADS)
  );
  const [memories, setMemories] = useState<HindsightMemoryEntry[]>(() =>
    loadStored(STORAGE_KEYS.memories, INITIAL_MEMORIES)
  );
  const [reflectRules, setReflectRules] = useState<ReflectRule[]>(() =>
    loadStored(STORAGE_KEYS.reflectRules, INITIAL_REFLECT_RULES)
  );
  const [bottlenecks, setBottlenecks] = useState<BottleneckCluster[]>(() =>
    loadStored(STORAGE_KEYS.bottlenecks, INITIAL_BOTTLENECKS)
  );
  const [settings, setSettings] = useState<WorkspaceSettings>(() =>
    loadStored(STORAGE_KEYS.settings, DEFAULT_SETTINGS)
  );

  const [activeTab, setActiveTab] = useState<WorkspaceTab>(getInitialTab);
  const [selectedCommitmentId, setSelectedCommitmentId] = useState<string>(
    INITIAL_COMMITMENTS[0].id
  );
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(
    INITIAL_CUSTOMERS[0].id
  );
  const [selectedOrderId, setSelectedOrderId] = useState<string>(
    INITIAL_ORDERS[0].id
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [bottleneckFilter, setBottleneckFilter] = useState<string | null>(null);
  const [commitmentStatusFilter, setCommitmentStatusFilter] = useState<
    'all' | CommitmentStatus
  >('all');
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [reflectLoading, setReflectLoading] = useState(false);
  const [reflectError, setReflectError] = useState<string | null>(null);

  useEffect(() => {
    if (userEmail) {
      const targetPath = TAB_TO_PATH[activeTab] || '/';
      const currentPath = window.location.pathname.replace(/\/+$/, '') || '/';
      if (currentPath !== targetPath || window.location.hash) {
        window.history.replaceState(
          null,
          '',
          `${targetPath}${window.location.search}`
        );
      }
    }
  }, [activeTab, userEmail]);

  useEffect(() => {
    const onPopOrHash = () => {
      setActiveTab(getInitialTab());
    };
    window.addEventListener('popstate', onPopOrHash);
    window.addEventListener('hashchange', onPopOrHash);
    return () => {
      window.removeEventListener('popstate', onPopOrHash);
      window.removeEventListener('hashchange', onPopOrHash);
    };
  }, []);

  useEffect(() => {
    const persist = (key: string, value: unknown) => {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {
        // Ignore storage quota errors
      }
    };
    persist(STORAGE_KEYS.customers, customers);
    persist(STORAGE_KEYS.orders, orders);
    persist(STORAGE_KEYS.commitments, commitments);
    persist(STORAGE_KEYS.threads, threads);
    persist(STORAGE_KEYS.memories, memories);
    persist(STORAGE_KEYS.reflectRules, reflectRules);
    persist(STORAGE_KEYS.bottlenecks, bottlenecks);
    persist(STORAGE_KEYS.settings, settings);
  }, [
    customers,
    orders,
    commitments,
    threads,
    memories,
    reflectRules,
    bottlenecks,
    settings,
  ]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const handleLogin = (email: string) => {
    setUserEmail(email);
    try {
      localStorage.setItem(STORAGE_KEYS.authEmail, email);
    } catch {
      // Ignore
    }
  };

  const handleSignOut = () => {
    setUserEmail(null);
    window.history.replaceState(null, '', `/${window.location.search}`);
    try {
      localStorage.removeItem(STORAGE_KEYS.authEmail);
    } catch {
      // Ignore
    }
  };

  const handleResetDemo = () => {
    setCustomers(INITIAL_CUSTOMERS);
    setOrders(INITIAL_ORDERS);
    setCommitments(INITIAL_COMMITMENTS);
    setThreads(INITIAL_SUPPORT_THREADS);
    setMemories(INITIAL_MEMORIES);
    setReflectRules(INITIAL_REFLECT_RULES);
    setBottlenecks(INITIAL_BOTTLENECKS);
    setSettings(DEFAULT_SETTINGS);
    setSelectedCommitmentId(INITIAL_COMMITMENTS[0].id);
    setSelectedCustomerId(INITIAL_CUSTOMERS[0].id);
    setSelectedOrderId(INITIAL_ORDERS[0].id);
    setBottleneckFilter(null);
    setCommitmentStatusFilter('all');
    setSearchQuery('');
    setToastMessage(
      'Synthetic demo environment restored (Rahul Sharma / ORD-88421 / CMT-4092).'
    );
  };

  const handleVerifyGatewayOrder = (orderId: string) => {
    const verifiedTime = '2026-12-17 22:36 IST';
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              gatewayVerified: true,
              gatewaySettlementStatus: 'settled',
              gatewayVerifiedAt: verifiedTime,
              gatewayAuditNote: `Settlement explicitly verified in ${o.gatewaySystem} by Support Manager (${verifiedTime}).`,
            }
          : o
      )
    );
    setCommitments((prev) =>
      prev.map((c) => {
        if (c.orderId !== orderId || c.status === 'verified') return c;
        return {
          ...c,
          status: 'verified',
          slaRemainingLabel: 'Settled',
          recordCheck: {
            ...c.recordCheck,
            actualState: c.recordCheck.expectedState,
            matched: true,
            checkedAt: verifiedTime,
          },
          recallHistory: [
            ...c.recallHistory,
            {
              id: `mem-gw-${Date.now()}`,
              phase: 'Reflect',
              timestamp: verifiedTime,
              channel: 'System Event',
              summary: 'Finance Gateway settlement explicitly verified',
              detail: `${orderId} settled in payment gateway; commitment marked verified.`,
            },
          ],
        };
      })
    );
    setToastMessage(
      `Gateway settlement verified for ${orderId}; linked commitments updated.`
    );
  };

  const handleVerifyCommitment = (id: string) => {
    const target = commitments.find((c) => c.id === id);
    if (!target) return;

    const linkedOrder = orders.find((o) => o.id === target.orderId);
    if (
      linkedOrder &&
      !linkedOrder.gatewayVerified &&
      (target.type === 'refund' || target.type === 'fee_waiver')
    ) {
      setToastMessage(
        `Locked: ${id} cannot be marked Verified Completed while ${linkedOrder.id} has gatewayVerified: false. Verify Finance settlement in Orders & Refunds first.`
      );
      return;
    }

    const verifiedTime = '2026-12-17 22:36 IST';
    setCommitments((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        return {
          ...c,
          status: 'verified',
          slaRemainingLabel: 'Verified Completed',
          recordCheck: {
            ...c.recordCheck,
            actualState: c.recordCheck.expectedState,
            matched: true,
            checkedAt: verifiedTime,
          },
          recallHistory: [
            ...c.recallHistory,
            {
              id: `mem-ver-${Date.now()}`,
              phase: 'Reflect',
              timestamp: verifiedTime,
              channel: 'System Event',
              summary: 'Verified & settled by Support Manager',
              detail: `${c.recordCheck.system} confirmed as ${c.recordCheck.expectedState}.`,
            },
          ],
        };
      })
    );
    setToastMessage(`Commitment ${id} verified and synced across Dashboard & Tracker.`);
  };

  const handleBulkVerify = (ids: string[]) => {
    const verifiedTime = '2026-12-18 22:36 IST';
    const orderMap = new Map(orders.map((o) => [o.id, o]));
    let lockedCount = 0;
    let verifiedCount = 0;
    const verifiedIdSet = new Set<string>();

    for (const id of ids) {
      const target = commitments.find((c) => c.id === id);
      if (!target || target.status === 'verified') continue;
      const linkedOrder = orderMap.get(target.orderId);
      if (
        linkedOrder &&
        !linkedOrder.gatewayVerified &&
        (target.type === 'refund' || target.type === 'fee_waiver')
      ) {
        lockedCount += 1;
        continue;
      }
      verifiedCount += 1;
      verifiedIdSet.add(id);
    }

    if (verifiedIdSet.size > 0) {
      const stamp = Date.now();
      setCommitments((prev) =>
        prev.map((c, idx) => {
          if (!verifiedIdSet.has(c.id)) return c;
          return {
            ...c,
            status: 'verified',
            slaRemainingLabel: 'Verified Completed',
            recordCheck: {
              ...c.recordCheck,
              actualState: c.recordCheck.expectedState,
              matched: true,
              checkedAt: verifiedTime,
            },
            recallHistory: [
              ...c.recallHistory,
              {
                id: `mem-bulk-${stamp}-${idx}`,
                phase: 'Reflect',
                timestamp: verifiedTime,
                channel: 'System Event',
                summary: 'Verified & settled by Support Manager',
                detail: `${c.recordCheck.system} confirmed as ${c.recordCheck.expectedState}.`,
              },
            ],
          };
        })
      );
    }

    if (lockedCount > 0) {
      setToastMessage(
        `Verified ${verifiedCount} item(s). Skipped ${lockedCount} locked refund(s) with gatewayVerified: false.`
      );
    } else if (verifiedCount > 0) {
      setToastMessage(`Verified ${verifiedCount} commitment(s) and synced Dashboard & Tracker.`);
    }
  };

  const handleEscalateCommitment = (id: string) => {
    setCommitments((prev) =>
      prev.map((c) =>
        c.id === id
          ? {
              ...c,
              managerNotes: [
                ...c.managerNotes,
                'Escalated to Finance / Operations Lead (22:36 IST).',
              ],
            }
          : c
      )
    );
    setToastMessage(`Escalation notice dispatched for ${id}.`);
  };

  const handleAddNote = (id: string, note: string) => {
    setCommitments((prev) =>
      prev.map((c) =>
        c.id === id ? { ...c, managerNotes: [...c.managerNotes, note] } : c
      )
    );
    setToastMessage(`Saved audit note on ${id}.`);
  };

  const handleCreateCommitment = (commitment: Commitment) => {
    const existingIds = new Set(commitments.map((c) => c.id));
    let safeId = commitment.id;
    if (existingIds.has(safeId)) {
      const maxNum = commitments
        .map((c) => Number(c.id.replace(/\D/g, '')))
        .filter((n) => Number.isFinite(n))
        .reduce((a, b) => Math.max(a, b), 4100);
      safeId = `CMT-${maxNum + 1}`;
    }
    const finalCommitment =
      safeId === commitment.id ? commitment : { ...commitment, id: safeId };

    setCommitments((prev) => [finalCommitment, ...prev]);
    setSelectedCommitmentId(finalCommitment.id);

    const newMem: HindsightMemoryEntry = {
      id: `mem-cmt-${Date.now()}`,
      customerId: finalCommitment.customerId,
      customerName: finalCommitment.customerName,
      orderId: finalCommitment.orderId,
      commitmentId: finalCommitment.id,
      phase: 'Retain',
      category: 'promise',
      timestamp: finalCommitment.createdAt,
      channel: 'Live Chat',
      sourceCitation: `Commitment ${finalCommitment.id} · ${finalCommitment.orderId}`,
      summary: `${finalCommitment.department}: ${finalCommitment.type} (₹${finalCommitment.amountUsd.toLocaleString('en-IN')}, ${finalCommitment.slaHours}h SLA)`,
      detail: finalCommitment.promiseQuote,
      keywords: [
        finalCommitment.customerName.toLowerCase(),
        finalCommitment.orderId.toLowerCase(),
        finalCommitment.type,
        finalCommitment.department.toLowerCase(),
      ],
      amountUsd: finalCommitment.amountUsd,
      slaHours: finalCommitment.slaHours,
      department: finalCommitment.department,
      syntheticDemo: true,
    };
    setMemories((prev) => [newMem, ...prev]);
    setToastMessage(
      `Created ${finalCommitment.id} and synced Main Dashboard & Commitments Tracker.`
    );
  };

  const handleSendMessage = (params: {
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
  }) => {
    const thread = threads.find((t) => t.id === params.threadId);
    if (!thread) return;
    const customer =
      customers.find((c) => c.id === thread.customerId) || customers[0];
    const order =
      orders.find((o) => o.id === thread.orderId) || orders[0];

    const retained = retainFromMessage({
      messageText: params.text,
      sender: params.sender,
      customer,
      order,
      channel: thread.channel,
      aiExtracted: params.aiExtracted,
    });

    const nowTime = new Date().toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });

    setThreads((prev) =>
      prev.map((t) => {
        if (t.id !== params.threadId) return t;
        return {
          ...t,
          lastUpdated: `${nowTime} IST`,
          messages: [
            ...t.messages,
            {
              id: `msg-${Date.now()}`,
              sender: params.sender,
              senderName:
                params.sender === 'customer'
                  ? customer.name
                  : params.sender === 'ai_copilot'
                    ? 'PromiseKeeper Copilot (Gemini 2.5)'
                    : 'Ananya Rao (Manager)',
              timestamp: `2026-12-18 ${nowTime} IST`,
              text: params.text,
              retainedMemoryId: settings.autoRetainFromChat
                ? retained.memoryEntry.id
                : undefined,
              groundedByGateway: order.gatewayVerified,
            },
          ],
        };
      })
    );

    if (settings.autoRetainFromChat) {
      setMemories((prev) => [retained.memoryEntry, ...prev]);
    }
    setToastMessage(
      `Message sent & retained in Hindsight Memory (${retained.memoryEntry.category}).`
    );
  };

  const handleCreateCommitmentFromChat = (params: {
    customer: Customer;
    order: OrderRecord;
    promiseQuote: string;
    type: CommitmentType;
    amountUsd: number;
    slaHours: number;
    department: DepartmentName;
  }) => {
    const existingNums = commitments
      .map((c) => Number(c.id.replace(/\D/g, '')))
      .filter((n) => Number.isFinite(n));
    const idNum = Math.max(4100, ...existingNums) + 1;
    const ticketNum = 98500 + (idNum - 4100);
    const needsGateway =
      (params.type === 'refund' || params.type === 'fee_waiver') &&
      !params.order.gatewayVerified;

    const commitment: Commitment = {
      id: `CMT-${idNum}`,
      customerId: params.customer.id,
      ticketId: `TKT-${ticketNum}`,
      orderId: params.order.id,
      customerName: params.customer.name,
      customerEmail: params.customer.email,
      customerTier: params.customer.tier,
      promisedBy: 'Ananya Rao (Support Workspace)',
      promisedByType: 'human',
      promiseQuote: params.promiseQuote,
      type: params.type,
      amountUsd: params.amountUsd,
      slaHours: params.slaHours,
      department: params.department,
      status: needsGateway ? 'at_risk' : 'pending_verification',
      createdAt: '2026-12-18 10:35 IST',
      dueAt: `Due Today (${params.slaHours}h SLA)`,
      slaRemainingLabel: `${params.slaHours}h 00m left`,
      bottleneckTag: needsGateway
        ? 'Finance Gateway Settlement Pending'
        : params.type === 'expedited_shipping'
          ? 'Logistics Express Replacement — Missing Carrier Scan'
          : undefined,
      recordCheck: {
        system: 'Finance Gateway',
        referenceId: params.order.gatewayReferenceId,
        expectedState: `Settled (₹${params.amountUsd.toLocaleString('en-IN')})`,
        actualState: params.order.gatewayVerified
          ? 'settled'
          : `${params.order.gatewaySettlementStatus} (Unverified)`,
        matched: params.order.gatewayVerified,
        checkedAt: '2026-12-18 10:35 IST',
      },
      recallHistory: [
        {
          id: `mem-chat-${idNum}-${Date.now()}`,
          phase: 'Retain',
          timestamp: '2026-12-18 10:35 IST',
          channel: 'Live Chat',
          summary: `Captured from Support Workspace (${params.department})`,
          detail: params.promiseQuote,
        },
      ],
      managerNotes: [],
      syntheticDemo: true,
    };

    handleCreateCommitment(commitment);
  };

  const handleRunReflectSynthesis = async () => {
    setReflectLoading(true);
    setReflectError(null);
    try {
      const response = await fetch(apiUrl('/api/memory/reflect'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ commitments, orders }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Gemini Reflect synthesis failed.');
      }

      const validDept: DepartmentName =
        data.recommendedDepartment === 'Logistics & 3PL' ||
        data.recommendedDepartment === 'Billing Ops' ||
        data.recommendedDepartment === 'Customs & Trade' ||
        data.recommendedDepartment === 'Support Tier-2'
          ? data.recommendedDepartment
          : 'Finance & Payouts';

      const newRule: ReflectRule = {
        id: `Rule #RL-${108 + reflectRules.length}`,
        title: data.synthesizedRuleTitle,
        ruleStatement: data.ruleStatement,
        failedCaseRef: 'Live At-Risk / Breached Cohort',
        failedSummary: data.failedPattern,
        successfulCaseRef: 'Verified Settlement Cohort',
        successfulSummary: data.successfulPattern,
        department: validDept,
        confidencePct: Math.min(
          99,
          Math.max(75, Math.round(Number(data.confidenceScore) || 94))
        ),
        impactMetric: `Synthesized by ${data.model || 'gemini-2.5-flash'}`,
        guardrailEnabled: true,
        createdAt: '2026-12-18 10:38 IST',
        syntheticDemo: true,
      };

      setReflectRules((prev) => [newRule, ...prev]);
      setMemories((prev) => [
        {
          id: `mem-reflect-${Date.now()}`,
          customerId: customers[0].id,
          customerName: 'Cross-Account Synthesis',
          orderId: orders[0].id,
          phase: 'Reflect',
          category: 'lesson',
          timestamp: '2026-12-18 10:38 IST',
          channel: 'System Event',
          sourceCitation: `Hindsight Reflect (${data.model || 'gemini-2.5-flash'})`,
          summary: newRule.title,
          detail: newRule.ruleStatement,
          keywords: ['reflect', 'gateway', 'sla', validDept.toLowerCase()],
          department: validDept,
          syntheticDemo: true,
        },
        ...prev,
      ]);
      setToastMessage(`Synthesized new Reflect rule: ${newRule.id}`);
    } catch (err) {
      setReflectError(
        err instanceof Error
          ? err.message
          : 'Failed to synthesize Reflect rule.'
      );
    } finally {
      setReflectLoading(false);
    }
  };

  if (!userEmail) {
    return <LoginScreen onLogin={handleLogin} />;
  }

  const atRiskCount = commitments.filter(
    (c) => c.status === 'at_risk' || c.status === 'breached'
  ).length;
  const unverifiedOrdersCount = orders.filter((o) => !o.gatewayVerified).length;

  return (
    <WorkspaceShell
      activeTab={activeTab}
      onSelectTab={(tab) => {
        if (tab === 'commitments') {
          setCommitmentStatusFilter('all');
        }
        setActiveTab(tab);
      }}
      userEmail={userEmail}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      onOpenLogModal={() => setLogModalOpen(true)}
      onResetDemo={handleResetDemo}
      onSignOut={handleSignOut}
      atRiskCount={atRiskCount}
      unverifiedOrdersCount={unverifiedOrdersCount}
    >
      {toastMessage && (
        <div
          role="status"
          className="mb-5 px-4 py-3 rounded-lg bg-primary-container/80 border border-border-strong flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 text-[13px] text-on-primary-container">
            <span className="material-symbols-outlined text-[18px] text-primary">
              check_circle
            </span>
            <span>{toastMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-on-primary-container hover:text-on-surface cursor-pointer"
            aria-label="Dismiss notification"
          >
            <span className="material-symbols-outlined text-[16px]">close</span>
          </button>
        </div>
      )}

      {activeTab === 'dashboard' && (
        <OverviewView
          customers={customers}
          commitments={commitments}
          orders={orders}
          threads={threads}
          reflectRules={reflectRules}
          selectedId={selectedCommitmentId}
          onSelectCommitment={setSelectedCommitmentId}
          onVerifyCommitment={handleVerifyCommitment}
          onEscalateCommitment={handleEscalateCommitment}
          onAddNote={handleAddNote}
          searchQuery={searchQuery}
          onOpenMemoryGraph={() => setActiveTab('memory-center')}
          onOpenCommitments={(statusFilter) => {
            setCommitmentStatusFilter(statusFilter || 'all');
            setActiveTab('commitments');
          }}
          onOpenCustomer={(cid) => {
            setSelectedCustomerId(cid);
            setActiveTab('customer-profile');
          }}
          onOpenOrder={(oid) => {
            setSelectedOrderId(oid);
            setActiveTab('orders');
          }}
          onOpenSupportForCustomer={(cid) => {
            setSelectedCustomerId(cid);
            setActiveTab('support');
          }}
        />
      )}

      {activeTab === 'support' && (
        <SupportWorkspaceView
          customers={customers}
          orders={orders}
          commitments={commitments}
          threads={threads}
          memories={memories}
          reflectRules={reflectRules}
          block48hEnabled={settings.blockSecond48hWaitPromise}
          selectedCustomerId={selectedCustomerId}
          onSelectCustomer={setSelectedCustomerId}
          onSendMessage={handleSendMessage}
          onCreateCommitmentFromChat={handleCreateCommitmentFromChat}
          onVerifyGatewayOrder={handleVerifyGatewayOrder}
          onVerifyCommitment={handleVerifyCommitment}
          onOpenOrder={(oid) => {
            setSelectedOrderId(oid);
            setActiveTab('orders');
          }}
          onOpenCustomerProfile={(cid) => {
            setSelectedCustomerId(cid);
            setActiveTab('customer-profile');
          }}
        />
      )}

      {activeTab === 'commitments' && (
        <CommitmentsLedgerView
          commitments={commitments}
          orders={orders}
          searchQuery={searchQuery}
          initialStatusFilter={commitmentStatusFilter}
          onStatusFilterChange={setCommitmentStatusFilter}
          initialBottleneckFilter={bottleneckFilter}
          onClearBottleneckFilter={() => setBottleneckFilter(null)}
          onInspectCommitment={(id) => {
            setSelectedCommitmentId(id);
            setActiveTab('dashboard');
          }}
          onVerifyCommitment={handleVerifyCommitment}
          onOpenCustomer={(cid) => {
            setSelectedCustomerId(cid);
            setActiveTab('customer-profile');
          }}
          onOpenOrder={(oid) => {
            setSelectedOrderId(oid);
            setActiveTab('orders');
          }}
          onBulkVerify={handleBulkVerify}
        />
      )}

      {activeTab === 'customers' && (
        <CustomersView
          customers={customers}
          orders={orders}
          commitments={commitments}
          memories={memories}
          searchQuery={searchQuery}
          onSelectCustomer={(cid) => {
            setSelectedCustomerId(cid);
            setActiveTab('customer-profile');
          }}
          onOpenSupport={(cid) => {
            setSelectedCustomerId(cid);
            setActiveTab('support');
          }}
        />
      )}

      {activeTab === 'customer-profile' && (
        <CustomerProfileView
          customers={customers}
          selectedCustomerId={selectedCustomerId}
          onSelectCustomer={setSelectedCustomerId}
          orders={orders}
          commitments={commitments}
          memories={memories}
          onOpenOrder={(oid) => {
            setSelectedOrderId(oid);
            setActiveTab('orders');
          }}
          onOpenSupport={(cid) => {
            setSelectedCustomerId(cid);
            setActiveTab('support');
          }}
          onVerifyCommitment={handleVerifyCommitment}
        />
      )}

      {activeTab === 'orders' && (
        <OrdersRefundsView
          orders={orders}
          commitments={commitments}
          selectedOrderId={selectedOrderId}
          onSelectOrder={setSelectedOrderId}
          onVerifyGatewayOrder={handleVerifyGatewayOrder}
          onOpenCustomer={(cid) => {
            setSelectedCustomerId(cid);
            setActiveTab('customer-profile');
          }}
          searchQuery={searchQuery}
        />
      )}

      {activeTab === 'memory-center' && (
        <MemoryGraphView
          commitments={commitments}
          memories={memories}
          onInspectCommitment={(id) => {
            setSelectedCommitmentId(id);
            setActiveTab('dashboard');
          }}
          onRunReflectSynthesis={handleRunReflectSynthesis}
          reflectLoading={reflectLoading}
        />
      )}

      {activeTab === 'resolution-intelligence' && (
        <ResolutionIntelligenceView
          commitments={commitments}
          orders={orders}
          reflectRules={reflectRules}
          bottlenecks={bottlenecks}
          onToggleReflectRule={(ruleId) => {
            setReflectRules((prev) =>
              prev.map((r) =>
                r.id === ruleId
                  ? { ...r, guardrailEnabled: !r.guardrailEnabled }
                  : r
              )
            );
            setToastMessage('Updated Hindsight Reflect policy enforcement.');
          }}
          onToggleGuardrail={(bid) => {
            setBottlenecks((prev) =>
              prev.map((b) =>
                b.id === bid
                  ? { ...b, guardrailEnabled: !b.guardrailEnabled }
                  : b
              )
            );
            setToastMessage('Updated operational bottleneck guardrail.');
          }}
          onInspectCluster={(clusterTitle) => {
            const tag = clusterTitle.includes('Logistics')
              ? 'Logistics Express Replacement — Missing Carrier Scan'
              : 'Finance Gateway Settlement Pending';
            setBottleneckFilter(tag);
            setActiveTab('commitments');
          }}
          onRunReflectSynthesis={handleRunReflectSynthesis}
          reflectLoading={reflectLoading}
          reflectError={reflectError}
        />
      )}

      {activeTab === 'analytics' && (
        <AnalyticsView commitments={commitments} orders={orders} />
      )}

      {activeTab === 'settings' && (
        <SettingsView
          settings={settings}
          onUpdateSettings={(next) => {
            setSettings(next);
            setToastMessage('Updated workspace verification guardrails.');
          }}
          onResetDemo={handleResetDemo}
          userEmail={userEmail}
        />
      )}

      <LogCommitmentModal
        isOpen={logModalOpen}
        customers={customers}
        orders={orders}
        defaultSlaHours={settings.defaultSlaHours}
        onClose={() => setLogModalOpen(false)}
        onCreate={handleCreateCommitment}
      />
    </WorkspaceShell>
  );
}
