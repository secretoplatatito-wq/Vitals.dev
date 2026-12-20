import { useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';

/**
 * High-performance multi-layer atmospheric studio backdrop crafted with pure CSS
 * gradients and layered vector silk ribbons inspired by cosmic dark obsidian and
 * deep violet studio lighting. Smoothly transitions per active category with
 * minimal full-viewport overdraw for locked 60/120fps scrolling on mobile.
 */
export function AmbientBackdrop() {
  const { activeTheme, themePreset, activeCategorySlug } = useApp();
  const isLight = themePreset.mode === 'light';
  const isMidnight = themePreset.id === 'midnight' && !activeCategorySlug;

  const primary = isLight
    ? themePreset.accent
    : isMidnight
      ? '#60a5fa'
      : activeTheme.primaryColor || '#a78bfa';
  const secondary = isLight
    ? themePreset.accentSoft
    : isMidnight
      ? '#1d4ed8'
      : activeTheme.secondaryColor || '#5b21b6';
  const bg = isLight
    ? themePreset.bg
    : isMidnight
      ? themePreset.bg
      : activeTheme.backgroundColor || '#040308';
  const silkLayerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    let rafId = 0;
    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const el = silkLayerRef.current;
        if (!el) return;
        const y = Math.min(window.scrollY, 1600);
        el.style.transform = `translate3d(0, ${y * -0.045}px, 0)`;
      });
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      style={{
        backgroundColor: bg,
        backgroundImage: isLight
          ? [
              `radial-gradient(ellipse 88% 58% at 50% -12%, ${primary}16 0%, ${secondary}0c 40%, transparent 72%)`,
              `radial-gradient(circle 48vw at 92% 88%, ${secondary}10 0%, transparent 68%)`,
            ].join(', ')
          : [
              `radial-gradient(ellipse 88% 58% at 50% -12%, ${primary}38 0%, ${secondary}24 36%, transparent 70%)`,
              `radial-gradient(circle 48vw at 92% 88%, ${secondary}28 0%, ${primary}10 42%, transparent 72%)`,
              isMidnight ? '' : activeTheme.gradient || '',
            ]
              .filter(Boolean)
              .join(', '),
        transition: 'background-color 700ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    >
      {/* Subtle cosmic micro-starfield (dark modes only) */}
      {!isLight && <div className="cosmic-stars absolute inset-0 opacity-60" />}

      {/* Multi-ribbon vector silk waves with smooth scroll-linked parallax */}
      <div ref={silkLayerRef} className="absolute inset-0">
        <svg
          className={`absolute inset-x-0 top-0 h-[112vh] w-full ${isLight ? 'opacity-[0.26]' : 'opacity-[0.48]'}`}
          viewBox="0 0 1440 900"
          fill="none"
          preserveAspectRatio="xMidYMin slice"
        >
          <defs>
            <linearGradient id="vitalSilkRibbonA" x1="0%" y1="15%" x2="100%" y2="85%">
              <stop offset="0%" stopColor={primary} stopOpacity="0" />
              <stop offset="28%" stopColor={primary} stopOpacity="0.52" />
              <stop offset="56%" stopColor="#f5f3ff" stopOpacity="0.28" />
              <stop offset="82%" stopColor={secondary} stopOpacity="0.38" />
              <stop offset="100%" stopColor={secondary} stopOpacity="0" />
            </linearGradient>
            <linearGradient id="vitalSilkRibbonB" x1="100%" y1="0%" x2="0%" y2="95%">
              <stop offset="0%" stopColor={secondary} stopOpacity="0" />
              <stop offset="35%" stopColor={primary} stopOpacity="0.32" />
              <stop offset="68%" stopColor={secondary} stopOpacity="0.22" />
              <stop offset="100%" stopColor={primary} stopOpacity="0" />
            </linearGradient>
            <radialGradient id="vitalSilkGlowFill" cx="50%" cy="22%" r="58%">
              <stop offset="0%" stopColor={primary} stopOpacity="0.22" />
              <stop offset="100%" stopColor={secondary} stopOpacity="0" />
            </radialGradient>
            <linearGradient id="vitalSilkSheen" x1="0%" y1="50%" x2="100%" y2="50%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
              <stop offset="50%" stopColor="#e9d5ff" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>
          </defs>

          <path
            d="M-120 300C180 120 430 470 760 280C1060 110 1280 340 1560 190L1560 440C1280 570 1010 340 720 490C410 650 180 360 -120 510Z"
            fill="url(#vitalSilkGlowFill)"
          />
          <path
            d="M-100 265C210 95 455 445 775 265C1085 95 1295 310 1550 165"
            stroke="url(#vitalSilkRibbonA)"
            strokeWidth="1.35"
          />
          <path
            d="M-100 292C205 130 460 472 780 295C1085 130 1290 340 1550 195"
            stroke="url(#vitalSilkRibbonA)"
            strokeWidth="0.9"
            opacity="0.76"
          />
          <path
            d="M-100 322C200 168 468 498 784 328C1084 166 1284 374 1550 228"
            stroke="url(#vitalSilkRibbonB)"
            strokeWidth="0.75"
            opacity="0.64"
          />
          <path
            d="M-100 356C195 212 478 525 790 365C1080 212 1276 410 1550 264"
            stroke="url(#vitalSilkRibbonB)"
            strokeWidth="0.6"
            opacity="0.46"
          />
          <ellipse
            cx="720"
            cy="245"
            rx="560"
            ry="210"
            stroke="url(#vitalSilkSheen)"
            strokeWidth="0.85"
            opacity="0.6"
          />
          <ellipse
            cx="720"
            cy="245"
            rx="710"
            ry="285"
            stroke="url(#vitalSilkRibbonB)"
            strokeWidth="0.65"
            opacity="0.36"
          />

          {(activeTheme.decoration === 'waves' || activeTheme.decoration === 'aurora') && (
            <path
              d="M-60 640C240 520 520 760 880 610C1140 500 1320 620 1520 560"
              stroke="url(#vitalSilkRibbonA)"
              strokeWidth="1.3"
              opacity="0.66"
            />
          )}
          {activeTheme.decoration === 'grid' && (
            <g opacity="0.18" stroke={primary} strokeWidth="0.6">
              <path d="M0 160H1440M0 320H1440M0 480H1440M0 640H1440" />
              <path d="M240 0V900M480 0V900M720 0V900M960 0V900M1200 0V900" />
            </g>
          )}
          {activeTheme.decoration === 'orbits' && (
            <g opacity="0.3" stroke={primary} strokeWidth="0.85">
              <circle cx="1140" cy="480" r="190" />
              <circle cx="1140" cy="480" r="290" strokeDasharray="3 10" />
            </g>
          )}
        </svg>
      </div>
    </div>
  );
}
