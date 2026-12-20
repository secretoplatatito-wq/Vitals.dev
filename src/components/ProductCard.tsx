import { ArrowUpRight } from 'lucide-react';
import { formatPhp, STATUS_STYLE_MAP } from '../shared/marketplace';
import type { Category, ProductStatus, PublicProduct } from '../shared/types';
import { ArtworkCover } from './ArtworkCover';
import { sealedPriceAttrs } from '../lib/integrity';

export function StatusBadge({ status }: { status: ProductStatus }) {
  const style = STATUS_STYLE_MAP[status];
  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] ${style.bg} ${style.text} ${style.border}`}
    >
      {style.label}
    </span>
  );
}

interface ProductCardProps {
  product: PublicProduct;
  category?: Category;
  onSelect: (id: string) => void;
  featured?: boolean;
}

function handleSpotlightMove(e: React.MouseEvent<HTMLElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
  e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
}

export function ProductCard({
  product,
  category,
  onSelect,
  featured = false,
}: ProductCardProps) {
  const coverUrl = product.previews[0]?.url || null;

  return (
    <article
      onClick={() => onSelect(product.id)}
      onMouseMove={handleSpotlightMove}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(product.id);
        }
      }}
      className="vital-spotlight group flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-white/[0.09] bg-[#0a0714]/78 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1 hover:border-white/[0.24] hover:bg-[#0f0b1d]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c4b5fd]"
    >
      <div
        className={`relative w-full overflow-hidden border-b border-white/[0.07] ${
          featured ? 'aspect-[16/10]' : 'aspect-[4/3]'
        }`}
      >
        <ArtworkCover
          title={product.name}
          category={category}
          imageUrl={coverUrl}
          className="h-full w-full"
          priority={featured}
        />
        <div data-vital-keep-dark="true" className="absolute left-3.5 top-3.5 z-10">
          <StatusBadge status={product.status} />
        </div>
      </div>

      <div className="relative z-[2] flex flex-1 flex-col p-5 sm:p-6">
        <div className="flex items-center gap-2 text-[11.5px] text-[#9e96b8]">
          <span>{category?.name || product.categorySlug}</span>
          <span aria-hidden="true" className="text-white/20">·</span>
          <span>{product.deliveryTypeLabel}</span>
        </div>

        <h3
          className={`mt-2 font-display font-semibold tracking-[-0.02em] text-white transition-colors group-hover:text-[#e9d5ff] ${
            featured ? 'text-2xl leading-[1.15] sm:text-[26px]' : 'text-[18px] leading-[1.25]'
          }`}
        >
          {product.name}
        </h3>

        <p
          className={`mt-2 pb-6 text-sm leading-relaxed text-[#a8a0c2] ${
            featured ? 'line-clamp-3 max-w-xl' : 'line-clamp-2'
          }`}
        >
          {product.description}
        </p>

        <div className="mt-auto flex items-end justify-between gap-3 border-t border-white/[0.07] pt-5">
          <span
            {...sealedPriceAttrs(product)}
            className="font-mono text-[15px] font-semibold text-white tabular-nums"
          >
            {formatPhp(product.pricePhp)}
          </span>

          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#b9aed4] transition-colors group-hover:text-white">
            View
            <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>
    </article>
  );
}

/**
 * Editorial exhibition tile for horizontal scroll galleries.
 */
export function ShowcaseTile({
  product,
  category,
  onSelect,
  index,
}: {
  product: PublicProduct;
  category?: Category;
  onSelect: (id: string) => void;
  index: number;
}) {
  const coverUrl = product.previews[0]?.url || null;
  const accent = category?.theme.primaryColor || '#c4b5fd';

  return (
    <article
      onClick={() => onSelect(product.id)}
      onMouseMove={handleSpotlightMove}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(product.id);
        }
      }}
      className="vital-spotlight group flex w-[82vw] max-w-[390px] shrink-0 snap-start cursor-pointer flex-col overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0a0714]/82 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1 hover:border-white/[0.24] sm:w-[360px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c4b5fd]"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-white/[0.07]">
        <ArtworkCover
          title={product.name}
          category={category}
          imageUrl={coverUrl}
          className="h-full w-full"
        />
        <div data-vital-keep-dark="true" className="absolute inset-x-3.5 top-3.5 z-10 flex items-center justify-between gap-2">
          <StatusBadge status={product.status} />
          <span className="font-mono text-[10px] tracking-[0.16em] text-white/65 tabular-nums">
            {String(index + 1).padStart(2, '0')}
          </span>
        </div>
      </div>

      <div className="relative z-[2] flex flex-1 flex-col p-5">
        <div className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#a097ba]">
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: accent }}
          />
          <span className="truncate">{category?.name || product.categorySlug}</span>
        </div>

        <h3 className="mt-2.5 font-display text-[19px] font-semibold leading-[1.2] tracking-[-0.02em] text-white transition-colors group-hover:text-[#ede9fe]">
          {product.name}
        </h3>

        <p className="mt-2 pb-5 line-clamp-2 text-[13.5px] leading-relaxed text-[#a8a0c2]">
          {product.description}
        </p>

        <div className="mt-auto flex items-center justify-between border-t border-white/[0.08] pt-4">
          <span
            {...sealedPriceAttrs(product)}
            className="font-mono text-[14.5px] font-semibold text-white tabular-nums"
          >
            {formatPhp(product.pricePhp)}
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#c4b5fd] transition-colors group-hover:text-white">
            Explore
            <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>
    </article>
  );
}

/**
 * Editorial ledger row for Latest Releases and archive views.
 */
export function ProductRow({
  index,
  product,
  category,
  onSelect,
}: {
  index: number;
  product: PublicProduct;
  category?: Category;
  onSelect: (id: string) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(product.id)}
      className="group grid w-full grid-cols-[2.25rem_1fr_auto] items-center gap-4 border-b border-white/[0.08] py-5 text-left transition-colors duration-300 hover:bg-white/[0.028] sm:grid-cols-[3rem_minmax(0,1.4fr)_minmax(0,0.8fr)_auto_auto] sm:px-3 cursor-pointer"
    >
      <span className="font-mono text-xs text-[#7a7196] tabular-nums">
        {String(index + 1).padStart(2, '0')}
      </span>

      <div className="min-w-0">
        <div className="flex items-center gap-2.5">
          <span className="truncate font-display text-[17px] font-semibold tracking-[-0.015em] text-white transition-colors group-hover:text-[#e9d5ff] sm:text-[18px]">
            {product.name}
          </span>
          <StatusBadge status={product.status} />
        </div>
        <p className="mt-0.5 truncate text-xs text-[#958cb0] sm:hidden">
          {category?.name || product.categorySlug}
        </p>
      </div>

      <span className="hidden truncate text-sm text-[#9e96b8] sm:block">
        {category?.name || product.categorySlug}
      </span>

      <span
        {...sealedPriceAttrs(product)}
        className="font-mono text-sm font-medium text-white tabular-nums"
      >
        {formatPhp(product.pricePhp)}
      </span>

      <span className="hidden h-8 w-8 items-center justify-center rounded-full border border-white/[0.1] text-[#bdb5d8] transition-all duration-300 group-hover:border-[#c4b5fd]/50 group-hover:bg-white/[0.05] group-hover:text-white sm:inline-flex">
        <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
      </span>
    </button>
  );
}
