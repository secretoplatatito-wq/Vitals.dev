import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import { ArtworkCover } from '../components/ArtworkCover';
import { VitalMark } from '../components/Navbar';
import { ProductRow, ShowcaseTile, StatusBadge } from '../components/ProductCard';
import { Reveal } from '../components/Reveal';
import { AnimatedCounter } from '../components/motion/AnimatedCounter';
import { KineticMarquee } from '../components/motion/KineticMarquee';
import { MagneticButton } from '../components/motion/MagneticButton';
import { SplitMaskText } from '../components/motion/SplitMaskText';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../services/api';
import { formatPhp } from '../shared/marketplace';
import { sealedPriceAttrs } from '../lib/integrity';
import type { BlogPost } from '../shared/types';

gsap.registerPlugin(ScrollTrigger);

const HERO_DEFAULT_HEADLINE = 'Everything digital. Curated differently.';
const HERO_DEFAULT_SUBHEADLINE =
  'Discover thoughtfully selected digital essentials, creative resources, ideas, and tools for your everyday digital world.';

export function HomePage() {
  const {
    products,
    categories,
    settings,
    navigate,
    setActiveThemeBySlug,
  } = useApp();

  const [hoveredCatSlug, setHoveredCatSlug] = useState<string | null>(null);
  const [blogPosts, setBlogPosts] = useState<BlogPost[]>([]);
  const pageRef = useRef<HTMLDivElement>(null);
  const galleryRef = useRef<HTMLDivElement>(null);
  const passRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setActiveThemeBySlug(null);
    return () => setActiveThemeBySlug(null);
  }, [setActiveThemeBySlug]);

  useEffect(() => {
    let active = true;
    apiFetch<{ posts: BlogPost[] }>('/api/blog')
      .then((res) => {
        if (active) setBlogPosts(res.posts.slice(0, 3));
      })
      .catch(() => {
        // Leave empty if blog endpoint has no posts or fails transiently
      });
    return () => {
      active = false;
    };
  }, []);

  // Choreographed GSAP ScrollTrigger depth parallax & hairline draws
  useEffect(() => {
    const root = pageRef.current;
    if (!root || typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('[data-gsap-rule]').forEach((el) => {
        gsap.fromTo(
          el,
          { scaleX: 0, transformOrigin: 'left center' },
          {
            scaleX: 1,
            duration: 1.0,
            ease: 'expo.out',
            scrollTrigger: {
              trigger: el,
              start: 'top 90%',
              once: true,
            },
          },
        );
      });

      const heroOrbits = root.querySelector<HTMLElement>('[data-hero-parallax]');
      if (heroOrbits) {
        gsap.to(heroOrbits, {
          yPercent: 18,
          ease: 'none',
          scrollTrigger: {
            trigger: root,
            start: 'top top',
            end: '+=900',
            scrub: 0.6,
          },
        });
      }

      const leadArt = root.querySelector<HTMLElement>('[data-lead-art]');
      if (leadArt) {
        gsap.fromTo(
          leadArt,
          { scale: 1.06 },
          {
            scale: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: leadArt,
              start: 'top 90%',
              end: 'bottom 20%',
              scrub: 0.8,
            },
          },
        );
      }
    }, root);

    return () => ctx.revert();
  }, [products.length]);

  const rankedProducts = useMemo(() => {
    return [...products].sort((a, b) => {
      if (b.purchaseCount !== a.purchaseCount) return b.purchaseCount - a.purchaseCount;
      const score = (p: typeof a) => (p.status === 'NEW' ? 2 : p.status === 'SALE' ? 1 : 0);
      return score(b) - score(a);
    });
  }, [products]);

  const leadProduct = rankedProducts[0] || null;
  const leadCategory = leadProduct
    ? categories.find((c) => c.slug === leadProduct.categorySlug)
    : undefined;
  const galleryProducts = rankedProducts.slice(1);

  const latestProducts = useMemo(() => {
    return [...products]
      .sort((a, b) => (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt))
      .slice(0, 6);
  }, [products]);

  const activePreviewCat = useMemo(() => {
    if (hoveredCatSlug) {
      return categories.find((c) => c.slug === hoveredCatSlug) || categories[0] || null;
    }
    return categories[0] || null;
  }, [categories, hoveredCatSlug]);

  const previewCatCount = activePreviewCat
    ? products.filter((p) => p.categorySlug === activePreviewCat.slug).length
    : 0;

  // Use admin headline when customized beyond legacy seeded text
  const customHeadline = settings?.siteHeadline?.trim();
  const isLegacyDefaultHeadline =
    !customHeadline ||
    customHeadline.toLowerCase().includes('everything essential');
  const heroHeadline = isLegacyDefaultHeadline ? HERO_DEFAULT_HEADLINE : customHeadline;

  const customSub = settings?.siteSubheadline?.trim();
  const isLegacyDefaultSub =
    !customSub || customSub.toLowerCase().startsWith('explore digital essentials');
  const heroSubheadline = isLegacyDefaultSub ? HERO_DEFAULT_SUBHEADLINE : customSub;

  const scrollGallery = (dir: -1 | 1) => {
    const el = galleryRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.min(420, el.clientWidth * 0.8), behavior: 'smooth' });
  };

  const handlePassMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (window.matchMedia?.('(pointer: coarse)').matches) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const el = passRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    el.style.transform = `perspective(900px) rotateX(${(-py * 7).toFixed(2)}deg) rotateY(${(px * 9).toFixed(2)}deg)`;
    el.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    el.style.setProperty('--my', `${e.clientY - rect.top}px`);
  };

  const handlePassLeave = () => {
    if (passRef.current) {
      passRef.current.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg)';
    }
  };

  return (
    <div ref={pageRef} className="relative">
      {/* 01. MONUMENTAL EDITORIAL HERO */}
      <section className="relative mx-auto flex min-h-[calc(100svh-104px)] max-w-7xl flex-col items-center justify-center overflow-hidden px-5 pb-16 pt-14 text-center sm:px-8 sm:pt-20">
        {/* Subtle scroll-parallax geometric orbit framing */}
        <div
          aria-hidden="true"
          data-hero-parallax
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
        >
          <svg
            viewBox="0 0 900 540"
            className="h-[520px] w-[900px] max-w-none opacity-[0.22]"
            fill="none"
          >
            <ellipse
              cx="450"
              cy="270"
              rx="410"
              ry="165"
              stroke="url(#heroOrbitGrad)"
              strokeWidth="0.9"
            />
            <ellipse
              cx="450"
              cy="270"
              rx="290"
              ry="112"
              stroke="#c4b5fd"
              strokeOpacity="0.35"
              strokeWidth="0.7"
              strokeDasharray="3 11"
            />
            <defs>
              <linearGradient id="heroOrbitGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#a78bfa" stopOpacity="0" />
                <stop offset="50%" stopColor="#e9d5ff" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#7c3aed" stopOpacity="0" />
              </linearGradient>
            </defs>
          </svg>
        </div>

        <p
          className="animate-hero text-balance font-mono text-[10.5px] uppercase tracking-[0.16em] text-[#c4b5fd]/85 sm:text-[11px] sm:tracking-[0.24em]"
          style={{ animationDelay: '40ms' }}
        >
          <span className="whitespace-nowrap">Independent digital studio</span>
          <span aria-hidden="true" className="mx-2.5 hidden sm:inline text-white/30">·</span>
          <br className="sm:hidden" />
          <span className="whitespace-nowrap">Curated by Yuan</span>
        </p>

        <SplitMaskText
          as="h1"
          text={heroHeadline}
          accentWords={2}
          delay={0.12}
          className="relative mt-6 max-w-4xl font-display text-[clamp(2.65rem,6.5vw,5.4rem)] font-semibold leading-[1.03] tracking-[-0.04em] text-white"
        />

        <p
          className="animate-hero relative mt-6 max-w-xl text-[15.5px] leading-[1.7] text-[#b4abce] sm:text-[17px]"
          style={{ animationDelay: '320ms' }}
        >
          {heroSubheadline}
        </p>

        <div
          className="animate-hero relative mt-10 flex flex-wrap items-center justify-center gap-3.5"
          style={{ animationDelay: '420ms' }}
        >
          <MagneticButton
            type="button"
            onClick={() => navigate('/store')}
            className="vital-btn-primary inline-flex h-12 items-center gap-2 rounded-full bg-white px-7 text-[14px] font-semibold text-[#06040d] hover:bg-[#ede9fe] cursor-pointer"
          >
            Explore Store
            <ArrowRight className="h-4 w-4" />
          </MagneticButton>

          <MagneticButton
            type="button"
            strength={0.16}
            onClick={() => navigate('/categories')}
            className="inline-flex h-12 items-center gap-2 rounded-full border border-white/[0.17] bg-white/[0.03] px-6 text-[14px] font-medium text-[#ede9fe] transition-colors hover:border-white/35 hover:bg-white/[0.07] cursor-pointer"
          >
            Browse Categories
          </MagneticButton>
        </div>

        <div
          className="animate-hero relative mt-20 flex flex-col items-center gap-3 font-mono text-[10.5px] uppercase tracking-[0.22em] text-[#8d84a9]"
          style={{ animationDelay: '560ms' }}
        >
          <span>Scroll to explore</span>
          <span
            aria-hidden="true"
            className="h-9 w-px bg-gradient-to-b from-[#c4b5fd]/65 to-transparent"
          />
        </div>
      </section>

      {/* 02. KINETIC CATEGORY MARQUEE BAND */}
      <KineticMarquee
        categories={categories}
        onSelectCategory={(slug) => navigate(`/store?category=${slug}`)}
      />

      {/* 03. STUDIO MANIFESTO & KINETIC COUNTERS */}
      <section className="relative mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
        <div
          data-gsap-rule
          aria-hidden="true"
          className="mb-14 h-px w-full bg-white/[0.1]"
        />
        <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-4">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#9b91b8]">
              01 · The Studio
            </p>
            <div className="mt-7 grid grid-cols-3 gap-4 border-t border-white/[0.09] pt-6 sm:gap-6">
              <div>
                <p className="font-display text-3xl font-semibold text-white">
                  <AnimatedCounter value={products.length} />
                </p>
                <p className="mt-1 text-[11.5px] text-[#9188ad]">Editions</p>
              </div>
              <div>
                <p className="font-display text-3xl font-semibold text-white">
                  <AnimatedCounter value={categories.length} />
                </p>
                <p className="mt-1 text-[11.5px] text-[#9188ad]">Categories</p>
              </div>
              <div>
                <p className="font-display text-3xl font-semibold text-[#c4b5fd]">
                  <AnimatedCounter value={0.5} decimals={1} />
                </p>
                <p className="mt-1 text-[11.5px] text-[#9188ad]">Pts / PHP</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-8">
            <SplitMaskText
              as="h2"
              triggerOnScroll
              text="Built as a calm alternative to cluttered asset marketplaces — every release on vital.dev is designed, tested, and packaged directly by Yuan."
              accentWords={3}
              className="font-display text-[clamp(1.7rem,3.3vw,2.7rem)] font-medium leading-[1.18] tracking-[-0.03em] text-[#f5f2ff]"
            />
            <div className="mt-8 flex flex-wrap items-center gap-6 text-sm text-[#a69dc2]">
              <button
                type="button"
                onClick={() => navigate('/about')}
                className="vital-link-underline inline-flex items-center gap-1.5 font-medium text-white cursor-pointer"
              >
                Read the studio story
                <ArrowUpRight className="h-4 w-4 text-[#c4b5fd]" />
              </button>
              <span aria-hidden="true" className="hidden text-white/15 sm:inline">·</span>
              <span>Private signed file delivery &amp; transparent PHP pricing</span>
            </div>
          </div>
        </div>
      </section>

      {/* 04. FEATURED EXHIBITION SPLIT + HORIZONTAL CURATED GALLERY */}
      {leadProduct && (
        <section className="relative mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
          <div
            data-gsap-rule
            aria-hidden="true"
            className="mb-14 h-px w-full bg-white/[0.1]"
          />

          <Reveal>
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#9b91b8]">
                  02 · Selected Works
                </p>
                <h2 className="mt-3 font-display text-3xl font-semibold tracking-[-0.03em] text-white sm:text-4xl">
                  Featured exhibition
                </h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('/store')}
                className="vital-link-underline inline-flex items-center gap-1.5 text-sm font-medium text-[#d8d0ec] hover:text-white cursor-pointer"
              >
                View full store
                <ArrowUpRight className="h-4 w-4" />
              </button>
            </div>
          </Reveal>

          {/* Lead horizontal split spotlight */}
          <Reveal delay={60} className="mt-12">
            <article
              role="button"
              tabIndex={0}
              onClick={() => navigate(`/product/${leadProduct.id}`)}
              onMouseMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
                e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  navigate(`/product/${leadProduct.id}`);
                }
              }}
              className="vital-spotlight group grid cursor-pointer overflow-hidden rounded-[24px] border border-white/[0.11] bg-[#0a0714]/84 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-0.5 hover:border-white/[0.24] lg:grid-cols-12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c4b5fd]"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-white/[0.08] lg:col-span-7 lg:aspect-auto lg:min-h-[400px] lg:border-b-0 lg:border-r">
                <div data-lead-art className="h-full w-full">
                  <ArtworkCover
                    title={leadProduct.name}
                    category={leadCategory}
                    imageUrl={leadProduct.previews[0]?.url || null}
                    className="h-full w-full"
                    priority
                  />
                </div>
                <div data-vital-keep-dark="true" className="absolute left-4 top-4 z-10">
                  <StatusBadge status={leadProduct.status} />
                </div>
              </div>

              <div className="relative z-[2] flex flex-col justify-between p-7 sm:p-9 lg:col-span-5 lg:p-11">
                <div>
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#a69dc2]">
                    <span>{leadCategory?.name || leadProduct.categorySlug}</span>
                    <span aria-hidden="true" className="text-white/25">·</span>
                    <span>{leadProduct.deliveryTypeLabel}</span>
                  </div>

                  <h3 className="mt-4 font-display text-2xl font-semibold leading-[1.12] tracking-[-0.028em] text-white transition-colors group-hover:text-[#e9d5ff] sm:text-[2.1rem]">
                    {leadProduct.name}
                  </h3>

                  <p className="mt-4 line-clamp-4 text-[14.5px] leading-[1.72] text-[#b2a9cc]">
                    {leadProduct.description}
                  </p>
                </div>

                <div className="mt-9 flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.09] pt-6">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#8d84a9]">
                      Edition price
                    </p>
                    <p
                      {...sealedPriceAttrs(leadProduct)}
                      className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums"
                    >
                      {formatPhp(leadProduct.pricePhp)}
                    </p>
                  </div>

                  <span className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-6 text-xs font-semibold text-[#06040d] transition-colors group-hover:bg-[#ede9fe]">
                    View edition
                    <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                  </span>
                </div>
              </div>
            </article>
          </Reveal>

          {/* Horizontal Curated Gallery Strip */}
          {galleryProducts.length > 0 && (
            <div className="mt-14">
              <div className="mb-5 flex items-center justify-between">
                <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#968db2]">
                  More editions · Scroll or glide
                </p>
                <div className="hidden items-center gap-2 sm:flex">
                  <button
                    type="button"
                    onClick={() => scrollGallery(-1)}
                    aria-label="Scroll gallery left"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.14] text-[#d5cdf0] transition-colors hover:border-white/30 hover:bg-white/[0.06] hover:text-white cursor-pointer"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollGallery(1)}
                    aria-label="Scroll gallery right"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.14] text-[#d5cdf0] transition-colors hover:border-white/30 hover:bg-white/[0.06] hover:text-white cursor-pointer"
                  >
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div
                ref={galleryRef}
                className="vital-no-scrollbar -mx-5 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-3 sm:-mx-8 sm:px-8"
              >
                {galleryProducts.map((product, idx) => (
                  <ShowcaseTile
                    key={product.id}
                    index={idx + 1}
                    product={product}
                    category={categories.find((c) => c.slug === product.categorySlug)}
                    onSelect={(id) => navigate(`/product/${id}`)}
                  />
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* 05. INTERACTIVE ATMOSPHERE STAGE — Live morphing backdrop */}
      {categories.length > 0 && (
        <section className="relative mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
          <div
            data-gsap-rule
            aria-hidden="true"
            className="mb-14 h-px w-full bg-white/[0.1]"
          />

          <Reveal>
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#9b91b8]">
                  03 · Atmospheres
                </p>
                <h2 className="mt-3 font-display text-3xl font-semibold tracking-[-0.03em] text-white sm:text-4xl">
                  Every category is its own world
                </h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('/categories')}
                className="vital-link-underline inline-flex items-center gap-1.5 text-sm font-medium text-[#d8d0ec] hover:text-white cursor-pointer"
              >
                Enter atmospheres
                <ArrowUpRight className="h-4 w-4" />
              </button>
            </div>
          </Reveal>

          <div
            className="mt-12 grid gap-10 lg:grid-cols-12 lg:items-start"
            onMouseLeave={() => {
              setHoveredCatSlug(null);
              setActiveThemeBySlug(null);
            }}
          >
            <div className="lg:col-span-6">
              <div className="border-t border-white/[0.08]">
                {categories.map((cat, idx) => {
                  const isActive = activePreviewCat?.slug === cat.slug;
                  const count = products.filter((p) => p.categorySlug === cat.slug).length;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onMouseEnter={() => {
                        setHoveredCatSlug(cat.slug);
                        setActiveThemeBySlug(cat.slug);
                      }}
                      onFocus={() => {
                        setHoveredCatSlug(cat.slug);
                        setActiveThemeBySlug(cat.slug);
                      }}
                      onClick={() => navigate(`/store?category=${cat.slug}`)}
                      className={`group flex w-full items-center justify-between gap-4 border-b border-white/[0.08] py-4 text-left transition-all duration-300 cursor-pointer ${
                        isActive ? 'pl-2.5 text-white' : 'text-[#a9a0c4] hover:pl-2.5 hover:text-white'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <span className="w-5 font-mono text-[10.5px] text-[#7a7196] tabular-nums">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full transition-transform duration-300 ${
                            isActive ? 'scale-125' : 'opacity-65 group-hover:opacity-100'
                          }`}
                          style={{ backgroundColor: cat.theme.primaryColor }}
                        />
                        <span className="truncate font-display text-lg font-semibold tracking-[-0.015em] sm:text-xl">
                          {cat.name}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-4">
                        <span className="font-mono text-xs text-[#82799e] tabular-nums">
                          {count}
                        </span>
                        <ArrowUpRight
                          className={`h-4 w-4 transition-all duration-300 ${
                            isActive
                              ? 'translate-x-0 text-white opacity-100'
                              : '-translate-x-1 opacity-0 group-hover:translate-x-0 group-hover:opacity-70'
                          }`}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:sticky lg:top-24 lg:col-span-6">
              {activePreviewCat && (
                <Reveal variant="scale">
                  <div
                    className="overflow-hidden rounded-[22px] border border-white/[0.11] bg-[#090612]/90 transition-colors duration-700"
                    style={{ borderColor: `${activePreviewCat.theme.primaryColor}33` }}
                  >
                    <div className="aspect-[16/10] w-full border-b border-white/[0.08]">
                      <ArtworkCover
                        title={activePreviewCat.name}
                        category={activePreviewCat}
                        className="h-full w-full"
                      />
                    </div>
                    <div className="p-6 sm:p-7">
                      <div className="flex items-center justify-between gap-4">
                        <h3 className="font-display text-2xl font-semibold tracking-[-0.02em] text-white">
                          {activePreviewCat.name}
                        </h3>
                        <span className="font-mono text-xs text-[#a9a0c4] tabular-nums">
                          {previewCatCount} {previewCatCount === 1 ? 'edition' : 'editions'}
                        </span>
                      </div>
                      <p className="mt-2.5 text-sm leading-relaxed text-[#a8a0c2]">
                        {activePreviewCat.description}
                      </p>
                      <button
                        type="button"
                        onClick={() => navigate(`/store?category=${activePreviewCat.slug}`)}
                        className="mt-6 inline-flex h-10 items-center gap-2 rounded-full border border-white/[0.16] bg-white/[0.04] px-5 text-xs font-medium text-white transition-colors hover:border-white/35 hover:bg-white/[0.09] cursor-pointer"
                      >
                        Open {activePreviewCat.name}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </Reveal>
              )}
            </div>
          </div>
        </section>
      )}

      {/* 06. DEEP CONTRAST PROCESS CHAPTER (Inspired by Velde "Our Approach") */}
      <section className="relative mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-24">
        <Reveal>
          <div className="overflow-hidden rounded-[28px] border border-white/[0.1] bg-[#080611]/92 p-8 sm:p-12 lg:p-16">
            <div className="flex flex-col justify-between gap-6 border-b border-white/[0.09] pb-10 lg:flex-row lg:items-end">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#c4b5fd]">
                  04 · Our Approach
                </p>
                <h2 className="mt-3 font-display text-3xl font-semibold tracking-[-0.03em] text-white sm:text-5xl">
                  Calm, verified, effortless.
                </h2>
              </div>
              <p className="max-w-sm text-sm leading-[1.7] text-[#a69dc2]">
                Every release follows a transparent path from browsing to private delivery — zero public leaks, zero guesswork.
              </p>
            </div>

            <div className="mt-10 grid gap-8 md:grid-cols-2 lg:grid-cols-4 lg:gap-10">
              {[
                {
                  step: '01',
                  title: 'Discover',
                  copy: 'Explore curated collections shaped with real previews, clear compatibility notes, and upfront PHP pricing.',
                },
                {
                  step: '02',
                  title: 'Verify',
                  copy: 'Sign in with Google and complete GCash, ShopeePay, or points checkout protected server-side.',
                },
                {
                  step: '03',
                  title: 'Unlock',
                  copy: 'Confirmed orders release short-lived signed download links or authorized Google Drive access privately.',
                },
                {
                  step: '04',
                  title: 'Earn',
                  copy: 'Confirmed cash purchases earn 0.5 points for every PHP 1 spent, ready to redeem on future editions.',
                },
              ].map((item, idx) => (
                <Reveal key={item.step} delay={idx * 75}>
                  <div className="flex h-full flex-col border-t border-white/[0.09] pt-6">
                    <span className="font-mono text-xs text-[#a78bfa]">{item.step}</span>
                    <h3 className="mt-4 font-display text-2xl font-semibold tracking-[-0.02em] text-white">
                      {item.title}
                    </h3>
                    <p className="mt-3 text-sm leading-[1.7] text-[#a59dc0]">{item.copy}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </Reveal>
      </section>

      {/* 07. CATALOG INDEX LEDGER */}
      {latestProducts.length > 0 && (
        <section className="relative mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
          <div
            data-gsap-rule
            aria-hidden="true"
            className="mb-14 h-px w-full bg-white/[0.1]"
          />

          <Reveal>
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#9b91b8]">
                  05 · Catalog Index
                </p>
                <h2 className="mt-3 font-display text-3xl font-semibold tracking-[-0.03em] text-white sm:text-4xl">
                  Latest additions
                </h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('/store')}
                className="vital-link-underline inline-flex items-center gap-1.5 text-sm font-medium text-[#d8d0ec] hover:text-white cursor-pointer"
              >
                Filter &amp; sort all
                <ArrowUpRight className="h-4 w-4" />
              </button>
            </div>
          </Reveal>

          <Reveal delay={70} className="mt-10 border-t border-white/[0.08]">
            {latestProducts.map((product, i) => (
              <ProductRow
                key={product.id}
                index={i}
                product={product}
                category={categories.find((c) => c.slug === product.categorySlug)}
                onSelect={(id) => navigate(`/product/${id}`)}
              />
            ))}
          </Reveal>
        </section>
      )}

      {/* 08. FROM THE JOURNAL */}
      {blogPosts.length > 0 && (
        <section className="relative mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
          <div
            data-gsap-rule
            aria-hidden="true"
            className="mb-14 h-px w-full bg-white/[0.1]"
          />

          <Reveal>
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#9b91b8]">
                  06 · Notes &amp; Guides
                </p>
                <h2 className="mt-3 font-display text-3xl font-semibold tracking-[-0.03em] text-white sm:text-4xl">
                  From the journal
                </h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('/blog')}
                className="vital-link-underline inline-flex items-center gap-1.5 text-sm font-medium text-[#d8d0ec] hover:text-white cursor-pointer"
              >
                All posts
                <ArrowUpRight className="h-4 w-4" />
              </button>
            </div>
          </Reveal>

          <div className="mt-12 grid gap-8 border-t border-white/[0.08] pt-10 md:grid-cols-3">
            {blogPosts.map((post, idx) => (
              <Reveal key={post.id} delay={idx * 80}>
                <button
                  type="button"
                  onClick={() => navigate(`/blog/${post.slug}`)}
                  className="group flex h-full flex-col text-left cursor-pointer"
                >
                  <p className="font-mono text-[11px] text-[#8d84a9]">
                    {post.category}
                    {post.publishedAt && (
                      <>
                        {' · '}
                        {new Date(post.publishedAt).toLocaleDateString('en-PH', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </>
                    )}
                  </p>
                  <h3 className="mt-3 font-display text-xl font-semibold leading-[1.25] tracking-[-0.02em] text-white transition-colors group-hover:text-[#e9d5ff]">
                    {post.title}
                  </h3>
                  <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-[#a59dc0]">
                    {post.excerpt}
                  </p>
                  <span className="mt-auto inline-flex items-center gap-1 pt-5 text-xs font-medium text-[#c4b5fd] group-hover:text-white">
                    Read article
                    <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                  </span>
                </button>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* 09. CLOSING STUDIO INVITATION + INTERACTIVE STUDIO PASS */}
      <section className="relative mx-auto max-w-7xl px-5 pt-16 sm:px-8 sm:pt-24">
        <Reveal>
          <div className="relative overflow-hidden rounded-[28px] border border-white/[0.11] bg-[#090612]/90">
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full opacity-45"
              viewBox="0 0 1200 460"
              fill="none"
              preserveAspectRatio="xMidYMid slice"
            >
              <defs>
                <linearGradient id="ctaSilkLine" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#a78bfa" stopOpacity="0" />
                  <stop offset="50%" stopColor="#c4b5fd" stopOpacity="0.48" />
                  <stop offset="100%" stopColor="#6d28d9" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d="M-40 340 C280 140 580 420 920 190 C1060 95 1150 130 1240 100"
                stroke="url(#ctaSilkLine)"
                strokeWidth="1.25"
              />
              <path
                d="M-40 375 C290 180 600 450 940 230 C1080 140 1160 175 1240 145"
                stroke="url(#ctaSilkLine)"
                strokeWidth="0.8"
                opacity="0.55"
              />
            </svg>

            <div className="relative grid gap-10 p-8 sm:p-12 lg:grid-cols-12 lg:items-center lg:p-16">
              <div className="lg:col-span-7">
                <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#c4b5fd]">
                  Community &amp; Requests
                </p>
                <h2 className="mt-4 font-display text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-white sm:text-[2.85rem]">
                  Looking for something that isn&apos;t in the store yet?
                </h2>
                <p className="mt-4 max-w-lg text-sm leading-[1.7] text-[#b2a9cc] sm:text-[15px]">
                  Suggest a wallpaper pack, widget layout, template, or coding guide. Requests go straight to Yuan&apos;s queue for upcoming drops.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <MagneticButton
                    type="button"
                    onClick={() => navigate('/request')}
                    className="vital-btn-primary inline-flex h-12 items-center gap-2 rounded-full bg-white px-7 text-sm font-semibold text-[#06040d] hover:bg-[#ede9fe] cursor-pointer"
                  >
                    Request a product
                    <ArrowRight className="h-4 w-4" />
                  </MagneticButton>
                  <MagneticButton
                    type="button"
                    strength={0.16}
                    onClick={() => navigate('/contact')}
                    className="inline-flex h-12 items-center gap-2 rounded-full border border-white/[0.16] px-6 text-sm font-medium text-[#ede9fe] transition-colors hover:border-white/30 hover:bg-white/[0.06] cursor-pointer"
                  >
                    Contact studio
                  </MagneticButton>
                </div>
              </div>

              {/* Tactile tilting studio pass card */}
              <div className="lg:col-span-5 lg:justify-self-end">
                <div
                  ref={passRef}
                  onMouseMove={handlePassMove}
                  onMouseLeave={handlePassLeave}
                  data-vital-keep-dark="true"
                  className="vital-spotlight vital-pass-surface relative w-full max-w-[330px] overflow-hidden rounded-2xl border border-white/[0.16] p-6 shadow-2xl transition-transform duration-300 ease-out"
                >
                  <div className="relative z-[2]">
                    <div className="flex items-center justify-between">
                      <VitalMark size={22} />
                      <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#c4b5fd]">
                        Studio Pass
                      </span>
                    </div>

                    <div className="mt-12 border-t border-white/[0.12] pt-4">
                      <p className="font-display text-2xl font-semibold tracking-[-0.03em] text-white">
                        vital<span className="text-[#a78bfa]">.dev</span>
                      </p>
                      <p className="mt-1 font-mono text-[10.5px] uppercase tracking-[0.16em] text-[#b4abce]">
                        Curated by Yuan · Private delivery
                      </p>
                    </div>

                    <div className="mt-5 flex items-center justify-between text-[11px] text-[#9b91b8]">
                      <span>GCash · ShopeePay · Points</span>
                      <span className="font-mono text-[#c4b5fd] tabular-nums">
                        {settings?.betaVersion || '1.0.0'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
