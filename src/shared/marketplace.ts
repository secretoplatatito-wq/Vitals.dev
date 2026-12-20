import type { OrderState, PaymentMethod, ProductStatus, PublicProduct } from './types';

export const PRODUCT_STATUSES: ProductStatus[] = [
  'NEW',
  'SALE',
  'SOLD OUT',
  'UPDATED',
  'STOCKING',
];

export const STATUS_STYLE_MAP: Record<
  ProductStatus,
  { bg: string; text: string; border: string; label: string }
> = {
  NEW: {
    bg: 'bg-emerald-500/15',
    text: 'text-emerald-300',
    border: 'border-emerald-500/35',
    label: 'NEW',
  },
  SALE: {
    bg: 'bg-rose-500/15',
    text: 'text-rose-300',
    border: 'border-rose-500/35',
    label: 'SALE',
  },
  'SOLD OUT': {
    bg: 'bg-zinc-500/18',
    text: 'text-zinc-300',
    border: 'border-zinc-500/35',
    label: 'SOLD OUT',
  },
  UPDATED: {
    bg: 'bg-amber-500/15',
    text: 'text-amber-300',
    border: 'border-amber-500/35',
    label: 'UPDATED',
  },
  STOCKING: {
    bg: 'bg-orange-500/15',
    text: 'text-orange-300',
    border: 'border-orange-500/35',
    label: 'STOCKING',
  },
};

export const ORDER_STATES: OrderState[] = [
  'CREATED',
  'PENDING_PAYMENT',
  'PAID',
  'DELIVERING',
  'DELIVERED',
  'DELIVERY_FAILED',
  'CANCELED',
  'REFUNDED',
];

/**
 * Exact points economy rule using integer half-points to eliminate floating-point drift:
 *   PHP 1.00 confirmed via GCash or ShopeePay = 0.5 points = 1 half-point.
 *   Example: PHP 10 = 10 half-points = 5 pts | PHP 20 = 20 half-points = 10 pts | PHP 50 = 25 pts.
 *   Points-funded purchases earn 0 additional points.
 *   Failed, canceled, or unconfirmed payments earn 0 points.
 */
export function phpToHalfPointsPrice(pricePhp: number): number {
  if (!Number.isFinite(pricePhp) || pricePhp <= 0) return 0;
  // 1 point costs PHP 1 equivalent value (so PHP 10 = 10 points = 20 half-points to redeem).
  return Math.round(pricePhp * 2);
}

export function calculateEarnedHalfPoints(
  amountPhp: number,
  paymentMethod: PaymentMethod,
  isConfirmedPaid: boolean,
): number {
  if (!isConfirmedPaid) return 0;
  if (paymentMethod !== 'gcash' && paymentMethod !== 'shopeepay') return 0;
  if (!Number.isFinite(amountPhp) || amountPhp <= 0) return 0;
  // Floor whole PHP spent -> 1 half-point per PHP 1 (0.5 points per PHP 1)
  return Math.floor(amountPhp);
}

export function halfPointsToDisplay(halfPoints: number): number {
  return halfPoints / 2;
}

export function formatPoints(halfPoints: number): string {
  const value = halfPointsToDisplay(halfPoints);
  return Number.isInteger(value) ? `${value}` : value.toFixed(1);
}

export function formatPhp(amountPhp: number): string {
  return `PHP ${amountPhp.toLocaleString('en-PH', {
    minimumFractionDigits: Number.isInteger(amountPhp) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function canAffordWithPoints(balanceHalf: number, pricePhp: number): boolean {
  if (!Number.isFinite(balanceHalf) || balanceHalf < 0) return false;
  const required = phpToHalfPointsPrice(pricePhp);
  return required > 0 && balanceHalf >= required;
}

export const ALLOWED_ORDER_TRANSITIONS: Record<OrderState, OrderState[]> = {
  CREATED: ['PENDING_PAYMENT', 'PAID', 'CANCELED'],
  PENDING_PAYMENT: ['PAID', 'CANCELED'],
  PAID: ['DELIVERING', 'DELIVERED', 'DELIVERY_FAILED', 'REFUNDED'],
  DELIVERING: ['DELIVERED', 'DELIVERY_FAILED', 'REFUNDED'],
  DELIVERED: ['REFUNDED'],
  DELIVERY_FAILED: ['DELIVERING', 'DELIVERED', 'REFUNDED'],
  CANCELED: ['PENDING_PAYMENT'],
  REFUNDED: [],
};

export function canTransitionOrder(from: OrderState, to: OrderState): boolean {
  return ALLOWED_ORDER_TRANSITIONS[from]?.includes(to) ?? false;
}

export function canRequestFailedDelivery(
  state: OrderState,
  paymentConfirmed: boolean,
  deliveryStatus: 'PENDING' | 'DELIVERED' | 'FAILED',
): boolean {
  if (!paymentConfirmed) return false;
  return state === 'DELIVERY_FAILED' || (state === 'PAID' && deliveryStatus === 'FAILED');
}

export function validateCategorySlug(slug: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length >= 2 && slug.length <= 48;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

export function validateSafeUrl(raw: string, allowDataImage = false): boolean {
  if (!raw || typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (allowDataImage && /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return trimmed.length <= 3_000_000;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export interface RawProductImport {
  id?: unknown;
  name?: unknown;
  description?: unknown;
  category?: unknown;
  pricePhp?: unknown;
  icon?: unknown;
  status?: unknown;
  tags?: unknown;
  previews?: unknown;
  specifications?: unknown;
  whatsIncluded?: unknown;
  instructions?: unknown;
  compatibility?: unknown;
  delivery?: unknown;
}

export interface ValidatedProductImport {
  id: string;
  name: string;
  description: string;
  categorySlug: string;
  pricePhp: number;
  icon: string | null;
  status: ProductStatus;
  tags: string[];
  previews: string[];
  specifications: Array<{ label: string; value: string }>;
  whatsIncluded: string[];
  instructions: string;
  compatibility: string;
  delivery: {
    type: 'google_drive' | 'uploaded_file' | 'external_link';
    url: string;
    notes?: string;
  };
}

export interface ProductImportValidationResult {
  valid: boolean;
  items: ValidatedProductImport[];
  errors: string[];
}

export function validateProductImportJson(
  rawJson: string,
  validCategorySlugs: string[],
  existingProductIds: string[],
): ProductImportValidationResult {
  const errors: string[] = [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { valid: false, items: [], errors: ['Invalid JSON syntax. Please check commas, quotes, and brackets.'] };
  }

  const rows: RawProductImport[] = Array.isArray(parsed)
    ? (parsed as RawProductImport[])
    : parsed && typeof parsed === 'object'
      ? [parsed as RawProductImport]
      : [];

  if (rows.length === 0) {
    return { valid: false, items: [], errors: ['JSON must be a product object or non-empty array of products.'] };
  }

  const seenIds = new Set<string>(existingProductIds);
  const categorySet = new Set<string>(validCategorySlugs);
  const items: ValidatedProductImport[] = [];

  rows.forEach((row, index) => {
    const label = `Item #${index + 1}`;
    const itemErrors: string[] = [];

    const id = typeof row.id === 'string' ? row.id.trim() : '';
    if (!id || !/^[a-zA-Z0-9_-]{3,64}$/.test(id)) {
      itemErrors.push(`${label}: "id" is required (3-64 alphanumeric, hyphen, or underscore characters).`);
    } else if (seenIds.has(id)) {
      itemErrors.push(`${label}: Duplicate product id "${id}".`);
    }

    const name = typeof row.name === 'string' ? row.name.trim() : '';
    if (!name || name.length < 2 || name.length > 120) {
      itemErrors.push(`${label}: "name" must be between 2 and 120 characters.`);
    }

    const description = typeof row.description === 'string' ? row.description.trim() : '';
    if (!description || description.length < 10) {
      itemErrors.push(`${label}: "description" must be at least 10 characters.`);
    }

    const categorySlug = typeof row.category === 'string' ? row.category.trim().toLowerCase() : '';
    if (!categorySlug || !categorySet.has(categorySlug)) {
      itemErrors.push(`${label}: Unknown category "${categorySlug || '(empty)'}".`);
    }

    const pricePhp = typeof row.pricePhp === 'number' ? row.pricePhp : NaN;
    if (!Number.isFinite(pricePhp) || pricePhp <= 0 || pricePhp > 1_000_000) {
      itemErrors.push(`${label}: "pricePhp" must be a positive number.`);
    }

    const status = typeof row.status === 'string' ? row.status.trim().toUpperCase() : 'NEW';
    if (!PRODUCT_STATUSES.includes(status as ProductStatus)) {
      itemErrors.push(
        `${label}: Unsupported status "${status}". Allowed: ${PRODUCT_STATUSES.join(', ')}.`,
      );
    }

    let icon: string | null = null;
    if (row.icon !== null && row.icon !== undefined && row.icon !== '') {
      if (typeof row.icon === 'string' && row.icon.length <= 120) {
        icon = row.icon.trim();
      } else {
        itemErrors.push(`${label}: "icon" must be null or a short string.`);
      }
    }

    const tags = Array.isArray(row.tags)
      ? row.tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0).map((t) => t.trim())
      : [];

    const previews: string[] = [];
    if (row.previews !== undefined) {
      if (!Array.isArray(row.previews)) {
        itemErrors.push(`${label}: "previews" must be an array of URLs.`);
      } else {
        for (const p of row.previews) {
          if (typeof p === 'string' && validateSafeUrl(p, true)) {
            previews.push(p.trim());
          } else {
            itemErrors.push(`${label}: Invalid preview URL in "previews".`);
          }
        }
      }
    }

    const deliveryObj =
      row.delivery && typeof row.delivery === 'object'
        ? (row.delivery as Record<string, unknown>)
        : null;
    const deliveryType =
      deliveryObj && typeof deliveryObj.type === 'string' ? deliveryObj.type.trim() : '';
    const deliveryUrl =
      deliveryObj && typeof deliveryObj.url === 'string' ? deliveryObj.url.trim() : '';

    if (!deliveryObj) {
      itemErrors.push(`${label}: "delivery" object is required.`);
    } else if (!['google_drive', 'uploaded_file', 'external_link'].includes(deliveryType)) {
      itemErrors.push(`${label}: "delivery.type" must be google_drive, uploaded_file, or external_link.`);
    } else if (!validateSafeUrl(deliveryUrl)) {
      itemErrors.push(`${label}: "delivery.url" must be a valid http(s) URL.`);
    }

    const specifications = Array.isArray(row.specifications)
      ? row.specifications
          .filter(
            (s): s is { label: string; value: string } =>
              Boolean(s) &&
              typeof s === 'object' &&
              typeof (s as { label?: unknown }).label === 'string' &&
              typeof (s as { value?: unknown }).value === 'string',
          )
          .map((s) => ({ label: s.label.trim(), value: s.value.trim() }))
      : [];

    const whatsIncluded = Array.isArray(row.whatsIncluded)
      ? row.whatsIncluded.filter((w): w is string => typeof w === 'string' && w.trim().length > 0)
      : [];

    if (itemErrors.length > 0) {
      errors.push(...itemErrors);
    } else {
      seenIds.add(id);
      items.push({
        id,
        name,
        description,
        categorySlug,
        pricePhp: Math.round(pricePhp * 100) / 100,
        icon,
        status: status as ProductStatus,
        tags,
        previews,
        specifications,
        whatsIncluded,
        instructions: typeof row.instructions === 'string' ? row.instructions.trim() : '',
        compatibility: typeof row.compatibility === 'string' ? row.compatibility.trim() : '',
        delivery: {
          type: deliveryType as 'google_drive' | 'uploaded_file' | 'external_link',
          url: deliveryUrl,
          notes: typeof deliveryObj?.notes === 'string' ? deliveryObj.notes.trim() : undefined,
        },
      });
    }
  });

  return {
    valid: errors.length === 0 && items.length > 0,
    items,
    errors,
  };
}

export interface ProductFilterOptions {
  query: string;
  categorySlug: string;
  status: string;
  maxPrice: number | null;
  sortBy: 'featured' | 'newest' | 'updated' | 'popular' | 'price_asc' | 'price_desc';
}

export function filterAndSortProducts(
  products: PublicProduct[],
  opts: ProductFilterOptions,
): PublicProduct[] {
  const q = opts.query.trim().toLowerCase();
  const filtered = products.filter((p) => {
    if (p.isDeleted || !p.isPublished) return false;
    if (opts.categorySlug && opts.categorySlug !== 'all' && p.categorySlug !== opts.categorySlug) {
      return false;
    }
    if (opts.status && opts.status !== 'all' && p.status !== opts.status) {
      return false;
    }
    if (opts.maxPrice !== null && p.pricePhp > opts.maxPrice) {
      return false;
    }
    if (q) {
      const hay = [
        p.name,
        p.description,
        p.categorySlug,
        p.status,
        ...p.tags,
        p.compatibility,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const sorted = [...filtered];
  switch (opts.sortBy) {
    case 'newest':
      sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      break;
    case 'updated':
      sorted.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      break;
    case 'popular':
      sorted.sort((a, b) => b.purchaseCount - a.purchaseCount || b.updatedAt.localeCompare(a.updatedAt));
      break;
    case 'price_asc':
      sorted.sort((a, b) => a.pricePhp - b.pricePhp);
      break;
    case 'price_desc':
      sorted.sort((a, b) => b.pricePhp - a.pricePhp);
      break;
    case 'featured':
    default:
      sorted.sort((a, b) => b.purchaseCount - a.purchaseCount || b.createdAt.localeCompare(a.createdAt));
      break;
  }
  return sorted;
}

export function shouldShowBetaModal(
  enabled: boolean,
  currentVersion: string,
  resetNonce: string,
  storedAck: string | null,
): boolean {
  if (!enabled) return false;
  const expectedKey = `${currentVersion}::${resetNonce}`;
  return storedAck !== expectedKey;
}

export function makeBetaAckKey(version: string, resetNonce: string): string {
  return `${version}::${resetNonce}`;
}
