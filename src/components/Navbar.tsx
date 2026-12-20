import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  ChevronDown,
  Menu,
  Search,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ThemePicker } from './ThemePicker';

const PRIMARY_LINKS = [
  { label: 'Home', path: '/' },
  { label: 'Store', path: '/store' },
  { label: 'Blog', path: '/blog' },
  { label: 'About', path: '/about' },
  { label: 'Contact', path: '/contact' },
];

export function VitalMark({ size = 24 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id="vitalLogoG" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="48%" stopColor="#c4b5fd" />
          <stop offset="100%" stopColor="#7c3aed" />
        </linearGradient>
      </defs>
      <path
        d="M5.5 7.5L12.6 21.5L15.4 21.5L22.5 7.5L18.4 7.5L14 16.9L9.6 7.5Z"
        fill="url(#vitalLogoG)"
      />
      <circle cx="14" cy="6.2" r="2.2" fill="#e9d5ff" />
    </svg>
  );
}

export function Navbar() {
  const {
    route,
    navigate,
    user,
    categories,
    settings,
    setSearchOpen,
    setActiveThemeBySlug,
  } = useApp();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [catMenuOpen, setCatMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [announcementDismissed, setAnnouncementDismissed] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem('vital_strip_dismissed') === '1';
    } catch {
      return false;
    }
  });
  const dropdownRef = useRef<HTMLDivElement>(null);
  const cleanRoute = route.split('?')[0];

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setCatMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCatMenuOpen(false);
        setDrawerOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const go = (path: string) => {
    setDrawerOpen(false);
    setCatMenuOpen(false);
    navigate(path);
  };

  const dismissAnnouncement = () => {
    setAnnouncementDismissed(true);
    try {
      window.sessionStorage.setItem('vital_strip_dismissed', '1');
    } catch {
      // ignore storage errors
    }
  };

  const showAnnouncement = Boolean(settings?.betaEnabled && !announcementDismissed);

  return (
    <>
      {/* Slim non-sticky studio announcement strip */}
      {showAnnouncement && settings && (
        <div className="relative z-40 hidden border-b border-white/[0.07] bg-[#080512]/90 sm:block">
          <div className="mx-auto flex h-9 max-w-7xl items-center justify-center gap-3 px-6 text-[12px] text-[#d8d0ec]/85">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#c4b5fd]">
              {settings.betaStatus} v{settings.betaVersion}
            </span>
            <span aria-hidden="true" className="text-white/20">·</span>
            <span className="truncate max-w-xl text-[#c6bddc]">
              Curated digital essentials, tools &amp; creative resources by Yuan
            </span>
            <button
              type="button"
              onClick={() => go('/store')}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[#e9d5ff] transition-colors hover:text-white cursor-pointer"
            >
              Explore releases
              <ArrowUpRight className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={dismissAnnouncement}
              aria-label="Dismiss announcement"
              className="absolute right-4 inline-flex h-6 w-6 items-center justify-center rounded-md text-[#9e96b8] transition-colors hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Primary sticky navigation bar */}
      <header
        className={`sticky top-0 z-50 transition-all duration-300 ${
          scrolled
            ? 'border-b border-white/[0.09] bg-[#06040d]/88 backdrop-blur-md'
            : 'border-b border-transparent bg-transparent'
        }`}
      >
        <div className="mx-auto flex h-[66px] max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
          {/* Zone 1: Brand mark */}
          <button
            type="button"
            onClick={() => {
              setActiveThemeBySlug(null);
              go('/');
            }}
            className="flex shrink-0 items-center gap-2.5 text-left whitespace-nowrap cursor-pointer"
            aria-label="vital.dev home"
          >
            <VitalMark size={24} />
            <span className="font-display text-[17px] font-semibold tracking-[-0.02em] text-white">
              vital<span className="text-[#a78bfa]">.dev</span>
            </span>
          </button>

          {/* Zone 2: Refined single-row desktop navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-7 lg:flex"
          >
            {PRIMARY_LINKS.slice(0, 2).map((link) => {
              const active = cleanRoute === link.path;
              return (
                <button
                  key={link.path}
                  type="button"
                  onClick={() => go(link.path)}
                  data-active={active ? 'true' : 'false'}
                  className={`vital-link-underline whitespace-nowrap py-1 text-[13px] font-medium tracking-[-0.005em] transition-colors cursor-pointer ${
                    active ? 'text-white' : 'text-[#b5add0] hover:text-white'
                  }`}
                >
                  {link.label}
                </button>
              );
            })}

            {/* Categories dropdown */}
            <div ref={dropdownRef} className="relative">
              <button
                type="button"
                aria-expanded={catMenuOpen}
                onClick={() => setCatMenuOpen((v) => !v)}
                data-active={cleanRoute === '/categories' ? 'true' : 'false'}
                className={`vital-link-underline inline-flex items-center gap-1 whitespace-nowrap py-1 text-[13px] font-medium tracking-[-0.005em] transition-colors cursor-pointer ${
                  cleanRoute === '/categories' || catMenuOpen
                    ? 'text-white'
                    : 'text-[#b5add0] hover:text-white'
                }`}
              >
                Categories
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    catMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {catMenuOpen && (
                <div className="absolute left-1/2 top-full mt-3 w-[440px] -translate-x-1/2 overflow-hidden rounded-2xl border border-white/[0.12] bg-[#0a0715]/97 p-3 shadow-2xl animate-fade-up">
                  <div className="grid grid-cols-2 gap-1">
                    {categories.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onMouseEnter={() => setActiveThemeBySlug(cat.slug)}
                        onClick={() => {
                          setActiveThemeBySlug(cat.slug);
                          go(`/store?category=${cat.slug}`);
                        }}
                        className="group flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-white/[0.05] cursor-pointer"
                      >
                        <div className="min-w-0 flex items-center gap-2.5">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: cat.theme.primaryColor }}
                          />
                          <span className="truncate text-[13px] font-medium text-[#e9e3f7] group-hover:text-white">
                            {cat.name}
                          </span>
                        </div>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-white/25 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#c4b5fd]" />
                      </button>
                    ))}
                  </div>
                  <div className="mt-2 flex items-center justify-between border-t border-white/[0.08] px-3 pt-2.5 text-[12px]">
                    <span className="text-[#8e85aa]">Explore every curated atmosphere</span>
                    <button
                      type="button"
                      onClick={() => go('/categories')}
                      className="inline-flex items-center gap-1 font-medium text-[#c4b5fd] hover:text-white cursor-pointer"
                    >
                      All categories
                      <ArrowUpRight className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {PRIMARY_LINKS.slice(2).map((link) => {
              const active =
                cleanRoute === link.path ||
                (link.path === '/blog' && cleanRoute.startsWith('/blog/'));
              return (
                <button
                  key={link.path}
                  type="button"
                  onClick={() => go(link.path)}
                  data-active={active ? 'true' : 'false'}
                  className={`vital-link-underline whitespace-nowrap py-1 text-[13px] font-medium tracking-[-0.005em] transition-colors cursor-pointer ${
                    active ? 'text-white' : 'text-[#b5add0] hover:text-white'
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Focused actions */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search catalog"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/[0.11] text-[#d5cdf0] transition-colors hover:border-white/25 hover:bg-white/[0.05] hover:text-white cursor-pointer"
            >
              <Search className="h-4 w-4" />
            </button>

            <ThemePicker variant="popover" />

            {user?.role === 'admin' && (
              <button
                type="button"
                onClick={() => go('/admin')}
                className="hidden h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#a78bfa]/35 bg-[#7c3aed]/16 px-3.5 text-[12px] font-medium text-[#ede9fe] transition-colors hover:bg-[#7c3aed]/28 sm:inline-flex cursor-pointer"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Admin
              </button>
            )}

            <button
              type="button"
              onClick={() => go('/account')}
              className="hidden h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/[0.14] bg-white/[0.04] px-4 text-[12.5px] font-medium text-white transition-all hover:border-white/30 hover:bg-white/[0.09] sm:inline-flex cursor-pointer"
            >
              <User className="h-3.5 w-3.5 text-[#c4b5fd]" />
              {user ? user.displayName.split(' ')[0] : 'Sign in'}
            </button>

            <button
              type="button"
              onClick={() => setDrawerOpen((v) => !v)}
              aria-label={drawerOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={drawerOpen}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.12] text-[#e9e3f7] hover:bg-white/[0.06] lg:hidden cursor-pointer"
            >
              {drawerOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile navigation drawer */}
        {drawerOpen && (
          <div className="border-t border-white/[0.08] bg-[#06040e]/98 px-5 py-5 lg:hidden animate-fade-up">
            <nav aria-label="Mobile navigation" className="flex flex-col">
              {[
                { label: 'Home', path: '/' },
                { label: 'Store', path: '/store' },
                { label: 'Categories', path: '/categories' },
                { label: 'Request Product', path: '/request' },
                { label: 'Blog', path: '/blog' },
                { label: 'About', path: '/about' },
                { label: 'Contact', path: '/contact' },
              ].map((link) => {
                const active = cleanRoute === link.path;
                return (
                  <button
                    key={link.path}
                    type="button"
                    onClick={() => go(link.path)}
                    className={`flex min-h-[46px] items-center justify-between border-b border-white/[0.06] text-[15px] font-medium transition-colors cursor-pointer ${
                      active ? 'text-white' : 'text-[#bdb5d8] hover:text-white'
                    }`}
                  >
                    <span>{link.label}</span>
                    <ArrowUpRight className="h-4 w-4 opacity-40" />
                  </button>
                );
              })}

              <div className="mt-4 border-t border-white/[0.08] pt-4">
                <p className="mb-2.5 font-mono text-[10px] uppercase tracking-[0.18em] text-[#958cb0]">
                  Theme
                </p>
                <ThemePicker variant="grid" />
              </div>

              <div className="mt-5 flex flex-col gap-2.5">
                {user?.role === 'admin' && (
                  <button
                    type="button"
                    onClick={() => go('/admin')}
                    className="flex min-h-[46px] items-center justify-center gap-2 rounded-full border border-[#a78bfa]/40 bg-[#7c3aed]/18 text-sm font-medium text-[#ede9fe] cursor-pointer"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    Admin Dashboard
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => go('/account')}
                  className="flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-white text-sm font-semibold text-[#06040d] cursor-pointer"
                >
                  <User className="h-4 w-4" />
                  {user ? `Account · ${user.displayName.split(' ')[0]}` : 'Sign in'}
                </button>
              </div>
            </nav>
          </div>
        )}
      </header>
    </>
  );
}
