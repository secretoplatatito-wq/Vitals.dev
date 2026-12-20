import fs from 'node:fs';
import path from 'node:path';
import {
  decryptSecretField,
  encryptSecretField,
  isEncryptedEnvelope,
  loadKeyRingFromEnv,
  rotateEncryptedField,
  sha256Hex,
} from './crypto';
import type {
  AuditLogEntry,
  BlogPost,
  Category,
  DownloadLogEntry,
  NotificationLogEntry,
  OrderRecord,
  PointsTransaction,
  PrivateProductDelivery,
  ProductRequest,
  PublicProduct,
  SupportRequest,
  UserRole,
  WebsiteSettings,
} from '../src/shared/types';

export interface StoredUser {
  id: string;
  email: string;
  displayName: string;
  passwordHash: string;
  passwordSalt: string;
  role: UserRole;
  mfaEnabled?: boolean;
  mfaSecret?: string | null;
  firebaseUid?: string | null;
  photoUrl?: string | null;
  pointsBalanceHalf: number;
  createdAt: string;
  updatedAt: string;
}

export interface StoredSession {
  tokenHash: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
}

export interface StoredVisitorSession {
  id: string;
  verifiedAt: string;
  lastSeenAt: string;
  userAgentHash: string;
}

export interface StoredAnalyticsEvent {
  id: string;
  type: 'verified_visit' | 'captcha_failure' | 'confirmed_purchase' | 'delivery_failure' | 'page_reload' | 'refund';
  sessionId: string | null;
  orderId: string | null;
  productId: string | null;
  amountPhp: number;
  pointsHalf: number;
  createdAt: string;
}

export interface StoredProduct extends Omit<PublicProduct, 'hasDeliveryConfigured' | 'deliveryTypeLabel'> {}

export interface DatabaseState {
  users: StoredUser[];
  sessions: StoredSession[];
  categories: Category[];
  products: StoredProduct[];
  privateDeliveries: PrivateProductDelivery[];
  orders: OrderRecord[];
  pointsTransactions: PointsTransaction[];
  supportRequests: SupportRequest[];
  productRequests: ProductRequest[];
  blogPosts: BlogPost[];
  visitorSessions: StoredVisitorSession[];
  analyticsEvents: StoredAnalyticsEvent[];
  notificationLogs: NotificationLogEntry[];
  auditLogs: AuditLogEntry[];
  downloadLogs: DownloadLogEntry[];
  settings: WebsiteSettings;
  usedCaptchaNonces: string[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

function nowIso(): string {
  return new Date().toISOString();
}

function buildInitialState(): DatabaseState {
  const ts = nowIso();
  const categories: Category[] = [
    {
      id: 'cat-wallpapers',
      slug: 'wallpapers',
      name: 'Wallpapers',
      description: 'Minimal dark, cosmic violet, and ultra-crisp displays crafted for phones and desktops.',
      icon: 'Image',
      theme: {
        primaryColor: '#a78bfa',
        secondaryColor: '#6d28d9',
        backgroundColor: '#07030f',
        gradient: 'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(124,58,237,0.34), rgba(19,8,38,0.65) 55%, #05030a 100%)',
        decoration: 'orbits',
      },
      isVisible: true,
      displayOrder: 1,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'cat-widgets',
      slug: 'widgets',
      name: 'Widgets',
      description: 'Refined clock, calendar, and focus widgets engineered for clean home screen setups.',
      icon: 'LayoutGrid',
      theme: {
        primaryColor: '#93c5fd',
        secondaryColor: '#a78bfa',
        backgroundColor: '#060714',
        gradient: 'radial-gradient(ellipse 75% 55% at 70% 20%, rgba(99,102,241,0.28), rgba(15,23,42,0.72) 60%, #050611 100%)',
        decoration: 'grid',
      },
      isVisible: true,
      displayOrder: 2,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'cat-phone-ideas',
      slug: 'phone-ideas',
      name: 'Phone Ideas',
      description: 'Cohesive lock screen blueprints, icon pairings, and layout guides for iOS and Android.',
      icon: 'Smartphone',
      theme: {
        primaryColor: '#f0abfc',
        secondaryColor: '#a855f7',
        backgroundColor: '#0b0514',
        gradient: 'radial-gradient(ellipse 70% 60% at 25% 15%, rgba(217,70,239,0.22), rgba(30,11,48,0.68) 58%, #07030d 100%)',
        decoration: 'waves',
      },
      isVisible: true,
      displayOrder: 3,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'cat-prompts',
      slug: 'prompts',
      name: 'Prompts',
      description: 'Structured, battle-tested prompt libraries for writing, design critique, and engineering workflows.',
      icon: 'TerminalSquare',
      theme: {
        primaryColor: '#c4b5fd',
        secondaryColor: '#3b82f6',
        backgroundColor: '#060414',
        gradient: 'radial-gradient(ellipse 80% 55% at 50% 10%, rgba(79,70,229,0.3), rgba(17,12,42,0.72) 62%, #05030c 100%)',
        decoration: 'aurora',
      },
      isVisible: true,
      displayOrder: 4,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'cat-skills',
      slug: 'skills',
      name: 'Skills',
      description: 'Focused study checklists, habit blueprints, and practical playbooks for everyday growth.',
      icon: 'Compass',
      theme: {
        primaryColor: '#5eead4',
        secondaryColor: '#6366f1',
        backgroundColor: '#040b0e',
        gradient: 'radial-gradient(ellipse 75% 55% at 65% 15%, rgba(20,184,166,0.22), rgba(7,22,29,0.76) 62%, #04070a 100%)',
        decoration: 'orbits',
      },
      isVisible: true,
      displayOrder: 5,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'cat-cooking',
      slug: 'cooking',
      name: 'Cooking',
      description: 'Warm, structured recipe cards, pantry planners, and meal-prep guides designed for clarity.',
      icon: 'Utensils',
      theme: {
        primaryColor: '#fdba74',
        secondaryColor: '#f59e0b',
        backgroundColor: '#120a05',
        gradient: 'radial-gradient(ellipse 80% 58% at 35% 10%, rgba(245,158,11,0.24), rgba(38,20,9,0.75) 58%, #0c0603 100%)',
        decoration: 'waves',
      },
      isVisible: true,
      displayOrder: 6,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'cat-coding',
      slug: 'coding',
      name: 'Coding',
      description: 'Clean starter kits, architecture notes, UI snippets, and TypeScript workflow guides.',
      icon: 'Code2',
      theme: {
        primaryColor: '#7dd3fc',
        secondaryColor: '#2563eb',
        backgroundColor: '#040814',
        gradient: 'radial-gradient(ellipse 78% 58% at 60% 10%, rgba(37,99,235,0.28), rgba(10,21,46,0.78) 60%, #03060f 100%)',
        decoration: 'grid',
      },
      isVisible: true,
      displayOrder: 7,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'cat-security',
      slug: 'security',
      name: 'Security',
      description: 'Defensive security checklists, privacy hardening guides, and safe-coding references.',
      icon: 'Shield',
      theme: {
        primaryColor: '#fca5a5',
        secondaryColor: '#dc2626',
        backgroundColor: '#0d0406',
        gradient: 'radial-gradient(ellipse 76% 58% at 50% 10%, rgba(185,28,28,0.28), rgba(32,7,11,0.78) 60%, #070203 100%)',
        decoration: 'grid',
      },
      isVisible: true,
      displayOrder: 8,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'cat-resources',
      slug: 'resources',
      name: 'Resources',
      description: 'Curated reference sheets, color palettes, typography pairings, and creative asset bundles.',
      icon: 'FolderKanban',
      theme: {
        primaryColor: '#c4b5fd',
        secondaryColor: '#7c3aed',
        backgroundColor: '#070512',
        gradient: 'radial-gradient(ellipse 78% 55% at 20% 20%, rgba(124,58,237,0.24), rgba(18,12,35,0.78) 62%, #05030b 100%)',
        decoration: 'aurora',
      },
      isVisible: true,
      displayOrder: 9,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'cat-templates',
      slug: 'templates',
      name: 'Templates',
      description: 'Notion workspaces, portfolio layouts, trackers, and clean document systems ready to customize.',
      icon: 'Layers',
      theme: {
        primaryColor: '#ddd6fe',
        secondaryColor: '#6366f1',
        backgroundColor: '#060410',
        gradient: 'radial-gradient(ellipse 80% 56% at 80% 15%, rgba(139,92,246,0.26), rgba(16,12,30,0.78) 60%, #05030a 100%)',
        decoration: 'waves',
      },
      isVisible: true,
      displayOrder: 10,
      createdAt: ts,
      updatedAt: ts,
    },
  ];

  // Initial catalog items (public metadata only — delivery URLs live strictly in privateDeliveries)
  // Note: ZERO fake purchase counts, orders, or analytics are seeded.
  const products: StoredProduct[] = [
    {
      id: 'midnight-violet-wallpapers',
      name: 'Midnight Violet Wallpaper Collection',
      description:
        'A cohesive set of 24 minimal dark obsidian and deep violet wallpapers calibrated for OLED mobile screens and ultrawide desktop setups. No harsh banding, soft ambient lighting, and clean icon contrast.',
      categorySlug: 'wallpapers',
      pricePhp: 20,
      icon: 'Image',
      status: 'NEW',
      tags: ['wallpaper', 'oled', 'mobile', 'desktop', 'violet'],
      previews: [],
      specifications: [
        { label: 'Quantity', value: '24 high-resolution PNG files' },
        { label: 'Mobile Aspect', value: '1440 x 3200 (9:20)' },
        { label: 'Desktop Aspect', value: '3840 x 2160 (4K)' },
      ],
      whatsIncluded: [
        '12 OLED-friendly mobile wallpapers',
        '12 4K desktop & tablet wallpapers',
        'Color palette hex reference sheet',
      ],
      instructions: 'Download the archive from your authorized delivery link after payment confirmation and save the PNGs directly to your device gallery.',
      compatibility: 'iOS, Android, macOS, Windows, Linux',
      isPublished: true,
      isDeleted: false,
      purchaseCount: 0,
      createdAt: '2026-12-01T08:00:00.000Z',
      updatedAt: '2026-12-10T08:00:00.000Z',
    },
    {
      id: 'calm-clock-widget-pack',
      name: 'Calm Glass Widget Blueprints',
      description:
        'Minimal translucent clock, battery, and focus-timer widget configurations crafted for balanced dark home screens. Includes exact spacing tokens and typography pairings.',
      categorySlug: 'widgets',
      pricePhp: 35,
      icon: 'LayoutGrid',
      status: 'UPDATED',
      tags: ['widgets', 'minimal', 'ios', 'android', 'setup'],
      previews: [],
      specifications: [
        { label: 'Widget Layouts', value: '10 small, medium, and wide configs' },
        { label: 'Theme Variants', value: 'Deep Violet, Slate Navy, Monochrome' },
      ],
      whatsIncluded: [
        'Importable widget layout preset files',
        'Font & spacing customization guide',
        'Icon alignment grid overlay',
      ],
      instructions: 'Import the preset files into your compatible widget app (Widgy / KWGT) and adjust your accent color using the included hex guide.',
      compatibility: 'iOS (Widgy) & Android (KWGT)',
      isPublished: true,
      isDeleted: false,
      purchaseCount: 0,
      createdAt: '2026-12-02T09:00:00.000Z',
      updatedAt: '2026-12-12T09:00:00.000Z',
    },
    {
      id: 'creator-prompt-architecture',
      name: 'Creator Workflow Prompt Library',
      description:
        '60 carefully structured prompts for product planning, editorial writing, UI critique, technical debugging, and documentation—built to produce clear, practical results without fluff.',
      categorySlug: 'prompts',
      pricePhp: 50,
      icon: 'TerminalSquare',
      status: 'NEW',
      tags: ['prompts', 'productivity', 'writing', 'workflow'],
      previews: [],
      specifications: [
        { label: 'Prompts Included', value: '60 modular templates' },
        { label: 'Formats', value: 'Markdown, PDF, Notion-ready CSV' },
      ],
      whatsIncluded: [
        'Research & synthesis prompt templates',
        'UI/UX critique and copywriting frameworks',
        'Engineering debugging checklist prompts',
      ],
      instructions: 'Copy any modular block, replace bracketed context fields with your actual brief, and adapt output format rules as needed.',
      compatibility: 'Any modern text workflow or Notion / Obsidian',
      isPublished: true,
      isDeleted: false,
      purchaseCount: 0,
      createdAt: '2026-12-04T10:00:00.000Z',
      updatedAt: '2026-12-14T10:00:00.000Z',
    },
    {
      id: 'everyday-kitchen-planner',
      name: 'Everyday Kitchen & Meal Prep System',
      description:
        'A warm, distraction-free weekly meal planner, pantry inventory tracker, and quick Filipino & international recipe card collection designed to save time during busy weeks.',
      categorySlug: 'cooking',
      pricePhp: 40,
      icon: 'Utensils',
      status: 'SALE',
      tags: ['cooking', 'recipes', 'meal-prep', 'planner'],
      previews: [],
      specifications: [
        { label: 'Recipe Cards', value: '18 quick weeknight cards' },
        { label: 'Formats', value: 'Printable A4/Letter PDF + Notion template' },
      ],
      whatsIncluded: [
        'Weekly grocery & pantry checklist',
        '18 structured recipe cards with prep times',
        'Budget tracking sheet in PHP',
      ],
      instructions: 'Duplicate the Notion workspace link or print the A4 PDF cards for your kitchen binder.',
      compatibility: 'Notion, Google Docs, Printable PDF',
      isPublished: true,
      isDeleted: false,
      purchaseCount: 0,
      createdAt: '2026-12-05T11:00:00.000Z',
      updatedAt: '2026-12-15T11:00:00.000Z',
    },
    {
      id: 'secure-ts-starter-notes',
      name: 'Defensive Security Checklist for Web Apps',
      description:
        'A practical defensive security handbook covering auth hardening, Row Level Security patterns, safe webhook verification, secret boundaries, and pre-launch review steps.',
      categorySlug: 'security',
      pricePhp: 80,
      icon: 'Shield',
      status: 'STOCKING',
      tags: ['security', 'defensive', 'checklist', 'web', 'supabase'],
      previews: [],
      specifications: [
        { label: 'Coverage', value: 'Auth, RLS, APIs, Webhooks, Deployment' },
        { label: 'Pages', value: '42-page structured handbook' },
      ],
      whatsIncluded: [
        'Pre-deployment security verification matrix',
        'Supabase RLS reference patterns',
        'Webhook signature verification checklist',
      ],
      instructions: 'For legitimate defensive engineering use only. Walk through each checklist section prior to production releases.',
      compatibility: 'Web apps, Node.js, TypeScript, PostgreSQL',
      isPublished: true,
      isDeleted: false,
      purchaseCount: 0,
      createdAt: '2026-12-06T12:00:00.000Z',
      updatedAt: '2026-12-16T12:00:00.000Z',
    },
    {
      id: 'minimal-portfolio-template',
      name: 'Freelance Study & Client Hub Template',
      description:
        'A clean project workspace template for solo creators managing digital releases, client briefs, revision logs, pricing notes, and monthly revenue tracking.',
      categorySlug: 'templates',
      pricePhp: 100,
      icon: 'Layers',
      status: 'NEW',
      tags: ['template', 'freelance', 'notion', 'tracker'],
      previews: [],
      specifications: [
        { label: 'Views', value: 'Projects, Briefs, Invoices, Releases' },
        { label: 'Currency', value: 'Pre-formatted for PHP' },
      ],
      whatsIncluded: [
        'Client onboarding brief template',
        'Release checklist & QA log',
        'PHP revenue & expense dashboard view',
      ],
      instructions: 'Duplicate the template into your workspace and configure your project tags and rates.',
      compatibility: 'Notion, Obsidian Markdown Export',
      isPublished: true,
      isDeleted: false,
      purchaseCount: 0,
      createdAt: '2026-12-08T13:00:00.000Z',
      updatedAt: '2026-12-17T13:00:00.000Z',
    },
  ];

  // Placeholder private delivery records (never exposed to public endpoints; replace with real URLs in Admin Dashboard)
  const privateDeliveries: PrivateProductDelivery[] = products.map((p) => ({
    productId: p.id,
    type: 'google_drive',
    url: `https://drive.google.com/drive/folders/CONFIGURE-IN-ADMIN-${p.id}`,
    notes: 'Replace this placeholder URL in Admin Dashboard -> Products before live sales.',
    updatedAt: ts,
  }));

  const blogPosts: BlogPost[] = [
    {
      id: 'post-welcome-vital-dev',
      slug: 'welcome-to-vital-dev-beta',
      title: 'Welcome to vital.dev — Beta Launch Notes',
      category: 'Announcements',
      excerpt: 'How vital.dev brings wallpapers, widgets, templates, prompts, and everyday digital essentials into one calm space.',
      content:
        'Welcome to the beta release of vital.dev, an independent digital marketplace built and maintained by Yuan.\n\nThe goal is simple: keep curated digital resources organized in one clean space with honest pricing in Philippine pesos, clear product specifications, and reliable delivery after verified payment.\n\nDuring beta, payment verification runs in a clearly labeled sandbox/manual-verification mode until live GCash and ShopeePay merchant credentials are connected. You can still browse categories, test search, claim points rewards through verified sandbox orders, and request new digital products anytime.\n\nThank you for exploring vital.dev. If you spot a bug or have an idea for a new release, head over to Request a Product or Contact.',
      coverImage: '',
      tags: ['launch', 'beta', 'release-notes'],
      status: 'published',
      authorName: 'Yuan',
      publishedAt: '2026-12-10T09:00:00.000Z',
      updatedAt: '2026-12-10T09:00:00.000Z',
    },
    {
      id: 'post-points-economy-guide',
      slug: 'how-vital-dev-points-work',
      title: 'How vital.dev Points & Rewards Work',
      category: 'Guides',
      excerpt: 'Every PHP 1.00 confirmed through GCash or ShopeePay earns 0.5 points. Here is the exact ledger math and policy.',
      content:
        'vital.dev rewards returning customers with straightforward points accounting stored internally in integer half-point units to prevent rounding bugs.\n\nEarning rule:\nEvery PHP 1.00 spent through a confirmed GCash or ShopeePay purchase earns 0.5 points. For example:\n- PHP 10 earns 5 points\n- PHP 20 earns 10 points\n- PHP 50 earns 25 points\n- PHP 100 earns 50 points\n- PHP 200 earns 100 points\n\nFair rules:\n- Points-funded purchases earn zero additional points.\n- Failed, canceled, and unconfirmed payments earn zero points.\n- Duplicate webhook notifications never award points twice.\n- Refunds reverse the corresponding awarded points inside the ledger.\n\nYou can review every earn, redemption, and reversal entry with its matching order ID inside your Account Wallet.',
      coverImage: '',
      tags: ['points', 'rewards', 'checkout'],
      status: 'published',
      authorName: 'Yuan',
      publishedAt: '2026-12-12T10:30:00.000Z',
      updatedAt: '2026-12-12T10:30:00.000Z',
    },
  ];

  return {
    users: [],
    sessions: [],
    categories,
    products,
    privateDeliveries,
    orders: [],
    pointsTransactions: [],
    supportRequests: [],
    productRequests: [],
    blogPosts,
    visitorSessions: [],
    analyticsEvents: [],
    notificationLogs: [],
    auditLogs: [],
    downloadLogs: [],
    settings: {
      betaEnabled: true,
      betaVersion: '1.0.0-beta',
      betaStatus: 'Beta',
      betaAnnouncement:
        'Welcome to vital.dev. This website is currently in beta. Some products or features may contain bugs, glitches, or temporary interruptions. Thank you for exploring.',
      betaResetNonce: 'initial-v1',
      siteHeadline: 'Everything essential. One digital space.',
      siteSubheadline:
        'Explore digital essentials, creative resources, ideas, tools, and carefully crafted products made for everyday use.',
      publicContactEnabled: false,
      publicContactLabel: 'Email',
      publicContactValue: '',
      paymentModeLabel: 'sandbox',
      gcashInstructions:
        'Sandbox / Manual-Verification Mode is active. Live GCash checkout activates once merchant API credentials are configured on the backend. Orders stay PENDING_PAYMENT until verified by the administrator.',
      shopeepayInstructions:
        'Sandbox / Manual-Verification Mode is active. Live ShopeePay checkout activates once merchant API credentials are configured on the backend. Orders stay PENDING_PAYMENT until verified by the administrator.',
      updatedAt: ts,
    },
    usedCaptchaNonces: [],
  };
}

let memoryState: DatabaseState | null = null;

function hydrateDecryptedState(state: DatabaseState): DatabaseState {
  const ring = loadKeyRingFromEnv();
  if (!Array.isArray(state.auditLogs)) state.auditLogs = [];
  if (!Array.isArray(state.downloadLogs)) state.downloadLogs = [];

  for (const d of state.privateDeliveries) {
    if (d.url && isEncryptedEnvelope(d.url)) {
      d.url = decryptSecretField(d.url, ring, `delivery:${d.productId}`);
    }
    if (d.notes && isEncryptedEnvelope(d.notes)) {
      d.notes = decryptSecretField(d.notes, ring, `delivery-notes:${d.productId}`);
    }
    if (!d.fileSha256 && d.url) {
      d.fileSha256 = sha256Hex(d.url);
    }
  }
  for (const o of state.orders) {
    if (o.deliveryAccessUrl && isEncryptedEnvelope(o.deliveryAccessUrl)) {
      o.deliveryAccessUrl = decryptSecretField(o.deliveryAccessUrl, ring, `order-delivery:${o.id}`);
    }
    if (o.deliveryNotes && isEncryptedEnvelope(o.deliveryNotes)) {
      o.deliveryNotes = decryptSecretField(o.deliveryNotes, ring, `order-notes:${o.id}`);
    }
  }
  for (const u of state.users) {
    if (u.mfaSecret && isEncryptedEnvelope(u.mfaSecret)) {
      u.mfaSecret = decryptSecretField(u.mfaSecret, ring, `user-mfa:${u.id}`);
    }
  }
  return state;
}

function serializeEncryptedState(state: DatabaseState): DatabaseState {
  const ring = loadKeyRingFromEnv();
  const clone: DatabaseState = JSON.parse(JSON.stringify(state)) as DatabaseState;
  if (!ring.activeKey || !ring.activeKeyId) return clone;

  for (const d of clone.privateDeliveries) {
    if (d.url) {
      d.url = encryptSecretField(d.url, ring, `delivery:${d.productId}`);
    }
    if (d.notes) {
      d.notes = encryptSecretField(d.notes, ring, `delivery-notes:${d.productId}`);
    }
  }
  for (const o of clone.orders) {
    if (o.deliveryAccessUrl) {
      o.deliveryAccessUrl = encryptSecretField(o.deliveryAccessUrl, ring, `order-delivery:${o.id}`);
    }
    if (o.deliveryNotes) {
      o.deliveryNotes = encryptSecretField(o.deliveryNotes, ring, `order-notes:${o.id}`);
    }
  }
  for (const u of clone.users) {
    if (u.mfaSecret) {
      u.mfaSecret = encryptSecretField(u.mfaSecret, ring, `user-mfa:${u.id}`);
    }
  }
  return clone;
}

export function getStoreEncryptionStats(): {
  enabled: boolean;
  algorithm: string;
  activeKeyId: string | null;
  previousKeyCount: number;
  encryptedDeliveryCount: number;
  totalDeliveryCount: number;
} {
  const ring = loadKeyRingFromEnv();
  let encryptedDeliveryCount = 0;
  let totalDeliveryCount = 0;
  if (fs.existsSync(STORE_PATH)) {
    try {
      const disk = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8')) as DatabaseState;
      totalDeliveryCount = disk.privateDeliveries?.length || 0;
      encryptedDeliveryCount = (disk.privateDeliveries || []).filter((d) => isEncryptedEnvelope(d.url)).length;
    } catch {
      // Ignore read errors
    }
  }
  return {
    enabled: Boolean(ring.activeKey && ring.activeKeyId),
    algorithm: 'AES-256-GCM',
    activeKeyId: ring.activeKeyId,
    previousKeyCount: Math.max(0, ring.keys.size - (ring.activeKey ? 1 : 0)),
    encryptedDeliveryCount,
    totalDeliveryCount,
  };
}

export function rotateStoreEncryption(): { rotatedFields: number; activeKeyId: string | null; enabled: boolean } {
  const ring = loadKeyRingFromEnv();
  if (!ring.activeKey || !ring.activeKeyId) {
    return { rotatedFields: 0, activeKeyId: null, enabled: false };
  }
  if (!fs.existsSync(STORE_PATH)) {
    return { rotatedFields: 0, activeKeyId: ring.activeKeyId, enabled: true };
  }
  const disk = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8')) as DatabaseState;
  let rotatedFields = 0;

  for (const d of disk.privateDeliveries || []) {
    if (d.url) {
      const r = rotateEncryptedField(d.url, ring, `delivery:${d.productId}`);
      if (r.rotated) {
        d.url = r.value;
        rotatedFields += 1;
      }
    }
    if (d.notes) {
      const r = rotateEncryptedField(d.notes, ring, `delivery-notes:${d.productId}`);
      if (r.rotated) {
        d.notes = r.value;
        rotatedFields += 1;
      }
    }
  }
  for (const o of disk.orders || []) {
    if (o.deliveryAccessUrl) {
      const r = rotateEncryptedField(o.deliveryAccessUrl, ring, `order-delivery:${o.id}`);
      if (r.rotated) {
        o.deliveryAccessUrl = r.value;
        rotatedFields += 1;
      }
    }
    if (o.deliveryNotes) {
      const r = rotateEncryptedField(o.deliveryNotes, ring, `order-notes:${o.id}`);
      if (r.rotated) {
        o.deliveryNotes = r.value;
        rotatedFields += 1;
      }
    }
  }
  for (const u of disk.users || []) {
    if (u.mfaSecret) {
      const r = rotateEncryptedField(u.mfaSecret, ring, `user-mfa:${u.id}`);
      if (r.rotated) {
        u.mfaSecret = r.value;
        rotatedFields += 1;
      }
    }
  }

  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(disk, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpPath, STORE_PATH);
  return { rotatedFields, activeKeyId: ring.activeKeyId, enabled: true };
}

export function loadStore(): DatabaseState {
  if (memoryState) return memoryState;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(STORE_PATH)) {
    try {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      memoryState = hydrateDecryptedState(JSON.parse(raw) as DatabaseState);
      return memoryState;
    } catch {
      // Back up unreadable/corrupt file and initialize fresh
      const backup = `${STORE_PATH}.bak.${Date.now()}`;
      try {
        fs.copyFileSync(STORE_PATH, backup);
      } catch {
        // Ignore backup error
      }
    }
  }
  memoryState = buildInitialState();
  saveStore(memoryState);
  return memoryState;
}

export function saveStore(state: DatabaseState): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const encryptedPayload = serializeEncryptedState(state);
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(encryptedPayload, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpPath, STORE_PATH);
  memoryState = state;
}

export function makePublicProduct(
  product: StoredProduct,
  deliveries: PrivateProductDelivery[],
): PublicProduct {
  const delivery = deliveries.find((d) => d.productId === product.id);
  const typeMap: Record<string, string> = {
    google_drive: 'Google Drive',
    uploaded_file: 'Direct Download',
    external_link: 'Authorized Link',
  };
  return {
    ...product,
    hasDeliveryConfigured: Boolean(delivery && delivery.url),
    deliveryTypeLabel: delivery ? typeMap[delivery.type] || 'Digital Delivery' : 'Pending Setup',
  };
}

export function nextSequenceId(prefix: string, existingCount: number): string {
  const num = existingCount + 1;
  return `${prefix}-${String(num).padStart(5, '0')}`;
}
