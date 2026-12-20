export type ProductStatus = 'NEW' | 'SALE' | 'SOLD OUT' | 'UPDATED' | 'STOCKING';

export type OrderState =
  | 'CREATED'
  | 'PENDING_PAYMENT'
  | 'PAID'
  | 'DELIVERING'
  | 'DELIVERED'
  | 'DELIVERY_FAILED'
  | 'CANCELED'
  | 'REFUNDED';

export type PaymentMethod = 'gcash' | 'shopeepay' | 'points';

export type PaymentStatus = 'PENDING' | 'CONFIRMED' | 'FAILED' | 'CANCELED' | 'REFUNDED';

export type SupportRequestStatus = 'SUBMITTED' | 'RECEIVED' | 'UNDER REVIEW' | 'RESOLVED';

export type ProductRequestStatus = 'NEW' | 'REVIEWING' | 'PLANNED' | 'PUBLISHED' | 'DECLINED';

export type DeliveryType = 'google_drive' | 'uploaded_file' | 'external_link';

export type UserRole = 'customer' | 'admin';

export interface CategoryTheme {
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  gradient?: string;
  decoration?: 'waves' | 'aurora' | 'grid' | 'orbits' | 'none';
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  description: string;
  icon: string;
  theme: CategoryTheme;
  isVisible: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProductSpec {
  label: string;
  value: string;
}

export interface ProductPreview {
  id: string;
  url: string;
  caption: string;
  sortOrder: number;
}

/** Public product projection — NEVER includes private delivery URLs or secrets. */
export interface PublicProduct {
  id: string;
  name: string;
  description: string;
  categorySlug: string;
  pricePhp: number;
  icon: string | null;
  status: ProductStatus;
  tags: string[];
  previews: ProductPreview[];
  specifications: ProductSpec[];
  whatsIncluded: string[];
  instructions: string;
  compatibility: string;
  isPublished: boolean;
  isDeleted: boolean;
  purchaseCount: number;
  hasDeliveryConfigured: boolean;
  deliveryTypeLabel: string;
  createdAt: string;
  updatedAt: string;
}

/** Server-only / admin-only delivery record. */
export interface PrivateProductDelivery {
  productId: string;
  type: DeliveryType;
  url: string;
  fileName?: string;
  fileSha256?: string | null;
  notes?: string;
  updatedAt: string;
}

export interface AdminProduct extends PublicProduct {
  delivery: PrivateProductDelivery | null;
}

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  mfaEnabled?: boolean;
  pointsBalanceHalf: number; // integer half-points (1 PHP = 1 half-point = 0.5 pts)
  createdAt: string;
  updatedAt: string;
}

export interface OrderRecord {
  id: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  productId: string;
  productName: string;
  productCategorySlug: string;
  amountPhp: number;
  pointsRequiredHalf: number;
  pointsAwardedHalf: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentMode: 'live' | 'sandbox' | 'manual' | 'points';
  providerRef: string | null;
  idempotencyKey: string;
  state: OrderState;
  deliveryStatus: 'PENDING' | 'DELIVERED' | 'FAILED';
  deliveryFailureReason?: string | null;
  deliveryType?: DeliveryType | null;
  deliveryAccessUrl?: string | null; // only populated on authorized owner/admin order detail endpoint
  deliveryNotes?: string | null;
  createdAt: string;
  updatedAt: string;
  paidAt?: string | null;
  deliveredAt?: string | null;
}

export interface PointsTransaction {
  id: string;
  customerId: string;
  orderId: string | null;
  type: 'EARN' | 'REDEEM' | 'REVERSAL';
  deltaHalf: number;
  balanceAfterHalf: number;
  description: string;
  createdAt: string;
}

export interface SupportRequest {
  id: string;
  orderId: string;
  customerId: string;
  customerName: string;
  productId: string;
  productName: string;
  issueDescription: string;
  status: SupportRequestStatus;
  adminNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProductRequest {
  id: string;
  customerId: string | null;
  requesterName: string;
  productName: string;
  categorySlug: string;
  description: string;
  referenceLink: string;
  additionalInfo: string;
  status: ProductRequestStatus;
  createdAt: string;
  updatedAt: string;
}

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  category: string;
  excerpt: string;
  content: string;
  coverImage: string;
  tags: string[];
  status: 'draft' | 'published';
  authorName: string;
  publishedAt: string;
  updatedAt: string;
}

export interface WebsiteSettings {
  betaEnabled: boolean;
  betaVersion: string;
  betaStatus: string;
  betaAnnouncement: string;
  betaResetNonce: string;
  siteHeadline: string;
  siteSubheadline: string;
  publicContactEnabled: boolean;
  publicContactLabel: string;
  publicContactValue: string;
  paymentModeLabel: 'sandbox' | 'manual';
  gcashInstructions: string;
  shopeepayInstructions: string;
  updatedAt: string;
}

export interface AnalyticsSummary {
  verifiedVisits: number;
  confirmedPurchases: number;
  captchaFailures: number;
  failedDeliveries: number;
  pageReloads: number;
  totalRevenuePhp: number;
  totalRefundedPhp: number;
  netRevenuePhp: number;
  totalPointsAwardedHalf: number;
  productPurchases: Array<{ productId: string; productName: string; count: number; revenuePhp: number }>;
  dailySeries: Array<{ date: string; visits: number; purchases: number; captchaFailures: number }>;
  dateRange: { from: string | null; to: string | null };
}

export interface NotificationLogEntry {
  id: string;
  eventType: string;
  message: string;
  deliveryMode: 'sent_telegram' | 'awaiting_credentials' | 'failed';
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorId: string | null;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string | null;
  outcome: 'success' | 'denied' | 'failure';
  detail: string;
  createdAt: string;
}

export interface DownloadLogEntry {
  id: string;
  orderId: string;
  customerId: string;
  productId: string;
  tokenJti: string;
  outcome: 'authorized' | 'expired' | 'denied';
  createdAt: string;
}

export interface SecurityOverview {
  encryptionAtRest: {
    enabled: boolean;
    algorithm: string;
    activeKeyId: string | null;
    previousKeyCount: number;
    encryptedDeliveryCount: number;
    totalDeliveryCount: number;
  };
  integrations: {
    telegramConfigured: boolean;
    telegramWebhookSecretSet: boolean;
    turnstileConfigured: boolean;
    paymentWebhookConfigured: boolean;
  };
  mfaEnabled: boolean;
  activeSessionsCount: number;
  auditLogs: AuditLogEntry[];
  downloadLogs: DownloadLogEntry[];
}

export interface PublicBootstrap {
  settings: WebsiteSettings;
  categories: Category[];
  featuredProducts: PublicProduct[];
  hasAdmin: boolean;
  integrations: {
    captchaMode: 'turnstile' | 'server_challenge';
    turnstileSiteKey: string | null;
    paymentMode: 'live' | 'sandbox_manual';
    telegramConfigured: boolean;
  };
  session: {
    verifiedVisit: boolean;
    visitorSessionId: string | null;
    user: UserProfile | null;
  };
}
