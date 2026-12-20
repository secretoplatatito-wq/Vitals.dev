import 'dotenv/config';
import crypto from 'node:crypto';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { getApp as getAdminApp, getApps as getAdminApps, initializeApp as initAdminApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import { createServer as createViteServer } from 'vite';
import {
  calculateEarnedHalfPoints,
  canAffordWithPoints,
  canRequestFailedDelivery,
  canTransitionOrder,
  formatPhp,
  formatPoints,
  phpToHalfPointsPrice,
  PRODUCT_STATUSES,
  slugify,
  validateCategorySlug,
  validateProductImportJson,
  validateSafeUrl,
} from './src/shared/marketplace';
import type {
  AnalyticsSummary,
  Category,
  DeliveryType,
  OrderRecord,
  OrderState,
  PaymentMethod,
  ProductRequestStatus,
  ProductStatus,
  SupportRequestStatus,
  UserProfile,
} from './src/shared/types';
import {
  generateTotpSecret,
  redactSensitiveText,
  sha256Hex,
  signDownloadToken,
  timingSafeStringEqual,
  verifyDownloadToken,
  verifyTotpCode,
} from './server/crypto';
import {
  getStoreEncryptionStats,
  loadStore,
  makePublicProduct,
  nextSequenceId,
  rotateStoreEncryption,
  saveStore,
  type DatabaseState,
  type StoredUser,
} from './server/store';
import {
  isAllowlistedOwnerEmail,
  isVerifiedOwnerEmail,
  parseOwnerAdminEmails,
} from './server/ownerAccess';

const PORT = Number(process.env.PORT || 3000);
const SESSION_COOKIE = 'vital_session';
const VISITOR_COOKIE = 'vital_visitor';
const SIGNING_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const TURNSTILE_SECRET_KEY = (process.env.TURNSTILE_SECRET_KEY || '').trim();
const TURNSTILE_SITE_KEY = (process.env.VITE_TURNSTILE_SITE_KEY || '').trim();
const TELEGRAM_BOT_TOKEN = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
const TELEGRAM_ADMIN_CHAT_ID = (process.env.TELEGRAM_ADMIN_CHAT_ID || '').trim();
const TELEGRAM_WEBHOOK_SECRET = (process.env.TELEGRAM_WEBHOOK_SECRET || '').trim();
const PAYMENT_PROVIDER_SECRET = (process.env.PAYMENT_PROVIDER_SECRET || '').trim();
const PAYMENT_WEBHOOK_SECRET = (process.env.PAYMENT_WEBHOOK_SECRET || '').trim();
const ENV_ADMIN_EMAIL = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const ENV_ADMIN_PASSCODE = (process.env.ADMIN_PASSCODE || '').trim();
const OWNER_ADMIN_EMAILS = parseOwnerAdminEmails(process.env.OWNER_ADMIN_EMAILS, ENV_ADMIN_EMAIL);

let firebaseAdminAuth: ReturnType<typeof getAdminAuth> | null = null;
try {
  const fbCfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(fbCfgPath)) {
    const fbCfg = JSON.parse(fs.readFileSync(fbCfgPath, 'utf8')) as { projectId?: string };
    const projectId = (fbCfg.projectId || '').trim();
    if (projectId && projectId !== 'remixed-project-id') {
      const fbApp = getAdminApps().length ? getAdminApp() : initAdminApp({ projectId });
      firebaseAdminAuth = getAdminAuth(fbApp);
    }
  }
} catch {
  firebaseAdminAuth = null;
}

const LOGIN_MAX_FAILURES = 5;
const LOGIN_LOCKOUT_MS = 10 * 60_000;
const loginAttempts = new Map<string, { failures: number; lockedUntil: number }>();

function nowIso(): string {
  return new Date().toISOString();
}

function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash, salt };
}

function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function toUserProfile(u: StoredUser): UserProfile {
  return {
    id: u.id,
    email: u.email,
    displayName: u.displayName,
    role: u.role,
    mfaEnabled: Boolean(u.mfaEnabled),
    pointsBalanceHalf: u.pointsBalanceHalf,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  };
}

function recordAuditLog(
  state: DatabaseState,
  entry: {
    actorId?: string | null;
    actorRole?: string;
    action: string;
    targetType: string;
    targetId?: string | null;
    outcome: 'success' | 'denied' | 'failure';
    detail: string;
  },
): void {
  state.auditLogs.unshift({
    id: `aud-${crypto.randomUUID().slice(0, 8)}`,
    actorId: entry.actorId ?? null,
    actorRole: entry.actorRole || 'system',
    action: entry.action,
    targetType: entry.targetType,
    targetId: entry.targetId ?? null,
    outcome: entry.outcome,
    detail: redactSensitiveText(entry.detail).slice(0, 280),
    createdAt: nowIso(),
  });
  state.auditLogs = state.auditLogs.slice(0, 250);
}

function signPayload(payloadB64: string): string {
  return crypto.createHmac('sha256', SIGNING_SECRET).update(payloadB64).digest('base64url');
}

function verifySignedPayload(token: string): Record<string, unknown> | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [b64, sig] = parts;
  const expected = signPayload(b64);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    return JSON.parse(Buffer.from(b64, 'base64url').toString('utf8')) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  }
  return out;
}

function isHttpsRequest(req: Request): boolean {
  const proto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  return req.secure || proto.includes('https');
}

function setSecureCookie(req: Request, res: Response, name: string, value: string, maxAgeSeconds: number): void {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isHttpsRequest(req)) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.append('Set-Cookie', parts.join('; '));
}

function clearSecureCookie(req: Request, res: Response, name: string): void {
  setSecureCookie(req, res, name, '', 0);
}

// Simple in-memory rate limiter
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function rateLimit(bucket: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'local')
      .split(',')[0]
      .trim();
    const key = `${bucket}:${ip}`;
    const now = Date.now();
    const entry = rateBuckets.get(key);
    if (!entry || now > entry.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    entry.count += 1;
    if (entry.count > maxRequests) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
      return;
    }
    next();
  };
}

function getAuthenticatedUser(req: Request, state: DatabaseState): StoredUser | null {
  const auth = req.headers.authorization;
  let rawToken = '';
  if (auth && auth.startsWith('Bearer ')) {
    rawToken = auth.slice(7).trim();
  } else {
    rawToken = parseCookies(req.headers.cookie)[SESSION_COOKIE] || '';
  }
  if (!rawToken) return null;
  const hash = sha256(rawToken);
  const session = state.sessions.find((s) => s.tokenHash === hash);
  if (!session) return null;
  if (new Date(session.expiresAt).getTime() <= Date.now()) {
    state.sessions = state.sessions.filter((s) => s.tokenHash !== hash);
    saveStore(state);
    return null;
  }
  return state.users.find((u) => u.id === session.userId) || null;
}

function csrfCheck(req: Request): boolean {
  // Safe methods or Bearer header requests do not need CSRF origin check
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return true;
  if (req.headers.authorization?.startsWith('Bearer ')) return true;
  if (req.headers['x-requested-with'] === 'vital.dev') return true;
  // Webhook endpoints authenticate via HMAC signature headers rather than cookies
  if (req.path === '/payments/webhook' || req.path === '/telegram/webhook') return true;
  const reqHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  const origin = String(req.headers.origin || '');
  const referer = String(req.headers.referer || '');
  const source = origin || referer;
  if (!source) {
    // Allow non-cookie callers (e.g. curl API clients) only if no session cookie is present
    return !parseCookies(req.headers.cookie)[SESSION_COOKIE];
  }
  try {
    const sourceHost = new URL(source).host;
    return Boolean(reqHost && sourceHost === reqHost);
  } catch {
    return false;
  }
}

function getVisitorSessionId(req: Request, state: DatabaseState): string | null {
  const raw = parseCookies(req.headers.cookie)[VISITOR_COOKIE] || '';
  if (!raw) return null;
  const verified = verifySignedPayload(raw);
  if (!verified || typeof verified.sid !== 'string') return null;
  const exists = state.visitorSessions.find((v) => v.id === verified.sid);
  return exists ? exists.id : null;
}

function bootstrapEnvAdmin(): void {
  if (!ENV_ADMIN_EMAIL || !ENV_ADMIN_PASSCODE) return;
  const state = loadStore();
  const existing = state.users.find((u) => u.email.toLowerCase() === ENV_ADMIN_EMAIL);
  const { hash, salt } = hashPassword(ENV_ADMIN_PASSCODE);
  const ts = nowIso();
  if (existing) {
    existing.passwordHash = hash;
    existing.passwordSalt = salt;
    existing.role = 'admin';
    existing.updatedAt = ts;
  } else {
    state.users.push({
      id: `usr-${crypto.randomUUID().slice(0, 8)}`,
      email: ENV_ADMIN_EMAIL,
      displayName: 'Yuan (Admin)',
      passwordHash: hash,
      passwordSalt: salt,
      role: 'admin',
      pointsBalanceHalf: 0,
      createdAt: ts,
      updatedAt: ts,
    });
  }
  saveStore(state);
}

async function sendTelegramNotification(eventType: string, message: string): Promise<void> {
  const safeMessage = redactSensitiveText(message);
  const state = loadStore();
  const ts = nowIso();
  if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_ADMIN_CHAT_ID) {
    state.notificationLogs.unshift({
      id: `ntf-${crypto.randomUUID().slice(0, 8)}`,
      eventType,
      message: safeMessage,
      deliveryMode: 'awaiting_credentials',
      createdAt: ts,
    });
    state.notificationLogs = state.notificationLogs.slice(0, 100);
    saveStore(state);
    return;
  }
  try {
    const resp = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: TELEGRAM_ADMIN_CHAT_ID,
        text: safeMessage,
        disable_web_page_preview: true,
      }),
    });
    state.notificationLogs.unshift({
      id: `ntf-${crypto.randomUUID().slice(0, 8)}`,
      eventType,
      message: safeMessage,
      deliveryMode: resp.ok ? 'sent_telegram' : 'failed',
      createdAt: ts,
    });
    state.notificationLogs = state.notificationLogs.slice(0, 100);
    saveStore(state);
  } catch {
    state.notificationLogs.unshift({
      id: `ntf-${crypto.randomUUID().slice(0, 8)}`,
      eventType,
      message: safeMessage,
      deliveryMode: 'failed',
      createdAt: ts,
    });
    state.notificationLogs = state.notificationLogs.slice(0, 100);
    saveStore(state);
  }
}

function computeAnalytics(state: DatabaseState, from?: string | null, to?: string | null): AnalyticsSummary {
  const inRange = (iso: string): boolean => {
    const dateStr = iso.slice(0, 10);
    if (from && dateStr < from) return false;
    if (to && dateStr > to) return false;
    return true;
  };

  const events = state.analyticsEvents.filter((e) => inRange(e.createdAt));
  const verifiedVisitSessions = new Set(
    events.filter((e) => e.type === 'verified_visit' && e.sessionId).map((e) => e.sessionId),
  );
  const verifiedVisits = verifiedVisitSessions.size;
  const captchaFailures = events.filter((e) => e.type === 'captcha_failure').length;
  const pageReloads = events.filter((e) => e.type === 'page_reload').length;

  const ordersInRange = state.orders.filter((o) => inRange(o.paidAt || o.createdAt));
  const confirmedOrders = ordersInRange.filter(
    (o) =>
      o.paymentStatus === 'CONFIRMED' ||
      o.state === 'PAID' ||
      o.state === 'DELIVERING' ||
      o.state === 'DELIVERED' ||
      o.state === 'DELIVERY_FAILED',
  );
  const refundedOrders = ordersInRange.filter((o) => o.state === 'REFUNDED');
  const failedDeliveries = confirmedOrders.filter(
    (o) => o.state === 'DELIVERY_FAILED' || o.deliveryStatus === 'FAILED',
  ).length;

  const totalRevenuePhp = confirmedOrders
    .filter((o) => o.paymentMethod !== 'points')
    .reduce((sum, o) => sum + o.amountPhp, 0);
  const totalRefundedPhp = refundedOrders
    .filter((o) => o.paymentMethod !== 'points')
    .reduce((sum, o) => sum + o.amountPhp, 0);

  const totalPointsAwardedHalf = state.pointsTransactions
    .filter((t) => t.type === 'EARN' && inRange(t.createdAt))
    .reduce((sum, t) => sum + t.deltaHalf, 0);

  const byProduct = new Map<string, { productId: string; productName: string; count: number; revenuePhp: number }>();
  for (const o of confirmedOrders) {
    const prev = byProduct.get(o.productId) || {
      productId: o.productId,
      productName: o.productName,
      count: 0,
      revenuePhp: 0,
    };
    prev.count += 1;
    if (o.paymentMethod !== 'points') {
      prev.revenuePhp += o.amountPhp;
    }
    byProduct.set(o.productId, prev);
  }

  const dailyMap = new Map<string, { date: string; visits: number; purchases: number; captchaFailures: number }>();
  for (const ev of events) {
    const d = ev.createdAt.slice(0, 10);
    const row = dailyMap.get(d) || { date: d, visits: 0, purchases: 0, captchaFailures: 0 };
    if (ev.type === 'verified_visit') row.visits += 1;
    if (ev.type === 'confirmed_purchase') row.purchases += 1;
    if (ev.type === 'captcha_failure') row.captchaFailures += 1;
    dailyMap.set(d, row);
  }

  return {
    verifiedVisits,
    confirmedPurchases: confirmedOrders.length,
    captchaFailures,
    failedDeliveries,
    pageReloads,
    totalRevenuePhp,
    totalRefundedPhp,
    netRevenuePhp: Math.max(0, totalRevenuePhp - totalRefundedPhp),
    totalPointsAwardedHalf,
    productPurchases: Array.from(byProduct.values()).sort((a, b) => b.count - a.count),
    dailySeries: Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date)),
    dateRange: { from: from || null, to: to || null },
  };
}

function formatStatsMessage(stats: AnalyticsSummary): string {
  const lines = [
    'VITAL.DEV — LIVE ANALYTICS',
    `Verified Web Visits: ${stats.verifiedVisits}`,
    `Confirmed Purchases: ${stats.confirmedPurchases}`,
    `CAPTCHA Failures: ${stats.captchaFailures}`,
    `Failed to Deliver: ${stats.failedDeliveries}`,
    `Page Reloads: ${stats.pageReloads}`,
    `Net Revenue: ${formatPhp(stats.netRevenuePhp)}`,
    `Points Distributed: ${formatPoints(stats.totalPointsAwardedHalf)} pts`,
  ];
  if (stats.productPurchases.length > 0) {
    lines.push('', 'Product Purchases:');
    for (const p of stats.productPurchases.slice(0, 10)) {
      lines.push(`- ${p.productName}: ${p.count}`);
    }
  }
  return lines.join('\n');
}

function sanitizeOrderForCustomer(order: OrderRecord, includeDelivery: boolean): OrderRecord {
  const { deliveryAccessUrl: rawUrl, ...rest } = order;
  if (
    includeDelivery &&
    rawUrl &&
    (order.state === 'PAID' || order.state === 'DELIVERED' || order.state === 'DELIVERING')
  ) {
    // Issue a short-lived signed authorization URL (15 min TTL) instead of exposing the raw storage link
    const { token } = signDownloadToken(
      { oid: order.id, cid: order.customerId, pid: order.productId },
      SIGNING_SECRET,
      900,
    );
    return { ...rest, deliveryAccessUrl: `/api/downloads/${token}` };
  }
  return { ...rest, deliveryAccessUrl: null };
}

function createOrderDeliveryAttempt(state: DatabaseState, order: OrderRecord, forceFail = false): OrderRecord {
  const ts = nowIso();
  const delivery = state.privateDeliveries.find((d) => d.productId === order.productId);
  if (forceFail || !delivery || !validateSafeUrl(delivery.url)) {
    order.state = 'DELIVERY_FAILED';
    order.deliveryStatus = 'FAILED';
    order.deliveryFailureReason = forceFail
      ? 'Simulated delivery failure for support-request verification.'
      : 'Product delivery link is missing or not yet configured.';
    order.updatedAt = ts;
    state.analyticsEvents.push({
      id: `evt-${crypto.randomUUID().slice(0, 8)}`,
      type: 'delivery_failure',
      sessionId: null,
      orderId: order.id,
      productId: order.productId,
      amountPhp: order.amountPhp,
      pointsHalf: 0,
      createdAt: ts,
    });
    return order;
  }

  order.state = 'DELIVERED';
  order.deliveryStatus = 'DELIVERED';
  order.deliveryType = delivery.type;
  order.deliveryAccessUrl = delivery.url;
  order.deliveryNotes = delivery.notes || null;
  order.deliveryFailureReason = null;
  order.deliveredAt = ts;
  order.updatedAt = ts;
  return order;
}

async function confirmOrderPaidAndDeliver(
  state: DatabaseState,
  order: OrderRecord,
  providerRef: string,
  simulateDeliveryFailure = false,
): Promise<{ alreadyConfirmed: boolean; order: OrderRecord }> {
  // Strict idempotency guard: duplicate webhooks or clicks never award double points or double counts
  if (order.paymentStatus === 'CONFIRMED') {
    return { alreadyConfirmed: true, order };
  }
  const ts = nowIso();
  order.paymentStatus = 'CONFIRMED';
  order.providerRef = providerRef;
  order.paidAt = ts;
  order.state = 'PAID';
  order.updatedAt = ts;

  const product = state.products.find((p) => p.id === order.productId);
  if (product) {
    product.purchaseCount += 1;
    product.updatedAt = ts;
  }

  // Exact earning rule: PHP 1.00 confirmed via GCash or ShopeePay = 0.5 pts (1 half-point). Points orders earn 0.
  const earnedHalf = calculateEarnedHalfPoints(order.amountPhp, order.paymentMethod, true);
  order.pointsAwardedHalf = earnedHalf;
  if (earnedHalf > 0) {
    const customer = state.users.find((u) => u.id === order.customerId);
    if (customer) {
      customer.pointsBalanceHalf += earnedHalf;
      customer.updatedAt = ts;
      state.pointsTransactions.unshift({
        id: `ptx-${crypto.randomUUID().slice(0, 8)}`,
        customerId: customer.id,
        orderId: order.id,
        type: 'EARN',
        deltaHalf: earnedHalf,
        balanceAfterHalf: customer.pointsBalanceHalf,
        description: `Earned from confirmed ${order.paymentMethod.toUpperCase()} purchase (${order.id})`,
        createdAt: ts,
      });
    }
  }

  state.analyticsEvents.push({
    id: `evt-${crypto.randomUUID().slice(0, 8)}`,
    type: 'confirmed_purchase',
    sessionId: null,
    orderId: order.id,
    productId: order.productId,
    amountPhp: order.amountPhp,
    pointsHalf: earnedHalf,
    createdAt: ts,
  });

  createOrderDeliveryAttempt(state, order, simulateDeliveryFailure);
  saveStore(state);

  if (order.deliveryStatus === 'FAILED') {
    await sendTelegramNotification(
      'delivery_failure',
      [
        'VITAL.DEV — DELIVERY FAILURE',
        `Order ID: ${order.id}`,
        `Product: ${order.productName}`,
        'Payment: CONFIRMED',
        'Delivery: FAILED',
        'Action Required: Review this order and resolve the delivery issue.',
      ].join('\n'),
    );
  } else {
    await sendTelegramNotification(
      'purchase_confirmed',
      [
        'VITAL.DEV — NEW PURCHASE',
        'Status: CONFIRMED',
        `Product: ${order.productName}`,
        `Order ID: ${order.id}`,
        `Amount: ${formatPhp(order.amountPhp)}`,
        `Payment Method: ${order.paymentMethod === 'gcash' ? 'GCash' : order.paymentMethod === 'shopeepay' ? 'ShopeePay' : 'vital.dev Points'}`,
        `Points Awarded: ${formatPoints(earnedHalf)}`,
        `Customer: ${order.customerName}`,
        'Delivery: SUCCESS',
        `Time: ${ts}`,
      ].join('\n'),
    );
  }

  return { alreadyConfirmed: false, order };
}

async function startServer(): Promise<void> {
  bootstrapEnvAdmin();
  const app = express();
  app.set('trust proxy', 1);

  // Capture raw body for webhook HMAC verification
  app.use(
    express.json({
      limit: '6mb',
      verify: (req, _res, buf) => {
        (req as Request & { rawBody?: string }).rawBody = buf.toString('utf8');
      },
    }),
  );

  // Defense-in-depth HTTP security headers (no X-Frame-Options because preview runs inside AI Studio iframe)
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    if (isHttpsRequest(req)) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    if (req.path.startsWith('/api')) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
      res.setHeader('Pragma', 'no-cache');
    }
    next();
  });

  // CSRF check for state-changing API calls
  app.use('/api', (req, res, next) => {
    if (!csrfCheck(req)) {
      const state = loadStore();
      recordAuditLog(state, {
        action: 'csrf_blocked',
        targetType: 'api',
        targetId: req.path,
        outcome: 'denied',
        detail: `Blocked cross-origin ${req.method} request to ${req.path}`,
      });
      saveStore(state);
      res.status(403).json({ error: 'Cross-origin request rejected.' });
      return;
    }
    next();
  });

  const requireAuth = (req: Request, res: Response, next: NextFunction): void => {
    const state = loadStore();
    const user = getAuthenticatedUser(req, state);
    if (!user) {
      res.status(401).json({ error: 'Please sign in to continue.' });
      return;
    }
    (req as Request & { user: StoredUser }).user = user;
    next();
  };

  const requireAdmin = (req: Request, res: Response, next: NextFunction): void => {
    const state = loadStore();
    const user = getAuthenticatedUser(req, state);
    if (!user) {
      res.status(401).json({ error: 'Administrator sign-in required.' });
      return;
    }
    if (user.role !== 'admin') {
      recordAuditLog(state, {
        actorId: user.id,
        actorRole: user.role,
        action: 'admin_access_denied',
        targetType: 'api',
        targetId: req.path,
        outcome: 'denied',
        detail: `Non-admin account attempted ${req.method} ${req.path}`,
      });
      saveStore(state);
      res.status(403).json({ error: 'Administrator permission required.' });
      return;
    }
    (req as Request & { user: StoredUser }).user = user;
    next();
  };

  // --- BOOTSTRAP ---
  app.get('/api/bootstrap', (req, res) => {
    const state = loadStore();
    const user = getAuthenticatedUser(req, state);
    const visitorSessionId = getVisitorSessionId(req, state);
    const hasAdmin = state.users.some((u) => u.role === 'admin') || Boolean(ENV_ADMIN_EMAIL && ENV_ADMIN_PASSCODE);
    const visibleCategories = [...state.categories]
      .filter((c) => c.isVisible)
      .sort((a, b) => a.displayOrder - b.displayOrder);
    const featuredProducts = state.products
      .filter((p) => !p.isDeleted && p.isPublished)
      .sort((a, b) => b.purchaseCount - a.purchaseCount || b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, 6)
      .map((p) => makePublicProduct(p, state.privateDeliveries));

    res.json({
      settings: state.settings,
      categories: visibleCategories,
      featuredProducts,
      hasAdmin,
      integrations: {
        captchaMode: TURNSTILE_SECRET_KEY && TURNSTILE_SITE_KEY ? 'turnstile' : 'server_challenge',
        turnstileSiteKey: TURNSTILE_SITE_KEY || null,
        paymentMode: PAYMENT_PROVIDER_SECRET && PAYMENT_WEBHOOK_SECRET ? 'live' : 'sandbox_manual',
        telegramConfigured: Boolean(TELEGRAM_BOT_TOKEN && TELEGRAM_ADMIN_CHAT_ID),
      },
      session: {
        verifiedVisit: Boolean(visitorSessionId),
        visitorSessionId,
        user: user ? toUserProfile(user) : null,
      },
    });
  });

  // --- CAPTCHA & VERIFIED VISITOR SESSION ---
  app.get('/api/captcha/challenge', rateLimit('captcha-issue', 30, 60_000), (_req, res) => {
    if (TURNSTILE_SECRET_KEY && TURNSTILE_SITE_KEY) {
      res.json({ mode: 'turnstile', siteKey: TURNSTILE_SITE_KEY });
      return;
    }
    const a = crypto.randomInt(3, 14);
    const b = crypto.randomInt(2, 11);
    const answer = a + b;
    const nonce = crypto.randomBytes(12).toString('hex');
    const exp = Date.now() + 5 * 60_000;
    const payload = { nonce, answer, exp };
    const b64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const token = `${b64}.${signPayload(b64)}`;

    const wrongSet = new Set<number>([answer]);
    while (wrongSet.size < 4) {
      const candidate = answer + crypto.randomInt(-5, 6);
      if (candidate > 0) wrongSet.add(candidate);
    }
    const options = Array.from(wrongSet).sort(() => crypto.randomInt(-1, 2));
    res.json({
      mode: 'server_challenge',
      challengeToken: token,
      question: `What is ${a} + ${b}?`,
      options,
      expiresAt: new Date(exp).toISOString(),
    });
  });

  app.post('/api/captcha/verify', rateLimit('captcha-verify', 20, 60_000), async (req, res) => {
    const state = loadStore();
    const ts = nowIso();
    let passed = false;

    if (TURNSTILE_SECRET_KEY) {
      const turnstileToken = String(req.body?.turnstileToken || '').trim();
      if (turnstileToken) {
        try {
          const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
              secret: TURNSTILE_SECRET_KEY,
              response: turnstileToken,
            }),
          });
          const data = (await r.json()) as { success?: boolean };
          passed = Boolean(data.success);
        } catch {
          passed = false;
        }
      }
    } else {
      const challengeToken = String(req.body?.challengeToken || '').trim();
      const submittedAnswer = Number(req.body?.answer);
      const verified = verifySignedPayload(challengeToken);
      if (
        verified &&
        typeof verified.nonce === 'string' &&
        typeof verified.exp === 'number' &&
        typeof verified.answer === 'number' &&
        Date.now() <= verified.exp &&
        !state.usedCaptchaNonces.includes(verified.nonce)
      ) {
        state.usedCaptchaNonces.push(verified.nonce);
        if (state.usedCaptchaNonces.length > 500) {
          state.usedCaptchaNonces = state.usedCaptchaNonces.slice(-500);
        }
        passed = submittedAnswer === verified.answer;
      }
    }

    if (!passed) {
      state.analyticsEvents.push({
        id: `evt-${crypto.randomUUID().slice(0, 8)}`,
        type: 'captcha_failure',
        sessionId: null,
        orderId: null,
        productId: null,
        amountPhp: 0,
        pointsHalf: 0,
        createdAt: ts,
      });
      saveStore(state);

      // Alert admin on repeated recent failures
      const recentFails = state.analyticsEvents.filter(
        (e) => e.type === 'captcha_failure' && Date.now() - new Date(e.createdAt).getTime() < 10 * 60_000,
      ).length;
      if (recentFails >= 5 && recentFails % 5 === 0) {
        await sendTelegramNotification(
          'captcha_alert',
          `VITAL.DEV — SECURITY ALERT\nRepeated failed CAPTCHA attempts detected (${recentFails} in the last 10 minutes).`,
        );
      }

      res.status(400).json({ verified: false, error: 'Verification failed. Please try a fresh challenge.' });
      return;
    }

    let sid = getVisitorSessionId(req, state);
    if (!sid) {
      sid = `vis-${crypto.randomUUID().slice(0, 12)}`;
      state.visitorSessions.push({
        id: sid,
        verifiedAt: ts,
        lastSeenAt: ts,
        userAgentHash: sha256(String(req.headers['user-agent'] || '')).slice(0, 16),
      });
      state.analyticsEvents.push({
        id: `evt-${crypto.randomUUID().slice(0, 8)}`,
        type: 'verified_visit',
        sessionId: sid,
        orderId: null,
        productId: null,
        amountPhp: 0,
        pointsHalf: 0,
        createdAt: ts,
      });
    } else {
      const existing = state.visitorSessions.find((v) => v.id === sid);
      if (existing) existing.lastSeenAt = ts;
    }
    saveStore(state);

    const b64 = Buffer.from(JSON.stringify({ sid }), 'utf8').toString('base64url');
    setSecureCookie(req, res, VISITOR_COOKIE, `${b64}.${signPayload(b64)}`, 60 * 60 * 24 * 7);
    res.json({ verified: true, visitorSessionId: sid });
  });

  app.post('/api/analytics/reload', rateLimit('reload', 20, 60_000), (req, res) => {
    const state = loadStore();
    const sid = getVisitorSessionId(req, state);
    if (!sid) {
      res.json({ recorded: false });
      return;
    }
    state.analyticsEvents.push({
      id: `evt-${crypto.randomUUID().slice(0, 8)}`,
      type: 'page_reload',
      sessionId: sid,
      orderId: null,
      productId: null,
      amountPhp: 0,
      pointsHalf: 0,
      createdAt: nowIso(),
    });
    saveStore(state);
    res.json({ recorded: true });
  });

  // --- AUTHENTICATION ---
  function issueUserSession(req: Request, res: Response, state: DatabaseState, user: StoredUser): string {
    const rawToken = crypto.randomBytes(32).toString('hex');
    const ts = nowIso();
    const exp = new Date(Date.now() + 7 * 24 * 60 * 60_000).toISOString();
    state.sessions.push({
      tokenHash: sha256(rawToken),
      userId: user.id,
      createdAt: ts,
      expiresAt: exp,
    });
    saveStore(state);
    setSecureCookie(req, res, SESSION_COOKIE, rawToken, 7 * 24 * 60 * 60);
    return rawToken;
  }

  app.post('/api/auth/claim-admin', rateLimit('claim-admin', 10, 60_000), (req, res) => {
    if (ENV_ADMIN_EMAIL && ENV_ADMIN_PASSCODE) {
      res.status(403).json({ error: 'Admin account is already managed via environment secrets.' });
      return;
    }
    const state = loadStore();
    if (state.users.some((u) => u.role === 'admin')) {
      res.status(403).json({ error: 'Administrator account has already been claimed.' });
      return;
    }
    const email = String(req.body?.email || '').trim().toLowerCase();
    const displayName = String(req.body?.displayName || 'Yuan').trim();
    const password = String(req.body?.password || '');
    if (!email.includes('@') || email.length < 5) {
      res.status(400).json({ error: 'Please provide a valid administrator email address.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters.' });
      return;
    }
    const ts = nowIso();
    const { hash, salt } = hashPassword(password);
    const adminUser: StoredUser = {
      id: `usr-admin-${crypto.randomUUID().slice(0, 8)}`,
      email,
      displayName: displayName || 'Yuan',
      passwordHash: hash,
      passwordSalt: salt,
      role: 'admin',
      pointsBalanceHalf: 0,
      createdAt: ts,
      updatedAt: ts,
    };
    state.users.push(adminUser);
    saveStore(state);
    issueUserSession(req, res, state, adminUser);
    res.status(201).json({ user: toUserProfile(adminUser) });
  });

  app.post('/api/auth/register', rateLimit('register', 15, 60_000), (req, res) => {
    const state = loadStore();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const displayName = String(req.body?.displayName || '').trim();
    const password = String(req.body?.password || '');
    if (!email || !email.includes('@') || email.length > 160) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (displayName.length < 2 || displayName.length > 60) {
      res.status(400).json({ error: 'Display name must be between 2 and 60 characters.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }
    if (isAllowlistedOwnerEmail(email, OWNER_ADMIN_EMAILS)) {
      res.status(403).json({
        error: 'This owner email is reserved. Please sign in with verified Google Sign-In.',
      });
      return;
    }
    if (state.users.some((u) => u.email === email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }
    const ts = nowIso();
    const { hash, salt } = hashPassword(password);
    const user: StoredUser = {
      id: `usr-${crypto.randomUUID().slice(0, 8)}`,
      email,
      displayName,
      passwordHash: hash,
      passwordSalt: salt,
      role: 'customer',
      pointsBalanceHalf: 0,
      createdAt: ts,
      updatedAt: ts,
    };
    state.users.push(user);
    saveStore(state);
    issueUserSession(req, res, state, user);
    res.status(201).json({ user: toUserProfile(user) });
  });

  app.post('/api/auth/login', rateLimit('login', 20, 60_000), async (req, res) => {
    const state = loadStore();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const mfaCode = String(req.body?.mfaCode || '').trim();

    const tracker = loginAttempts.get(email);
    if (tracker && Date.now() < tracker.lockedUntil) {
      recordAuditLog(state, {
        action: 'login_locked',
        targetType: 'auth',
        targetId: email,
        outcome: 'denied',
        detail: 'Blocked login attempt during active brute-force lockout.',
      });
      saveStore(state);
      res.status(429).json({ error: 'Too many failed login attempts. Please wait 10 minutes before retrying.' });
      return;
    }

    const user = state.users.find((u) => u.email === email);
    if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
      const nextFailures = (tracker?.failures || 0) + 1;
      const lockedUntil = nextFailures >= LOGIN_MAX_FAILURES ? Date.now() + LOGIN_LOCKOUT_MS : 0;
      loginAttempts.set(email, { failures: nextFailures, lockedUntil });
      recordAuditLog(state, {
        actorId: user?.id || null,
        actorRole: user?.role || 'anonymous',
        action: 'login_failed',
        targetType: 'auth',
        targetId: email || 'unknown',
        outcome: 'failure',
        detail: `Failed login attempt #${nextFailures}`,
      });
      saveStore(state);
      if (nextFailures === LOGIN_MAX_FAILURES) {
        await sendTelegramNotification(
          'suspicious_login',
          `VITAL.DEV — SECURITY ALERT\nAccount temporarily locked for 10 minutes after ${LOGIN_MAX_FAILURES} consecutive failed sign-in attempts.`,
        );
      }
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (user.mfaEnabled && user.mfaSecret) {
      if (!mfaCode) {
        res.status(401).json({ error: 'Enter your 6-digit authenticator code.', mfaRequired: true });
        return;
      }
      if (!verifyTotpCode(user.mfaSecret, mfaCode, 1)) {
        recordAuditLog(state, {
          actorId: user.id,
          actorRole: user.role,
          action: 'mfa_failed',
          targetType: 'auth',
          targetId: user.id,
          outcome: 'denied',
          detail: 'Invalid TOTP MFA code during login.',
        });
        saveStore(state);
        res.status(401).json({ error: 'Invalid 6-digit authenticator code.', mfaRequired: true });
        return;
      }
    }

    loginAttempts.delete(email);
    recordAuditLog(state, {
      actorId: user.id,
      actorRole: user.role,
      action: 'login_success',
      targetType: 'auth',
      targetId: user.id,
      outcome: 'success',
      detail: `Signed in${user.mfaEnabled ? ' with MFA' : ''}.`,
    });
    saveStore(state);
    issueUserSession(req, res, state, user);
    res.json({ user: toUserProfile(user) });
  });

  app.post('/api/auth/google', rateLimit('google-auth', 20, 60_000), async (req, res) => {
    if (!firebaseAdminAuth) {
      res.status(503).json({ error: 'Google Sign-In is not configured on this server.' });
      return;
    }
    const idToken = String(req.body?.idToken || '').trim();
    const mfaCode = String(req.body?.mfaCode || '').trim();
    if (!idToken || idToken.length > 8192) {
      res.status(400).json({ error: 'Missing Google sign-in token.' });
      return;
    }

    const state = loadStore();
    let decoded;
    try {
      decoded = await firebaseAdminAuth.verifyIdToken(idToken);
    } catch {
      recordAuditLog(state, {
        action: 'google_auth_denied',
        targetType: 'auth',
        outcome: 'denied',
        detail: 'Invalid or expired Google ID token.',
      });
      saveStore(state);
      res.status(401).json({ error: 'Google sign-in could not be verified. Please try again.' });
      return;
    }

    const email = String(decoded.email || '').trim().toLowerCase();
    if (!email || decoded.email_verified !== true) {
      recordAuditLog(state, {
        action: 'google_auth_denied',
        targetType: 'auth',
        targetId: email || decoded.uid,
        outcome: 'denied',
        detail: 'Rejected Google account with unverified email.',
      });
      saveStore(state);
      res.status(403).json({ error: 'Your Google account email must be verified to sign in.' });
      return;
    }

    const ts = nowIso();
    const safeName = String(decoded.name || email.split('@')[0] || 'Member').trim().slice(0, 60) || 'Member';
    const safePhoto =
      typeof decoded.picture === 'string' && decoded.picture.startsWith('https://')
        ? decoded.picture.slice(0, 500)
        : null;

    const isOwnerAllowlisted = isVerifiedOwnerEmail(
      email,
      decoded.email_verified === true,
      OWNER_ADMIN_EMAILS,
    );
    let user = state.users.find((u) => u.firebaseUid === decoded.uid || u.email === email);
    let isNewUser = false;

    if (!user) {
      // Only cryptographically verified Google emails in the server owner allowlist get admin role.
      // Display names and unverified signups never grant privileges.
      const { hash, salt } = hashPassword(crypto.randomBytes(32).toString('hex'));
      user = {
        id: `usr-${crypto.randomUUID().slice(0, 8)}`,
        email,
        displayName: safeName,
        passwordHash: hash,
        passwordSalt: salt,
        role: isOwnerAllowlisted ? 'admin' : 'customer',
        firebaseUid: decoded.uid,
        photoUrl: safePhoto,
        pointsBalanceHalf: 0,
        createdAt: ts,
        updatedAt: ts,
      };
      state.users.push(user);
      isNewUser = true;
    } else {
      if (user.mfaEnabled && user.mfaSecret) {
        if (!mfaCode) {
          res.status(401).json({ error: 'Enter your 6-digit authenticator code.', mfaRequired: true });
          return;
        }
        if (!verifyTotpCode(user.mfaSecret, mfaCode, 1)) {
          recordAuditLog(state, {
            actorId: user.id,
            actorRole: user.role,
            action: 'mfa_failed',
            targetType: 'auth',
            targetId: user.id,
            outcome: 'denied',
            detail: 'Invalid TOTP MFA code during Google Sign-In.',
          });
          saveStore(state);
          res.status(401).json({ error: 'Invalid 6-digit authenticator code.', mfaRequired: true });
          return;
        }
      }
      if (isOwnerAllowlisted && user.role !== 'admin') {
        user.role = 'admin';
        recordAuditLog(state, {
          actorId: user.id,
          actorRole: 'admin',
          action: 'owner_admin_granted',
          targetType: 'auth',
          targetId: user.id,
          outcome: 'success',
          detail: 'Verified owner email matched server allowlist.',
        });
      }
      user.firebaseUid = decoded.uid;
      if (safePhoto) user.photoUrl = safePhoto;
      user.updatedAt = ts;
    }

    loginAttempts.delete(email);
    recordAuditLog(state, {
      actorId: user.id,
      actorRole: user.role,
      action: isNewUser ? 'google_register' : 'google_login_success',
      targetType: 'auth',
      targetId: user.id,
      outcome: 'success',
      detail: isNewUser
        ? `Created ${user.role} account via verified Google Sign-In.`
        : `Signed in via verified Google Sign-In${user.mfaEnabled ? ' with MFA' : ''}.`,
    });
    saveStore(state);
    issueUserSession(req, res, state, user);
    res.status(isNewUser ? 201 : 200).json({ user: toUserProfile(user), isNewUser });
  });

  app.post('/api/auth/revoke-sessions', requireAuth, (req, res) => {
    const state = loadStore();
    const authUser = (req as Request & { user: StoredUser }).user;
    const before = state.sessions.filter((s) => s.userId === authUser.id).length;
    state.sessions = state.sessions.filter((s) => s.userId !== authUser.id);
    recordAuditLog(state, {
      actorId: authUser.id,
      actorRole: authUser.role,
      action: 'sessions_revoked',
      targetType: 'auth',
      targetId: authUser.id,
      outcome: 'success',
      detail: `Revoked ${before} active session(s).`,
    });
    saveStore(state);
    clearSecureCookie(req, res, SESSION_COOKIE);
    res.json({ ok: true, revokedCount: before });
  });

  app.post('/api/auth/logout', (req, res) => {
    const state = loadStore();
    const rawCookie = parseCookies(req.headers.cookie)[SESSION_COOKIE] || '';
    if (rawCookie) {
      const hash = sha256(rawCookie);
      state.sessions = state.sessions.filter((s) => s.tokenHash !== hash);
      saveStore(state);
    }
    clearSecureCookie(req, res, SESSION_COOKIE);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', (req, res) => {
    const state = loadStore();
    const user = getAuthenticatedUser(req, state);
    res.json({ user: user ? toUserProfile(user) : null });
  });

  app.patch('/api/account/profile', requireAuth, (req, res) => {
    const state = loadStore();
    const authUser = (req as Request & { user: StoredUser }).user;
    const user = state.users.find((u) => u.id === authUser.id);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const displayName = String(req.body?.displayName || '').trim();
    if (displayName.length < 2 || displayName.length > 60) {
      res.status(400).json({ error: 'Display name must be between 2 and 60 characters.' });
      return;
    }
    user.displayName = displayName;
    user.updatedAt = nowIso();
    saveStore(state);
    res.json({ user: toUserProfile(user) });
  });

  // --- PUBLIC CATALOG ---
  app.get('/api/categories', (_req, res) => {
    const state = loadStore();
    const items = [...state.categories]
      .filter((c) => c.isVisible)
      .sort((a, b) => a.displayOrder - b.displayOrder);
    res.json({ categories: items });
  });

  app.get('/api/products', (_req, res) => {
    const state = loadStore();
    const items = state.products
      .filter((p) => !p.isDeleted && p.isPublished)
      .map((p) => makePublicProduct(p, state.privateDeliveries));
    res.json({ products: items });
  });

  app.get('/api/products/:id', (req, res) => {
    const state = loadStore();
    const p = state.products.find((x) => x.id === req.params.id && !x.isDeleted && x.isPublished);
    if (!p) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    res.json({ product: makePublicProduct(p, state.privateDeliveries) });
  });

  app.get('/api/blog', (_req, res) => {
    const state = loadStore();
    const posts = state.blogPosts
      .filter((b) => b.status === 'published')
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
    res.json({ posts });
  });

  app.get('/api/blog/:slug', (req, res) => {
    const state = loadStore();
    const post = state.blogPosts.find((b) => (b.slug === req.params.slug || b.id === req.params.slug) && b.status === 'published');
    if (!post) {
      res.status(404).json({ error: 'Article not found.' });
      return;
    }
    res.json({ post });
  });

  // --- PUBLIC PRODUCT REQUEST ---
  app.post('/api/product-requests', rateLimit('product-request', 10, 60_000), async (req, res) => {
    const state = loadStore();
    const user = getAuthenticatedUser(req, state);
    const productName = String(req.body?.productName || '').trim();
    const categorySlug = String(req.body?.categorySlug || '').trim();
    const description = String(req.body?.description || '').trim();
    const referenceLink = String(req.body?.referenceLink || '').trim();
    const additionalInfo = String(req.body?.additionalInfo || '').trim();
    const requesterName = String(req.body?.requesterName || user?.displayName || 'Visitor').trim();

    if (productName.length < 2 || productName.length > 100) {
      res.status(400).json({ error: 'Please enter a valid product name (2-100 characters).' });
      return;
    }
    if (description.length < 10 || description.length > 1000) {
      res.status(400).json({ error: 'Description must be between 10 and 1000 characters.' });
      return;
    }
    if (referenceLink && !validateSafeUrl(referenceLink)) {
      res.status(400).json({ error: 'Reference link must be a valid http(s) URL.' });
      return;
    }

    const ts = nowIso();
    const reqRecord = {
      id: nextSequenceId('REQ', state.productRequests.length),
      customerId: user?.id || null,
      requesterName: requesterName.slice(0, 60),
      productName,
      categorySlug: categorySlug || 'resources',
      description,
      referenceLink,
      additionalInfo: additionalInfo.slice(0, 500),
      status: 'NEW' as ProductRequestStatus,
      createdAt: ts,
      updatedAt: ts,
    };
    state.productRequests.unshift(reqRecord);
    saveStore(state);

    await sendTelegramNotification(
      'product_request',
      [
        'VITAL.DEV — PRODUCT REQUEST',
        `Request ID: ${reqRecord.id}`,
        `Product: ${reqRecord.productName}`,
        `Category: ${reqRecord.categorySlug}`,
        `By: ${reqRecord.requesterName}`,
        `Description: ${reqRecord.description}`,
        `Date: ${ts}`,
        `Status: ${reqRecord.status}`,
      ].join('\n'),
    );

    res.status(201).json({ request: reqRecord });
  });

  // --- ORDERS, CHECKOUT & POINTS ---
  app.post('/api/orders', requireAuth, rateLimit('create-order', 20, 60_000), async (req, res) => {
    const state = loadStore();
    const authUser = (req as Request & { user: StoredUser }).user;
    const customer = state.users.find((u) => u.id === authUser.id);
    if (!customer) {
      res.status(404).json({ error: 'Customer account not found.' });
      return;
    }

    const productId = String(req.body?.productId || '').trim();
    const paymentMethod = String(req.body?.paymentMethod || '').trim() as PaymentMethod;
    const idempotencyKey = String(req.body?.idempotencyKey || crypto.randomUUID()).trim().slice(0, 100);

    if (!['gcash', 'shopeepay', 'points'].includes(paymentMethod)) {
      res.status(400).json({ error: 'Please select a valid payment method (GCash, ShopeePay, or vital.dev Points).' });
      return;
    }

    // Idempotent lookup: return existing order for same customer & key
    const existingByKey = state.orders.find(
      (o) => o.customerId === customer.id && o.idempotencyKey === idempotencyKey,
    );
    if (existingByKey) {
      res.json({ order: sanitizeOrderForCustomer(existingByKey, true), idempotentReplay: true });
      return;
    }

    const product = state.products.find((p) => p.id === productId && !p.isDeleted && p.isPublished);
    if (!product) {
      res.status(404).json({ error: 'Product not found or unavailable.' });
      return;
    }
    if (product.status === 'SOLD OUT') {
      res.status(400).json({ error: 'This product is currently sold out.' });
      return;
    }

    const ts = nowIso();
    const pointsRequiredHalf = phpToHalfPointsPrice(product.pricePhp);

    if (paymentMethod === 'points') {
      if (!canAffordWithPoints(customer.pointsBalanceHalf, product.pricePhp)) {
        res.status(400).json({
          error: `Insufficient points balance. Required: ${formatPoints(pointsRequiredHalf)} pts. Available: ${formatPoints(customer.pointsBalanceHalf)} pts.`,
        });
        return;
      }

      // Atomic deduction in serialized store update
      customer.pointsBalanceHalf -= pointsRequiredHalf;
      customer.updatedAt = ts;

      const orderId = nextSequenceId('ORD', state.orders.length);
      const order: OrderRecord = {
        id: orderId,
        customerId: customer.id,
        customerName: customer.displayName,
        customerEmail: customer.email,
        productId: product.id,
        productName: product.name,
        productCategorySlug: product.categorySlug,
        amountPhp: product.pricePhp,
        pointsRequiredHalf,
        pointsAwardedHalf: 0, // Points purchases earn ZERO new points
        paymentMethod: 'points',
        paymentStatus: 'CONFIRMED',
        paymentMode: 'points',
        providerRef: `PTS-${orderId}`,
        idempotencyKey,
        state: 'PAID',
        deliveryStatus: 'PENDING',
        createdAt: ts,
        updatedAt: ts,
        paidAt: ts,
      };

      state.pointsTransactions.unshift({
        id: `ptx-${crypto.randomUUID().slice(0, 8)}`,
        customerId: customer.id,
        orderId,
        type: 'REDEEM',
        deltaHalf: -pointsRequiredHalf,
        balanceAfterHalf: customer.pointsBalanceHalf,
        description: `Redeemed for ${product.name} (${orderId})`,
        createdAt: ts,
      });

      product.purchaseCount += 1;
      product.updatedAt = ts;

      state.analyticsEvents.push({
        id: `evt-${crypto.randomUUID().slice(0, 8)}`,
        type: 'confirmed_purchase',
        sessionId: getVisitorSessionId(req, state),
        orderId,
        productId: product.id,
        amountPhp: product.pricePhp,
        pointsHalf: 0,
        createdAt: ts,
      });

      createOrderDeliveryAttempt(state, order, false);
      state.orders.unshift(order);
      saveStore(state);

      await sendTelegramNotification(
        order.deliveryStatus === 'FAILED' ? 'delivery_failure' : 'purchase_confirmed',
        [
          order.deliveryStatus === 'FAILED' ? 'VITAL.DEV — DELIVERY FAILURE' : 'VITAL.DEV — NEW PURCHASE',
          'Status: CONFIRMED',
          `Product: ${order.productName}`,
          `Order ID: ${order.id}`,
          `Amount: ${formatPhp(order.amountPhp)} (Paid with Points)`,
          'Payment Method: vital.dev Points',
          'Points Awarded: 0',
          `Customer: ${order.customerName}`,
          `Delivery: ${order.deliveryStatus === 'FAILED' ? 'FAILED' : 'SUCCESS'}`,
          `Time: ${ts}`,
        ].join('\n'),
      );

      res.status(201).json({ order: sanitizeOrderForCustomer(order, true), user: toUserProfile(customer) });
      return;
    }

    // GCash or ShopeePay: create PENDING_PAYMENT order awaiting verified webhook or admin manual verification
    const orderId = nextSequenceId('ORD', state.orders.length);
    const liveConfigured = Boolean(PAYMENT_PROVIDER_SECRET && PAYMENT_WEBHOOK_SECRET);
    const order: OrderRecord = {
      id: orderId,
      customerId: customer.id,
      customerName: customer.displayName,
      customerEmail: customer.email,
      productId: product.id,
      productName: product.name,
      productCategorySlug: product.categorySlug,
      amountPhp: product.pricePhp,
      pointsRequiredHalf,
      pointsAwardedHalf: 0,
      paymentMethod,
      paymentStatus: 'PENDING',
      paymentMode: liveConfigured ? 'live' : state.settings.paymentModeLabel,
      providerRef: null,
      idempotencyKey,
      state: 'PENDING_PAYMENT',
      deliveryStatus: 'PENDING',
      createdAt: ts,
      updatedAt: ts,
    };

    state.orders.unshift(order);
    saveStore(state);
    res.status(201).json({
      order: sanitizeOrderForCustomer(order, false),
      paymentMode: order.paymentMode,
      instructions:
        paymentMethod === 'gcash'
          ? state.settings.gcashInstructions
          : state.settings.shopeepayInstructions,
    });
  });

  app.get('/api/orders/mine', requireAuth, (req, res) => {
    const state = loadStore();
    const authUser = (req as Request & { user: StoredUser }).user;
    const orders = state.orders
      .filter((o) => o.customerId === authUser.id)
      .map((o) => sanitizeOrderForCustomer(o, true));
    const supportRequests = state.supportRequests.filter((s) => s.customerId === authUser.id);
    res.json({ orders, supportRequests });
  });

  app.get('/api/orders/:id', requireAuth, (req, res) => {
    const state = loadStore();
    const authUser = (req as Request & { user: StoredUser }).user;
    const order = state.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (order.customerId !== authUser.id && authUser.role !== 'admin') {
      res.status(403).json({ error: 'You do not have permission to view this order.' });
      return;
    }
    const supportRequest = state.supportRequests.find((s) => s.orderId === order.id) || null;
    res.json({
      order: sanitizeOrderForCustomer(order, true),
      supportRequest,
    });
  });

  app.post('/api/orders/:id/cancel', requireAuth, (req, res) => {
    const state = loadStore();
    const authUser = (req as Request & { user: StoredUser }).user;
    const order = state.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (order.customerId !== authUser.id && authUser.role !== 'admin') {
      res.status(403).json({ error: 'Not authorized.' });
      return;
    }
    if (!canTransitionOrder(order.state, 'CANCELED')) {
      res.status(400).json({ error: `Cannot cancel order in state ${order.state}.` });
      return;
    }
    order.state = 'CANCELED';
    order.paymentStatus = 'CANCELED';
    order.pointsAwardedHalf = 0;
    order.updatedAt = nowIso();
    saveStore(state);
    res.json({ order: sanitizeOrderForCustomer(order, false) });
  });

  app.post('/api/orders/:id/retry', requireAuth, (req, res) => {
    const state = loadStore();
    const authUser = (req as Request & { user: StoredUser }).user;
    const order = state.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (order.customerId !== authUser.id) {
      res.status(403).json({ error: 'Not authorized.' });
      return;
    }
    if (!canTransitionOrder(order.state, 'PENDING_PAYMENT')) {
      res.status(400).json({ error: 'Only canceled orders can be retried.' });
      return;
    }
    order.state = 'PENDING_PAYMENT';
    order.paymentStatus = 'PENDING';
    order.updatedAt = nowIso();
    saveStore(state);
    res.json({ order: sanitizeOrderForCustomer(order, false) });
  });

  app.post('/api/orders/:id/support-request', requireAuth, async (req, res) => {
    const state = loadStore();
    const authUser = (req as Request & { user: StoredUser }).user;
    const order = state.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (order.customerId !== authUser.id) {
      res.status(403).json({ error: 'You can only request support for your own orders.' });
      return;
    }
    if (!canRequestFailedDelivery(order.state, order.paymentStatus === 'CONFIRMED', order.deliveryStatus)) {
      res.status(400).json({
        error: 'Support requests are only available for confirmed paid orders with a delivery failure.',
      });
      return;
    }
    const existing = state.supportRequests.find((s) => s.orderId === order.id && s.status !== 'RESOLVED');
    if (existing) {
      res.status(409).json({
        error: `A support request (${existing.id}) is already open for this order.`,
        supportRequest: existing,
      });
      return;
    }
    const issueDescription = String(req.body?.issueDescription || 'Paid order delivery failed or download could not be accessed.').trim();
    if (issueDescription.length < 5 || issueDescription.length > 1000) {
      res.status(400).json({ error: 'Please describe the issue (5-1000 characters).' });
      return;
    }
    const ts = nowIso();
    const sr = {
      id: nextSequenceId('SUP', state.supportRequests.length),
      orderId: order.id,
      customerId: authUser.id,
      customerName: authUser.displayName,
      productId: order.productId,
      productName: order.productName,
      issueDescription,
      status: 'SUBMITTED' as SupportRequestStatus,
      adminNote: '',
      createdAt: ts,
      updatedAt: ts,
    };
    state.supportRequests.unshift(sr);
    saveStore(state);

    await sendTelegramNotification(
      'delivery_failure_request',
      [
        'VITAL.DEV — DELIVERY FAILURE',
        `Support ID: ${sr.id}`,
        `Order ID: ${order.id}`,
        `Product: ${order.productName}`,
        'Payment: CONFIRMED',
        'Delivery: FAILED',
        `Customer Request: ${sr.issueDescription}`,
        'Action Required: Review and resolve delivery issue.',
      ].join('\n'),
    );

    res.status(201).json({ supportRequest: sr });
  });

  app.get('/api/downloads/:token', rateLimit('download-access', 30, 60_000), (req, res) => {
    const state = loadStore();
    const user = getAuthenticatedUser(req, state);
    if (!user) {
      res.status(401).json({ error: 'Please sign in to access your authorized download.' });
      return;
    }
    const claims = verifyDownloadToken(req.params.token, SIGNING_SECRET);
    if (!claims) {
      state.downloadLogs.unshift({
        id: `dwn-${crypto.randomUUID().slice(0, 8)}`,
        orderId: 'unknown',
        customerId: user.id,
        productId: 'unknown',
        tokenJti: 'invalid',
        outcome: 'expired',
        createdAt: nowIso(),
      });
      state.downloadLogs = state.downloadLogs.slice(0, 200);
      saveStore(state);
      res.status(403).json({ error: 'Download link expired or invalid. Refresh your order page for a fresh link.' });
      return;
    }
    const order = state.orders.find((o) => o.id === claims.oid);
    if (!order || (order.customerId !== user.id && user.role !== 'admin')) {
      state.downloadLogs.unshift({
        id: `dwn-${crypto.randomUUID().slice(0, 8)}`,
        orderId: claims.oid,
        customerId: user.id,
        productId: claims.pid,
        tokenJti: claims.jti,
        outcome: 'denied',
        createdAt: nowIso(),
      });
      state.downloadLogs = state.downloadLogs.slice(0, 200);
      recordAuditLog(state, {
        actorId: user.id,
        actorRole: user.role,
        action: 'download_denied',
        targetType: 'order',
        targetId: claims.oid,
        outcome: 'denied',
        detail: 'Unauthorized user attempted to access another order download token.',
      });
      saveStore(state);
      res.status(403).json({ error: 'You are not authorized to access this download.' });
      return;
    }
    if (order.paymentStatus !== 'CONFIRMED' || !order.deliveryAccessUrl || !validateSafeUrl(order.deliveryAccessUrl)) {
      res.status(403).json({ error: 'This order is not cleared for download.' });
      return;
    }

    const delivery = state.privateDeliveries.find((d) => d.productId === order.productId);
    const integrityHash = delivery?.fileSha256 || sha256Hex(order.deliveryAccessUrl);
    state.downloadLogs.unshift({
      id: `dwn-${crypto.randomUUID().slice(0, 8)}`,
      orderId: order.id,
      customerId: user.id,
      productId: order.productId,
      tokenJti: claims.jti,
      outcome: 'authorized',
      createdAt: nowIso(),
    });
    state.downloadLogs = state.downloadLogs.slice(0, 200);
    saveStore(state);

    res.setHeader('X-Content-SHA256', integrityHash);
    res.setHeader('Cache-Control', 'no-store, private');
    res.redirect(302, order.deliveryAccessUrl);
  });

  app.get('/api/points/history', requireAuth, (req, res) => {
    const state = loadStore();
    const authUser = (req as Request & { user: StoredUser }).user;
    const customer = state.users.find((u) => u.id === authUser.id);
    const transactions = state.pointsTransactions.filter((t) => t.customerId === authUser.id);
    res.json({
      balanceHalf: customer?.pointsBalanceHalf ?? 0,
      transactions,
    });
  });

  // --- SIGNED PAYMENT WEBHOOK (PayMongo/Xendit compatible HMAC-SHA256) ---
  app.post('/api/payments/webhook', async (req, res) => {
    if (!PAYMENT_WEBHOOK_SECRET) {
      res.status(503).json({ error: 'Live payment webhook secret is not configured.' });
      return;
    }
    const rawBody = (req as Request & { rawBody?: string }).rawBody || '';
    const sigHeader = String(req.headers['x-vital-signature'] || req.headers['paymongo-signature'] || '');
    const expected = crypto.createHmac('sha256', PAYMENT_WEBHOOK_SECRET).update(rawBody).digest('hex');
    const a = Buffer.from(sigHeader);
    const b = Buffer.from(expected);
    if (!sigHeader || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      const state = loadStore();
      recordAuditLog(state, {
        action: 'payment_webhook_forged',
        targetType: 'webhook',
        targetId: 'payments',
        outcome: 'denied',
        detail: 'Rejected unsigned or invalid HMAC-SHA256 payment webhook signature.',
      });
      saveStore(state);
      await sendTelegramNotification(
        'payment_webhook_failure',
        'VITAL.DEV — PAYMENT ALERT\nRejected an unsigned or invalid payment webhook signature.',
      );
      res.status(401).json({ error: 'Invalid webhook signature.' });
      return;
    }

    const orderId = String(req.body?.orderId || '').trim();
    const paidAmountPhp = Number(req.body?.amountPhp);
    const providerRef = String(req.body?.providerRef || '').trim();
    const eventStatus = String(req.body?.status || '').toUpperCase();
    const state = loadStore();
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (eventStatus === 'FAILED' || eventStatus === 'CANCELED') {
      order.state = 'CANCELED';
      order.paymentStatus = 'FAILED';
      order.updatedAt = nowIso();
      saveStore(state);
      res.json({ ok: true, status: 'FAILED' });
      return;
    }
    if (!Number.isFinite(paidAmountPhp) || Math.abs(paidAmountPhp - order.amountPhp) > 0.01) {
      res.status(400).json({ error: 'Webhook amount mismatch.' });
      return;
    }
    const result = await confirmOrderPaidAndDeliver(state, order, providerRef || `WH-${Date.now()}`);
    res.json({ ok: true, alreadyConfirmed: result.alreadyConfirmed, state: result.order.state });
  });

  // --- TELEGRAM WEBHOOK (/stats command restricted strictly to secret token + authorized admin chat ID) ---
  app.post('/api/telegram/webhook', async (req, res) => {
    if (!TELEGRAM_WEBHOOK_SECRET || !TELEGRAM_ADMIN_CHAT_ID) {
      res.status(503).json({ error: 'Telegram webhook secret or chat ID is not configured.' });
      return;
    }
    const secretHeader = String(req.headers['x-telegram-bot-api-secret-token'] || '');
    if (!secretHeader || !timingSafeStringEqual(secretHeader, TELEGRAM_WEBHOOK_SECRET)) {
      const state = loadStore();
      recordAuditLog(state, {
        action: 'telegram_webhook_forged',
        targetType: 'webhook',
        targetId: 'telegram',
        outcome: 'denied',
        detail: 'Rejected Telegram webhook with missing or invalid secret token header.',
      });
      saveStore(state);
      res.status(401).json({ error: 'Invalid Telegram webhook secret.' });
      return;
    }
    const message = req.body?.message;
    const chatId = String(message?.chat?.id || '');
    const text = String(message?.text || '').trim();
    if (chatId !== TELEGRAM_ADMIN_CHAT_ID) {
      res.status(403).json({ error: 'Unauthorized chat.' });
      return;
    }
    if (text === '/stats') {
      const state = loadStore();
      const stats = computeAnalytics(state);
      await sendTelegramNotification('stats_reply', formatStatsMessage(stats));
    }
    res.json({ ok: true });
  });

  // --- ADMIN DASHBOARD APIs ---
  app.get('/api/admin/overview', requireAdmin, (req, res) => {
    const state = loadStore();
    const stats = computeAnalytics(
      state,
      typeof req.query.from === 'string' ? req.query.from : null,
      typeof req.query.to === 'string' ? req.query.to : null,
    );
    res.json({
      analytics: stats,
      counts: {
        products: state.products.filter((p) => !p.isDeleted).length,
        categories: state.categories.length,
        orders: state.orders.length,
        customers: state.users.filter((u) => u.role === 'customer').length,
        pendingOrders: state.orders.filter((o) => o.state === 'PENDING_PAYMENT').length,
        openSupportRequests: state.supportRequests.filter((s) => s.status !== 'RESOLVED').length,
        productRequests: state.productRequests.length,
        blogPosts: state.blogPosts.length,
      },
      recentOrders: state.orders.slice(0, 8),
      integrations: {
        captchaMode: TURNSTILE_SECRET_KEY && TURNSTILE_SITE_KEY ? 'turnstile' : 'server_challenge',
        paymentMode: PAYMENT_PROVIDER_SECRET && PAYMENT_WEBHOOK_SECRET ? 'live' : 'sandbox_manual',
        telegramConfigured: Boolean(TELEGRAM_BOT_TOKEN && TELEGRAM_ADMIN_CHAT_ID),
      },
    });
  });

  app.get('/api/admin/analytics', requireAdmin, (req, res) => {
    const state = loadStore();
    const from = typeof req.query.from === 'string' && req.query.from ? req.query.from : null;
    const to = typeof req.query.to === 'string' && req.query.to ? req.query.to : null;
    res.json({ analytics: computeAnalytics(state, from, to) });
  });

  // Admin Products
  app.get('/api/admin/products', requireAdmin, (_req, res) => {
    const state = loadStore();
    const items = state.products.map((p) => ({
      ...makePublicProduct(p, state.privateDeliveries),
      delivery: state.privateDeliveries.find((d) => d.productId === p.id) || null,
    }));
    res.json({ products: items });
  });

  app.post('/api/admin/products', requireAdmin, async (req, res) => {
    const state = loadStore();
    const rawId = String(req.body?.id || '').trim() || slugify(String(req.body?.name || ''));
    const name = String(req.body?.name || '').trim();
    const description = String(req.body?.description || '').trim();
    const categorySlug = String(req.body?.categorySlug || '').trim().toLowerCase();
    const pricePhp = Number(req.body?.pricePhp);
    const status = (String(req.body?.status || 'NEW').toUpperCase()) as ProductStatus;
    const deliveryType = (String(req.body?.deliveryType || 'google_drive')) as DeliveryType;
    const deliveryUrl = String(req.body?.deliveryUrl || '').trim();
    const deliveryNotes = String(req.body?.deliveryNotes || '').trim();

    if (!rawId || state.products.some((p) => p.id === rawId)) {
      res.status(400).json({ error: 'Unique product ID is required.' });
      return;
    }
    if (name.length < 2 || description.length < 10) {
      res.status(400).json({ error: 'Product name and description (10+ chars) are required.' });
      return;
    }
    if (!state.categories.some((c) => c.slug === categorySlug)) {
      res.status(400).json({ error: `Unknown category "${categorySlug}".` });
      return;
    }
    if (!Number.isFinite(pricePhp) || pricePhp <= 0) {
      res.status(400).json({ error: 'Price in PHP must be greater than 0.' });
      return;
    }
    if (!PRODUCT_STATUSES.includes(status)) {
      res.status(400).json({ error: 'Unsupported product status.' });
      return;
    }
    if (!['google_drive', 'uploaded_file', 'external_link'].includes(deliveryType) || !validateSafeUrl(deliveryUrl)) {
      res.status(400).json({ error: 'Valid private delivery type and http(s) URL are required.' });
      return;
    }

    const previewsRaw = Array.isArray(req.body?.previews) ? req.body.previews : [];
    const previews = previewsRaw
      .filter((u: unknown): u is string => typeof u === 'string' && validateSafeUrl(u, true))
      .map((url: string, idx: number) => ({
        id: `prv-${crypto.randomUUID().slice(0, 8)}`,
        url,
        caption: `${name} preview ${idx + 1}`,
        sortOrder: idx,
      }));

    const ts = nowIso();
    const product = {
      id: rawId,
      name,
      description,
      categorySlug,
      pricePhp: Math.round(pricePhp * 100) / 100,
      icon: typeof req.body?.icon === 'string' && req.body.icon.trim() ? req.body.icon.trim() : null,
      status,
      tags: Array.isArray(req.body?.tags)
        ? req.body.tags.map((t: unknown) => String(t).trim()).filter(Boolean)
        : [],
      previews,
      specifications: Array.isArray(req.body?.specifications) ? req.body.specifications : [],
      whatsIncluded: Array.isArray(req.body?.whatsIncluded) ? req.body.whatsIncluded : [],
      instructions: String(req.body?.instructions || '').trim(),
      compatibility: String(req.body?.compatibility || '').trim(),
      isPublished: req.body?.isPublished !== false,
      isDeleted: false,
      purchaseCount: 0,
      createdAt: ts,
      updatedAt: ts,
    };

    state.products.unshift(product);
    state.privateDeliveries.push({
      productId: product.id,
      type: deliveryType,
      url: deliveryUrl,
      fileSha256: sha256Hex(deliveryUrl),
      notes: deliveryNotes || undefined,
      updatedAt: ts,
    });
    saveStore(state);

    await sendTelegramNotification(
      'product_published',
      `VITAL.DEV — PRODUCT PUBLISHED\nProduct: ${product.name}\nCategory: ${product.categorySlug}\nPrice: ${formatPhp(product.pricePhp)}\nStatus: ${product.status}`,
    );

    res.status(201).json({
      product: {
        ...makePublicProduct(product, state.privateDeliveries),
        delivery: state.privateDeliveries.find((d) => d.productId === product.id) || null,
      },
    });
  });

  app.post('/api/admin/products/import-json', requireAdmin, async (req, res) => {
    const state = loadStore();
    const rawJson = String(req.body?.jsonText || '');
    const result = validateProductImportJson(
      rawJson,
      state.categories.map((c) => c.slug),
      state.products.map((p) => p.id),
    );
    if (!result.valid) {
      res.status(400).json({ error: 'JSON validation failed.', errors: result.errors });
      return;
    }

    const ts = nowIso();
    const created: string[] = [];
    for (const item of result.items) {
      state.products.unshift({
        id: item.id,
        name: item.name,
        description: item.description,
        categorySlug: item.categorySlug,
        pricePhp: item.pricePhp,
        icon: item.icon,
        status: item.status,
        tags: item.tags,
        previews: item.previews.map((url, idx) => ({
          id: `prv-${crypto.randomUUID().slice(0, 8)}`,
          url,
          caption: `${item.name} preview ${idx + 1}`,
          sortOrder: idx,
        })),
        specifications: item.specifications,
        whatsIncluded: item.whatsIncluded,
        instructions: item.instructions,
        compatibility: item.compatibility,
        isPublished: true,
        isDeleted: false,
        purchaseCount: 0,
        createdAt: ts,
        updatedAt: ts,
      });
      state.privateDeliveries.push({
        productId: item.id,
        type: item.delivery.type,
        url: item.delivery.url,
        fileSha256: sha256Hex(item.delivery.url),
        notes: item.delivery.notes,
        updatedAt: ts,
      });
      created.push(item.name);
    }
    saveStore(state);

    await sendTelegramNotification(
      'product_json_import',
      `VITAL.DEV — JSON IMPORT\nImported ${created.length} product(s):\n${created.map((n) => `- ${n}`).join('\n')}`,
    );

    res.status(201).json({ importedCount: created.length, names: created });
  });

  app.patch('/api/admin/products/:id', requireAdmin, async (req, res) => {
    const state = loadStore();
    const product = state.products.find((p) => p.id === req.params.id);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const prevStatus = product.status;
    if (typeof req.body?.name === 'string' && req.body.name.trim().length >= 2) {
      product.name = req.body.name.trim();
    }
    if (typeof req.body?.description === 'string' && req.body.description.trim().length >= 10) {
      product.description = req.body.description.trim();
    }
    if (typeof req.body?.categorySlug === 'string' && state.categories.some((c) => c.slug === req.body.categorySlug)) {
      product.categorySlug = req.body.categorySlug;
    }
    if (typeof req.body?.pricePhp === 'number' && Number.isFinite(req.body.pricePhp) && req.body.pricePhp > 0) {
      product.pricePhp = Math.round(req.body.pricePhp * 100) / 100;
    }
    if (typeof req.body?.status === 'string' && PRODUCT_STATUSES.includes(req.body.status as ProductStatus)) {
      product.status = req.body.status as ProductStatus;
    }
    if (typeof req.body?.isPublished === 'boolean') {
      product.isPublished = req.body.isPublished;
    }
    if (typeof req.body?.instructions === 'string') {
      product.instructions = req.body.instructions.trim();
    }
    if (typeof req.body?.compatibility === 'string') {
      product.compatibility = req.body.compatibility.trim();
    }
    if (typeof req.body?.deliveryUrl === 'string' && req.body.deliveryUrl.trim()) {
      if (!validateSafeUrl(req.body.deliveryUrl.trim())) {
        res.status(400).json({ error: 'Invalid delivery URL.' });
        return;
      }
      const existingDel = state.privateDeliveries.find((d) => d.productId === product.id);
      if (existingDel) {
        existingDel.url = req.body.deliveryUrl.trim();
        existingDel.fileSha256 = sha256Hex(existingDel.url);
        if (['google_drive', 'uploaded_file', 'external_link'].includes(req.body?.deliveryType)) {
          existingDel.type = req.body.deliveryType as DeliveryType;
        }
        existingDel.updatedAt = nowIso();
      } else {
        const cleanUrl = req.body.deliveryUrl.trim();
        state.privateDeliveries.push({
          productId: product.id,
          type: (req.body?.deliveryType || 'google_drive') as DeliveryType,
          url: cleanUrl,
          fileSha256: sha256Hex(cleanUrl),
          updatedAt: nowIso(),
        });
      }
    }
    product.updatedAt = nowIso();
    saveStore(state);

    if (prevStatus !== 'SOLD OUT' && product.status === 'SOLD OUT') {
      await sendTelegramNotification(
        'product_sold_out',
        `VITAL.DEV — PRODUCT SOLD OUT\nProduct: ${product.name}\nID: ${product.id}`,
      );
    } else {
      await sendTelegramNotification(
        'product_updated',
        `VITAL.DEV — PRODUCT UPDATED\nProduct: ${product.name}\nStatus: ${product.status}\nPrice: ${formatPhp(product.pricePhp)}`,
      );
    }

    res.json({
      product: {
        ...makePublicProduct(product, state.privateDeliveries),
        delivery: state.privateDeliveries.find((d) => d.productId === product.id) || null,
      },
    });
  });

  app.post('/api/admin/products/:id/previews', requireAdmin, (req, res) => {
    const state = loadStore();
    const product = state.products.find((p) => p.id === req.params.id);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const url = String(req.body?.url || '').trim();
    const caption = String(req.body?.caption || '').trim();
    if (!validateSafeUrl(url, true)) {
      res.status(400).json({ error: 'Preview must be a valid https URL or raster PNG/JPEG/WebP image under 2 MB.' });
      return;
    }
    const preview = {
      id: `prv-${crypto.randomUUID().slice(0, 8)}`,
      url,
      caption: caption || `${product.name} preview`,
      sortOrder: product.previews.length,
    };
    product.previews.push(preview);
    product.updatedAt = nowIso();
    saveStore(state);
    res.status(201).json({ preview, product: makePublicProduct(product, state.privateDeliveries) });
  });

  app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
    const state = loadStore();
    const product = state.products.find((p) => p.id === req.params.id);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    product.isDeleted = true;
    product.isPublished = false;
    product.updatedAt = nowIso();
    saveStore(state);
    res.json({ ok: true });
  });

  app.post('/api/admin/products/:id/restore', requireAdmin, (req, res) => {
    const state = loadStore();
    const product = state.products.find((p) => p.id === req.params.id);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    product.isDeleted = false;
    product.isPublished = true;
    product.updatedAt = nowIso();
    saveStore(state);
    res.json({ ok: true });
  });

  // Admin Categories
  app.get('/api/admin/categories', requireAdmin, (_req, res) => {
    const state = loadStore();
    res.json({
      categories: [...state.categories].sort((a, b) => a.displayOrder - b.displayOrder),
    });
  });

  app.post('/api/admin/categories', requireAdmin, (req, res) => {
    const state = loadStore();
    const name = String(req.body?.name || '').trim();
    const slug = slugify(String(req.body?.slug || name));
    const description = String(req.body?.description || '').trim();
    if (name.length < 2 || !validateCategorySlug(slug)) {
      res.status(400).json({ error: 'Valid category name and slug are required.' });
      return;
    }
    if (state.categories.some((c) => c.slug === slug)) {
      res.status(409).json({ error: `Category slug "${slug}" already exists.` });
      return;
    }
    const ts = nowIso();
    const category: Category = {
      id: `cat-${crypto.randomUUID().slice(0, 8)}`,
      slug,
      name,
      description: description || `${name} digital resources curated on vital.dev.`,
      icon: String(req.body?.icon || 'Sparkles'),
      theme: {
        primaryColor: String(req.body?.primaryColor || '#a78bfa'),
        secondaryColor: String(req.body?.secondaryColor || '#6d28d9'),
        backgroundColor: String(req.body?.backgroundColor || '#07030f'),
        gradient: String(
          req.body?.gradient ||
            `radial-gradient(ellipse 80% 60% at 50% 0%, ${String(req.body?.primaryColor || '#7c3aed')}38, #05030a 100%)`,
        ),
        decoration: (req.body?.decoration || 'waves') as Category['theme']['decoration'],
      },
      isVisible: req.body?.isVisible !== false,
      displayOrder: Number(req.body?.displayOrder) || state.categories.length + 1,
      createdAt: ts,
      updatedAt: ts,
    };
    state.categories.push(category);
    saveStore(state);
    res.status(201).json({ category });
  });

  app.patch('/api/admin/categories/:id', requireAdmin, (req, res) => {
    const state = loadStore();
    const cat = state.categories.find((c) => c.id === req.params.id);
    if (!cat) {
      res.status(404).json({ error: 'Category not found.' });
      return;
    }
    if (typeof req.body?.name === 'string' && req.body.name.trim().length >= 2) cat.name = req.body.name.trim();
    if (typeof req.body?.description === 'string') cat.description = req.body.description.trim();
    if (typeof req.body?.isVisible === 'boolean') cat.isVisible = req.body.isVisible;
    if (typeof req.body?.displayOrder === 'number') cat.displayOrder = req.body.displayOrder;
    if (typeof req.body?.icon === 'string') cat.icon = req.body.icon;
    if (req.body?.theme && typeof req.body.theme === 'object') {
      cat.theme = { ...cat.theme, ...req.body.theme };
    }
    cat.updatedAt = nowIso();
    saveStore(state);
    res.json({ category: cat });
  });

  app.delete('/api/admin/categories/:id', requireAdmin, (req, res) => {
    const state = loadStore();
    const idx = state.categories.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Category not found.' });
      return;
    }
    const slug = state.categories[idx].slug;
    const inUse = state.products.some((p) => !p.isDeleted && p.categorySlug === slug);
    if (inUse) {
      res.status(400).json({ error: 'Cannot delete a category that still has active products. Hide it instead.' });
      return;
    }
    state.categories.splice(idx, 1);
    saveStore(state);
    res.json({ ok: true });
  });

  // Admin Orders, Verification, Delivery & Refunds
  app.get('/api/admin/orders', requireAdmin, (_req, res) => {
    const state = loadStore();
    res.json({ orders: state.orders });
  });

  app.post('/api/admin/orders/:id/verify-payment', requireAdmin, async (req, res) => {
    const state = loadStore();
    const order = state.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (order.paymentMethod === 'points') {
      res.status(400).json({ error: 'Points orders are settled automatically.' });
      return;
    }
    const simulateDeliveryFailure = Boolean(req.body?.simulateDeliveryFailure);
    const providerRef = String(req.body?.providerRef || `MANUAL-${Date.now()}`).trim();
    const result = await confirmOrderPaidAndDeliver(state, order, providerRef, simulateDeliveryFailure);
    res.json({ order: result.order, alreadyConfirmed: result.alreadyConfirmed });
  });

  app.post('/api/admin/orders/:id/mark-delivery', requireAdmin, async (req, res) => {
    const state = loadStore();
    const order = state.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (order.paymentStatus !== 'CONFIRMED') {
      res.status(400).json({ error: 'Never deliver an unconfirmed order.' });
      return;
    }
    const action = String(req.body?.action || 'deliver');
    if (action === 'fail') {
      createOrderDeliveryAttempt(state, order, true);
    } else {
      createOrderDeliveryAttempt(state, order, false);
    }
    saveStore(state);
    res.json({ order });
  });

  app.post('/api/admin/orders/:id/refund', requireAdmin, async (req, res) => {
    const state = loadStore();
    const order = state.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (order.state === 'REFUNDED' || order.paymentStatus !== 'CONFIRMED') {
      res.status(400).json({ error: 'Only confirmed, non-refunded orders can be refunded.' });
      return;
    }
    const ts = nowIso();
    const customer = state.users.find((u) => u.id === order.customerId);
    if (customer && order.pointsAwardedHalf > 0) {
      customer.pointsBalanceHalf = Math.max(0, customer.pointsBalanceHalf - order.pointsAwardedHalf);
      customer.updatedAt = ts;
      state.pointsTransactions.unshift({
        id: `ptx-${crypto.randomUUID().slice(0, 8)}`,
        customerId: customer.id,
        orderId: order.id,
        type: 'REVERSAL',
        deltaHalf: -order.pointsAwardedHalf,
        balanceAfterHalf: customer.pointsBalanceHalf,
        description: `Points reversed due to refund (${order.id})`,
        createdAt: ts,
      });
    }
    order.state = 'REFUNDED';
    order.paymentStatus = 'REFUNDED';
    order.deliveryAccessUrl = null;
    order.updatedAt = ts;
    state.analyticsEvents.push({
      id: `evt-${crypto.randomUUID().slice(0, 8)}`,
      type: 'refund',
      sessionId: null,
      orderId: order.id,
      productId: order.productId,
      amountPhp: order.amountPhp,
      pointsHalf: order.pointsAwardedHalf,
      createdAt: ts,
    });
    saveStore(state);
    res.json({ order });
  });

  // Admin Customers & Points
  app.get('/api/admin/customers', requireAdmin, (_req, res) => {
    const state = loadStore();
    const customers = state.users
      .filter((u) => u.role === 'customer')
      .map((u) => ({
        ...toUserProfile(u),
        orderCount: state.orders.filter((o) => o.customerId === u.id && o.paymentStatus === 'CONFIRMED').length,
        totalSpentPhp: state.orders
          .filter((o) => o.customerId === u.id && o.paymentStatus === 'CONFIRMED' && o.paymentMethod !== 'points')
          .reduce((s, o) => s + o.amountPhp, 0),
      }));
    res.json({ customers });
  });

  app.get('/api/admin/points', requireAdmin, (_req, res) => {
    const state = loadStore();
    res.json({ transactions: state.pointsTransactions });
  });

  // Admin Support & Product Requests
  app.get('/api/admin/support-requests', requireAdmin, (_req, res) => {
    const state = loadStore();
    res.json({ requests: state.supportRequests });
  });

  app.patch('/api/admin/support-requests/:id', requireAdmin, (req, res) => {
    const state = loadStore();
    const sr = state.supportRequests.find((s) => s.id === req.params.id);
    if (!sr) {
      res.status(404).json({ error: 'Support request not found.' });
      return;
    }
    const allowed: SupportRequestStatus[] = ['SUBMITTED', 'RECEIVED', 'UNDER REVIEW', 'RESOLVED'];
    if (allowed.includes(req.body?.status)) sr.status = req.body.status;
    if (typeof req.body?.adminNote === 'string') sr.adminNote = req.body.adminNote.trim();
    sr.updatedAt = nowIso();
    saveStore(state);
    res.json({ request: sr });
  });

  app.get('/api/admin/product-requests', requireAdmin, (_req, res) => {
    const state = loadStore();
    res.json({ requests: state.productRequests });
  });

  app.patch('/api/admin/product-requests/:id', requireAdmin, (req, res) => {
    const state = loadStore();
    const pr = state.productRequests.find((r) => r.id === req.params.id);
    if (!pr) {
      res.status(404).json({ error: 'Product request not found.' });
      return;
    }
    const allowed: ProductRequestStatus[] = ['NEW', 'REVIEWING', 'PLANNED', 'PUBLISHED', 'DECLINED'];
    if (allowed.includes(req.body?.status)) pr.status = req.body.status;
    pr.updatedAt = nowIso();
    saveStore(state);
    res.json({ request: pr });
  });

  // Admin Blog Manager
  app.get('/api/admin/blog', requireAdmin, (_req, res) => {
    const state = loadStore();
    res.json({ posts: state.blogPosts });
  });

  app.post('/api/admin/blog', requireAdmin, (req, res) => {
    const state = loadStore();
    const title = String(req.body?.title || '').trim();
    const content = String(req.body?.content || '').trim();
    if (title.length < 3 || content.length < 10) {
      res.status(400).json({ error: 'Title and article content are required.' });
      return;
    }
    const ts = nowIso();
    const post = {
      id: `post-${crypto.randomUUID().slice(0, 8)}`,
      slug: slugify(title) || `post-${Date.now()}`,
      title,
      category: String(req.body?.category || 'Updates').trim(),
      excerpt: String(req.body?.excerpt || content.slice(0, 140)).trim(),
      content,
      coverImage: validateSafeUrl(String(req.body?.coverImage || ''), true) ? String(req.body.coverImage) : '',
      tags: Array.isArray(req.body?.tags) ? req.body.tags.map((t: unknown) => String(t).trim()).filter(Boolean) : [],
      status: (req.body?.status === 'draft' ? 'draft' : 'published') as 'draft' | 'published',
      authorName: 'Yuan',
      publishedAt: ts,
      updatedAt: ts,
    };
    state.blogPosts.unshift(post);
    saveStore(state);
    res.status(201).json({ post });
  });

  app.patch('/api/admin/blog/:id', requireAdmin, (req, res) => {
    const state = loadStore();
    const post = state.blogPosts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    if (typeof req.body?.title === 'string' && req.body.title.trim()) post.title = req.body.title.trim();
    if (typeof req.body?.category === 'string') post.category = req.body.category.trim();
    if (typeof req.body?.excerpt === 'string') post.excerpt = req.body.excerpt.trim();
    if (typeof req.body?.content === 'string') post.content = req.body.content.trim();
    if (req.body?.status === 'draft' || req.body?.status === 'published') post.status = req.body.status;
    post.updatedAt = nowIso();
    saveStore(state);
    res.json({ post });
  });

  app.delete('/api/admin/blog/:id', requireAdmin, (req, res) => {
    const state = loadStore();
    state.blogPosts = state.blogPosts.filter((p) => p.id !== req.params.id);
    saveStore(state);
    res.json({ ok: true });
  });

  // Admin Settings, Telegram & Payments
  app.patch('/api/admin/settings', requireAdmin, (req, res) => {
    const state = loadStore();
    const s = state.settings;
    if (typeof req.body?.betaEnabled === 'boolean') s.betaEnabled = req.body.betaEnabled;
    if (typeof req.body?.betaVersion === 'string' && req.body.betaVersion.trim()) s.betaVersion = req.body.betaVersion.trim();
    if (typeof req.body?.betaStatus === 'string' && req.body.betaStatus.trim()) s.betaStatus = req.body.betaStatus.trim();
    if (typeof req.body?.betaAnnouncement === 'string') s.betaAnnouncement = req.body.betaAnnouncement.trim();
    if (typeof req.body?.siteHeadline === 'string' && req.body.siteHeadline.trim()) s.siteHeadline = req.body.siteHeadline.trim();
    if (typeof req.body?.siteSubheadline === 'string') s.siteSubheadline = req.body.siteSubheadline.trim();
    if (typeof req.body?.publicContactEnabled === 'boolean') s.publicContactEnabled = req.body.publicContactEnabled;
    if (typeof req.body?.publicContactLabel === 'string') s.publicContactLabel = req.body.publicContactLabel.trim();
    if (typeof req.body?.publicContactValue === 'string') s.publicContactValue = req.body.publicContactValue.trim();
    if (req.body?.paymentModeLabel === 'sandbox' || req.body?.paymentModeLabel === 'manual') {
      s.paymentModeLabel = req.body.paymentModeLabel;
    }
    if (typeof req.body?.gcashInstructions === 'string') s.gcashInstructions = req.body.gcashInstructions.trim();
    if (typeof req.body?.shopeepayInstructions === 'string') s.shopeepayInstructions = req.body.shopeepayInstructions.trim();
    s.updatedAt = nowIso();
    saveStore(state);
    res.json({ settings: s });
  });

  app.post('/api/admin/settings/reset-beta', requireAdmin, (_req, res) => {
    const state = loadStore();
    state.settings.betaResetNonce = `reset-${Date.now()}`;
    state.settings.updatedAt = nowIso();
    saveStore(state);
    res.json({ settings: state.settings });
  });

  app.get('/api/admin/telegram', requireAdmin, (_req, res) => {
    const state = loadStore();
    res.json({
      configured: Boolean(TELEGRAM_BOT_TOKEN && TELEGRAM_ADMIN_CHAT_ID),
      hasToken: Boolean(TELEGRAM_BOT_TOKEN),
      hasChatId: Boolean(TELEGRAM_ADMIN_CHAT_ID),
      logs: state.notificationLogs,
    });
  });

  app.post('/api/admin/telegram/test', requireAdmin, async (_req, res) => {
    const state = loadStore();
    const stats = computeAnalytics(state);
    await sendTelegramNotification('admin_stats_test', formatStatsMessage(stats));
    res.json({
      configured: Boolean(TELEGRAM_BOT_TOKEN && TELEGRAM_ADMIN_CHAT_ID),
      logs: state.notificationLogs.slice(0, 20),
    });
  });

  // Admin Security Center (Encryption, Key Rotation, Optional TOTP MFA, Audit & Download Logs)
  app.get('/api/admin/security', requireAdmin, (req, res) => {
    const state = loadStore();
    const authUser = (req as Request & { user: StoredUser }).user;
    const admin = state.users.find((u) => u.id === authUser.id);
    res.json({
      encryptionAtRest: getStoreEncryptionStats(),
      integrations: {
        telegramConfigured: Boolean(TELEGRAM_BOT_TOKEN && TELEGRAM_ADMIN_CHAT_ID),
        telegramWebhookSecretSet: Boolean(TELEGRAM_WEBHOOK_SECRET),
        turnstileConfigured: Boolean(TURNSTILE_SECRET_KEY && TURNSTILE_SITE_KEY),
        paymentWebhookConfigured: Boolean(PAYMENT_PROVIDER_SECRET && PAYMENT_WEBHOOK_SECRET),
      },
      mfaEnabled: Boolean(admin?.mfaEnabled),
      activeSessionsCount: state.sessions.length,
      auditLogs: state.auditLogs.slice(0, 60),
      downloadLogs: state.downloadLogs.slice(0, 60),
    });
  });

  app.post('/api/admin/security/rotate-keys', requireAdmin, (req, res) => {
    const state = loadStore();
    const authUser = (req as Request & { user: StoredUser }).user;
    const result = rotateStoreEncryption();
    recordAuditLog(state, {
      actorId: authUser.id,
      actorRole: authUser.role,
      action: 'encryption_key_rotation',
      targetType: 'store',
      targetId: result.activeKeyId || 'unconfigured',
      outcome: result.enabled ? 'success' : 'failure',
      detail: result.enabled
        ? `Rotated ${result.rotatedFields} field(s) to key "${result.activeKeyId}".`
        : 'DATA_ENCRYPTION_KEY is not configured in environment.',
    });
    saveStore(state);
    if (!result.enabled) {
      res.status(400).json({ error: 'Set DATA_ENCRYPTION_KEY (32-byte hex or base64) in server environment first.' });
      return;
    }
    res.json(result);
  });

  app.post('/api/admin/security/mfa/setup', requireAdmin, (req, res) => {
    const state = loadStore();
    const authUser = (req as Request & { user: StoredUser }).user;
    const admin = state.users.find((u) => u.id === authUser.id);
    if (!admin) {
      res.status(404).json({ error: 'Admin account not found.' });
      return;
    }
    const secret = generateTotpSecret();
    admin.mfaSecret = secret;
    admin.mfaEnabled = false;
    admin.updatedAt = nowIso();
    saveStore(state);
    const otpauthUri = `otpauth://totp/vital.dev:${encodeURIComponent(admin.email)}?secret=${secret}&issuer=vital.dev`;
    res.json({ secret, otpauthUri });
  });

  app.post('/api/admin/security/mfa/enable', requireAdmin, (req, res) => {
    const state = loadStore();
    const authUser = (req as Request & { user: StoredUser }).user;
    const admin = state.users.find((u) => u.id === authUser.id);
    if (!admin || !admin.mfaSecret) {
      res.status(400).json({ error: 'Start MFA setup first to generate a secret.' });
      return;
    }
    const code = String(req.body?.code || '').trim();
    if (!verifyTotpCode(admin.mfaSecret, code, 1)) {
      res.status(400).json({ error: 'Verification code did not match. Check your authenticator clock and try again.' });
      return;
    }
    admin.mfaEnabled = true;
    admin.updatedAt = nowIso();
    recordAuditLog(state, {
      actorId: admin.id,
      actorRole: admin.role,
      action: 'mfa_enabled',
      targetType: 'auth',
      targetId: admin.id,
      outcome: 'success',
      detail: 'Administrator enabled optional TOTP MFA.',
    });
    saveStore(state);
    res.json({ ok: true, mfaEnabled: true });
  });

  app.post('/api/admin/security/mfa/disable', requireAdmin, (req, res) => {
    const state = loadStore();
    const authUser = (req as Request & { user: StoredUser }).user;
    const admin = state.users.find((u) => u.id === authUser.id);
    if (!admin) {
      res.status(404).json({ error: 'Admin account not found.' });
      return;
    }
    const password = String(req.body?.password || '');
    const code = String(req.body?.code || '').trim();
    const validPass = password && verifyPassword(password, admin.passwordSalt, admin.passwordHash);
    const validCode = admin.mfaSecret && code && verifyTotpCode(admin.mfaSecret, code, 1);
    if (!validPass && !validCode) {
      res.status(403).json({ error: 'Confirm your password or current 6-digit authenticator code to disable MFA.' });
      return;
    }
    admin.mfaEnabled = false;
    admin.mfaSecret = null;
    admin.updatedAt = nowIso();
    recordAuditLog(state, {
      actorId: admin.id,
      actorRole: admin.role,
      action: 'mfa_disabled',
      targetType: 'auth',
      targetId: admin.id,
      outcome: 'success',
      detail: 'Administrator disabled TOTP MFA after re-authentication.',
    });
    saveStore(state);
    res.json({ ok: true, mfaEnabled: false });
  });

  // Catch-all for unknown /api routes
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Mount Vite dev middleware or serve production dist
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      // Block serving dotfiles or source maps in production
      app.use((req, res, next) => {
        if (req.path.endsWith('.map') || path.basename(req.path).startsWith('.')) {
          res.status(404).end();
          return;
        }
        next();
      });
      app.use(express.static(distDir, { dotfiles: 'ignore' }));
      app.use((_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`vital.dev server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start vital.dev server:', err);
  process.exit(1);
});
