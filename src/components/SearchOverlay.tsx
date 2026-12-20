import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { filterAndSortProducts, formatPhp } from '../shared/marketplace';
import { sealedPriceAttrs } from '../lib/integrity';
import { StatusBadge } from './ProductCard';

export function SearchOverlay() {
  const { searchOpen, setSearchOpen, products, categories, navigate } = useApp();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchOpen) {
      window.setTimeout(() => inputRef.current?.focus(), 40);
    } else {
      setQuery('');
    }
  }, [searchOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && searchOpen) setSearchOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [searchOpen, setSearchOpen]);

  const matches = useMemo(
    () =>
      filterAndSortProducts(products, {
        query,
        categorySlug: 'all',
        status: 'all',
        maxPrice: null,
        sortBy: 'popular',
      }).slice(0, 6),
    [products, query],
  );

  if (!searchOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search vital.dev catalog"
      className="fixed inset-0 z-[70] flex items-start justify-center bg-[#030207]/80 p-4 pt-20 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) setSearchOpen(false);
      }}
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-white/[0.14] bg-[#0a0714]/96 shadow-2xl animate-fade-up">
        <div className="flex items-center gap-3 border-b border-white/[0.08] px-5 py-4">
          <Search className="h-4 w-4 shrink-0 text-[#c4b5fd]" />
          <label htmlFor="global-search-input" className="sr-only">
            Search products, categories, or tags
          </label>
          <input
            ref={inputRef}
            id="global-search-input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search wallpapers, widgets, prompts, templates, tags..."
            className="w-full bg-transparent text-sm text-white placeholder:text-[#7c7396] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setSearchOpen(false)}
            aria-label="Close search"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#9e96b8] transition-colors hover:bg-white/[0.06] hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-3">
          {matches.length === 0 ? (
            <div className="px-4 py-12 text-center">
              <p className="font-display text-base font-semibold text-white">
                No products found for “{query}”
              </p>
              <p className="mt-1.5 text-xs text-[#9e96b8]">
                Try another keyword, or request a resource and Yuan may publish it next.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchOpen(false);
                  navigate('/request');
                }}
                className="mt-5 inline-flex h-10 items-center gap-1.5 rounded-full bg-white px-5 text-xs font-semibold text-[#06040d] transition-colors hover:bg-[#ede9fe] cursor-pointer"
              >
                Request a Product
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-white/[0.06]">
              {matches.map((p) => {
                const cat = categories.find((c) => c.slug === p.categorySlug);
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        navigate(`/product/${p.id}`);
                      }}
                      className="flex w-full items-center justify-between gap-4 rounded-xl px-4 py-3 text-left transition-colors hover:bg-white/[0.045] cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium text-white">{p.name}</span>
                          <StatusBadge status={p.status} />
                        </div>
                        <p className="mt-0.5 truncate text-xs text-[#958cb0]">
                          {cat?.name || p.categorySlug} · {p.tags.slice(0, 3).join(', ')}
                        </p>
                      </div>
                      <span
                        {...sealedPriceAttrs(p)}
                        className="shrink-0 font-mono text-xs font-semibold text-[#e9d5ff] tabular-nums"
                      >
                        {formatPhp(p.pricePhp)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-white/[0.08] px-5 py-3 text-xs text-[#82799e]">
          <span>Esc to close</span>
          <button
            type="button"
            onClick={() => {
              setSearchOpen(false);
              navigate('/store');
            }}
            className="vital-link-underline text-[#c4b5fd] hover:text-white cursor-pointer"
          >
            Browse full store
          </button>
        </div>
      </div>
    </div>
  );
}
