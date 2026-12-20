import { useEffect, useState } from 'react';
import { ArrowLeft, Check, Pencil, Plus, ShieldCheck, ShoppingBag, Upload, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ArtworkCover } from '../components/ArtworkCover';
import { StatusBadge } from '../components/ProductCard';
import { MagneticButton } from '../components/motion/MagneticButton';
import { sealedPriceAttrs } from '../lib/integrity';
import {
  calculateEarnedHalfPoints,
  formatPhp,
  formatPoints,
  phpToHalfPointsPrice,
  PRODUCT_STATUSES,
} from '../shared/marketplace';
import type { ProductStatus } from '../shared/types';
import { apiFetch, ApiError } from '../services/api';

export function ProductDetailPage({ productId }: { productId: string }) {
  const { products, categories, user, navigate, setActiveThemeBySlug, refreshCatalog, toast } = useApp();
  const product = products.find((p) => p.id === productId);
  const category = categories.find((c) => c.slug === product?.categorySlug);

  const [activePreviewIdx, setActivePreviewIdx] = useState(0);
  const [showAddPreview, setShowAddPreview] = useState(false);
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewCaption, setPreviewCaption] = useState('');
  const [uploading, setUploading] = useState(false);
  const [quickEditOpen, setQuickEditOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editStatus, setEditStatus] = useState<ProductStatus>('NEW');
  const [savingEdit, setSavingEdit] = useState(false);

  useEffect(() => {
    setActivePreviewIdx(0);
    setQuickEditOpen(false);
    setActiveThemeBySlug(product?.categorySlug || null);
    const saveQuickEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericPrice = Number(editPrice);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      toast('Enter a valid price greater than 0 PHP.', 'error');
      return;
    }
    setSavingEdit(true);
    try {
      await apiFetch(`/api/admin/products/${product.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editName.trim(),
          pricePhp: numericPrice,
          status: editStatus,
        }),
      });
      await refreshCatalog();
      setQuickEditOpen(false);
      toast('Product updated.', 'success');
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Unable to update product.', 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  return () => setActiveThemeBySlug(null);
  }, [product?.categorySlug, productId, setActiveThemeBySlug]);

  useEffect(() => {
    if (product) {
      setEditName(product.name);
      setEditPrice(String(product.pricePhp));
      setEditStatus(product.status);
    }
  }, [product]);

  if (!product) {
    return (
      <div className="relative z-10 mx-auto max-w-4xl px-5 py-28 text-center sm:px-8">
        <h1 className="font-display text-3xl font-semibold text-white">Product not found</h1>
        <p className="mt-2.5 text-sm text-[#9e96b8]">This edition may have been unpublished or moved.</p>
        <button
          type="button"
          onClick={() => navigate('/store')}
          className="vital-btn-primary mt-7 inline-flex h-11 items-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-[#06040d] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Store
        </button>
      </div>
    );
  }

  const earnedIfCash = calculateEarnedHalfPoints(product.pricePhp, 'gcash', true);
  const pointsPriceHalf = phpToHalfPointsPrice(product.pricePhp);
  const currentPreview = product.previews[activePreviewIdx]?.url || null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      toast('Please upload a PNG, JPEG, or WebP image.', 'error');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast('Preview image must be under 2 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setPreviewUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const submitPreview = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploading(true);
    try {
      await apiFetch(`/api/admin/products/${product.id}/previews`, {
        method: 'POST',
        body: JSON.stringify({ url: previewUrl, caption: previewCaption }),
      });
      await refreshCatalog();
      setPreviewUrl('');
      setPreviewCaption('');
      setShowAddPreview(false);
      toast('Preview image added.', 'success');
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Unable to add preview.', 'error');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="relative z-10 mx-auto max-w-7xl px-5 py-12 pb-24 sm:px-8 sm:py-16">
      <button
        type="button"
        onClick={() => navigate('/store')}
        className="vital-link-underline inline-flex items-center gap-1.5 text-sm text-[#b5add0] transition-colors hover:text-white cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Store
      </button>

      <div className="mt-9 grid grid-cols-1 items-start gap-12 lg:grid-cols-12">
        {/* Left: Gallery & Details */}
        <div className="lg:col-span-7">
          <div
            key={`${product.id}-${activePreviewIdx}`}
            className="overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0a0714] animate-fade-up"
          >
            <ArtworkCover
              title={product.name}
              category={category}
              imageUrl={currentPreview}
              className="aspect-[16/10] w-full"
              priority
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            {product.previews.map((prv, idx) => (
              <button
                key={prv.id}
                type="button"
                onClick={() => setActivePreviewIdx(idx)}
                className={`h-16 w-24 overflow-hidden rounded-xl border transition-all cursor-pointer ${
                  idx === activePreviewIdx
                    ? 'border-[#c4b5fd] opacity-100'
                    : 'border-white/[0.12] opacity-65 hover:opacity-100'
                }`}
              >
                <img src={prv.url} alt={prv.caption} className="h-full w-full object-cover" />
              </button>
            ))}

            {/* Admin-only (+) preview upload trigger */}
            {user?.role === 'admin' && (
              <button
                type="button"
                onClick={() => setShowAddPreview((v) => !v)}
                aria-label="Add product preview image"
                className="flex h-16 w-24 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-[#a78bfa]/45 bg-[#7c3aed]/10 text-[11px] font-medium text-[#e9d5ff] hover:bg-[#7c3aed]/20 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Add
              </button>
            )}
          </div>

          {user?.role === 'admin' && showAddPreview && (
            <form
              onSubmit={submitPreview}
              className="mt-4 space-y-3 rounded-2xl border border-white/[0.14] bg-[#0a0714] p-5"
            >
              <p className="text-xs font-semibold text-[#e9d5ff]">Administrator: Add Preview Image</p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={previewUrl}
                  onChange={(e) => setPreviewUrl(e.target.value)}
                  placeholder="https://... or upload file below"
                  className="h-9 rounded-xl border border-white/[0.14] bg-black/35 px-3 text-xs text-white focus:outline-none"
                />
                <input
                  type="text"
                  value={previewCaption}
                  onChange={(e) => setPreviewCaption(e.target.value)}
                  placeholder="Optional caption"
                  className="h-9 rounded-xl border border-white/[0.14] bg-black/35 px-3 text-xs text-white focus:outline-none"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/[0.16] px-3.5 py-1.5 text-xs text-[#e9e3f7] hover:bg-white/[0.06]">
                  <Upload className="h-3.5 w-3.5" />
                  Choose Image File
                  <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleFileChange} />
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddPreview(false)}
                    className="h-8 rounded-full border border-white/[0.14] px-3.5 text-xs text-[#c4bcd9] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={uploading || !previewUrl}
                    className="h-8 rounded-full bg-white px-4 text-xs font-semibold text-[#06040d] disabled:opacity-50 cursor-pointer"
                  >
                    {uploading ? 'Uploading...' : 'Save Preview'}
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Product editorial details */}
          <div className="mt-12 space-y-10 border-t border-white/[0.08] pt-10">
            {product.whatsIncluded.length > 0 && (
              <div>
                <h2 className="font-display text-lg font-semibold text-white">What&apos;s included</h2>
                <ul className="mt-4 space-y-2.5 text-sm text-[#c2b9da]">
                  {product.whatsIncluded.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#a78bfa]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {product.specifications.length > 0 && (
              <div>
                <h2 className="font-display text-lg font-semibold text-white">Specifications</h2>
                <dl className="mt-4 divide-y divide-white/[0.08] border-y border-white/[0.08]">
                  {product.specifications.map((s) => (
                    <div key={s.label} className="flex flex-col gap-1 py-3.5 text-sm sm:flex-row sm:justify-between">
                      <dt className="text-[#958cb0]">{s.label}</dt>
                      <dd className="font-medium text-white">{s.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {product.instructions && (
              <div>
                <h2 className="font-display text-lg font-semibold text-white">Important instructions</h2>
                <p className="mt-3 text-sm leading-relaxed text-[#a8a0c2]">{product.instructions}</p>
              </div>
            )}

            {product.compatibility && (
              <div>
                <h2 className="font-display text-lg font-semibold text-white">Compatibility</h2>
                <p className="mt-3 text-sm text-[#a8a0c2]">{product.compatibility}</p>
              </div>
            )}
          </div>
        </div>

        {/* Right: Sticky Purchase Panel */}
        <aside className="rounded-2xl border border-white/[0.11] bg-[#0a0714]/92 p-7 lg:sticky lg:top-24 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-[#a8a0c2]">
              {category?.name || product.categorySlug} · {product.deliveryTypeLabel}
            </span>
            <StatusBadge status={product.status} />
          </div>

          <h1 className="mt-4 font-display text-2xl font-semibold leading-[1.15] tracking-[-0.025em] text-white sm:text-3xl">
            {product.name}
          </h1>

          <p className="mt-4 text-sm leading-relaxed text-[#a8a0c2]">{product.description}</p>

          <div className="mt-7 border-y border-white/[0.08] py-5">
            <div className="flex items-baseline justify-between">
              <span className="text-xs text-[#958cb0]">Price</span>
              <span
                {...sealedPriceAttrs(product)}
                className="font-mono text-2xl font-semibold text-white tabular-nums"
              >
                {formatPhp(product.pricePhp)}
              </span>
            </div>
            <div className="mt-3 flex items-baseline justify-between text-xs text-[#a8a0c2]">
              <span>Or redeem with Points</span>
              <span className="font-mono text-[#e9d5ff] tabular-nums">
                {formatPoints(pointsPriceHalf)} pts
              </span>
            </div>
            <div className="mt-1.5 flex items-baseline justify-between text-xs text-emerald-300/90">
              <span>Earn on confirmed GCash / ShopeePay</span>
              <span className="font-mono tabular-nums">+{formatPoints(earnedIfCash)} pts</span>
            </div>
          </div>

          <MagneticButton
            type="button"
            disabled={product.status === 'SOLD OUT'}
            onClick={() => navigate(`/checkout/${product.id}`)}
            className="vital-btn-primary mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-sm font-semibold text-[#06040d] hover:bg-[#ede9fe] disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-400 cursor-pointer"
          >
            <ShoppingBag className="h-4 w-4" />
            {product.status === 'SOLD OUT' ? 'Sold Out' : 'Purchase'}
          </MagneticButton>

          <div className="mt-4 flex items-center gap-2 text-xs text-[#8d84a9]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#a78bfa]" />
            <span>Delivery unlocks strictly after server-side payment verification.</span>
          </div>

          {user?.role === 'admin' && (
            <div className="mt-6 border-t border-white/[0.08] pt-5">
              {!quickEditOpen ? (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setQuickEditOpen(true)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#a78bfa]/40 bg-[#7c3aed]/14 px-4 text-xs font-medium text-[#e9d5ff] transition-colors hover:bg-[#7c3aed]/25 cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Quick Edit Price / Product
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/admin')}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/[0.14] px-4 text-xs font-medium text-[#c4bcd9] hover:text-white cursor-pointer"
                  >
                    Full Admin
                  </button>
                </div>
              ) : (
                <form onSubmit={saveQuickEdit} className="space-y-3 rounded-2xl border border-[#a78bfa]/35 bg-[#7c3aed]/10 p-4">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-[#e9d5ff]">
                      Owner Quick Edit
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuickEditOpen(false)}
                      aria-label="Close quick edit"
                      className="text-[#c4bcd9] hover:text-white cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    aria-label="Product name"
                    className="h-9 w-full rounded-xl border border-white/[0.14] bg-black/35 px-3 text-xs text-white focus:outline-none"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      value={editPrice}
                      onChange={(e) => setEditPrice(e.target.value)}
                      aria-label="Price in PHP"
                      placeholder="Price (PHP)"
                      className="h-9 rounded-xl border border-white/[0.14] bg-black/35 px-3 font-mono text-xs text-white focus:outline-none"
                    />
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as ProductStatus)}
                      aria-label="Product status"
                      className="h-9 rounded-xl border border-white/[0.14] bg-black/35 px-2.5 text-xs text-white focus:outline-none"
                    >
                      {PRODUCT_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={savingEdit}
                    className="h-9 w-full rounded-full bg-white text-xs font-semibold text-[#06040d] disabled:opacity-50 cursor-pointer"
                  >
                    {savingEdit ? 'Saving...' : 'Save Changes'}
                  </button>
                </form>
              )}
            </div>
          )}

          {product.tags.length > 0 && (
            <div className="mt-6 border-t border-white/[0.08] pt-4 text-xs text-[#7a7196]">
              Tags: {product.tags.join(' · ')}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
