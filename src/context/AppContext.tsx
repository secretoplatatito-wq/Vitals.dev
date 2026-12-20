import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { apiFetch } from '../services/api';
import type { Category, CategoryTheme, PublicBootstrap, PublicProduct, UserProfile, WebsiteSettings } from '../shared/types';
import { makeBetaAckKey, shouldShowBetaModal } from '../shared/marketplace';
import { sfx } from '../utils/sfx';
import { firebaseSignOut, testConnection } from '../lib/firebase';
import { syncCatalogSeals } from '../lib/integrity';
import {
  DEFAULT_THEME_ID,
  resolveThemePreset,
  THEME_STORAGE_KEY,
  type ThemeId,
  type ThemePreset,
} from '../shared/themes';
import { scrollToTopSmooth } from '../components/SmoothScroll';

export interface ToastMessage {
  id: string;
  text: string;
  kind: 'success' | 'error' | 'info';
}

export const DEFAULT_THEME: CategoryTheme = {
  primaryColor: '#a78bfa',
  secondaryColor: '#6d28d9',
  backgroundColor: '#05030a',
  gradient:
    'radial-gradient(ellipse 85% 58% at 50% -10%, rgba(124, 58, 237, 0.34), rgba(19, 8, 38, 0.5) 52%, #05030a 100%)',
  decoration: 'orbits',
};

interface AppContextValue {
  loading: boolean;
  settings: WebsiteSettings | null;
  categories: Category[];
  products: PublicProduct[];
  user: UserProfile | null;
  hasAdmin: boolean;
  verifiedVisit: boolean;
  integrations: PublicBootstrap['integrations'];
  activeTheme: CategoryTheme;
  activeCategorySlug: string | null;
  setActiveThemeBySlug: (slug: string | null) => void;
  route: string;
  navigate: (hashPath: string) => void;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  betaVisible: boolean;
  acceptBeta: () => void;
  captchaPassed: boolean;
  markCaptchaPassed: () => void;
  refreshCatalog: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setUser: (u: UserProfile | null) => void;
  setSettings: (s: WebsiteSettings) => void;
  logout: () => Promise<void>;
  toast: (text: string, kind?: ToastMessage['kind']) => void;
  sfxMuted: boolean;
  toggleSfxMute: () => void;
  themeId: ThemeId;
  themePreset: ThemePreset;
  setThemeId: (id: ThemeId) => void;
}

const AppContext = createContext<AppContextValue | null>(null);
const BETA_STORAGE_KEY = 'vital_beta_ack_v1';

function parseHashRoute(): string {
  if (typeof window === 'undefined') return '/';
  const raw = window.location.hash.replace(/^#/, '');
  return raw.startsWith('/') ? raw : '/';
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<WebsiteSettings | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<PublicProduct[]>([]);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [hasAdmin, setHasAdmin] = useState(true);
  const [verifiedVisit, setVerifiedVisit] = useState(false);
  const [integrations, setIntegrations] = useState<PublicBootstrap['integrations']>({
    captchaMode: 'server_challenge',
    turnstileSiteKey: null,
    paymentMode: 'sandbox_manual',
    telegramConfigured: false,
  });
  const [activeCategorySlug, setActiveCategorySlug] = useState<string | null>(null);
  const [route, setRoute] = useState<string>(parseHashRoute);
  const [searchOpen, setSearchOpen] = useState(false);
  const [betaAck, setBetaAck] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem(BETA_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [sfxMuted, setSfxMuted] = useState(() => sfx.isMuted());
  const [themeId, setThemeIdState] = useState<ThemeId>(() => {
    try {
      return resolveThemePreset(window.localStorage.getItem(THEME_STORAGE_KEY)).id;
    } catch {
      return DEFAULT_THEME_ID;
    }
  });
  const themePreset = useMemo(() => resolveThemePreset(themeId), [themeId]);
  const reloadReportedRef = useRef(false);

  const setThemeId = useCallback((id: ThemeId) => {
    const next = resolveThemePreset(id);
    setThemeIdState(next.id);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next.id);
    } catch {
      // ignore storage failure
    }
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    root.setAttribute('data-vital-theme', themePreset.id);
    root.setAttribute('data-vital-mode', themePreset.mode);
    if (themePreset.mode === 'light') {
      root.classList.remove('dark');
    } else {
      root.classList.add('dark');
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', themePreset.metaThemeColor);
  }, [themePreset]);

  const toast = useCallback((text: string, kind: ToastMessage['kind'] = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, text, kind }]);
    if (kind === 'success') sfx.play('success', 0.35);
    else if (kind === 'error') sfx.play('error', 0.35);
    else sfx.play('message', 0.3);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const refreshCatalog = useCallback(async () => {
    try {
      const [catRes, prodRes] = await Promise.all([
        apiFetch<{ categories: Category[] }>('/api/categories'),
        apiFetch<{ products: PublicProduct[] }>('/api/products'),
      ]);
      setCategories(catRes.categories);
      syncCatalogSeals(prodRes.products);
      setProducts(prodRes.products);
    } catch {
      // Keep previous state on transient network failure
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await apiFetch<{ user: UserProfile | null }>('/api/auth/me');
      setUser(res.user);
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    testConnection().catch(() => {});
    (async () => {
      try {
        const [boot, prodRes] = await Promise.all([
          apiFetch<PublicBootstrap>('/api/bootstrap'),
          apiFetch<{ products: PublicProduct[] }>('/api/products'),
        ]);
        if (cancelled) return;
        setSettings(boot.settings);
        setCategories(boot.categories);
        syncCatalogSeals(prodRes.products);
        setProducts(prodRes.products);
        setHasAdmin(boot.hasAdmin);
        setIntegrations(boot.integrations);
        setVerifiedVisit(boot.session.verifiedVisit);
        setUser(boot.session.user);

        // Record true document reload (never ordinary SPA navigation)
        if (!reloadReportedRef.current && boot.session.verifiedVisit) {
          reloadReportedRef.current = true;
          const navEntry = performance.getEntriesByType?.('navigation')?.[0] as PerformanceNavigationTiming | undefined;
          if (navEntry && navEntry.type === 'reload') {
            apiFetch('/api/analytics/reload', { method: 'POST' }).catch(() => {});
          }
        }
      } catch {
        // Leave empty safe defaults
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const onHash = () => {
      setRoute(parseHashRoute());
      setSearchOpen(false);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const navigate = useCallback((hashPath: string) => {
    const target = hashPath.startsWith('/') ? hashPath : `/${hashPath}`;
    sfx.play('click', 0.25);
    if (window.location.hash !== `#${target}`) {
      window.location.hash = `#${target}`;
    } else {
      setRoute(target);
    }
    scrollToTopSmooth();
  }, []);

  const setActiveThemeBySlug = useCallback((slug: string | null) => {
    setActiveCategorySlug(slug);
  }, []);

  const activeTheme = useMemo<CategoryTheme>(() => {
    if (!activeCategorySlug) return DEFAULT_THEME;
    const found = categories.find((c) => c.slug === activeCategorySlug);
    return found ? found.theme : DEFAULT_THEME;
  }, [activeCategorySlug, categories]);

  const betaVisible = useMemo(() => {
    if (!settings) return false;
    return shouldShowBetaModal(
      settings.betaEnabled,
      settings.betaVersion,
      settings.betaResetNonce,
      betaAck,
    );
  }, [settings, betaAck]);

  const acceptBeta = useCallback(() => {
    if (!settings) return;
    sfx.play('click', 0.35);
    const key = makeBetaAckKey(settings.betaVersion, settings.betaResetNonce);
    setBetaAck(key);
    try {
      window.localStorage.setItem(BETA_STORAGE_KEY, key);
    } catch {
      // Ignore storage error
    }
  }, [settings]);

  const markCaptchaPassed = useCallback(() => {
    setVerifiedVisit(true);
    sfx.play('success', 0.4);
  }, []);

  const logout = useCallback(async () => {
    try {
      await Promise.allSettled([
        apiFetch('/api/auth/logout', { method: 'POST' }),
        firebaseSignOut(),
      ]);
    } catch {
      // Ignore
    }
    setUser(null);
    toast('Signed out of vital.dev.', 'info');
    navigate('/');
  }, [navigate, toast]);

  const toggleSfxMute = useCallback(() => {
    const nextMuted = sfx.toggleMute();
    setSfxMuted(nextMuted);
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      loading,
      settings,
      categories,
      products,
      user,
      hasAdmin,
      verifiedVisit,
      integrations,
      activeTheme,
      activeCategorySlug,
      setActiveThemeBySlug,
      route,
      navigate,
      searchOpen,
      setSearchOpen,
      betaVisible,
      acceptBeta,
      captchaPassed: verifiedVisit,
      markCaptchaPassed,
      refreshCatalog,
      refreshUser,
      setUser,
      setSettings,
      logout,
      toast,
      sfxMuted,
      toggleSfxMute,
      themeId,
      themePreset,
      setThemeId,
    }),
    [
      loading,
      settings,
      categories,
      products,
      user,
      hasAdmin,
      verifiedVisit,
      integrations,
      activeTheme,
      activeCategorySlug,
      setActiveThemeBySlug,
      route,
      navigate,
      searchOpen,
      betaVisible,
      acceptBeta,
      markCaptchaPassed,
      refreshCatalog,
      refreshUser,
      logout,
      toast,
      sfxMuted,
      toggleSfxMute,
      themeId,
      themePreset,
      setThemeId,
    ],
  );

  return (
    <AppContext.Provider value={value}>
      {children}
      {/* Toast viewport */}
      <div
        aria-live="polite"
        className="fixed bottom-5 right-5 z-[90] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto px-4 py-3 rounded-xl border text-sm shadow-2xl backdrop-blur-md animate-fade-up ${
              t.kind === 'success'
                ? 'bg-emerald-950/90 border-emerald-500/40 text-emerald-100'
                : t.kind === 'error'
                  ? 'bg-rose-950/90 border-rose-500/40 text-rose-100'
                  : 'bg-[#120c22]/95 border-violet-400/35 text-violet-50'
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
