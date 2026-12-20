import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateEarnedHalfPoints,
  canAffordWithPoints,
  canRequestFailedDelivery,
  canTransitionOrder,
  filterAndSortProducts,
  formatPoints,
  makeBetaAckKey,
  phpToHalfPointsPrice,
  shouldShowBetaModal,
  validateCategorySlug,
  validateProductImportJson,
  validateSafeUrl,
} from './marketplace';
import type { PublicProduct } from './types';

test('exact points earning rule: PHP 1 confirmed via GCash or ShopeePay earns 0.5 pts (1 half-pt)', () => {
  assert.equal(calculateEarnedHalfPoints(10, 'gcash', true), 10);
  assert.equal(formatPoints(10), '5');

  assert.equal(calculateEarnedHalfPoints(20, 'gcash', true), 20);
  assert.equal(formatPoints(20), '10');

  assert.equal(calculateEarnedHalfPoints(50, 'shopeepay', true), 50);
  assert.equal(formatPoints(50), '25');

  assert.equal(calculateEarnedHalfPoints(100, 'gcash', true), 100);
  assert.equal(formatPoints(100), '50');

  assert.equal(calculateEarnedHalfPoints(200, 'shopeepay', true), 200);
  assert.equal(formatPoints(200), '100');

  // Points-funded, unconfirmed, or failed purchases earn 0 points
  assert.equal(calculateEarnedHalfPoints(200, 'points', true), 0);
  assert.equal(calculateEarnedHalfPoints(200, 'gcash', false), 0);
  assert.equal(calculateEarnedHalfPoints(200, 'shopeepay', false), 0);
});

test('points affordability prevents negative balance', () => {
  assert.equal(phpToHalfPointsPrice(20), 40);
  assert.equal(canAffordWithPoints(40, 20), true);
  assert.equal(canAffordWithPoints(39, 20), false);
  assert.equal(canAffordWithPoints(-10, 20), false);
});

test('order state transitions and failed-delivery request guard', () => {
  assert.equal(canTransitionOrder('CREATED', 'PENDING_PAYMENT'), true);
  assert.equal(canTransitionOrder('PENDING_PAYMENT', 'PAID'), true);
  assert.equal(canTransitionOrder('PAID', 'DELIVERED'), true);
  assert.equal(canTransitionOrder('PAID', 'DELIVERY_FAILED'), true);
  assert.equal(canTransitionOrder('CANCELED', 'DELIVERED'), false);
  assert.equal(canTransitionOrder('REFUNDED', 'DELIVERED'), false);

  assert.equal(canRequestFailedDelivery('DELIVERY_FAILED', true, 'FAILED'), true);
  assert.equal(canRequestFailedDelivery('DELIVERED', true, 'DELIVERED'), false);
  assert.equal(canRequestFailedDelivery('PENDING_PAYMENT', false, 'FAILED'), false);
});

test('JSON product import validator accepts valid payload and rejects invalid payloads', () => {
  const validJson = JSON.stringify({
    id: 'product-test-01',
    name: 'Violet Minimal Wallpapers',
    description: 'Curated mobile and desktop dark violet wallpaper collection.',
    category: 'wallpapers',
    pricePhp: 20,
    icon: null,
    status: 'NEW',
    tags: ['wallpaper', 'mobile'],
    previews: [],
    delivery: {
      type: 'google_drive',
      url: 'https://drive.google.com/file/d/example123/view',
    },
  });

  const ok = validateProductImportJson(validJson, ['wallpapers', 'widgets'], []);
  assert.equal(ok.valid, true);
  assert.equal(ok.items.length, 1);
  assert.equal(ok.items[0].pricePhp, 20);

  // Rejects duplicate ID
  const dup = validateProductImportJson(validJson, ['wallpapers'], ['product-test-01']);
  assert.equal(dup.valid, false);
  assert.ok(dup.errors.some((e) => e.includes('Duplicate')));

  // Rejects malformed JSON
  const badSyntax = validateProductImportJson('{bad json', ['wallpapers'], []);
  assert.equal(badSyntax.valid, false);

  // Rejects invalid category, negative price, bad status, unsafe URL
  const badFields = validateProductImportJson(
    JSON.stringify({
      id: 'bad-prod',
      name: 'X',
      description: 'short',
      category: 'nonexistent',
      pricePhp: -5,
      status: 'INVALID',
      delivery: { type: 'google_drive', url: 'javascript:alert(1)' },
    }),
    ['wallpapers'],
    [],
  );
  assert.equal(badFields.valid, false);
  assert.ok(badFields.errors.length >= 4);
});

test('URL and slug validation block unsafe schemes', () => {
  assert.equal(validateSafeUrl('https://example.com/file.zip'), true);
  assert.equal(validateSafeUrl('javascript:alert(1)'), false);
  assert.equal(validateSafeUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(validateCategorySlug('phone-ideas'), true);
  assert.equal(validateCategorySlug('Bad Slug!'), false);
});

test('search and filter handles keywords, category, status, price, and sorting', () => {
  const sample: PublicProduct[] = [
    {
      id: 'p1',
      name: 'Obsidian Wallpapers',
      description: 'Dark purple phone wallpapers pack.',
      categorySlug: 'wallpapers',
      pricePhp: 20,
      icon: null,
      status: 'NEW',
      tags: ['dark', 'mobile'],
      previews: [],
      specifications: [],
      whatsIncluded: [],
      instructions: '',
      compatibility: 'iOS & Android',
      isPublished: true,
      isDeleted: false,
      purchaseCount: 12,
      hasDeliveryConfigured: true,
      deliveryTypeLabel: 'Google Drive',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-05T00:00:00.000Z',
    },
    {
      id: 'p2',
      name: 'Recipe Organizer Notion',
      description: 'Clean weekly meal planning and cooking template.',
      categorySlug: 'cooking',
      pricePhp: 80,
      icon: null,
      status: 'SALE',
      tags: ['kitchen', 'notion'],
      previews: [],
      specifications: [],
      whatsIncluded: [],
      instructions: '',
      compatibility: 'Notion',
      isPublished: true,
      isDeleted: false,
      purchaseCount: 3,
      hasDeliveryConfigured: true,
      deliveryTypeLabel: 'Google Drive',
      createdAt: '2026-01-02T00:00:00.000Z',
      updatedAt: '2026-01-03T00:00:00.000Z',
    },
  ];

  assert.equal(
    filterAndSortProducts(sample, {
      query: 'wallpaper',
      categorySlug: 'all',
      status: 'all',
      maxPrice: null,
      sortBy: 'featured',
    }).length,
    1,
  );
  assert.equal(
    filterAndSortProducts(sample, {
      query: '',
      categorySlug: 'all',
      status: 'all',
      maxPrice: 50,
      sortBy: 'price_asc',
    })[0].id,
    'p1',
  );
  assert.equal(
    filterAndSortProducts(sample, {
      query: 'unmatched-xyz',
      categorySlug: 'all',
      status: 'all',
      maxPrice: null,
      sortBy: 'featured',
    }).length,
    0,
  );
});

test('beta announcement re-displays when version or reset nonce changes', () => {
  const key = makeBetaAckKey('1.0.0-beta', 'r1');
  assert.equal(shouldShowBetaModal(true, '1.0.0-beta', 'r1', null), true);
  assert.equal(shouldShowBetaModal(true, '1.0.0-beta', 'r1', key), false);
  assert.equal(shouldShowBetaModal(true, '1.1.0-beta', 'r1', key), true);
  assert.equal(shouldShowBetaModal(true, '1.0.0-beta', 'r2', key), true);
  assert.equal(shouldShowBetaModal(false, '1.0.0-beta', 'r1', null), false);
});
