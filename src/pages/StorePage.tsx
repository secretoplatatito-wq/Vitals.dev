import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ChevronDown, Plus, RotateCcw, Search } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { filterAndSortProducts, PRODUCT_STATUSES, type ProductFilterOptions } from '../shared/marketplace';
import { ProductCard } from '../components/ProductCard';
import { Reveal } from '../components/Reveal';
import { SplitMaskText } from '../components/motion/SplitMaskText';

export function StorePage() {
  const { categories, products, user, navigate, route, setActiveThemeBySlug } = useApp();

  const initialCategory = useMemo(() => {
    const qIdx = route.indexOf('?');
    if (qIdx === -1) return 'all';
    const params = new URLSearchParams(route.slice(qIdx + 1));
    return params.get('category') || 'all';
  }, [route]);

  const [query, setQuery] = useState('');
  const [categorySlug, setCategorySlug] = useState(initialCategory);
  const [status, setStatus] = useState('all');
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [sortBy, setSortBy] = useState<ProductFilterOptions['sortBy']>('featured');

  useEffect(() => {
    setCategorySlug(initialCategory);
  }, [initialCategory]);

  useEffect(() => {
    setActiveThemeBySlug(categorySlug === 'all' ? null : categorySlug);
    return () => setActiveThemeBySlug(null);
  }, [categorySlug, setActiveThemeBySlug]);

  const activeCategory = categories.find((c) => c.slug === categorySlug);

  const filtered = useMemo(
    () =>
      filterAndSortProducts(products, {
        query,
        categorySlug,
        status,
        maxPrice: maxPrice && Number(maxPrice) > 0 ? Number(maxPrice) : null,
        sortBy,
      }),
    [products, query, categorySlug, status, maxPrice, sortBy],
  );

  const resetFilters = () => {
    setQuery('');
    setCategorySlug('all');
    setStatus('all');
    setMaxPrice('');
    setSortBy('featured');
  };

  const hasFilters = Boolean(query || categorySlug !== 'all' || status !== 'all' || maxPrice);

  return (
    <div className="relative z-10 mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20">
      {/* Editorial header */}
      <div className="flex flex-wrap items-end justify-between gap-6 animate-hero">
        <div className="max-w-2xl">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#c4b5fd]/85">
            {activeCategory ? `Collection · ${activeCategory.name}` : 'Digital Catalog'}
          </p>
          <SplitMaskText
            as="h1"
            text={activeCategory ? activeCategory.name : 'Store'}
            className="mt-3 font-display text-4xl font-semibold tracking-[-0.035em] text-white sm:text-5xl"
          />
          <p className="mt-4 text-[15px] leading-relaxed text-[#a8a0c2]">
            {activeCategory
              ? activeCategory.description
              : 'Browse every published edition on vital.dev. Filter by category, status, or price — or search directly by keyword and tag.'}
          </p>
        </div>

        {user?.role === 'admin' && (
          <button
            type="button"
            onClick={() => navigate('/admin')}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-[#a78bfa]/40 bg-[#7c3aed]/14 px-5 text-xs font-medium text-[#ede9fe] transition-colors hover:bg-[#7c3aed]/25 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add / Edit Products
          </button>
        )}
      </div>

      {/* Category underline tab strip */}
      <div className="mt-10 flex items-center gap-6 overflow-x-auto border-b border-white/[0.08] pb-px">
        <button
          type="button"
          onClick={() => setCategorySlug('all')}
          className={`shrink-0 whitespace-nowrap border-b-2 pb-3 text-[13px] font-medium transition-colors cursor-pointer ${
            categorySlug === 'all'
              ? 'border-[#c4b5fd] text-white'
              : 'border-transparent text-[#968db2] hover:text-white'
          }`}
        >
          All
        </button>
        {categories.map((c) => {
          const active = categorySlug === c.slug;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategorySlug(c.slug)}
              className={`shrink-0 whitespace-nowrap border-b-2 pb-3 text-[13px] font-medium transition-colors cursor-pointer ${
                active
                  ? 'text-white'
                  : 'border-transparent text-[#968db2] hover:text-white'
              }`}
              style={active ? { borderColor: c.theme.primaryColor } : undefined}
            >
              {c.name}
            </button>
          );
        })}
      </div>

      {/* Open hairline-ruled filter controls */}
      <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-12">
        <div className="relative md:col-span-5">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8d84a9]" />
          <label htmlFor="store-search" className="sr-only">
            Search store
          </label>
          <input
            id="store-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products, tags, keywords..."
            className="h-11 w-full rounded-xl border border-white/[0.11] bg-[#0a0714]/75 pl-10 pr-3 text-sm text-white placeholder:text-[#7c7396] transition-colors focus:border-[#a78bfa]/60 focus:outline-none"
          />
        </div>

        <div className="relative md:col-span-2">
          <label htmlFor="store-category" className="sr-only">
            Filter by category
          </label>
          <select
            id="store-category"
            value={categorySlug}
            onChange={(e) => setCategorySlug(e.target.value)}
            className="h-11 w-full appearance-none rounded-xl border border-white/[0.11] bg-[#0a0714] px-3.5 pr-9 text-sm text-white focus:border-[#a78bfa]/60 focus:outline-none cursor-pointer"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8d84a9]" />
        </div>

        <div className="relative md:col-span-2">
          <label htmlFor="store-status" className="sr-only">
            Filter by status
          </label>
          <select
            id="store-status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="h-11 w-full appearance-none rounded-xl border border-white/[0.11] bg-[#0a0714] px-3.5 pr-9 text-sm text-white focus:border-[#a78bfa]/60 focus:outline-none cursor-pointer"
          >
            <option value="all">All Statuses</option>
            {PRODUCT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8d84a9]" />
        </div>

        <div className="md:col-span-1">
          <label htmlFor="store-max-price" className="sr-only">
            Maximum price in PHP
          </label>
          <input
            id="store-max-price"
            type="number"
            min={0}
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            placeholder="Max ₱"
            className="h-11 w-full rounded-xl border border-white/[0.11] bg-[#0a0714]/75 px-3 text-sm text-white placeholder:text-[#7c7396] focus:border-[#a78bfa]/60 focus:outline-none tabular-nums"
          />
        </div>

        <div className="relative md:col-span-2">
          <label htmlFor="store-sort" className="sr-only">
            Sort products
          </label>
          <select
            id="store-sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as ProductFilterOptions['sortBy'])}
            className="h-11 w-full appearance-none rounded-xl border border-white/[0.11] bg-[#0a0714] px-3.5 pr-9 text-sm text-white focus:border-[#a78bfa]/60 focus:outline-none cursor-pointer"
          >
            <option value="featured">Featured</option>
            <option value="newest">Recently Added</option>
            <option value="updated">Recently Updated</option>
            <option value="popular">Popular</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8d84a9]" />
        </div>
      </div>

      {/* Results count */}
      <div className="mt-6 flex items-center justify-between text-xs text-[#958cb0]">
        <span className="font-mono tabular-nums">
          {filtered.length} {filtered.length === 1 ? 'edition' : 'editions'}
        </span>
        {hasFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 text-[#c4b5fd] hover:text-white cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            Reset filters
          </button>
        )}
      </div>

      {/* Product Grid or Polished Empty State */}
      {filtered.length === 0 ? (
        <div className="mt-12 rounded-2xl border border-white/[0.09] bg-[#0a0714]/70 px-6 py-24 text-center">
          <h2 className="font-display text-2xl font-semibold text-white">No matching editions found</h2>
          <p className="mx-auto mt-2.5 max-w-md text-sm text-[#9e96b8]">
            We couldn&apos;t find anything matching your current search and filter selection. Reset your filters or suggest a new release.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex h-11 items-center rounded-full border border-white/[0.16] px-6 text-sm font-medium text-white hover:bg-white/[0.06] cursor-pointer"
            >
              Reset Filters
            </button>
            <button
              type="button"
              onClick={() => navigate('/request')}
              className="vital-btn-primary inline-flex h-11 items-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-[#06040d] hover:bg-[#ede9fe] cursor-pointer"
            >
              Request a Product
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((product, idx) => {
            const cat = categories.find((c) => c.slug === product.categorySlug);
            return (
              <Reveal key={product.id} delay={Math.min(idx * 45, 270)}>
                <ProductCard
                  product={product}
                  category={cat}
                  onSelect={(id) => navigate(`/product/${id}`)}
                />
              </Reveal>
            );
          })}
        </div>
      )}
    </div>
  );
}
