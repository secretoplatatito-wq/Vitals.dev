import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  ExternalLink,
  RefreshCw,
  Send,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { canRequestFailedDelivery, formatPhp, formatPoints } from '../shared/marketplace';
import type { OrderRecord, SupportRequest } from '../shared/types';
import { apiFetch, ApiError } from '../services/api';

export function OrderDetailPage({ orderId }: { orderId: string }) {
  const { user, navigate, toast, refreshUser } = useApp();
  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [supportRequest, setSupportRequest] = useState<SupportRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [issueDesc, setIssueDesc] = useState('');
  const [submittingSupport, setSubmittingSupport] = useState(false);

  const loadOrder = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<{ order: OrderRecord; supportRequest: SupportRequest | null }>(
        `/api/orders/${orderId}`,
      );
      setOrder(res.order);
      setSupportRequest(res.supportRequest);
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Unable to load order.');
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    if (user) {
      loadOrder();
    } else {
      setLoading(false);
    }
  }, [user, loadOrder]);

  const handleCancel = async () => {
    if (!order) return;
    try {
      const res = await apiFetch<{ order: OrderRecord }>(`/api/orders/${order.id}/cancel`, { method: 'POST' });
      setOrder(res.order);
      toast('Order canceled. Zero points awarded.', 'info');
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not cancel order.', 'error');
    }
  };

  const handleRetry = async () => {
    if (!order) return;
    try {
      const res = await apiFetch<{ order: OrderRecord }>(`/api/orders/${order.id}/retry`, { method: 'POST' });
      setOrder(res.order);
      toast('Order moved back to PENDING_PAYMENT.', 'info');
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not retry order.', 'error');
    }
  };

  const handleSendSupport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;
    setSubmittingSupport(true);
    try {
      const res = await apiFetch<{ supportRequest: SupportRequest }>(`/api/orders/${order.id}/support-request`, {
        method: 'POST',
        body: JSON.stringify({
          issueDescription:
            issueDesc.trim() || 'Confirmed payment but digital delivery failed or could not be opened.',
        }),
      });
      setSupportRequest(res.supportRequest);
      setIssueDesc('');
      toast('Support request submitted and owner notified.', 'success');
      await refreshUser();
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Unable to submit support request.', 'error');
    } finally {
      setSubmittingSupport(false);
    }
  };

  if (!user) {
    return (
      <div className="relative z-10 mx-auto max-w-xl px-5 py-24 text-center">
        <p className="text-sm text-[#a8a0c2]">Please sign in to view your order details.</p>
        <button
          type="button"
          onClick={() => navigate('/account')}
          className="mt-5 h-10 rounded-full bg-white px-6 text-sm font-semibold text-[#06040d] cursor-pointer"
        >
          Go to Account
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="relative z-10 mx-auto max-w-3xl px-5 py-24 text-center text-sm text-[#958cb0]">
        Loading order status from server...
      </div>
    );
  }

  if (errorMsg || !order) {
    return (
      <div className="relative z-10 mx-auto max-w-3xl px-5 py-24 text-center">
        <p className="text-sm text-rose-300">{errorMsg || 'Order not found.'}</p>
        <button
          type="button"
          onClick={() => navigate('/account')}
          className="mt-5 h-10 rounded-full border border-white/[0.16] px-6 text-sm text-white cursor-pointer"
        >
          Back to Orders
        </button>
      </div>
    );
  }

  const canSupport = canRequestFailedDelivery(
    order.state,
    order.paymentStatus === 'CONFIRMED',
    order.deliveryStatus,
  );

  return (
    <div className="relative z-10 mx-auto max-w-3xl px-5 py-14 sm:px-8 sm:py-16">
      <button
        type="button"
        onClick={() => navigate('/account')}
        className="vital-link-underline inline-flex items-center gap-1.5 text-sm text-[#b5add0] hover:text-white cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Account
      </button>

      <div className="mt-7 rounded-2xl border border-white/[0.11] bg-[#0a0714]/92 p-7 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.08] pb-6">
          <div>
            <p className="font-mono text-xs text-[#c4b5fd] tabular-nums">{order.id}</p>
            <h1 className="mt-1.5 font-display text-2xl font-semibold tracking-[-0.02em] text-white sm:text-3xl">
              {order.productName}
            </h1>
            <p className="mt-1.5 text-xs text-[#958cb0]">
              State: <span className="font-mono text-white">{order.state}</span> · Payment:{' '}
              <span className="font-mono text-white">{order.paymentStatus}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={loadOrder}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/[0.14] px-4 text-xs text-[#e9e3f7] hover:bg-white/[0.06] cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-5 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-xs text-[#8d84a9]">Total</dt>
            <dd className="mt-1 font-mono font-semibold text-white tabular-nums">{formatPhp(order.amountPhp)}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#8d84a9]">Method</dt>
            <dd className="mt-1 font-medium uppercase text-white">{order.paymentMethod}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#8d84a9]">Points Awarded</dt>
            <dd className="mt-1 font-mono text-emerald-300 tabular-nums">+{formatPoints(order.pointsAwardedHalf)} pts</dd>
          </div>
          <div>
            <dt className="text-xs text-[#8d84a9]">Delivery</dt>
            <dd className="mt-1 font-medium text-white">{order.deliveryStatus}</dd>
          </div>
        </dl>

        {/* Status-specific action panels */}
        {order.state === 'PENDING_PAYMENT' && (
          <div className="mt-8 rounded-2xl border border-amber-400/25 bg-amber-950/30 p-5">
            <div className="flex items-start gap-3">
              <Clock className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
              <div className="flex-1">
                <h2 className="text-sm font-semibold text-amber-100">Awaiting Payment Verification</h2>
                <p className="mt-1 text-xs leading-relaxed text-amber-100/80">
                  No product is delivered and zero points are awarded until payment is verified on the server. If you refresh or return later, this exact order status will be restored from the database.
                </p>
                <div className="mt-4 flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={handleCancel}
                    className="h-9 rounded-full border border-amber-300/30 px-4 text-xs font-medium text-amber-100 hover:bg-amber-500/10 cursor-pointer"
                  >
                    Cancel Order
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {order.state === 'CANCELED' && (
          <div className="mt-8 rounded-2xl border border-zinc-500/35 bg-zinc-900/55 p-5">
            <div className="flex items-start gap-3">
              <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-zinc-300" />
              <div>
                <h2 className="text-sm font-semibold text-white">Order Canceled</h2>
                <p className="mt-1 text-xs text-zinc-300/80">
                  No product was delivered and zero points were earned. You can safely retry this order anytime.
                </p>
                <button
                  type="button"
                  onClick={handleRetry}
                  className="mt-4 h-9 rounded-full bg-white px-4 text-xs font-semibold text-[#06040d] cursor-pointer"
                >
                  Retry Payment
                </button>
              </div>
            </div>
          </div>
        )}

        {order.state === 'DELIVERED' && order.deliveryAccessUrl && (
          <div className="mt-8 rounded-2xl border border-emerald-500/30 bg-emerald-950/30 p-5">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" />
              <div className="flex-1">
                <h2 className="text-sm font-semibold text-emerald-100">Product Delivered</h2>
                <p className="mt-1 text-xs text-emerald-100/80">
                  Your payment is verified. Access your authorized digital download below.
                </p>
                <a
                  href={order.deliveryAccessUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex h-10 items-center gap-2 rounded-full bg-emerald-400 px-5 text-xs font-semibold text-[#05140c] hover:bg-emerald-300"
                >
                  Open Authorized Download
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <p className="mt-3 text-[11px] leading-relaxed text-emerald-100/60">
                  Your download uses a short-lived signed authorization token (expires in 15 minutes; refresh this page for a fresh link). Standard Google Drive links can still be copied once revealed, so keep yours private.
                </p>
              </div>
            </div>
          </div>
        )}

        {canSupport && (
          <div className="mt-8 rounded-2xl border border-rose-500/30 bg-rose-950/30 p-5">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-300" />
              <div className="flex-1">
                <h2 className="text-sm font-semibold text-rose-100">Delivery Failed on Confirmed Order</h2>
                <p className="mt-1 text-xs text-rose-100/80">
                  {order.deliveryFailureReason || 'We confirmed your payment, but delivery did not finish automatically.'}
                </p>

                {supportRequest ? (
                  <div className="mt-4 rounded-xl border border-rose-300/25 bg-black/30 p-3 text-xs text-rose-50">
                    <p className="font-semibold">
                      Support Request {supportRequest.id} — {supportRequest.status}
                    </p>
                    <p className="mt-1 text-rose-100/75">{supportRequest.issueDescription}</p>
                    {supportRequest.adminNote && (
                      <p className="mt-2 border-t border-rose-300/15 pt-2 text-emerald-200">
                        Owner note: {supportRequest.adminNote}
                      </p>
                    )}
                  </div>
                ) : (
                  <form onSubmit={handleSendSupport} className="mt-4 space-y-3">
                    <label htmlFor="issue-desc" className="block text-xs text-rose-100/85">
                      Describe the issue (optional)
                    </label>
                    <textarea
                      id="issue-desc"
                      rows={2}
                      value={issueDesc}
                      onChange={(e) => setIssueDesc(e.target.value)}
                      placeholder="e.g. Link did not appear or file permission denied."
                      className="w-full rounded-xl border border-rose-300/25 bg-black/35 px-3 py-2 text-xs text-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={submittingSupport}
                      className="inline-flex h-10 items-center gap-2 rounded-full bg-rose-500 px-5 text-xs font-semibold text-white hover:bg-rose-400 disabled:opacity-50 cursor-pointer"
                    >
                      <Send className="h-3.5 w-3.5" />
                      {submittingSupport ? 'Submitting...' : 'SEND REQUEST'}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
