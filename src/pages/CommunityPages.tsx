import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, CheckCircle2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Reveal } from '../components/Reveal';
import { apiFetch, ApiError } from '../services/api';
import type { BlogPost, ProductRequest } from '../shared/types';

export function RequestProductPage() {
  const { categories, user, toast } = useApp();
  const [productName, setProductName] = useState('');
  const [categorySlug, setCategorySlug] = useState(categories[0]?.slug || 'resources');
  const [description, setDescription] = useState('');
  const [referenceLink, setReferenceLink] = useState('');
  const [additionalInfo, setAdditionalInfo] = useState('');
  const [requesterName, setRequesterName] = useState(user?.displayName || '');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<ProductRequest | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch<{ request: ProductRequest }>('/api/product-requests', {
        method: 'POST',
        body: JSON.stringify({
          productName,
          categorySlug,
          description,
          referenceLink,
          additionalInfo,
          requesterName: requesterName || user?.displayName || 'Visitor',
        }),
      });
      setSubmitted(res.request);
      setProductName('');
      setDescription('');
      setReferenceLink('');
      setAdditionalInfo('');
      toast(`Request ${res.request.id} submitted.`, 'success');
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Unable to submit request.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative z-10 mx-auto max-w-2xl px-5 py-16 sm:px-8 sm:py-20">
      <div className="animate-hero">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#c4b5fd]/85">
          Community Suggestions
        </p>
        <h1 className="mt-3 font-display text-4xl font-semibold tracking-[-0.035em] text-white sm:text-5xl">
          Request a Product
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-[#a8a0c2]">
          Have an idea for a wallpaper collection, widget setup, template, or resource guide? Submit it here and Yuan will review it directly.
        </p>
      </div>

      {submitted ? (
        <div className="mt-10 rounded-2xl border border-emerald-500/30 bg-emerald-950/30 p-8 animate-fade-up">
          <CheckCircle2 className="h-7 w-7 text-emerald-300" />
          <h2 className="mt-4 font-display text-xl font-semibold text-white">Request received</h2>
          <p className="mt-2 text-sm text-emerald-100/85">
            Reference ID: <span className="font-mono font-semibold">{submitted.id}</span> · Status:{' '}
            <span className="font-mono">{submitted.status}</span>
          </p>
          <p className="mt-2 text-xs text-emerald-100/65">
            Your suggestion for “{submitted.productName}” has been saved and queued for administrator notification.
          </p>
          <button
            type="button"
            onClick={() => setSubmitted(null)}
            className="mt-6 h-10 rounded-full bg-white px-5 text-xs font-semibold text-[#06040d] hover:bg-[#ede9fe] cursor-pointer"
          >
            Submit another request
          </button>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="mt-10 space-y-5 rounded-2xl border border-white/[0.11] bg-[#0a0714]/92 p-7 sm:p-8 animate-fade-up"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="req-prod-name" className="block text-xs font-medium text-[#c4bcd9]">
                Product name
              </label>
              <input
                id="req-prod-name"
                required
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="e.g. Study Dashboard Notion"
                className="mt-1.5 h-11 w-full rounded-xl border border-white/[0.12] bg-black/35 px-3.5 text-sm text-white placeholder:text-[#7a7196] focus:border-[#a78bfa]/70 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="req-category" className="block text-xs font-medium text-[#c4bcd9]">
                Category
              </label>
              <select
                id="req-category"
                value={categorySlug}
                onChange={(e) => setCategorySlug(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl border border-white/[0.12] bg-[#0a0714] px-3.5 text-sm text-white focus:border-[#a78bfa]/70 focus:outline-none"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="req-by" className="block text-xs font-medium text-[#c4bcd9]">
              Your name (optional)
            </label>
            <input
              id="req-by"
              value={requesterName}
              onChange={(e) => setRequesterName(e.target.value)}
              placeholder="Visitor"
              className="mt-1.5 h-11 w-full rounded-xl border border-white/[0.12] bg-black/35 px-3.5 text-sm text-white placeholder:text-[#7a7196] focus:border-[#a78bfa]/70 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="req-desc" className="block text-xs font-medium text-[#c4bcd9]">
              Description
            </label>
            <textarea
              id="req-desc"
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what would make this resource genuinely useful."
              className="mt-1.5 w-full rounded-xl border border-white/[0.12] bg-black/35 px-3.5 py-2.5 text-sm text-white placeholder:text-[#7a7196] focus:border-[#a78bfa]/70 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="req-link" className="block text-xs font-medium text-[#c4bcd9]">
              Reference link (optional)
            </label>
            <input
              id="req-link"
              type="url"
              value={referenceLink}
              onChange={(e) => setReferenceLink(e.target.value)}
              placeholder="https://..."
              className="mt-1.5 h-11 w-full rounded-xl border border-white/[0.12] bg-black/35 px-3.5 text-sm text-white placeholder:text-[#7a7196] focus:border-[#a78bfa]/70 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="req-extra" className="block text-xs font-medium text-[#c4bcd9]">
              Additional information (optional)
            </label>
            <input
              id="req-extra"
              value={additionalInfo}
              onChange={(e) => setAdditionalInfo(e.target.value)}
              placeholder="Preferred format, resolution, or compatibility"
              className="mt-1.5 h-11 w-full rounded-xl border border-white/[0.12] bg-black/35 px-3.5 text-sm text-white placeholder:text-[#7a7196] focus:border-[#a78bfa]/70 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="vital-btn-primary h-12 w-full rounded-full bg-white text-sm font-semibold text-[#06040d] hover:bg-[#ede9fe] disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Submitting...' : 'Submit Product Request'}
          </button>
        </form>
      )}
    </div>
  );
}

export function BlogPage() {
  const { navigate } = useApp();
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ posts: BlogPost[] }>('/api/blog')
      .then((res) => setPosts(res.posts))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="relative z-10 mx-auto max-w-5xl px-5 py-16 sm:px-8 sm:py-20">
      <div className="animate-hero">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#c4b5fd]/85">
          Journal &amp; Updates
        </p>
        <h1 className="mt-3 font-display text-4xl font-semibold tracking-[-0.035em] text-white sm:text-5xl">
          Blog
        </h1>
        <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-[#a8a0c2]">
          Release notes, guides, tutorials, and marketplace announcements written by Yuan.
        </p>
      </div>

      {loading ? (
        <p className="mt-14 text-sm text-[#958cb0]">Loading articles...</p>
      ) : posts.length === 0 ? (
        <p className="mt-14 rounded-2xl border border-white/[0.09] bg-[#0a0714]/65 p-12 text-sm text-[#9e96b8]">
          No published articles yet.
        </p>
      ) : (
        <div className="mt-12 divide-y divide-white/[0.08] border-y border-white/[0.08]">
          {posts.map((post, idx) => (
            <Reveal key={post.id} delay={idx * 60}>
              <button
                type="button"
                onClick={() => navigate(`/blog/${post.slug}`)}
                className="group grid w-full gap-4 py-8 text-left transition-colors hover:bg-white/[0.02] sm:grid-cols-[12rem_1fr_auto] sm:items-start sm:px-3 cursor-pointer"
              >
                <div className="font-mono text-[11px] text-[#958cb0]">
                  <p className="text-[#c4b5fd]">{post.category}</p>
                  <p className="mt-1">
                    {new Date(post.publishedAt).toLocaleDateString('en-PH', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </p>
                </div>

                <div>
                  <h2 className="font-display text-2xl font-semibold tracking-[-0.02em] text-white transition-colors group-hover:text-[#e9d5ff]">
                    {post.title}
                  </h2>
                  <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#a8a0c2]">
                    {post.excerpt}
                  </p>
                </div>

                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#c4b5fd] group-hover:text-white sm:pt-1">
                  Read
                  <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </span>
              </button>
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
}

export function BlogDetailPage({ slug }: { slug: string }) {
  const { navigate } = useApp();
  const [post, setPost] = useState<BlogPost | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ post: BlogPost }>(`/api/blog/${slug}`)
      .then((res) => setPost(res.post))
      .catch(() => setPost(null))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <div className="relative z-10 mx-auto max-w-3xl px-5 py-24 text-sm text-[#958cb0]">
        Loading article...
      </div>
    );
  }

  if (!post) {
    return (
      <div className="relative z-10 mx-auto max-w-3xl px-5 py-24 text-center">
        <p className="text-sm text-[#a8a0c2]">Article not found.</p>
        <button
          type="button"
          onClick={() => navigate('/blog')}
          className="mt-5 h-10 rounded-full bg-white px-5 text-xs font-semibold text-[#06040d] cursor-pointer"
        >
          Back to Blog
        </button>
      </div>
    );
  }

  return (
    <article className="relative z-10 mx-auto max-w-3xl px-5 py-16 sm:px-8 sm:py-20">
      <button
        type="button"
        onClick={() => navigate('/blog')}
        className="vital-link-underline inline-flex items-center gap-1.5 text-sm text-[#b5add0] hover:text-white cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Blog
      </button>

      <div className="mt-10 flex flex-wrap items-center gap-2.5 font-mono text-xs text-[#9b91b8]">
        <span className="text-[#c4b5fd]">{post.category}</span>
        <span aria-hidden="true">·</span>
        <span>
          {new Date(post.publishedAt).toLocaleDateString('en-PH', {
            month: 'long',
            day: 'numeric',
            year: 'numeric',
          })}
        </span>
        <span aria-hidden="true">·</span>
        <span>By {post.authorName}</span>
      </div>

      <h1 className="mt-4 font-display text-3xl font-semibold leading-[1.12] tracking-[-0.03em] text-white sm:text-5xl">
        {post.title}
      </h1>

      <div className="mt-10 border-t border-white/[0.08] pt-10 text-[16px] leading-[1.82] text-[#d5cde9] whitespace-pre-line">
        {post.content}
      </div>

      {post.tags.length > 0 && (
        <p className="mt-12 border-t border-white/[0.08] pt-6 font-mono text-xs text-[#82799e]">
          Tags: {post.tags.join(' · ')}
        </p>
      )}
    </article>
  );
}

export function AboutPage() {
  const { navigate } = useApp();

  return (
    <div className="relative z-10 mx-auto max-w-5xl px-5 py-16 sm:px-8 sm:py-20">
      <div className="relative overflow-hidden rounded-3xl border border-white/[0.11] bg-[#0a0714]/78 p-9 sm:p-16 animate-hero">
        <svg
          aria-hidden="true"
          viewBox="0 0 1000 380"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-40"
        >
          <defs>
            <linearGradient id="aboutSilk" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#a78bfa" stopOpacity="0" />
              <stop offset="50%" stopColor="#c4b5fd" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#6d28d9" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d="M-20 260 C240 110, 520 330, 1020 130" fill="none" stroke="url(#aboutSilk)" strokeWidth="1.4" />
          <path d="M-20 300 C260 165, 560 360, 1020 190" fill="none" stroke="url(#aboutSilk)" strokeWidth="0.9" opacity="0.6" />
        </svg>

        <div className="relative z-10 max-w-2xl">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#c4b5fd]">
            About vital.dev
          </p>
          <h1 className="mt-4 font-display text-4xl font-semibold leading-[1.08] tracking-[-0.035em] text-white sm:text-5xl">
            One calm space for practical digital essentials.
          </h1>
          <div className="mt-7 space-y-5 text-[15.5px] leading-[1.78] text-[#bcb4d4]">
            <p>
              vital.dev is an independent digital marketplace and freelance creator studio built and maintained by{' '}
              <strong className="font-semibold text-white">Yuan</strong>.
            </p>
            <p>
              Instead of scattering wallpapers, home-screen widgets, prompt libraries, templates, cooking planners, and defensive coding resources across cluttered drives and social feeds, everything lives under one thoughtfully designed catalog with clear specs, honest PHP pricing, and server-verified delivery.
            </p>
            <p>
              Every purchase confirmed via GCash or ShopeePay earns 0.5 vital.dev points per PHP 1 spent, transparently tracked in your personal points wallet ledger.
            </p>
          </div>
          <div className="mt-10 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => navigate('/store')}
              className="vital-btn-primary inline-flex h-11 items-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-[#06040d] hover:bg-[#ede9fe] cursor-pointer"
            >
              Explore Store
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/contact')}
              className="inline-flex h-11 items-center rounded-full border border-white/[0.16] px-6 text-sm font-medium text-[#ede9fe] hover:bg-white/[0.06] cursor-pointer"
            >
              Get in Touch
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ContactPage() {
  const { settings, navigate } = useApp();

  const socials = [
    {
      label: 'TikTok',
      handle: '@yuani.nani',
      href: 'https://www.tiktok.com/@yuani.nani',
    },
    {
      label: 'Instagram',
      handle: '@idk._9090909',
      href: 'https://www.instagram.com/idk._9090909',
    },
    {
      label: 'GitHub',
      handle: 'secretoplatatito-wq',
      href: 'https://github.com/secretoplatatito-wq',
    },
  ];

  return (
    <div className="relative z-10 mx-auto max-w-5xl px-5 py-16 sm:px-8 sm:py-20">
      <div className="max-w-2xl animate-hero">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#c4b5fd]/85">
          Creator Contact
        </p>
        <h1 className="mt-3 font-display text-4xl font-semibold tracking-[-0.035em] text-white sm:text-5xl">
          Connect with Yuan
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-[#a8a0c2]">
          Follow releases, share feedback, or explore the public source repositories across these verified channels. Personal phone or private messaging info stays hidden by default unless explicitly published by the owner.
        </p>
      </div>

      <div className="mt-12 divide-y divide-white/[0.08] border-y border-white/[0.08]">
        {socials.map((s) => (
          <a
            key={s.label}
            href={s.href}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex items-center justify-between gap-4 py-6 transition-colors hover:bg-white/[0.02] sm:px-3"
          >
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#958cb0]">
                {s.label}
              </p>
              <p className="mt-1 font-display text-2xl font-semibold tracking-[-0.02em] text-white transition-colors group-hover:text-[#e9d5ff]">
                {s.handle}
              </p>
            </div>
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.12] text-[#c4bcd9] transition-all group-hover:border-[#c4b5fd]/60 group-hover:text-white">
              <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </span>
          </a>
        ))}
      </div>

      {settings?.publicContactEnabled && settings.publicContactValue && (
        <div className="mt-8 rounded-2xl border border-white/[0.1] bg-[#0a0714]/75 p-6">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#c4b5fd]">
            {settings.publicContactLabel || 'Public Contact'}
          </p>
          <p className="mt-1.5 font-mono text-sm text-white">{settings.publicContactValue}</p>
        </div>
      )}

      <div className="mt-10 flex flex-col gap-5 rounded-2xl border border-white/[0.1] bg-[#0a0714]/70 p-7 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold text-white">Want a specific resource?</h2>
          <p className="mt-1 text-sm text-[#9e96b8]">
            Use the dedicated Request Product form so your suggestion gets tracked.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/request')}
          className="vital-btn-primary inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-white px-6 text-xs font-semibold text-[#06040d] hover:bg-[#ede9fe] cursor-pointer"
        >
          Request a Product
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
