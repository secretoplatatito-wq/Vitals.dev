import { ArrowUpRight, Volume2, VolumeX } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { VitalMark } from './Navbar';

export function Footer() {
  const { navigate, sfxMuted, toggleSfxMute, categories } = useApp();

  return (
    <footer className="relative z-10 mt-28 border-t border-white/[0.08] bg-[#040309]/85 backdrop-blur-md">
      {/* Subtle horizon silk curve atop footer */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-px h-px"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(196,181,253,0.45) 50%, transparent 100%)',
        }}
      />

      <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20">
        {/* Quiet editorial closing statement */}
        <div className="flex flex-col items-start justify-between gap-8 border-b border-white/[0.08] pb-14 lg:flex-row lg:items-end">
          <div className="max-w-xl">
            <div className="flex items-center gap-2.5">
              <VitalMark size={22} />
              <span className="font-display text-lg font-semibold tracking-[-0.02em] text-white">
                vital<span className="text-[#a78bfa]">.dev</span>
              </span>
            </div>
            <h2 className="mt-5 font-display text-3xl font-semibold leading-[1.1] tracking-[-0.03em] text-white sm:text-4xl">
              Crafted for calm, intentional digital setups.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#9e96b8]">
              An independent studio and marketplace built by Yuan — wallpapers, widgets, templates, prompts, coding kits, and everyday resources delivered privately.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/store')}
              className="vital-btn-primary inline-flex h-11 items-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-[#06040d] hover:bg-[#ede9fe] cursor-pointer"
            >
              Browse Store
              <ArrowUpRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/request')}
              className="inline-flex h-11 items-center gap-2 rounded-full border border-white/[0.15] px-5 text-sm font-medium text-[#e9e3f7] transition-colors hover:border-white/30 hover:bg-white/[0.05] cursor-pointer"
            >
              Request a resource
            </button>
          </div>
        </div>

        {/* Navigation matrix */}
        <div className="grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-3">
            <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#82799e]">
              Marketplace
            </p>
            <ul className="mt-4 space-y-2.5 text-sm text-[#c4bcd9]">
              <li>
                <button type="button" onClick={() => navigate('/store')} className="vital-link-underline hover:text-white cursor-pointer">
                  All products
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/categories')} className="vital-link-underline hover:text-white cursor-pointer">
                  Category atmospheres
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/request')} className="vital-link-underline hover:text-white cursor-pointer">
                  Request a product
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/account')} className="vital-link-underline hover:text-white cursor-pointer">
                  Account & wallet
                </button>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-3">
            <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#82799e]">
              Collections
            </p>
            <ul className="mt-4 space-y-2.5 text-sm text-[#c4bcd9]">
              {categories.slice(0, 5).map((cat) => (
                <li key={cat.id}>
                  <button
                    type="button"
                    onClick={() => navigate(`/store?category=${cat.slug}`)}
                    className="vital-link-underline hover:text-white cursor-pointer"
                  >
                    {cat.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3">
            <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#82799e]">
              Studio
            </p>
            <ul className="mt-4 space-y-2.5 text-sm text-[#c4bcd9]">
              <li>
                <button type="button" onClick={() => navigate('/blog')} className="vital-link-underline hover:text-white cursor-pointer">
                  Blog & insights
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/about')} className="vital-link-underline hover:text-white cursor-pointer">
                  About Yuan
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/contact')} className="vital-link-underline hover:text-white cursor-pointer">
                  Contact
                </button>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-3">
            <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#82799e]">
              Connect
            </p>
            <ul className="mt-4 space-y-2.5 text-sm text-[#c4bcd9]">
              <li>
                <a
                  href="https://www.tiktok.com/@yuani.nani"
                  target="_blank"
                  rel="noreferrer"
                  className="vital-link-underline inline-flex items-center gap-1 hover:text-white"
                >
                  TikTok · @yuani.nani
                  <ArrowUpRight className="h-3 w-3 opacity-50" />
                </a>
              </li>
              <li>
                <a
                  href="https://www.instagram.com/idk._9090909/"
                  target="_blank"
                  rel="noreferrer"
                  className="vital-link-underline inline-flex items-center gap-1 hover:text-white"
                >
                  Instagram · @idk._9090909
                  <ArrowUpRight className="h-3 w-3 opacity-50" />
                </a>
              </li>
              <li>
                <a
                  href="https://github.com/secretoplatatito-wq"
                  target="_blank"
                  rel="noreferrer"
                  className="vital-link-underline inline-flex items-center gap-1 hover:text-white"
                >
                  GitHub · secretoplatatito-wq
                  <ArrowUpRight className="h-3 w-3 opacity-50" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="flex flex-col items-start justify-between gap-4 border-t border-white/[0.08] pt-6 text-xs text-[#82799e] sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>© {new Date().getFullYear()} vital.dev</span>
            <span aria-hidden="true">·</span>
            <span>UI audio cues sourced from Wyzowl (CC0)</span>
          </div>

          <button
            type="button"
            onClick={toggleSfxMute}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/[0.11] px-3.5 text-xs text-[#c4bcd9] transition-colors hover:border-white/25 hover:text-white cursor-pointer"
          >
            {sfxMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            {sfxMuted ? 'Sound off' : 'Sound on'}
          </button>
        </div>

        {/* Monumental editorial signature wordmark */}
        <div
          aria-hidden="true"
          className="mt-10 select-none overflow-hidden pt-2 text-center"
        >
          <p className="font-display text-[clamp(4.25rem,17.5vw,13.5rem)] font-semibold leading-[0.82] tracking-[-0.055em] text-white/[0.045]">
            vital.dev
          </p>
        </div>
      </div>
    </footer>
  );
}
