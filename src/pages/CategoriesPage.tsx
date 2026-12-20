import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Plus, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ProductCard } from '../components/ProductCard';
import { Reveal } from '../components/Reveal';
import { SplitMaskText } from '../components/motion/SplitMaskText';
import { apiFetch, ApiError } from '../services/api';
import { slugify } from '../shared/marketplace';

const ICON_OPTIONS = [
  'Image',
  'LayoutGrid',
  'Smartphone',
  'TerminalSquare',
  'Compass',
  'Utensils',
  'Code2',
  'Shield',
  'FolderKanban',
  'Layers',
  'Palette',
  'Sparkles',
];

export function CategoriesPage() {
  const { categories, products, user, navigate, setActiveThemeBySlug, refreshCatalog, toast } = useApp();
  const refs = useRef<Array<HTMLElement | null>>([]);
  const [activeSlug, setActiveSlug] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState('Sparkles');
  const [primaryColor, setPrimaryColor] = useState('#a78bfa');
  const [secondaryColor, setSecondaryColor] = useState('#6d28d9');
  const [backgroundColor, setBackgroundColor] = useState('#07030f');

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const slug = entry.target.getAttribute('data-cat-slug');
            setActiveSlug(slug);
            setActiveThemeBySlug(slug);
          }
        }
      },
      { rootMargin: '-30% 0px -45% 0px', threshold: 0.08 },
    );
    for (const el of refs.current) {
      if (el) observer.observe(el);
    }
    return () => {
      observer.disconnect();
      setActiveThemeBySlug(null);
    };
  }, [categories, setActiveThemeBySlug]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch('/api/admin/categories', {
        method: 'POST',
        body: JSON.stringify({
          name,
          slug: slugify(name),
          description,
          icon,
          primaryColor,
          secondaryColor,
          backgroundColor,
          decoration: 'waves',
          isVisible: true,
        }),
      });
      await refreshCatalog();
      setModalOpen(false);
      setName('');
      setDescription('');
      toast('Category created and published.', 'success');
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Unable to create category.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="relative z-10 mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl animate-hero">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#c4b5fd]/85">
            Themed Atmospheres
          </p>
          <SplitMaskText
            as="h1"
            text="Categories"
            className="mt-3 font-display text-4xl font-semibold tracking-[-0.035em] text-white sm:text-5xl"
          />
          <p className="mt-4 text-[15px] leading-relaxed text-[#a8a0c2]">
            Scroll through every curated collection. Each chapter shifts the room&apos;s lighting, accent palette, and atmosphere seamlessly.
          </p>
        </div>

        {/* Admin-only (+) category creation trigger */}
        {user?.role === 'admin' && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            aria-label="Create new category"
            className="vital-btn-primary inline-flex h-11 items-center gap-2 self-start rounded-full bg-white px-5 text-sm font-semibold text-[#06040d] hover:bg-[#ede9fe] sm:self-auto cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            New Category
          </button>
        )}
      </div>

      {/* Category Jump Rail */}
      <div className="mt-10 flex items-center gap-6 overflow-x-auto border-b border-white/[0.08] pb-px">
        {categories.map((cat) => {
          const isCurrent = activeSlug === cat.slug;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setActiveSlug(cat.slug);
                setActiveThemeBySlug(cat.slug);
                document
                  .getElementById(`cat-band-${cat.slug}`)
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 pb-3 text-[13px] font-medium transition-colors cursor-pointer ${
                isCurrent
                  ? 'text-white'
                  : 'border-transparent text-[#968db2] hover:text-white'
              }`}
              style={isCurrent ? { borderColor: cat.theme.primaryColor } : undefined}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: cat.theme.primaryColor }}
              />
              {cat.name}
            </button>
          );
        })}
      </div>

      {/* Dynamic Category Environment Chapters */}
      <div className="mt-12 space-y-12 sm:space-y-16">
        {categories.map((cat, idx) => {
          const catProducts = products.filter((p) => p.categorySlug === cat.slug);
          return (
            <section
              key={cat.id}
              id={`cat-band-${cat.slug}`}
              ref={(el) => {
                refs.current[idx] = el;
              }}
              data-cat-slug={cat.slug}
              className="scroll-mt-28 overflow-hidden rounded-[28px] border p-6 transition-colors duration-700 sm:p-10 lg:p-12"
              style={{
                borderColor: `${cat.theme.primaryColor}2d`,
                backgroundImage: `radial-gradient(ellipse 75% 65% at 92% 0%, ${cat.theme.primaryColor}24 0%, ${cat.theme.secondaryColor}12 42%, transparent 72%), linear-gradient(160deg, ${cat.theme.backgroundColor}e8 0%, rgba(5,3,10,0.92) 100%)`,
              }}
            >
              <Reveal>
                <div className="flex flex-col gap-5 border-b border-white/[0.08] pb-8 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <div className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.2em] text-[#a69dc2]">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: cat.theme.primaryColor }}
                      />
                      <span>{String(idx + 1).padStart(2, '0')}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {catProducts.length} {catProducts.length === 1 ? 'edition' : 'editions'}
                      </span>
                    </div>
                    <h2 className="mt-3 font-display text-3xl font-semibold tracking-[-0.03em] text-white sm:text-5xl">
                      {cat.name}
                    </h2>
                    <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#b2a9cc] sm:text-[15px]">
                      {cat.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(`/store?category=${cat.slug}`)}
                    className="inline-flex h-10 shrink-0 items-center gap-2 self-start rounded-full border border-white/[0.18] bg-white/[0.04] px-5 text-xs font-medium text-white transition-colors hover:border-white/35 hover:bg-white/[0.09] sm:self-auto cursor-pointer"
                  >
                    Open in store
                    <ArrowUpRight className="h-3.5 w-3.5" style={{ color: cat.theme.primaryColor }} />
                  </button>
                </div>
              </Reveal>

              {catProducts.length === 0 ? (
                <p className="mt-8 rounded-2xl border border-white/[0.08] bg-black/25 px-6 py-10 text-sm text-[#9e96b8]">
                  No published editions in {cat.name} yet. Check back soon or request one.
                </p>
              ) : (
                <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {catProducts.map((p, pIdx) => (
                    <Reveal key={p.id} delay={Math.min(pIdx * 55, 220)}>
                      <ProductCard
                        product={p}
                        category={cat}
                        onSelect={(id) => navigate(`/product/${id}`)}
                      />
                    </Reveal>
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Admin Create Category Modal */}
      {modalOpen && user?.role === 'admin' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-cat-title"
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-5 backdrop-blur-md"
        >
          <form
            onSubmit={handleCreate}
            className="w-full max-w-lg rounded-2xl border border-white/[0.14] bg-[#0a0714] p-7 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 id="create-cat-title" className="font-display text-xl font-semibold text-white">
                Create Category
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="text-[#9e96b8] hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label htmlFor="cat-name" className="block text-xs font-medium text-[#c4bcd9]">
                  Category name
                </label>
                <input
                  id="cat-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Audio Presets"
                  className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.14] bg-black/35 px-3 text-sm text-white focus:border-[#a78bfa] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="cat-desc" className="block text-xs font-medium text-[#c4bcd9]">
                  Description
                </label>
                <textarea
                  id="cat-desc"
                  required
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short description of resources in this category."
                  className="mt-1.5 w-full rounded-xl border border-white/[0.14] bg-black/35 px-3 py-2 text-sm text-white focus:border-[#a78bfa] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cat-icon" className="block text-xs font-medium text-[#c4bcd9]">
                    Icon
                  </label>
                  <select
                    id="cat-icon"
                    value={icon}
                    onChange={(e) => setIcon(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.14] bg-[#0a0714] px-3 text-sm text-white"
                  >
                    {ICON_OPTIONS.map((i) => (
                      <option key={i} value={i}>
                        {i}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="cat-primary" className="block text-xs font-medium text-[#c4bcd9]">
                    Primary accent
                  </label>
                  <input
                    id="cat-primary"
                    type="color"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.14] bg-black/35 p-1"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cat-secondary" className="block text-xs font-medium text-[#c4bcd9]">
                    Secondary color
                  </label>
                  <input
                    id="cat-secondary"
                    type="color"
                    value={secondaryColor}
                    onChange={(e) => setSecondaryColor(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.14] bg-black/35 p-1"
                  />
                </div>
                <div>
                  <label htmlFor="cat-bg" className="block text-xs font-medium text-[#c4bcd9]">
                    Background base
                  </label>
                  <input
                    id="cat-bg"
                    type="color"
                    value={backgroundColor}
                    onChange={(e) => setBackgroundColor(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.14] bg-black/35 p-1"
                  />
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-10 rounded-full border border-white/[0.15] px-5 text-sm text-[#e9e3f7] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="vital-btn-primary h-10 rounded-full bg-white px-5 text-sm font-semibold text-[#06040d] hover:bg-[#ede9fe] disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Create Category'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
