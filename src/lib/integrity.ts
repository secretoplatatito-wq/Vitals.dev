import { formatPhp } from '../shared/marketplace';
import type { PublicProduct } from '../shared/types';

export interface SealedProductEntry {
  readonly id: string;
  readonly pricePhp: number;
  readonly formattedPrice: string;
}

export type IntegrityListener = (reason: string) => void;

let sealedCatalog: ReadonlyMap<string, SealedProductEntry> = Object.freeze(new Map());
let lockedReason: string | null = null;
const listeners = new Set<IntegrityListener>();

/**
 * Updates the sealed price reference map from authoritative server catalog payloads.
 * Call this synchronously right before updating React state so legitimate owner price
 * edits never trip the runtime tamper lock.
 */
export function syncCatalogSeals(products: PublicProduct[]): void {
  const next = new Map<string, SealedProductEntry>();
  for (const p of products) {
    const formattedPrice = formatPhp(p.pricePhp);
    next.set(
      p.id,
      Object.freeze({
        id: p.id,
        pricePhp: p.pricePhp,
        formattedPrice,
      }),
    );
  }
  sealedCatalog = Object.freeze(next);
}

export function getSealedProduct(productId: string): SealedProductEntry | undefined {
  return sealedCatalog.get(productId);
}

export function getIntegrityLockReason(): string | null {
  return lockedReason;
}

export function subscribeIntegrityLock(listener: IntegrityListener): () => void {
  listeners.add(listener);
  if (lockedReason) listener(lockedReason);
  return () => {
    listeners.delete(listener);
  };
}

export function triggerIntegrityLock(reason: string): void {
  if (lockedReason) return;
  lockedReason = reason;
  for (const listener of listeners) {
    listener(reason);
  }
}

export function normalizePriceText(text: string | null | undefined): string {
  return (text || '').replace(/\s+/g, ' ').trim();
}

/**
 * Verifies every rendered [data-vital-price] element against the authoritative server
 * catalog map. Returns the first violation message found, or null if all nodes match.
 */
export function verifyProtectedPriceNodes(root: ParentNode = document): string | null {
  if (sealedCatalog.size === 0) return null;
  const nodes = root.querySelectorAll<HTMLElement>('[data-vital-product-id][data-vital-price]');
  for (const el of nodes) {
    const productId = el.getAttribute('data-vital-product-id');
    const attrPrice = el.getAttribute('data-vital-price');
    if (!productId) continue;
    const sealed = sealedCatalog.get(productId);
    if (!sealed) continue;

    if (normalizePriceText(attrPrice) !== normalizePriceText(sealed.formattedPrice)) {
      return `Price attribute mismatch detected on item ${productId}.`;
    }
    const rendered = normalizePriceText(el.textContent);
    if (rendered !== normalizePriceText(sealed.formattedPrice)) {
      return `Displayed price mismatch detected on item ${productId}.`;
    }
  }
  return null;
}

/**
 * Returns HTML attributes used to seal rendered product prices for live tamper checks.
 */
export function sealedPriceAttrs(product: { id: string; pricePhp: number }) {
  return {
    'data-vital-product-id': product.id,
    'data-vital-price': formatPhp(product.pricePhp),
  } as const;
}
