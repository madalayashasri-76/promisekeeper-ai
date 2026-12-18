export type CommitmentStatus =
  | 'verified'
  | 'pending_verification'
  | 'at_risk'
  | 'breached';

export type CommitmentType =
  | 'refund'
  | 'replacement'
  | 'expedited_shipping'
  | 'fee_waiver'
  | 'escalation_callback';

export type DepartmentName =
  | 'Finance & Payouts'
  | 'Logistics & 3PL'
  | 'Support Tier-2'
  | 'Billing Ops'
  | 'Customs & Trade';

export type WorkspaceTab =
  | 'dashboard'
  | 'support'
  | 'commitments'
  | 'customers'
  | 'customer-profile'
  | 'orders'
  | 'memory-center'
  | 'resolution-intelligence'
  | 'analytics'
  | 'settings';

export type GatewaySettlementStatus =
  | 'settled'
  | 'pending_settlement'
  | 'hold_requires_approval'
  | 'not_initiated';

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  tier: 'VIP' | 'Enterprise' | 'Standard';
  lifetimeValueUsd: number;
  openSince: string;
  churnRisk: 'Low' | 'Elevated' | 'High';
  syntheticDemo: true;
}

export interface OrderRecord {
  id: string;
  customerId: string;
  customerName: string;
  itemSummary: string;
  orderDate: string;
  amountUsd: number;
  paymentMethod: string;
  refundRequestedUsd: number;
  gatewaySystem: 'Stripe Gateway' | 'Razorpay Settlement' | 'Adyen Core';
  gatewayReferenceId: string;
  gatewaySettlementStatus: GatewaySettlementStatus;
  gatewayVerified: boolean;
  gatewayVerifiedAt?: string;
  gatewayAuditNote: string;
  fulfillmentStatus: string;
  carrierTracking?: string;
  syntheticDemo: true;
}

export interface RecordCheck {
  system: 'Stripe Ledger' | 'WMS Fulfillment' | 'Carrier API' | 'Billing Core' | 'Finance Gateway';
  referenceId: string;
  expectedState: string;
  actualState: string;
  matched: boolean;
  checkedAt: string;
}

export interface RecallMemoryEvent {
  id: string;
  phase: 'Retain' | 'Recall' | 'Reflect';
  timestamp: string;
  channel: 'Live Chat' | 'Email' | 'Voice Transcript' | 'System Event';
  summary: string;
  detail: string;
}

export interface Commitment {
  id: string;
  customerId: string;
  ticketId: string;
  orderId: string;
  customerName: string;
  customerEmail: string;
  customerTier: 'VIP' | 'Enterprise' | 'Standard';
  promisedBy: string;
  promisedByType: 'autonomous' | 'human';
  promiseQuote: string;
  type: CommitmentType;
  amountUsd: number;
  slaHours: number;
  department: DepartmentName;
  status: CommitmentStatus;
  createdAt: string;
  dueAt: string;
  slaRemainingLabel: string;
  bottleneckTag?: string;
  recordCheck: RecordCheck;
  recallHistory: RecallMemoryEvent[];
  managerNotes: string[];
  syntheticDemo: true;
}

export interface SupportMessage {
  id: string;
  sender: 'customer' | 'agent' | 'ai_copilot';
  senderName: string;
  timestamp: string;
  text: string;
  retainedMemoryId?: string;
  groundedByGateway?: boolean;
}

export interface SupportThread {
  id: string;
  customerId: string;
  orderId: string;
  ticketId: string;
  channel: 'Live Chat' | 'Email' | 'WhatsApp';
  subject: string;
  priority: 'Urgent' | 'High' | 'Normal';
  unreadCount: number;
  lastUpdated: string;
  messages: SupportMessage[];
}

export interface HindsightMemoryEntry {
  id: string;
  customerId: string;
  customerName: string;
  orderId: string;
  commitmentId?: string;
  phase: 'Retain' | 'Recall' | 'Reflect';
  category: 'complaint' | 'promise' | 'outcome' | 'lesson';
  timestamp: string;
  channel: 'Live Chat' | 'Email' | 'Voice Transcript' | 'System Event';
  sourceCitation: string;
  summary: string;
  detail: string;
  keywords: string[];
  amountUsd?: number;
  slaHours?: number;
  department?: DepartmentName;
  syntheticDemo: true;
}

export interface RecalledMemoryItem extends HindsightMemoryEntry {
  relevanceScore: number;
  matchReasons: string[];
}

export interface ReflectRule {
  id: string;
  title: string;
  ruleStatement: string;
  failedCaseRef: string;
  failedSummary: string;
  successfulCaseRef: string;
  successfulSummary: string;
  department: DepartmentName;
  confidencePct: number;
  impactMetric: string;
  guardrailEnabled: boolean;
  createdAt: string;
  syntheticDemo: true;
}

export interface TopologyNodeDetail {
  id: 'complaint' | 'promise' | 'order' | 'recall' | 'verified' | 'learned';
  label: string;
  phase: 'Retain' | 'Recall' | 'Reflect';
  timestamp: string;
  title: string;
  summary: string;
  sourceSystem: string;
  payload: Record<string, string>;
}

export interface HindsightCase {
  id: string;
  customerName: string;
  orderId: string;
  ticketId: string;
  tier: 'VIP' | 'Enterprise' | 'Standard';
  outcomeLabel: string;
  outcomeStatus: 'verified' | 'at_risk';
  nodes: TopologyNodeDetail[];
}

export interface BottleneckCluster {
  id: string;
  title: string;
  category: 'Carrier Logistics' | 'Payment Hold' | 'Warehouse WMS' | 'Agent Policy';
  severity: 'critical' | 'warning' | 'moderate';
  affectedCommitments: number;
  exposureUsd: number;
  recurrenceWindow: string;
  rootCause: string;
  learnedRule: string;
  guardrailTitle: string;
  guardrailEnabled: boolean;
}

export interface DailyMetric {
  day: string;
  verified: number;
  atRisk: number;
  breached: number;
}

export interface WorkspaceSettings {
  autoRetainFromChat: boolean;
  requireGatewayBeforeRefundComplete: boolean;
  blockSecond48hWaitPromise: boolean;
  vipAutoApprovalThresholdUsd: number;
  defaultSlaHours: number;
}
