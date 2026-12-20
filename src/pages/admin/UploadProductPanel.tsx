import { useMemo, useState } from 'react';
import { CheckCircle2, FileJson, Plus, Upload } from 'lucide-react';
import type { Category, ProductStatus } from '../../shared/types';
import { formatPhp, PRODUCT_STATUSES, validateProductImportJson } from '../../shared/marketplace';
import { apiFetch, ApiError } from '../../services/api';

const EXAMPLE_JSON = JSON.stringify(
  {
    id: 'product-001',
    name: 'Example Digital Wallpaper Pack',
    description: 'A collection of carefully designed minimal wallpapers for dark displays.',
    category: 'wallpapers',
    pricePhp: 20,
    icon: null,
    status: 'NEW',
    tags: ['wallpaper', 'mobile', 'digital'],
    previews: [],
    delivery: {
      type: 'google_drive',
      url: 'https://drive.google.com/file/d/YOUR_PRIVATE_FILE_ID/view',
    },
  },
  null,
  2,
);

export function UploadProductPanel({
  categories,
  existingProductIds,
  onUploaded,
  toast,
}: {
  categories: Category[];
  existingProductIds: string[];
  onUploaded: () => Promise<void>;
  toast: (msg: string, kind?: 'success' | 'error' | 'info') => void;
}) {
  const [method, setMethod] = useState<'json' | 'manual'>('json');

  // JSON upload state
  const [jsonText, setJsonText] = useState('');
  const [importing, setImporting] = useState(false);

  // Manual upload state
  const [name, setName] = useState('');
  const [id, setId] = useState('');
  const [description, setDescription] = useState('');
  const [categorySlug, setCategorySlug] = useState(categories[0]?.slug || 'wallpapers');
  const [pricePhp, setPricePhp] = useState('25');
  const [status, setStatus] = useState<ProductStatus>('NEW');
  const [tags, setTags] = useState('');
  const [compatibility, setCompatibility] = useState('');
  const [instructions, setInstructions] = useState('');
  const [deliveryType, setDeliveryType] = useState<'google_drive' | 'uploaded_file' | 'external_link'>('google_drive');
  const [deliveryUrl, setDeliveryUrl] = useState('');
  const [previewDataUrl, setPreviewDataUrl] = useState('');
  const [savingManual, setSavingManual] = useState(false);

  const jsonValidation = useMemo(() => {
    if (!jsonText.trim()) return null;
    return validateProductImportJson(
      jsonText,
      categories.map((c) => c.slug),
      existingProductIds,
    );
  }, [jsonText, categories, existingProductIds]);

  const handleJsonFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024) {
      toast('JSON file must be under 1 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setJsonText(reader.result);
    };
    reader.readAsText(file);
  };

  const handleConfirmImport = async () => {
    if (!jsonValidation?.valid) return;
    setImporting(true);
    try {
      const res = await apiFetch<{ importedCount: number }>('/api/admin/products/import-json', {
        method: 'POST',
        body: JSON.stringify({ jsonText }),
      });
      toast(`Imported ${res.importedCount} product(s).`, 'success');
      setJsonText('');
      await onUploaded();
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'JSON import failed.', 'error');
    } finally {
      setImporting(false);
    }
  };

  const handlePreviewFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      toast('Preview must be PNG, JPEG, or WebP.', 'error');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast('Preview image must be under 2 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setPreviewDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingManual(true);
    try {
      await apiFetch('/api/admin/products', {
        method: 'POST',
        body: JSON.stringify({
          id: id.trim() || undefined,
          name,
          description,
          categorySlug,
          pricePhp: Number(pricePhp),
          status,
          tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
          compatibility,
          instructions,
          deliveryType,
          deliveryUrl,
          previews: previewDataUrl ? [previewDataUrl] : [],
        }),
      });
      toast('Product published successfully.', 'success');
      setName('');
      setId('');
      setDescription('');
      setDeliveryUrl('');
      setTags('');
      setPreviewDataUrl('');
      setCompatibility('');
      setInstructions('');
      await onUploaded();
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not publish product.', 'error');
    } finally {
      setSavingManual(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setMethod('json')}
          className={`inline-flex h-10 items-center gap-2 rounded-lg px-4 text-xs font-semibold cursor-pointer ${
            method === 'json'
              ? 'bg-white text-[#080510]'
              : 'border border-violet-300/20 text-violet-100/75 hover:text-white'
          }`}
        >
          <FileJson className="h-4 w-4" />
          Method 1 — JSON Upload
        </button>
        <button
          type="button"
          onClick={() => setMethod('manual')}
          className={`inline-flex h-10 items-center gap-2 rounded-lg px-4 text-xs font-semibold cursor-pointer ${
            method === 'manual'
              ? 'bg-white text-[#080510]'
              : 'border border-violet-300/20 text-violet-100/75 hover:text-white'
          }`}
        >
          <Plus className="h-4 w-4" />
          Method 2 — Manual Upload
        </button>
      </div>

      {method === 'json' ? (
        <div className="rounded-2xl border border-violet-300/15 bg-[#0c0817]/80 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-semibold text-white">Validate &amp; Import JSON</h3>
              <p className="text-xs text-violet-100/60">
                Upload a `.json` file or paste JSON below. Private delivery links are stored strictly server-side.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setJsonText(EXAMPLE_JSON)}
                className="h-8 rounded-lg border border-violet-300/25 px-3 text-xs text-violet-200 hover:bg-white/5 cursor-pointer"
              >
                Load Example Schema
              </button>
              <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-violet-500/20 px-3 text-xs font-medium text-violet-100 hover:bg-violet-500/30">
                <Upload className="h-3.5 w-3.5" />
                Choose JSON File
                <input type="file" accept="application/json,.json" className="hidden" onChange={handleJsonFile} />
              </label>
            </div>
          </div>

          <label htmlFor="json-import-textarea" className="sr-only">
            Product JSON payload
          </label>
          <textarea
            id="json-import-textarea"
            rows={12}
            value={jsonText}
            onChange={(e) => setJsonText(e.target.value)}
            placeholder='{ "id": "product-001", "name": "...", ... }'
            className="w-full rounded-xl border border-violet-300/20 bg-black/45 p-4 font-mono text-xs text-violet-100 focus:border-violet-400 focus:outline-none"
          />

          {jsonValidation && !jsonValidation.valid && (
            <div role="alert" className="rounded-xl border border-rose-500/35 bg-rose-950/40 p-4">
              <p className="text-xs font-semibold text-rose-200">Validation failed — fix before importing:</p>
              <ul className="mt-2 list-disc pl-5 text-xs text-rose-100/85 space-y-1">
                {jsonValidation.errors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {jsonValidation?.valid && (
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/35 p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-200">
                <CheckCircle2 className="h-4 w-4" />
                Preview ready: {jsonValidation.items.length} valid product(s)
              </div>
              <ul className="divide-y divide-emerald-500/20 text-xs">
                {jsonValidation.items.map((item) => (
                  <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span className="text-white font-medium">
                      {item.name} <span className="font-mono text-emerald-200/70">({item.id})</span>
                    </span>
                    <span className="font-mono text-emerald-200">
                      {item.categorySlug} · {formatPhp(item.pricePhp)} · {item.status}
                    </span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                disabled={importing}
                onClick={handleConfirmImport}
                className="h-10 rounded-lg bg-emerald-400 px-5 text-xs font-semibold text-[#04140b] hover:bg-emerald-300 disabled:opacity-50 cursor-pointer"
              >
                {importing ? 'Importing...' : 'Confirm & Import Products'}
              </button>
            </div>
          )}
        </div>
      ) : (
        <form
          onSubmit={handleManualSubmit}
          className="rounded-2xl border border-violet-300/15 bg-[#0c0817]/80 p-6 space-y-4"
        >
          <h3 className="font-display text-lg font-semibold text-white">Manual Product Upload</h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="man-name" className="block text-xs text-violet-100/75">Product Title</label>
              <input
                id="man-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-violet-300/20 bg-black/35 px-3 text-sm text-white"
              />
            </div>
            <div>
              <label htmlFor="man-id" className="block text-xs text-violet-100/75">Product ID (optional slug)</label>
              <input
                id="man-id"
                value={id}
                onChange={(e) => setId(e.target.value)}
                placeholder="auto-generated from title"
                className="mt-1 h-10 w-full rounded-lg border border-violet-300/20 bg-black/35 px-3 font-mono text-xs text-white"
              />
            </div>
          </div>

          <div>
            <label htmlFor="man-desc" className="block text-xs text-violet-100/75">Description</label>
            <textarea
              id="man-desc"
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-lg border border-violet-300/20 bg-black/35 px-3 py-2 text-sm text-white"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="man-cat" className="block text-xs text-violet-100/75">Category</label>
              <select
                id="man-cat"
                value={categorySlug}
                onChange={(e) => setCategorySlug(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-violet-300/20 bg-[#0c0817] px-3 text-sm text-white"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.slug}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="man-price" className="block text-xs text-violet-100/75">Price (PHP)</label>
              <input
                id="man-price"
                type="number"
                required
                min={1}
                step="0.01"
                value={pricePhp}
                onChange={(e) => setPricePhp(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-violet-300/20 bg-black/35 px-3 font-mono text-sm text-white"
              />
            </div>
            <div>
              <label htmlFor="man-status" className="block text-xs text-violet-100/75">Status</label>
              <select
                id="man-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as ProductStatus)}
                className="mt-1 h-10 w-full rounded-lg border border-violet-300/20 bg-[#0c0817] px-3 text-sm text-white"
              >
                {PRODUCT_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="man-del-type" className="block text-xs text-violet-100/75">Delivery Type</label>
              <select
                id="man-del-type"
                value={deliveryType}
                onChange={(e) => setDeliveryType(e.target.value as typeof deliveryType)}
                className="mt-1 h-10 w-full rounded-lg border border-violet-300/20 bg-[#0c0817] px-3 text-sm text-white"
              >
                <option value="google_drive">Google Drive Link</option>
                <option value="uploaded_file">Direct File URL</option>
                <option value="external_link">Authorized External Link</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="man-del-url" className="block text-xs text-violet-100/75">Private Delivery URL (server-only)</label>
              <input
                id="man-del-url"
                type="url"
                required
                value={deliveryUrl}
                onChange={(e) => setDeliveryUrl(e.target.value)}
                placeholder="https://drive.google.com/..."
                className="mt-1 h-10 w-full rounded-lg border border-violet-300/20 bg-black/35 px-3 font-mono text-xs text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="man-tags" className="block text-xs text-violet-100/75">Tags (comma separated)</label>
              <input
                id="man-tags"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="wallpaper, dark, mobile"
                className="mt-1 h-10 w-full rounded-lg border border-violet-300/20 bg-black/35 px-3 text-sm text-white"
              />
            </div>
            <div>
              <label htmlFor="man-compat" className="block text-xs text-violet-100/75">Compatibility</label>
              <input
                id="man-compat"
                value={compatibility}
                onChange={(e) => setCompatibility(e.target.value)}
                placeholder="iOS, Android, Notion"
                className="mt-1 h-10 w-full rounded-lg border border-violet-300/20 bg-black/35 px-3 text-sm text-white"
              />
            </div>
          </div>

          <div>
            <label htmlFor="man-inst" className="block text-xs text-violet-100/75">Instructions</label>
            <input
              id="man-inst"
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="How customers should use this digital download."
              className="mt-1 h-10 w-full rounded-lg border border-violet-300/20 bg-black/35 px-3 text-sm text-white"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-violet-300/25 px-4 text-xs text-violet-100 hover:bg-white/5">
              <Upload className="h-3.5 w-3.5" />
              {previewDataUrl ? 'Preview image attached' : 'Upload Main Preview Image'}
              <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handlePreviewFile} />
            </label>

            <button
              type="submit"
              disabled={savingManual}
              className="h-10 rounded-lg bg-white px-6 text-sm font-semibold text-[#080510] hover:bg-violet-100 disabled:opacity-50 cursor-pointer"
            >
              {savingManual ? 'Publishing...' : 'Publish Product'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
