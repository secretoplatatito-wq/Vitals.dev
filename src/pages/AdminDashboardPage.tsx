import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Coins,
  CreditCard,
  FolderPlus,
  LayoutDashboard,
  LifeBuoy,
  Package,
  RefreshCw,
  Send,
  Settings,
  Shield,
  ShoppingCart,
  Trash2,
  Truck,
  Upload,
  Users,
  MessageSquarePlus,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiFetch, ApiError } from '../services/api';
import { formatPhp, formatPoints, PRODUCT_STATUSES, slugify } from '../shared/marketplace';
import type {
  AdminProduct,
  AnalyticsSummary,
  BlogPost,
  Category,
  NotificationLogEntry,
  OrderRecord,
  PointsTransaction,
  ProductRequest,
  ProductRequestStatus,
  ProductStatus,
  SupportRequest,
  SupportRequestStatus,
  WebsiteSettings,
} from '../shared/types';
import { UploadProductPanel } from './admin/UploadProductPanel';
import { SecurityCenterPanel } from './admin/SecurityCenterPanel';

type SectionId =
  | 'overview'
  | 'products'
  | 'upload'
  | 'categories'
  | 'orders'
  | 'customers'
  | 'points'
  | 'delivery'
  | 'support'
  | 'requests'
  | 'blog'
  | 'analytics'
  | 'settings'
  | 'telegram'
  | 'payments'
  | 'security';

const SECTIONS: Array<{ id: SectionId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'products', label: 'Products', icon: Package },
  { id: 'upload', label: 'Upload Product', icon: Upload },
  { id: 'categories', label: 'Categories', icon: FolderPlus },
  { id: 'orders', label: 'Orders', icon: ShoppingCart },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'points', label: 'Points', icon: Coins },
  { id: 'delivery', label: 'Delivery', icon: Truck },
  { id: 'support', label: 'Support Requests', icon: LifeBuoy },
  { id: 'requests', label: 'Product Requests', icon: MessageSquarePlus },
  { id: 'blog', label: 'Blog Manager', icon: BookOpen },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'settings', label: 'Website Settings', icon: Settings },
  { id: 'telegram', label: 'Telegram Settings', icon: Send },
  { id: 'payments', label: 'Payment Settings', icon: CreditCard },
  { id: 'security', label: 'Security Center', icon: Shield },
];

interface AdminCustomerRow {
  id: string;
  email: string;
  displayName: string;
  pointsBalanceHalf: number;
  orderCount: number;
  totalSpentPhp: number;
  createdAt: string;
}

export function AdminDashboardPage() {
  const { user, setUser, settings, setSettings, navigate, refreshCatalog, toast } = useApp();
  const [section, setSection] = useState<SectionId>('overview');
  const [loading, setLoading] = useState(true);

  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [adminProducts, setAdminProducts] = useState<AdminProduct[]>([]);
  const [adminCategories, setAdminCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [customers, setCustomers] = useState<AdminCustomerRow[]>([]);
  const [pointsTx, setPointsTx] = useState<PointsTransaction[]>([]);
  const [supportReqs, setSupportReqs] = useState<SupportRequest[]>([]);
  const [productReqs, setProductReqs] = useState<ProductRequest[]>([]);
  const [blogPosts, setBlogPosts] = useState<BlogPost[]>([]);
  const [tgInfo, setTgInfo] = useState<{ configured: boolean; logs: NotificationLogEntry[] }>({
    configured: false,
    logs: [],
  });
  const [settingsForm, setSettingsForm] = useState<WebsiteSettings | null>(null);

  // Category creation state
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [newCatColor, setNewCatColor] = useState('#a78bfa');

  // Blog creation state
  const [postTitle, setPostTitle] = useState('');
  const [postCat, setPostCat] = useState('Announcements');
  const [postContent, setPostContent] = useState('');
  const [postStatus, setPostStatus] = useState<'published' | 'draft'>('published');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (dateFrom) params.set('from', dateFrom);
      if (dateTo) params.set('to', dateTo);
      const q = params.toString() ? `?${params.toString()}` : '';

      const [ov, pr, ca, or, cu, pt, sr, rq, bl, tg] = await Promise.all([
        apiFetch<{ analytics: AnalyticsSummary }>(`/api/admin/overview${q}`),
        apiFetch<{ products: AdminProduct[] }>('/api/admin/products'),
        apiFetch<{ categories: Category[] }>('/api/admin/categories'),
        apiFetch<{ orders: OrderRecord[] }>('/api/admin/orders'),
        apiFetch<{ customers: AdminCustomerRow[] }>('/api/admin/customers'),
        apiFetch<{ transactions: PointsTransaction[] }>('/api/admin/points'),
        apiFetch<{ requests: SupportRequest[] }>('/api/admin/support-requests'),
        apiFetch<{ requests: ProductRequest[] }>('/api/admin/product-requests'),
        apiFetch<{ posts: BlogPost[] }>('/api/admin/blog'),
        apiFetch<{ configured: boolean; logs: NotificationLogEntry[] }>('/api/admin/telegram'),
      ]);
      setAnalytics(ov.analytics);
      setAdminProducts(pr.products);
      setAdminCategories(ca.categories);
      setOrders(or.orders);
      setCustomers(cu.customers);
      setPointsTx(pt.transactions);
      setSupportReqs(sr.requests);
      setProductReqs(rq.requests);
      setBlogPosts(bl.posts);
      setTgInfo(tg);
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Unable to load admin data.', 'error');
    } finally {
      setLoading(false);
    }
  }, [dateFrom, dateTo, toast]);

  useEffect(() => {
    if (user?.role === 'admin') {
      loadAll();
    }
  }, [user, loadAll]);

  useEffect(() => {
    if (settings) setSettingsForm({ ...settings });
  }, [settings]);

  // Strict frontend guard (server independently enforces requireAdmin on every /api/admin/* route!)
  if (!user || user.role !== 'admin') {
    return (
      <div className="relative z-10 mx-auto max-w-xl px-5 py-24 text-center">
        <h1 className="font-display text-3xl font-bold text-white">Administrator access required</h1>
        <p className="mt-2 text-sm text-violet-100/65">
          Only the authenticated vital.dev owner account can access the control center.
        </p>
        <button
          type="button"
          onClick={() => navigate('/account')}
          className="mt-6 h-10 rounded-lg bg-white px-5 text-sm font-semibold text-[#080510] cursor-pointer"
        >
          Go to Account Sign-In
        </button>
      </div>
    );
  }

  const updateProduct = async (id: string, patch: Record<string, unknown>) => {
    try {
      await apiFetch(`/api/admin/products/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
      await Promise.all([loadAll(), refreshCatalog()]);
      toast('Product updated.', 'success');
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Update failed.', 'error');
    }
  };

  const toggleDeleteProduct = async (p: AdminProduct) => {
    try {
      if (p.isDeleted) {
        await apiFetch(`/api/admin/products/${p.id}/restore`, { method: 'POST' });
        toast('Product restored.', 'success');
      } else {
        await apiFetch(`/api/admin/products/${p.id}`, { method: 'DELETE' });
        toast('Product archived.', 'info');
      }
      await Promise.all([loadAll(), refreshCatalog()]);
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Action failed.', 'error');
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/categories', {
        method: 'POST',
        body: JSON.stringify({
          name: newCatName,
          slug: slugify(newCatName),
          description: newCatDesc,
          primaryColor: newCatColor,
          secondaryColor: '#6d28d9',
          backgroundColor: '#07030f',
        }),
      });
      setNewCatName('');
      setNewCatDesc('');
      await Promise.all([loadAll(), refreshCatalog()]);
      toast('Category created.', 'success');
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not create category.', 'error');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settingsForm) return;
    try {
      const res = await apiFetch<{ settings: WebsiteSettings }>('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify(settingsForm),
      });
      setSettings(res.settings);
      toast('Website settings saved.', 'success');
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not save settings.', 'error');
    }
  };

  const handleResetBeta = async () => {
    try {
      const res = await apiFetch<{ settings: WebsiteSettings }>('/api/admin/settings/reset-beta', {
        method: 'POST',
      });
      setSettings(res.settings);
      toast('Beta notification reset — visitors will see it again.', 'success');
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Reset failed.', 'error');
    }
  };

  const maxDaily = Math.max(
    1,
    ...(analytics?.dailySeries.map((d) => Math.max(d.visits, d.purchases, d.captchaFailures)) || [1]),
  );

  return (
    <div className="relative z-10 mx-auto max-w-7xl px-5 py-10 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-violet-300/12 pb-6">
        <div>
          <p className="text-xs font-medium text-violet-300">Owner Control Center</p>
          <h1 className="mt-0.5 font-display text-3xl font-bold text-white">vital.dev Admin</h1>
        </div>
        <button
          type="button"
          onClick={loadAll}
          className="inline-flex h-9 items-center gap-2 rounded-lg border border-violet-300/20 px-3.5 text-xs font-medium text-violet-100 hover:bg-white/5 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Data
        </button>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
        {/* Sidebar Navigation (all 15 requested sections) */}
        <aside className="lg:col-span-3 rounded-2xl border border-violet-300/15 bg-[#0c0817]/80 p-3">
          <nav aria-label="Admin sections" className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-1">
            {SECTIONS.map((s) => {
              const Icon = s.icon;
              const active = section === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSection(s.id)}
                  className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-violet-500/25 text-white'
                      : 'text-violet-100/65 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{s.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Panel */}
        <div className="lg:col-span-9 min-w-0">
          {section === 'overview' && analytics && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {[
                  { label: 'Verified Visits', value: analytics.verifiedVisits },
                  { label: 'Confirmed Purchases', value: analytics.confirmedPurchases },
                  { label: 'Net Revenue', value: formatPhp(analytics.netRevenuePhp) },
                  { label: 'Points Awarded', value: `${formatPoints(analytics.totalPointsAwardedHalf)} pts` },
                ].map((k) => (
                  <div key={k.label} className="rounded-xl border border-violet-300/15 bg-[#0c0817]/80 p-5">
                    <p className="text-xs text-violet-100/55">{k.label}</p>
                    <p className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">{k.value}</p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div className="rounded-xl border border-violet-300/15 bg-[#0c0817]/80 p-4">
                  <p className="text-xs text-violet-100/55">Products</p>
                  <p className="mt-1 font-mono text-lg font-semibold text-white tabular-nums">{adminProducts.filter((p) => !p.isDeleted).length}</p>
                </div>
                <div className="rounded-xl border border-violet-300/15 bg-[#0c0817]/80 p-4">
                  <p className="text-xs text-violet-100/55">Categories</p>
                  <p className="mt-1 font-mono text-lg font-semibold text-white tabular-nums">{adminCategories.length}</p>
                </div>
                <div className="rounded-xl border border-violet-300/15 bg-[#0c0817]/80 p-4">
                  <p className="text-xs text-violet-100/55">Failed CAPTCHA Attempts</p>
                  <p className="mt-1 font-mono text-lg font-semibold text-amber-300 tabular-nums">{analytics.captchaFailures}</p>
                </div>
                <div className="rounded-xl border border-violet-300/15 bg-[#0c0817]/80 p-4">
                  <p className="text-xs text-violet-100/55">Delivery Failures</p>
                  <p className="mt-1 font-mono text-lg font-semibold text-rose-300 tabular-nums">{analytics.failedDeliveries}</p>
                </div>
              </div>

              <div className="rounded-2xl border border-violet-300/15 bg-[#0c0817]/80 p-6">
                <h2 className="font-display text-lg font-semibold text-white">Recent Orders</h2>
                {orders.length === 0 ? (
                  <p className="mt-3 text-xs text-violet-100/55">No orders recorded yet. Real customer purchases appear here.</p>
                ) : (
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-violet-300/12 text-violet-100/55">
                        <tr>
                          <th className="py-2 pr-4">Order</th>
                          <th className="py-2 pr-4">Product</th>
                          <th className="py-2 pr-4">Amount</th>
                          <th className="py-2">State</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-violet-300/8">
                        {orders.slice(0, 6).map((o) => (
                          <tr key={o.id}>
                            <td className="py-2.5 pr-4 font-mono text-violet-200">{o.id}</td>
                            <td className="py-2.5 pr-4 text-white">{o.productName}</td>
                            <td className="py-2.5 pr-4 font-mono text-white tabular-nums">{formatPhp(o.amountPhp)}</td>
                            <td className="py-2.5 font-mono text-violet-200">{o.state}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {section === 'products' && (
            <div className="rounded-2xl border border-violet-300/15 bg-[#0c0817]/80 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-violet-300/12 text-violet-100/55">
                  <tr>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Price</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Sales</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-violet-300/8">
                  {adminProducts.map((p) => (
                    <tr key={p.id} className={p.isDeleted ? 'opacity-50' : ''}>
                      <td className="px-4 py-3">
                        <p className="font-medium text-white">{p.name}</p>
                        <p className="font-mono text-[10px] text-violet-200/50">{p.id}</p>
                      </td>
                      <td className="px-4 py-3 text-violet-100/75">{p.categorySlug}</td>
                      <td className="px-4 py-3 font-mono text-white tabular-nums">{formatPhp(p.pricePhp)}</td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={`Status for ${p.name}`}
                          value={p.status}
                          onChange={(e) => updateProduct(p.id, { status: e.target.value as ProductStatus })}
                          className="rounded border border-violet-300/20 bg-[#07040d] px-2 py-1 text-[11px] text-white"
                        >
                          {PRODUCT_STATUSES.map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 font-mono text-white tabular-nums">{p.purchaseCount}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => toggleDeleteProduct(p)}
                          className="text-xs text-rose-300 hover:text-rose-200 cursor-pointer"
                        >
                          {p.isDeleted ? 'Restore' : 'Archive'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {section === 'upload' && (
            <UploadProductPanel
              categories={adminCategories}
              existingProductIds={adminProducts.map((p) => p.id)}
              onUploaded={async () => {
                await Promise.all([loadAll(), refreshCatalog()]);
              }}
              toast={toast}
            />
          )}

          {section === 'categories' && (
            <div className="space-y-6">
              <form
                onSubmit={handleCreateCategory}
                className="rounded-2xl border border-violet-300/15 bg-[#0c0817]/80 p-5 grid grid-cols-1 gap-3 sm:grid-cols-12 items-end"
              >
                <div className="sm:col-span-3">
                  <label htmlFor="adm-cat-name" className="block text-xs text-violet-100/70">Name</label>
                  <input
                    id="adm-cat-name"
                    required
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="e.g. Icons"
                    className="mt-1 h-9 w-full rounded-lg border border-violet-300/20 bg-black/35 px-3 text-xs text-white"
                  />
                </div>
                <div className="sm:col-span-5">
                  <label htmlFor="adm-cat-desc" className="block text-xs text-violet-100/70">Description</label>
                  <input
                    id="adm-cat-desc"
                    value={newCatDesc}
                    onChange={(e) => setNewCatDesc(e.target.value)}
                    placeholder="Short category description"
                    className="mt-1 h-9 w-full rounded-lg border border-violet-300/20 bg-black/35 px-3 text-xs text-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="adm-cat-col" className="block text-xs text-violet-100/70">Accent</label>
                  <input
                    id="adm-cat-col"
                    type="color"
                    value={newCatColor}
                    onChange={(e) => setNewCatColor(e.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-violet-300/20 bg-black/35 p-1"
                  />
                </div>
                <button
                  type="submit"
                  className="sm:col-span-2 h-9 rounded-lg bg-white text-xs font-semibold text-[#080510] cursor-pointer"
                >
                  + Add
                </button>
              </form>

              <div className="rounded-2xl border border-violet-300/15 bg-[#0c0817]/80 divide-y divide-violet-300/10">
                {adminCategories.map((c) => (
                  <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-xs">
                    <div className="flex items-center gap-3">
                      <span
                        className="h-4 w-4 rounded border border-white/20"
                        style={{ backgroundColor: c.theme.primaryColor }}
                      />
                      <div>
                        <p className="font-medium text-white">{c.name}</p>
                        <p className="font-mono text-[10px] text-violet-200/50">{c.slug}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/admin/categories/${c.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ isVisible: !c.isVisible }),
                          });
                          await Promise.all([loadAll(), refreshCatalog()]);
                        }}
                        className="text-violet-300 hover:text-white cursor-pointer"
                      >
                        {c.isVisible ? 'Hide' : 'Publish'}
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete category ${c.name}`}
                        onClick={async () => {
                          try {
                            await apiFetch(`/api/admin/categories/${c.id}`, { method: 'DELETE' });
                            await Promise.all([loadAll(), refreshCatalog()]);
                            toast('Category deleted.', 'info');
                          } catch (err) {
                            toast(err instanceof ApiError ? err.message : 'Cannot delete category.', 'error');
                          }
                        }}
                        className="text-rose-300 hover:text-rose-200 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {(section === 'orders' || section === 'delivery') && (
            <div className="rounded-2xl border border-violet-300/15 bg-[#0c0817]/80 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-violet-300/12 text-violet-100/55">
                  <tr>
                    <th className="px-4 py-3">Order</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">State</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-violet-300/8">
                  {orders.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-violet-100/55">
                        No orders yet.
                      </td>
                    </tr>
                  ) : (
                    orders.map((o) => (
                      <tr key={o.id}>
                        <td className="px-4 py-3 font-mono text-violet-200">{o.id}</td>
                        <td className="px-4 py-3 text-violet-100/80">{o.customerName}</td>
                        <td className="px-4 py-3 text-white">{o.productName}</td>
                        <td className="px-4 py-3 font-mono text-white tabular-nums">{formatPhp(o.amountPhp)}</td>
                        <td className="px-4 py-3 font-mono text-violet-200">{o.state}</td>
                        <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                          {o.state === 'PENDING_PAYMENT' && (
                            <>
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiFetch(`/api/admin/orders/${o.id}/verify-payment`, {
                                    method: 'POST',
                                    body: JSON.stringify({ providerRef: `SBX-${Date.now()}` }),
                                  });
                                  await loadAll();
                                  toast(`Order ${o.id} verified & delivered.`, 'success');
                                }}
                                className="text-emerald-300 hover:text-emerald-200 cursor-pointer"
                              >
                                Verify &amp; Deliver
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiFetch(`/api/admin/orders/${o.id}/verify-payment`, {
                                    method: 'POST',
                                    body: JSON.stringify({ simulateDeliveryFailure: true }),
                                  });
                                  await loadAll();
                                  toast(`Order ${o.id} confirmed with simulated delivery failure.`, 'info');
                                }}
                                className="text-amber-300 hover:text-amber-200 cursor-pointer"
                              >
                                Verify (Fail Del.)
                              </button>
                            </>
                          )}
                          {o.state === 'DELIVERY_FAILED' && (
                            <button
                              type="button"
                              onClick={async () => {
                                await apiFetch(`/api/admin/orders/${o.id}/mark-delivery`, {
                                  method: 'POST',
                                  body: JSON.stringify({ action: 'deliver' }),
                                });
                                await loadAll();
                                toast(`Delivery restored for ${o.id}.`, 'success');
                              }}
                              className="text-emerald-300 hover:text-emerald-200 cursor-pointer"
                            >
                              Retry Deliver
                            </button>
                          )}
                          {o.paymentStatus === 'CONFIRMED' && o.state !== 'REFUNDED' && (
                            <button
                              type="button"
                              onClick={async () => {
                                await apiFetch(`/api/admin/orders/${o.id}/refund`, { method: 'POST' });
                                await loadAll();
                                toast(`Refund processed & points reversed for ${o.id}.`, 'info');
                              }}
                              className="text-rose-300 hover:text-rose-200 cursor-pointer"
                            >
                              Refund
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {section === 'customers' && (
            <div className="rounded-2xl border border-violet-300/15 bg-[#0c0817]/80 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-violet-300/12 text-violet-100/55">
                  <tr>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Orders</th>
                    <th className="px-4 py-3">Spent</th>
                    <th className="px-4 py-3 text-right">Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-violet-300/8">
                  {customers.length === 0 ? (
                    <tr><td colSpan={5} className="px-4 py-10 text-center text-violet-100/55">No registered customers yet.</td></tr>
                  ) : (
                    customers.map((c) => (
                      <tr key={c.id}>
                        <td className="px-4 py-3 font-medium text-white">{c.displayName}</td>
                        <td className="px-4 py-3 text-violet-100/70">{c.email}</td>
                        <td className="px-4 py-3 font-mono text-white tabular-nums">{c.orderCount}</td>
                        <td className="px-4 py-3 font-mono text-white tabular-nums">{formatPhp(c.totalSpentPhp)}</td>
                        <td className="px-4 py-3 text-right font-mono text-violet-200 tabular-nums">{formatPoints(c.pointsBalanceHalf)} pts</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {section === 'points' && (
            <div className="rounded-2xl border border-violet-300/15 bg-[#0c0817]/80 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-violet-300/12 text-violet-100/55">
                  <tr>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Order</th>
                    <th className="px-4 py-3">Description</th>
                    <th className="px-4 py-3 text-right">Delta</th>
                    <th className="px-4 py-3 text-right">Balance After</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-violet-300/8">
                  {pointsTx.length === 0 ? (
                    <tr><td colSpan={5} className="px-4 py-10 text-center text-violet-100/55">No points ledger entries yet.</td></tr>
                  ) : (
                    pointsTx.map((t) => (
                      <tr key={t.id}>
                        <td className="px-4 py-3 font-mono text-violet-200">{t.type}</td>
                        <td className="px-4 py-3 font-mono text-violet-200/70">{t.orderId || '—'}</td>
                        <td className="px-4 py-3 text-white">{t.description}</td>
                        <td className={`px-4 py-3 text-right font-mono tabular-nums ${t.deltaHalf >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                          {t.deltaHalf >= 0 ? '+' : ''}{formatPoints(t.deltaHalf)} pts
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-white tabular-nums">{formatPoints(t.balanceAfterHalf)} pts</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {section === 'support' && (
            <div className="space-y-3">
              {supportReqs.length === 0 ? (
                <div className="rounded-2xl border border-violet-300/15 bg-[#0c0817]/80 p-10 text-center text-xs text-violet-100/55">
                  No failed-delivery support requests submitted.
                </div>
              ) : (
                supportReqs.map((sr) => (
                  <div key={sr.id} className="rounded-2xl border border-violet-300/15 bg-[#0c0817]/80 p-5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs text-violet-300">{sr.id} · {sr.orderId}</span>
                      <select
                        aria-label={`Status for ${sr.id}`}
                        value={sr.status}
                        onChange={async (e) => {
                          await apiFetch(`/api/admin/support-requests/${sr.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ status: e.target.value as SupportRequestStatus }),
                          });
                          await loadAll();
                          toast('Support request status updated.', 'success');
                        }}
                        className="rounded border border-violet-300/20 bg-[#07040d] px-2 py-1 text-xs text-white"
                      >
                        {(['SUBMITTED', 'RECEIVED', 'UNDER REVIEW', 'RESOLVED'] as const).map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </div>
                    <p className="text-sm font-medium text-white">{sr.productName} — {sr.customerName}</p>
                    <p className="text-xs text-violet-100/70">{sr.issueDescription}</p>
                  </div>
                ))
              )}
            </div>
          )}

          {section === 'requests' && (
            <div className="space-y-3">
              {productReqs.length === 0 ? (
                <div className="rounded-2xl border border-violet-300/15 bg-[#0c0817]/80 p-10 text-center text-xs text-violet-100/55">
                  No product suggestions yet.
                </div>
              ) : (
                productReqs.map((pr) => (
                  <div key={pr.id} className="rounded-2xl border border-violet-300/15 bg-[#0c0817]/80 p-5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs text-violet-300">{pr.id} · {pr.categorySlug}</span>
                      <select
                        aria-label={`Status for ${pr.id}`}
                        value={pr.status}
                        onChange={async (e) => {
                          await apiFetch(`/api/admin/product-requests/${pr.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ status: e.target.value as ProductRequestStatus }),
                          });
                          await loadAll();
                          toast('Product request updated.', 'success');
                        }}
                        className="rounded border border-violet-300/20 bg-[#07040d] px-2 py-1 text-xs text-white"
                      >
                        {(['NEW', 'REVIEWING', 'PLANNED', 'PUBLISHED', 'DECLINED'] as const).map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </div>
                    <p className="text-sm font-medium text-white">{pr.productName} — by {pr.requesterName}</p>
                    <p className="text-xs text-violet-100/70">{pr.description}</p>
                  </div>
                ))
              )}
            </div>
          )}

          {section === 'blog' && (
            <div className="space-y-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/api/admin/blog', {
                    method: 'POST',
                    body: JSON.stringify({ title: postTitle, category: postCat, content: postContent, status: postStatus }),
                  });
                  setPostTitle('');
                  setPostContent('');
                  await loadAll();
                  toast('Blog post saved.', 'success');
                }}
                className="rounded-2xl border border-violet-300/15 bg-[#0c0817]/80 p-5 space-y-3"
              >
                <h3 className="font-display text-base font-semibold text-white">New Article</h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input
                    required
                    value={postTitle}
                    onChange={(e) => setPostTitle(e.target.value)}
                    placeholder="Article title"
                    className="sm:col-span-2 h-9 rounded-lg border border-violet-300/20 bg-black/35 px-3 text-xs text-white"
                  />
                  <input
                    value={postCat}
                    onChange={(e) => setPostCat(e.target.value)}
                    placeholder="Category"
                    className="h-9 rounded-lg border border-violet-300/20 bg-black/35 px-3 text-xs text-white"
                  />
                </div>
                <textarea
                  required
                  rows={4}
                  value={postContent}
                  onChange={(e) => setPostContent(e.target.value)}
                  placeholder="Write article content..."
                  className="w-full rounded-lg border border-violet-300/20 bg-black/35 px-3 py-2 text-xs text-white"
                />
                <div className="flex items-center justify-between">
                  <select
                    value={postStatus}
                    onChange={(e) => setPostStatus(e.target.value as 'published' | 'draft')}
                    className="h-9 rounded-lg border border-violet-300/20 bg-[#07040d] px-3 text-xs text-white"
                  >
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                  </select>
                  <button type="submit" className="h-9 rounded-lg bg-white px-5 text-xs font-semibold text-[#080510] cursor-pointer">
                    Save Post
                  </button>
                </div>
              </form>

              <div className="rounded-2xl border border-violet-300/15 bg-[#0c0817]/80 divide-y divide-violet-300/10">
                {blogPosts.map((b) => (
                  <div key={b.id} className="flex items-center justify-between gap-3 px-5 py-3.5 text-xs">
                    <div>
                      <p className="font-medium text-white">{b.title}</p>
                      <p className="text-violet-200/55">{b.category} · {b.status}</p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/admin/blog/${b.id}`, { method: 'DELETE' });
                        await loadAll();
                        toast('Post deleted.', 'info');
                      }}
                      className="text-rose-300 hover:text-rose-200 cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {section === 'analytics' && analytics && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-violet-300/15 bg-[#0c0817]/80 p-4">
                <div>
                  <label htmlFor="an-from" className="block text-[11px] text-violet-100/60">From</label>
                  <input id="an-from" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="mt-1 h-9 rounded-lg border border-violet-300/20 bg-black/35 px-3 text-xs text-white" />
                </div>
                <div>
                  <label htmlFor="an-to" className="block text-[11px] text-violet-100/60">To</label>
                  <input id="an-to" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="mt-1 h-9 rounded-lg border border-violet-300/20 bg-black/35 px-3 text-xs text-white" />
                </div>
                <button type="button" onClick={loadAll} className="h-9 rounded-lg bg-white px-4 text-xs font-semibold text-[#080510] cursor-pointer">
                  Apply Filter
                </button>
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                {[
                  { label: 'Web Visits (Verified)', value: analytics.verifiedVisits },
                  { label: 'Web Purchases (Confirmed)', value: analytics.confirmedPurchases },
                  { label: 'Failed CAPTCHA Attempts', value: analytics.captchaFailures },
                  { label: 'Failed to Deliver', value: analytics.failedDeliveries },
                  { label: 'Page Reloads', value: analytics.pageReloads },
                  { label: 'Points Distributed', value: `${formatPoints(analytics.totalPointsAwardedHalf)} pts` },
                ].map((m) => (
                  <div key={m.label} className="rounded-xl border border-violet-300/15 bg-[#0c0817]/80 p-5">
                    <p className="text-xs text-violet-100/55">{m.label}</p>
                    <p className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">{m.value}</p>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-violet-300/15 bg-[#0c0817]/80 p-6">
                <h3 className="font-display text-base font-semibold text-white">Daily Activity Chart</h3>
                {analytics.dailySeries.length === 0 ? (
                  <p className="mt-4 text-xs text-violet-100/55">No events recorded in this date range yet. No fake analytics are generated.</p>
                ) : (
                  <div className="mt-6 flex h-44 items-end gap-4 overflow-x-auto pb-2">
                    {analytics.dailySeries.map((row) => (
                      <div key={row.date} className="flex flex-col items-center gap-2 min-w-[64px]">
                        <div className="flex h-32 items-end gap-1.5">
                          <div title={`Visits: ${row.visits}`} className="w-3 rounded-t bg-violet-400" style={{ height: `${Math.max(4, (row.visits / maxDaily) * 100)}%` }} />
                          <div title={`Purchases: ${row.purchases}`} className="w-3 rounded-t bg-emerald-400" style={{ height: `${Math.max(4, (row.purchases / maxDaily) * 100)}%` }} />
                          <div title={`CAPTCHA Failures: ${row.captchaFailures}`} className="w-3 rounded-t bg-amber-400" style={{ height: `${Math.max(4, (row.captchaFailures / maxDaily) * 100)}%` }} />
                        </div>
                        <span className="font-mono text-[10px] text-violet-100/60">{row.date.slice(5)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-violet-300/15 bg-[#0c0817]/80 p-6">
                <h3 className="font-display text-base font-semibold text-white">Purchases by Product</h3>
                {analytics.productPurchases.length === 0 ? (
                  <p className="mt-3 text-xs text-violet-100/55">No confirmed purchases yet.</p>
                ) : (
                  <ul className="mt-3 divide-y divide-violet-300/10 text-xs">
                    {analytics.productPurchases.map((p) => (
                      <li key={p.productId} className="flex items-center justify-between py-2.5">
                        <span className="text-white">{p.productName}</span>
                        <span className="font-mono text-violet-200 tabular-nums">{p.count} orders · {formatPhp(p.revenuePhp)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {section === 'settings' && settingsForm && (
            <form onSubmit={handleSaveSettings} className="rounded-2xl border border-violet-300/15 bg-[#0c0817]/80 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-lg font-semibold text-white">Website &amp; Beta Settings</h3>
                <button
                  type="button"
                  onClick={handleResetBeta}
                  className="h-8 rounded-lg border border-amber-400/35 px-3 text-xs text-amber-200 hover:bg-amber-500/10 cursor-pointer"
                >
                  Reset Beta Acceptance
                </button>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="set-ver" className="block text-xs text-violet-100/70">Beta Version</label>
                  <input id="set-ver" value={settingsForm.betaVersion} onChange={(e) => setSettingsForm({ ...settingsForm, betaVersion: e.target.value })} className="mt-1 h-9 w-full rounded-lg border border-violet-300/20 bg-black/35 px-3 font-mono text-xs text-white" />
                </div>
                <div>
                  <label htmlFor="set-status" className="block text-xs text-violet-100/70">Status Label</label>
                  <input id="set-status" value={settingsForm.betaStatus} onChange={(e) => setSettingsForm({ ...settingsForm, betaStatus: e.target.value })} className="mt-1 h-9 w-full rounded-lg border border-violet-300/20 bg-black/35 px-3 text-xs text-white" />
                </div>
                <label className="flex items-center gap-2 pt-5 text-xs text-violet-100">
                  <input type="checkbox" checked={settingsForm.betaEnabled} onChange={(e) => setSettingsForm({ ...settingsForm, betaEnabled: e.target.checked })} />
                  Show Beta Dialog
                </label>
              </div>
              <div>
                <label htmlFor="set-ann" className="block text-xs text-violet-100/70">Beta Announcement Message</label>
                <textarea id="set-ann" rows={3} value={settingsForm.betaAnnouncement} onChange={(e) => setSettingsForm({ ...settingsForm, betaAnnouncement: e.target.value })} className="mt-1 w-full rounded-lg border border-violet-300/20 bg-black/35 px-3 py-2 text-xs text-white" />
              </div>
              <div>
                <label htmlFor="set-head" className="block text-xs text-violet-100/70">Homepage Headline</label>
                <input id="set-head" value={settingsForm.siteHeadline} onChange={(e) => setSettingsForm({ ...settingsForm, siteHeadline: e.target.value })} className="mt-1 h-9 w-full rounded-lg border border-violet-300/20 bg-black/35 px-3 text-xs text-white" />
              </div>
              <div className="border-t border-violet-300/12 pt-4 space-y-3">
                <label className="flex items-center gap-2 text-xs text-violet-100">
                  <input type="checkbox" checked={settingsForm.publicContactEnabled} onChange={(e) => setSettingsForm({ ...settingsForm, publicContactEnabled: e.target.checked })} />
                  Publish optional contact method on Contact page (disabled by default)
                </label>
                {settingsForm.publicContactEnabled && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input value={settingsForm.publicContactLabel} onChange={(e) => setSettingsForm({ ...settingsForm, publicContactLabel: e.target.value })} placeholder="Label (e.g. Email)" className="h-9 rounded-lg border border-violet-300/20 bg-black/35 px-3 text-xs text-white" />
                    <input value={settingsForm.publicContactValue} onChange={(e) => setSettingsForm({ ...settingsForm, publicContactValue: e.target.value })} placeholder="Public value" className="h-9 rounded-lg border border-violet-300/20 bg-black/35 px-3 text-xs text-white" />
                  </div>
                )}
              </div>
              <button type="submit" className="h-10 rounded-lg bg-white px-6 text-xs font-semibold text-[#080510] cursor-pointer">
                Save Settings
              </button>
            </form>
          )}

          {section === 'telegram' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-violet-300/15 bg-[#0c0817]/80 p-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="font-display text-lg font-semibold text-white">Telegram Admin Bot</h3>
                  <p className="mt-1 text-xs text-violet-100/65">
                    Status: {tgInfo.configured ? 'Connected via server secrets' : 'Awaiting server Telegram bot credentials'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch('/api/admin/telegram/test', { method: 'POST' });
                    await loadAll();
                    toast(
                      tgInfo.configured
                        ? 'Stats notification dispatched to Telegram.'
                        : 'Logged locally (awaiting Telegram bot credentials).',
                      'info',
                    );
                  }}
                  className="h-9 rounded-lg bg-white px-4 text-xs font-semibold text-[#080510] cursor-pointer"
                >
                  Send /stats Test
                </button>
              </div>
              <div className="rounded-2xl border border-violet-300/15 bg-[#0c0817]/80 divide-y divide-violet-300/10">
                {tgInfo.logs.length === 0 ? (
                  <p className="p-6 text-xs text-violet-100/55">No notifications queued yet.</p>
                ) : (
                  tgInfo.logs.map((l) => (
                    <div key={l.id} className="p-4 text-xs">
                      <div className="flex justify-between text-violet-200/70">
                        <span className="font-mono">{l.eventType}</span>
                        <span>{l.deliveryMode}</span>
                      </div>
                      <pre className="mt-2 whitespace-pre-wrap font-mono text-[11px] text-violet-100/80">{l.message}</pre>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {section === 'payments' && settingsForm && (
            <form onSubmit={handleSaveSettings} className="rounded-2xl border border-violet-300/15 bg-[#0c0817]/80 p-6 space-y-4">
              <h3 className="font-display text-lg font-semibold text-white">Payment Gateway Settings</h3>
              <p className="text-xs text-violet-100/65">
                Webhook endpoint for signed verification: <span className="font-mono text-white">POST /api/payments/webhook</span>. Configure your live merchant secret and webhook signing secret in server environment variables to switch out of Sandbox/Manual mode.
              </p>
              <div>
                <label htmlFor="pay-mode" className="block text-xs text-violet-100/70">Unconfigured Fallback Mode Label</label>
                <select id="pay-mode" value={settingsForm.paymentModeLabel} onChange={(e) => setSettingsForm({ ...settingsForm, paymentModeLabel: e.target.value as 'sandbox' | 'manual' })} className="mt-1 h-9 rounded-lg border border-violet-300/20 bg-[#07040d] px-3 text-xs text-white">
                  <option value="sandbox">Sandbox</option>
                  <option value="manual">Manual Verification</option>
                </select>
              </div>
              <div>
                <label htmlFor="pay-gcash" className="block text-xs text-violet-100/70">GCash Instructions</label>
                <textarea id="pay-gcash" rows={2} value={settingsForm.gcashInstructions} onChange={(e) => setSettingsForm({ ...settingsForm, gcashInstructions: e.target.value })} className="mt-1 w-full rounded-lg border border-violet-300/20 bg-black/35 px-3 py-2 text-xs text-white" />
              </div>
              <div>
                <label htmlFor="pay-shopee" className="block text-xs text-violet-100/70">ShopeePay Instructions</label>
                <textarea id="pay-shopee" rows={2} value={settingsForm.shopeepayInstructions} onChange={(e) => setSettingsForm({ ...settingsForm, shopeepayInstructions: e.target.value })} className="mt-1 w-full rounded-lg border border-violet-300/20 bg-black/35 px-3 py-2 text-xs text-white" />
              </div>
              <button type="submit" className="h-10 rounded-lg bg-white px-6 text-xs font-semibold text-[#080510] cursor-pointer">
                Save Payment Settings
              </button>
            </form>
          )}

          {section === 'security' && (
            <SecurityCenterPanel
              onSignOutRevoked={() => {
                setUser(null);
                navigate('/account');
              }}
              toast={toast}
            />
          )}
        </div>
      </div>
    </div>
  );
}
