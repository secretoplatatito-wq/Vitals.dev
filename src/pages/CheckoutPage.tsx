import { useMemo, useState } from 'react';
import { ArrowLeft, Info, Lock, ShieldCheck, Smartphone, Wallet } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  calculateEarnedHalfPoints,
  canAffordWithPoints,
  formatPhp,
  formatPoints,
  phpToHalfPointsPrice,
} from '../shared/marketplace';
import type { OrderRecord, PaymentMethod, UserProfile } from '../shared/types';
import { apiFetch, ApiError } from '../services/api';
import { sealedPriceAttrs } from '../lib/integrity';

export function CheckoutPage({ productId }: { productId: string }) {
  const { products, user, setUser, integrations, settings, navigate, toast } = useApp();
  const product = products.find((p) => p.id === productId);
  const [method, setMethod] = useState<PaymentMethod>('gcash');
  const [submitting, setSubmitting] = useState(false);

  // Persist a single idempotency key per checkout view mount to guard double-clicks
  const idempotencyKey = useMemo(
    () => `idem-${productId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    [productId],
  );

  if (!product) {
    return (
      <div className="relative z-10 mx-auto max-w-3xl px-5 py-28 text-center">
        <h1 className="font-display text-3xl font-semibold text-white">Product unavailable</h1>
        <button
          type="button"
          onClick={() => navigate('/store')}
          className="vital-btn-primary mt-6 h-11 rounded-full bg-white px-6 text-sm font-semibold text-[#06040d] cursor-pointer"
        >
          Return to Store
        </button>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="relative z-10 mx-auto max-w-md px-5 py-24 text-center">
        <div className="rounded-2xl border border-white/[0.12] bg-[#0a0714]/94 p-9 animate-fade-up">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#a78bfa]/30 bg-[#7c3aed]/15 text-[#c4b5fd]">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="mt-5 font-display text-2xl font-semibold tracking-[-0.02em] text-white">
            Sign in to complete checkout
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[#a8a0c2]">
            Create an account or sign in so your order, points rewards, and private download link remain safely tied to your profile.
          </p>
          <div className="mt-7 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate(`/product/${product.id}`)}
              className="h-11 rounded-full border border-white/[0.16] px-5 text-sm text-[#e9e3f7] hover:bg-white/[0.06] cursor-pointer"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => navigate('/account')}
              className="vital-btn-primary h-11 rounded-full bg-white px-6 text-sm font-semibold text-[#06040d] hover:bg-[#ede9fe] cursor-pointer"
            >
              Sign In / Register
            </button>
          </div>
        </div>
      </div>
    );
  }

  const pointsRequiredHalf = phpToHalfPointsPrice(product.pricePhp);
  const canPayWithPoints = canAffordWithPoints(user.pointsBalanceHalf, product.pricePhp);
  const remainingPointsHalf = Math.max(0, user.pointsBalanceHalf - pointsRequiredHalf);
  const earnedHalf = calculateEarnedHalfPoints(product.pricePhp, method, true);

  const handleCheckout = async () => {
    if (method === 'points' && !canPayWithPoints) {
      toast('Insufficient points balance for this item.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch<{ order: OrderRecord; user?: UserProfile }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          productId: product.id,
          paymentMethod: method,
          idempotencyKey,
        }),
      });
      if (res.user) setUser(res.user);
      toast(
        method === 'points'
          ? `Order ${res.order.id} paid with points.`
          : `Order ${res.order.id} created and awaiting verification.`,
        'success',
      );
      navigate(`/orders/${res.order.id}`);
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Unable to create order.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative z-10 mx-auto max-w-4xl px-5 py-14 sm:px-8 sm:py-16">
      <button
        type="button"
        onClick={() => navigate(`/product/${product.id}`)}
        className="vital-link-underline inline-flex items-center gap-1.5 text-sm text-[#b5add0] hover:text-white cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Product
      </button>

      <h1 className="mt-6 font-display text-3xl font-semibold tracking-[-0.03em] text-white sm:text-4xl">
        Checkout
      </h1>
      <p className="mt-2 text-sm text-[#9e96b8]">
        All totals are calculated and verified on the server. Refreshing never duplicates an order.
      </p>

      {integrations.paymentMode !== 'live' && (
        <div className="mt-6 flex items-start gap-3 rounded-2xl border border-amber-400/25 bg-amber-950/30 px-4 py-3.5 text-xs leading-relaxed text-amber-100">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <div>
            <strong>Sandbox / Manual-Verification Mode:</strong> Live GCash and ShopeePay merchant webhooks are not connected yet. GCash and ShopeePay orders stay <span className="font-mono">PENDING_PAYMENT</span> until explicitly verified on the server by the administrator.
          </div>
        </div>
      )}

      <div className="mt-9 grid grid-cols-1 gap-8 md:grid-cols-12">
        <div className="space-y-3 md:col-span-7">
          <h2 className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#958cb0]">
            Select payment method
          </h2>

          <button
            type="button"
            onClick={() => setMethod('gcash')}
            className={`flex w-full items-start justify-between rounded-2xl border p-5 text-left transition-all cursor-pointer ${
              method === 'gcash'
                ? 'border-[#c4b5fd]/60 bg-[#7c3aed]/14'
                : 'border-white/[0.1] bg-[#0a0714]/70 hover:border-white/[0.22]'
            }`}
          >
            <div className="flex items-start gap-3.5">
              <Smartphone className="mt-0.5 h-5 w-5 text-sky-400" />
              <div>
                <p className="text-sm font-semibold text-white">GCash</p>
                <p className="mt-1 text-xs text-[#a8a0c2]">
                  Earns +{formatPoints(calculateEarnedHalfPoints(product.pricePhp, 'gcash', true))} pts once confirmed
                </p>
              </div>
            </div>
            <span className="text-[11px] font-medium text-amber-200">
              {integrations.paymentMode === 'live' ? 'Live' : 'Manual / Sandbox'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMethod('shopeepay')}
            className={`flex w-full items-start justify-between rounded-2xl border p-5 text-left transition-all cursor-pointer ${
              method === 'shopeepay'
                ? 'border-[#c4b5fd]/60 bg-[#7c3aed]/14'
                : 'border-white/[0.1] bg-[#0a0714]/70 hover:border-white/[0.22]'
            }`}
          >
            <div className="flex items-start gap-3.5">
              <Smartphone className="mt-0.5 h-5 w-5 text-orange-400" />
              <div>
                <p className="text-sm font-semibold text-white">ShopeePay</p>
                <p className="mt-1 text-xs text-[#a8a0c2]">
                  Earns +{formatPoints(calculateEarnedHalfPoints(product.pricePhp, 'shopeepay', true))} pts once confirmed
                </p>
              </div>
            </div>
            <span className="text-[11px] font-medium text-amber-200">
              {integrations.paymentMode === 'live' ? 'Live' : 'Manual / Sandbox'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMethod('points')}
            className={`flex w-full items-start justify-between rounded-2xl border p-5 text-left transition-all cursor-pointer ${
              method === 'points'
                ? 'border-[#c4b5fd]/60 bg-[#7c3aed]/14'
                : 'border-white/[0.1] bg-[#0a0714]/70 hover:border-white/[0.22]'
            }`}
          >
            <div className="flex items-start gap-3.5">
              <Wallet className="mt-0.5 h-5 w-5 text-[#c4b5fd]" />
              <div>
                <p className="text-sm font-semibold text-white">vital.dev Points</p>
                <p className="mt-1 text-xs text-[#a8a0c2]">
                  Balance: <span className="font-mono text-white">{formatPoints(user.pointsBalanceHalf)} pts</span> · Earns 0 new points
                </p>
              </div>
            </div>
            <span className={`text-[11px] font-medium ${canPayWithPoints ? 'text-emerald-300' : 'text-zinc-400'}`}>
              {canPayWithPoints ? 'Available' : 'Insufficient'}
            </span>
          </button>

          {method === 'gcash' && settings?.gcashInstructions && (
            <p className="rounded-2xl border border-white/[0.08] bg-black/25 p-4 text-xs leading-relaxed text-[#a8a0c2]">
              {settings.gcashInstructions}
            </p>
          )}
          {method === 'shopeepay' && settings?.shopeepayInstructions && (
            <p className="rounded-2xl border border-white/[0.08] bg-black/25 p-4 text-xs leading-relaxed text-[#a8a0c2]">
              {settings.shopeepayInstructions}
            </p>
          )}
        </div>

        {/* Summary Panel */}
        <aside className="rounded-2xl border border-white/[0.12] bg-[#0a0714]/92 p-7 md:col-span-5">
          <h2 className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#958cb0]">
            Order summary
          </h2>
          <div className="mt-4 border-b border-white/[0.08] pb-4">
            <p className="font-display text-lg font-semibold text-white">{product.name}</p>
            <p className="mt-1 text-xs text-[#958cb0]">{product.deliveryTypeLabel} delivery after confirmation</p>
          </div>

          <dl className="mt-5 space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-[#9e96b8]">Product Price</dt>
              <dd
                {...sealedPriceAttrs(product)}
                className="font-mono font-semibold text-white tabular-nums"
              >
                {formatPhp(product.pricePhp)}
              </dd>
            </div>
            {method === 'points' ? (
              <>
                <div className="flex justify-between text-xs">
                  <dt className="text-[#9e96b8]">Current Balance</dt>
                  <dd className="font-mono text-white tabular-nums">{formatPoints(user.pointsBalanceHalf)} pts</dd>
                </div>
                <div className="flex justify-between text-xs">
                  <dt className="text-[#9e96b8]">Points Required</dt>
                  <dd className="font-mono text-[#e9d5ff] tabular-nums">{formatPoints(pointsRequiredHalf)} pts</dd>
                </div>
                <div className="flex justify-between border-t border-white/[0.08] pt-3 text-xs">
                  <dt className="text-[#9e96b8]">Remaining After Purchase</dt>
                  <dd className="font-mono text-white tabular-nums">
                    {canPayWithPoints ? `${formatPoints(remainingPointsHalf)} pts` : 'Not enough points'}
                  </dd>
                </div>
              </>
            ) : (
              <div className="flex justify-between border-t border-white/[0.08] pt-3 text-xs">
                <dt className="text-emerald-300/90">Points Earned on Confirm</dt>
                <dd className="font-mono text-emerald-300 tabular-nums">+{formatPoints(earnedHalf)} pts</dd>
              </div>
            )}
          </dl>

          <button
            type="button"
            disabled={submitting || (method === 'points' && !canPayWithPoints)}
            onClick={handleCheckout}
            className="vital-btn-primary mt-7 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-sm font-semibold text-[#06040d] hover:bg-[#ede9fe] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            <ShieldCheck className="h-4 w-4" />
            {submitting
              ? 'Processing...'
              : method === 'points'
                ? 'Confirm Points Redemption'
                : `Create ${method === 'gcash' ? 'GCash' : 'ShopeePay'} Order`}
          </button>
        </aside>
      </div>
    </div>
  );
}
