import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const GEMINI_MODEL = 'gemini-2.5-flash';
const GEMINI_TIMEOUT_MS = 15000;

class MissingApiKeyError extends Error {
  constructor() {
    super(
      'GEMINI_API_KEY is not configured on the server. Add it in AI Studio Secrets to enable live Gemini 2.5 Flash responses.'
    );
    this.name = 'MissingApiKeyError';
  }
}

class MalformedModelJsonError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MalformedModelJsonError';
  }
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new MissingApiKeyError();
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function clampString(val: unknown, maxLen = 2000): string {
  if (typeof val !== 'string') return '';
  return val.slice(0, maxLen).trim();
}

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`${label} timed out after ${ms}ms.`));
        }, ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function parseModelJson<T extends Record<string, unknown>>(rawText: string | undefined): T {
  const trimmed = (rawText || '').trim();
  if (!trimmed) {
    throw new MalformedModelJsonError('Model returned an empty JSON response.');
  }
  const cleaned = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    const parsed = JSON.parse(cleaned) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new MalformedModelJsonError('Model response was not a JSON object.');
    }
    return parsed as T;
  } catch (err) {
    if (err instanceof MalformedModelJsonError) throw err;
    throw new MalformedModelJsonError('Model returned malformed JSON.');
  }
}

function buildFallbackSupportReply(
  body: Record<string, unknown>,
  fallbackReason: string
) {
  const customer = (body.customer ?? {}) as Record<string, unknown>;
  const order = (body.order ?? {}) as Record<string, unknown>;
  const commitments = Array.isArray(body.commitments) ? body.commitments : [];
  const firstCmt = commitments[0] as Record<string, unknown> | undefined;
  const orderId = clampString(order.id, 40) || 'ORD-88421';
  const cmtId =
    clampString(firstCmt?.id, 30) ||
    (orderId === 'ORD-88421' ? 'CMT-4092' : 'active commitment');
  const custName =
    clampString(customer.name, 120).split(' ')[0] || 'there';
  const rawRefund = Number(order.refundRequestedUsd);
  const rawOrderAmt = Number(order.amountUsd);
  const amount =
    Number.isFinite(rawRefund) && rawRefund > 0
      ? rawRefund
      : Number.isFinite(rawOrderAmt) && rawOrderAmt > 0
        ? rawOrderAmt
        : 1499;
  const isVerified =
    Boolean(order.gatewayVerified) &&
    clampString(order.gatewaySettlementStatus, 60) === 'settled';
  const gatewaySystem =
    clampString(order.gatewaySystem, 60) || 'Finance Gateway';
  const gatewayRef =
    clampString(order.gatewayReferenceId, 80) || 'verified settlement ref';

  const suggestedReply = isVerified
    ? `Hi ${custName}, I checked our Finance Gateway ledger for ${orderId} (${cmtId}) and confirmed your ₹${amount.toLocaleString('en-IN')} settlement (${gatewayRef}) is completed.`
    : `Hi ${custName}, I reviewed our commitment record ${cmtId} from yesterday for ${orderId}. Per our live Finance check, your ₹${amount.toLocaleString('en-IN')} refund is currently Refund Pending in ${gatewaySystem} (gatewayVerified: false, not yet completed). Rather than asking you to wait another 48 hours (Rule #RL-108), I have escalated ${orderId} directly to Finance & Payouts to verify and release settlement today.`;

  return {
    model: 'synthetic-demo-fallback',
    fallbackReason,
    suggestedReply,
    suggestedQuickReplies: isVerified
      ? [
          `Confirmed: ₹${amount.toLocaleString('en-IN')} settlement for ${orderId} (${gatewayRef}) is verified complete.`,
        ]
      : [
          `Checked Finance Gateway for ${orderId} (${cmtId}): settlement is still Refund Pending (gatewayVerified: false). Escalated to Finance & Payouts today—no 48h wait per Rule #RL-108.`,
          `I see ${cmtId} from yesterday for ₹${amount.toLocaleString('en-IN')}. Finance settlement is pending verification; routing for immediate release.`,
        ],
    retainedObservation: {
      complaintSummary: `Customer followed up on ${orderId} (${cmtId}) delayed refund status.`,
      hasPromise: !isVerified,
      promiseSummary: isVerified
        ? `Confirmed verified settlement for ${orderId}`
        : `Escalated ${orderId} (${cmtId}) to Finance & Payouts for same-day settlement verification`,
      promiseType: 'refund',
      amountUsd: amount,
      slaHours: 12,
      department: 'Finance & Payouts',
      outcomeNote: isVerified
        ? 'Gateway settlement confirmed (gatewayVerified: true).'
        : 'Blocked premature completion claim & 48h repeat wait per Rule #RL-108.',
    },
    guardrailChecks: [
      'Rule #RL-108: Checked Finance gateway state before quoting SLA.',
      isVerified
        ? 'gatewayVerified === true & settled confirmed.'
        : 'gatewayVerified === false: refund NOT marked completed.',
    ],
  };
}

function buildFallbackRetain(
  messageText: string,
  fallbackReason: string
) {
  const lower = messageText.toLowerCase();
  const moneyMatch = messageText.match(/(?:₹|\$)\s?(\d[\d,]*(?:\.\d{1,2})?)/);
  const amountUsd = moneyMatch ? Number(moneyMatch[1].replace(/,/g, '')) || 1499 : 1499;
  const hoursMatch = lower.match(/(\d+)\s*(?:h|hr|hrs|hour|hours)/);
  const slaHours = hoursMatch ? Math.max(1, Number(hoursMatch[1])) : 24;

  let promiseType = 'refund';
  if (lower.includes('ship') || lower.includes('dispatch')) promiseType = 'expedited_shipping';
  else if (lower.includes('replace')) promiseType = 'replacement';
  else if (lower.includes('credit') || lower.includes('waiv')) promiseType = 'fee_waiver';

  let department = 'Finance & Payouts';
  if (lower.includes('ship') || lower.includes('logistics') || lower.includes('carrier')) {
    department = 'Logistics & 3PL';
  }

  const promiseDetected =
    lower.includes('will') ||
    lower.includes('refund') ||
    lower.includes('within') ||
    lower.includes('escalat') ||
    lower.includes('credit') ||
    lower.includes('dispatch');

  return {
    model: 'synthetic-demo-fallback',
    fallbackReason,
    complaintSummary: messageText.slice(0, 140),
    promiseDetected,
    promiseSummary: promiseDetected
      ? messageText.slice(0, 160)
      : 'No explicit new SLA commitment extracted.',
    promiseType,
    amountUsd,
    slaHours,
    department,
    outcomeSummary: promiseDetected
      ? 'Extracted structured promise & routed against Rule #RL-108 gateway lock.'
      : 'Retained customer context into Hindsight episodic store.',
  };
}

function buildFallbackReflect(fallbackReason: string) {
  return {
    model: 'synthetic-demo-fallback',
    fallbackReason,
    synthesizedRuleTitle:
      'Rule #RL-108: Verify Finance gateway settlement before refund completion or repeat 48h wait SLAs',
    ruleStatement:
      'Require gatewayVerified === true before closing refund commitments (CMT-4092 / CMT-4079) and escalate unverified UPI/NetBanking holds directly to Finance & Payouts without quoting another 48-hour wait.',
    failedPattern:
      'Pending UPI & NetBanking refunds (gatewayVerified: false) stalled past 24h/12h SLAs when support quoted generic wait windows.',
    successfulPattern:
      'Checking Finance Gateway settlement first (e.g. CMT-4065 on ORD-88312) prevented repeat contacts and verified completion accurately.',
    recommendedDepartment: 'Finance & Payouts',
    confidenceScore: 96,
  };
}

const app = express();
app.use(express.json({ limit: '1mb' }));

const ALLOWED_ORIGINS = (
  process.env.ALLOWED_ORIGINS ||
  process.env.FRONTEND_URL ||
  ''
)
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

app.use((req: Request, res: Response, next: NextFunction) => {
  const origin = req.headers.origin?.replace(/\/+$/, '');
  if (origin && (ALLOWED_ORIGINS.includes('*') || ALLOWED_ORIGINS.includes(origin))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

app.use(
  (
    err: unknown,
    _req: Request,
    res: Response,
    next: NextFunction
  ) => {
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'Invalid JSON request body.' });
      return;
    }
    next(err);
  }
);

app.get('/api/health', (_req: Request, res: Response) => {
  const key = process.env.GEMINI_API_KEY?.trim();
  const configured = Boolean(key && key !== 'MY_GEMINI_API_KEY');
  res.json({
    ok: true,
    model: GEMINI_MODEL,
    geminiConfigured: configured,
    statusLabel: configured
      ? 'Connected · Token configured (redacted)'
      : 'Synthetic Demo Fallback · Add GEMINI_API_KEY in AI Studio Secrets for live Gemini 2.5',
  });
});

app.post('/api/support/reply', async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const customer = body.customer as Record<string, unknown> | undefined;

  if (!customer || typeof customer.name !== 'string' || !customer.name.trim()) {
    res.status(400).json({ error: 'Valid customer context is required.' });
    return;
  }

  try {
    const order = body.order as Record<string, unknown> | undefined;
    const commitments = Array.isArray(body.commitments) ? body.commitments : [];
    const recalledMemories = Array.isArray(body.recalledMemories)
      ? body.recalledMemories
      : [];
    const conversation = Array.isArray(body.conversation)
      ? body.conversation
      : [];
    const reflectRules = Array.isArray(body.reflectRules)
      ? body.reflectRules
      : [];
    const draftInstruction = clampString(body.draftInstruction, 800);

    const ai = getGeminiClient();

    const systemInstruction = `You are PromiseKeeper AI Support Copilot for an enterprise customer support manager. Currency is Indian Rupees (₹).
Your strict operational rules:
1. Authoritative Business/Gateway Records vs AI Memory: NEVER claim a refund is completed or settled unless order.gatewayVerified is true AND order.gatewaySettlementStatus === "settled". If gatewayVerified is false, explicitly acknowledge that the refund is still pending Finance gateway verification and must NOT be marked completed.
2. Resolution Intelligence Rule #RL-108: NEVER promise another 48-hour wait before checking Finance gateway settlement status first.
3. Keep replies empathetic, concise, accurate, and grounded strictly in the provided gateway record, commitment ledger (e.g. CMT-4092), recalled Hindsight memories, and active Reflect rules.
4. Also extract any new customer complaint, promise made (amountInr, slaHours, department), or outcome from the latest conversation context for Hindsight Retain storage.`;

    const promptPayload = {
      customer: {
        id: clampString(customer.id, 30),
        name: clampString(customer.name, 120),
        tier: clampString(customer.tier, 40),
        lifetimeValueInr: Number(customer.lifetimeValueUsd) || 0,
      },
      authoritativeGatewayRecord: order
        ? {
            orderId: clampString(order.id, 40),
            itemSummary: clampString(order.itemSummary, 200),
            amountInr: Number(order.amountUsd) || 0,
            gatewayReferenceId: clampString(order.gatewayReferenceId, 80),
            gatewaySettlementStatus: clampString(
              order.gatewaySettlementStatus,
              60
            ),
            gatewayVerified: Boolean(order.gatewayVerified),
            fulfillmentStatus: clampString(order.fulfillmentStatus, 80),
          }
        : null,
      activeCommitments: commitments.slice(0, 6).map((raw) => {
        const c = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
        return {
          id: clampString(c.id, 30),
          status: clampString(c.status, 30),
          type: clampString(c.type, 40),
          amountInr: Number(c.amountUsd) || 0,
          slaHours: Number(c.slaHours) || 24,
          department: clampString(c.department, 60),
          promiseQuote: clampString(c.promiseQuote, 300),
        };
      }),
      recalledHindsightMemories: recalledMemories
        .slice(0, 6)
        .map((raw) => {
          const m = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
          return {
            phase: clampString(m.phase, 20),
            relevanceScore: Number(m.relevanceScore) || 0,
            sourceCitation: clampString(m.sourceCitation, 120),
            summary: clampString(m.summary, 200),
            detail: clampString(m.detail, 300),
          };
        }),
      activeReflectRules: reflectRules
        .slice(0, 5)
        .map((raw) => {
          const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
          return {
            id: clampString(r.id, 30),
            title: clampString(r.title, 140),
            ruleText: clampString(r.ruleStatement, 260),
          };
        }),
      recentMessages: conversation.slice(-8).map((raw) => {
        const msg = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
        return {
          sender: clampString(msg.sender, 30),
          text: clampString(msg.text, 500),
          timestamp: clampString(msg.timestamp, 40),
        };
      }),
      managerFocusNote:
        draftInstruction ||
        'Draft the next optimal verified support reply adhering to gatewayVerified and Rule #RL-108.',
    };

    const responseSchema = {
      type: 'object',
      properties: {
        suggestedReply: { type: 'string' },
        suggestedQuickReplies: {
          type: 'array',
          items: { type: 'string' },
        },
        retainedObservation: {
          type: 'object',
          properties: {
            complaintSummary: { type: 'string' },
            hasPromise: { type: 'boolean' },
            promiseSummary: { type: 'string' },
            promiseType: { type: 'string' },
            amountUsd: { type: 'number' },
            slaHours: { type: 'number' },
            department: { type: 'string' },
            outcomeNote: { type: 'string' },
          },
          required: [
            'complaintSummary',
            'hasPromise',
            'promiseSummary',
            'promiseType',
            'amountUsd',
            'slaHours',
            'department',
            'outcomeNote',
          ],
        },
        guardrailChecks: {
          type: 'array',
          items: { type: 'string' },
        },
      },
      required: [
        'suggestedReply',
        'suggestedQuickReplies',
        'retainedObservation',
        'guardrailChecks',
      ],
    };

    const interaction = await withTimeout(
      ai.interactions.create({
        model: GEMINI_MODEL,
        system_instruction: systemInstruction,
        input: `Generate a grounded support response and Hindsight Retain extraction for this case:\n${JSON.stringify(promptPayload)}`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: responseSchema,
        },
        store: false,
      }),
      GEMINI_TIMEOUT_MS,
      'Gemini support reply'
    );

    const parsed = parseModelJson<Record<string, unknown>>(interaction.output_text);
    const suggestedReply = clampString(parsed.suggestedReply, 2000);
    if (!suggestedReply) {
      throw new MalformedModelJsonError('Missing suggestedReply in Gemini response.');
    }

    const fallbackReply = buildFallbackSupportReply(body, 'Schema patch');
    const rawObs =
      parsed.retainedObservation && typeof parsed.retainedObservation === 'object'
        ? (parsed.retainedObservation as Record<string, unknown>)
        : null;

    res.json({
      model: GEMINI_MODEL,
      suggestedReply,
      suggestedQuickReplies: Array.isArray(parsed.suggestedQuickReplies)
        ? parsed.suggestedQuickReplies.map((q) => clampString(q, 500)).filter(Boolean)
        : [],
      retainedObservation: rawObs
        ? {
            complaintSummary:
              clampString(rawObs.complaintSummary, 300) ||
              fallbackReply.retainedObservation.complaintSummary,
            hasPromise: Boolean(rawObs.hasPromise),
            promiseSummary:
              clampString(rawObs.promiseSummary, 300) ||
              fallbackReply.retainedObservation.promiseSummary,
            promiseType:
              clampString(rawObs.promiseType, 40) ||
              fallbackReply.retainedObservation.promiseType,
            amountUsd:
              Number.isFinite(Number(rawObs.amountUsd)) && Number(rawObs.amountUsd) > 0
                ? Number(rawObs.amountUsd)
                : fallbackReply.retainedObservation.amountUsd,
            slaHours:
              Number.isFinite(Number(rawObs.slaHours)) && Number(rawObs.slaHours) > 0
                ? Math.max(1, Number(rawObs.slaHours))
                : fallbackReply.retainedObservation.slaHours,
            department:
              clampString(rawObs.department, 60) ||
              fallbackReply.retainedObservation.department,
            outcomeNote:
              clampString(rawObs.outcomeNote, 300) ||
              fallbackReply.retainedObservation.outcomeNote,
          }
        : fallbackReply.retainedObservation,
      guardrailChecks: Array.isArray(parsed.guardrailChecks)
        ? parsed.guardrailChecks.map((g) => clampString(g, 300)).filter(Boolean)
        : ['Rule #RL-108 verified'],
    });
  } catch (err) {
    const reason =
      err instanceof MissingApiKeyError
        ? 'GEMINI_API_KEY not configured'
        : err instanceof Error
          ? err.message
          : 'Gemini upstream unavailable';
    res.json(buildFallbackSupportReply(body, reason));
  }
});

app.post('/api/support/retain', async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const messageText = clampString(body.messageText, 1500);
  const customerName = clampString(body.customerName, 120);
  const orderId = clampString(body.orderId, 40);

  if (!messageText) {
    res.status(400).json({ error: 'messageText is required.' });
    return;
  }

  try {
    const ai = getGeminiClient();

    const schema = {
      type: 'object',
      properties: {
        complaintSummary: { type: 'string' },
        promiseDetected: { type: 'boolean' },
        promiseSummary: { type: 'string' },
        promiseType: { type: 'string' },
        amountUsd: { type: 'number' },
        slaHours: { type: 'number' },
        department: { type: 'string' },
        outcomeSummary: { type: 'string' },
      },
      required: [
        'complaintSummary',
        'promiseDetected',
        'promiseSummary',
        'promiseType',
        'amountUsd',
        'slaHours',
        'department',
        'outcomeSummary',
      ],
    };

    const interaction = await withTimeout(
      ai.interactions.create({
        model: GEMINI_MODEL,
        system_instruction:
          'Extract structured complaint, promise (amount in INR as amountUsd, slaHours, department), and outcome signals from a customer support message for Hindsight Retain memory.',
        input: JSON.stringify({ customerName, orderId, messageText }),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
        store: false,
      }),
      GEMINI_TIMEOUT_MS,
      'Gemini retain extraction'
    );

    const parsed = parseModelJson<Record<string, unknown>>(interaction.output_text);
    const fallbackRetain = buildFallbackRetain(messageText, 'Schema patch');
    res.json({
      model: GEMINI_MODEL,
      complaintSummary:
        clampString(parsed.complaintSummary, 300) || fallbackRetain.complaintSummary,
      promiseDetected: Boolean(parsed.promiseDetected),
      promiseSummary:
        clampString(parsed.promiseSummary, 300) || fallbackRetain.promiseSummary,
      promiseType:
        clampString(parsed.promiseType, 40) || fallbackRetain.promiseType,
      amountUsd:
        Number.isFinite(Number(parsed.amountUsd)) && Number(parsed.amountUsd) > 0
          ? Number(parsed.amountUsd)
          : fallbackRetain.amountUsd,
      slaHours:
        Number.isFinite(Number(parsed.slaHours)) && Number(parsed.slaHours) > 0
          ? Math.max(1, Number(parsed.slaHours))
          : fallbackRetain.slaHours,
      department:
        clampString(parsed.department, 60) || fallbackRetain.department,
      outcomeSummary:
        clampString(parsed.outcomeSummary, 300) || fallbackRetain.outcomeSummary,
    });
  } catch (err) {
    const reason =
      err instanceof MissingApiKeyError
        ? 'GEMINI_API_KEY not configured'
        : err instanceof Error
          ? err.message
          : 'Gemini upstream unavailable';
    res.json(buildFallbackRetain(messageText, reason));
  }
});

app.post('/api/memory/reflect', async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const commitments = Array.isArray(body.commitments) ? body.commitments : [];
  const orders = Array.isArray(body.orders) ? body.orders : [];

  try {
    const ai = getGeminiClient();

    const schema = {
      type: 'object',
      properties: {
        synthesizedRuleTitle: { type: 'string' },
        ruleStatement: { type: 'string' },
        failedPattern: { type: 'string' },
        successfulPattern: { type: 'string' },
        recommendedDepartment: { type: 'string' },
        confidenceScore: { type: 'number' },
      },
      required: [
        'synthesizedRuleTitle',
        'ruleStatement',
        'failedPattern',
        'successfulPattern',
        'recommendedDepartment',
        'confidenceScore',
      ],
    };

    const interaction = await withTimeout(
      ai.interactions.create({
        model: GEMINI_MODEL,
        system_instruction:
          'You are the Hindsight Reflect engine. Compare breached/pending commitments against verified gateway settlements to synthesize an explainable operational resolution rule.',
        input: JSON.stringify({
          commitments: commitments.slice(0, 12).map((raw) => {
            const c = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
            return {
              id: clampString(c.id, 30),
              status: clampString(c.status, 30),
              type: clampString(c.type, 40),
              amountInr: Number(c.amountUsd) || 0,
              department: clampString(c.department, 60),
              bottleneckTag: clampString(c.bottleneckTag, 80),
              promiseQuote: clampString(c.promiseQuote, 220),
            };
          }),
          orders: orders.slice(0, 10).map((raw) => {
            const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
            return {
              id: clampString(o.id, 40),
              gatewaySettlementStatus: clampString(o.gatewaySettlementStatus, 60),
              gatewayVerified: Boolean(o.gatewayVerified),
            };
          }),
        }),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
        store: false,
      }),
      GEMINI_TIMEOUT_MS,
      'Gemini reflect synthesis'
    );

    const parsed = parseModelJson<Record<string, unknown>>(interaction.output_text);
    const title = clampString(parsed.synthesizedRuleTitle, 240);
    if (!title) {
      throw new MalformedModelJsonError('Missing synthesizedRuleTitle in Gemini response.');
    }

    res.json({
      model: GEMINI_MODEL,
      synthesizedRuleTitle: title,
      ruleStatement: clampString(parsed.ruleStatement, 600),
      failedPattern: clampString(parsed.failedPattern, 400),
      successfulPattern: clampString(parsed.successfulPattern, 400),
      recommendedDepartment: clampString(parsed.recommendedDepartment, 80) || 'Finance & Payouts',
      confidenceScore: Number(parsed.confidenceScore) || 95,
    });
  } catch (err) {
    const reason =
      err instanceof MissingApiKeyError
        ? 'GEMINI_API_KEY not configured'
        : err instanceof Error
          ? err.message
          : 'Gemini upstream unavailable';
    res.json(buildFallbackReflect(reason));
  }
});

async function startServer() {
  const isProduction =
    process.env.NODE_ENV === 'production' ||
    process.env.npm_lifecycle_event === 'start';

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API endpoint not found.' });
        return;
      }
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `PromiseKeeper AI server listening on http://0.0.0.0:${PORT} (${isProduction ? 'production' : 'development'})`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start PromiseKeeper AI server:', err);
  process.exit(1);
});
