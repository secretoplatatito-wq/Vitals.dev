import { useState } from 'react';
import type { Category } from '../shared/types';

interface ArtworkCoverProps {
  title: string;
  category?: Category;
  imageUrl?: string | null;
  className?: string;
  compact?: boolean;
  priority?: boolean;
}

/**
 * Hand-crafted procedural editorial SVG compositions per category slug.
 * Zero AI-generated or stock images; each category carries its own distinct
 * visual motif and harmonious lighting treatment.
 */
function CategoryMotifSvg({
  slug,
  primary,
  secondary,
  uid,
}: {
  slug: string;
  primary: string;
  secondary: string;
  uid: string;
}) {
  const gA = `cov-a-${uid}`;
  const gB = `cov-b-${uid}`;
  const gC = `cov-c-${uid}`;

  switch (slug) {
    case 'wallpapers':
      return (
        <svg viewBox="0 0 400 280" className="h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id={gA} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={primary} stopOpacity="0.65" />
              <stop offset="100%" stopColor={secondary} stopOpacity="0.1" />
            </linearGradient>
            <radialGradient id={gB} cx="68%" cy="32%" r="55%">
              <stop offset="0%" stopColor="#f5f3ff" stopOpacity="0.45" />
              <stop offset="42%" stopColor={primary} stopOpacity="0.32" />
              <stop offset="100%" stopColor={secondary} stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="272" cy="88" r="118" fill={`url(#${gB})`} />
          <path d="M-20 220 C85 128 190 250 310 142 C360 98 395 110 420 96 L420 300 L-20 300 Z" fill={`url(#${gA})`} opacity="0.52" />
          <path d="M-20 248 C95 168 205 270 330 176 C370 146 400 154 420 144 L420 300 L-20 300 Z" fill={secondary} opacity="0.44" />
          <circle cx="272" cy="88" r="54" fill="none" stroke="#f5f3ff" strokeOpacity="0.28" strokeWidth="0.9" />
          <circle cx="272" cy="88" r="82" fill="none" stroke={primary} strokeOpacity="0.24" strokeWidth="0.7" strokeDasharray="3 7" />
        </svg>
      );

    case 'widgets':
      return (
        <svg viewBox="0 0 400 280" className="h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id={gA} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={primary} stopOpacity="0.34" />
              <stop offset="100%" stopColor={secondary} stopOpacity="0.08" />
            </linearGradient>
          </defs>
          <rect x="44" y="42" width="144" height="92" rx="16" fill={`url(#${gA})`} stroke={primary} strokeOpacity="0.38" strokeWidth="0.9" />
          <rect x="206" y="42" width="150" height="58" rx="14" fill="rgba(255,255,255,0.04)" stroke="#f5f3ff" strokeOpacity="0.18" strokeWidth="0.8" />
          <rect x="206" y="114" width="68" height="122" rx="14" fill={secondary} fillOpacity="0.28" stroke={primary} strokeOpacity="0.28" strokeWidth="0.8" />
          <rect x="288" y="114" width="68" height="54" rx="12" fill="rgba(255,255,255,0.03)" stroke="#f5f3ff" strokeOpacity="0.16" strokeWidth="0.8" />
          <rect x="44" y="150" width="144" height="86" rx="16" fill="rgba(255,255,255,0.03)" stroke={primary} strokeOpacity="0.22" strokeWidth="0.8" />
          <path d="M68 206 C96 178 128 216 164 172" stroke="#e9d5ff" strokeOpacity="0.55" strokeWidth="1.5" fill="none" strokeLinecap="round" />
          <circle cx="84" cy="84" r="18" fill="none" stroke="#f5f3ff" strokeOpacity="0.45" strokeWidth="2" strokeDasharray="78 36" />
          <rect x="224" y="64" width="74" height="6" rx="3" fill="#f5f3ff" fillOpacity="0.4" />
          <rect x="224" y="78" width="44" height="5" rx="2.5" fill={primary} fillOpacity="0.45" />
        </svg>
      );

    case 'phone-ideas':
      return (
        <svg viewBox="0 0 400 280" className="h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id={gA} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={primary} stopOpacity="0.42" />
              <stop offset="100%" stopColor={secondary} stopOpacity="0.06" />
            </linearGradient>
          </defs>
          <g transform="rotate(-8 200 140)">
            <rect x="118" y="28" width="108" height="224" rx="22" fill="rgba(255,255,255,0.04)" stroke={primary} strokeOpacity="0.4" strokeWidth="1.1" />
            <rect x="134" y="62" width="76" height="44" rx="10" fill={`url(#${gA})`} />
            <circle cx="148" cy="126" r="10" fill="#f5f3ff" fillOpacity="0.26" />
            <circle cx="172" cy="126" r="10" fill={primary} fillOpacity="0.34" />
            <circle cx="196" cy="126" r="10" fill={secondary} fillOpacity="0.48" />
            <rect x="136" y="152" width="72" height="10" rx="5" fill="#f5f3ff" fillOpacity="0.2" />
            <rect x="136" y="170" width="52" height="8" rx="4" fill="#f5f3ff" fillOpacity="0.12" />
          </g>
          <g transform="rotate(6 250 145)">
            <rect x="206" y="54" width="96" height="196" rx="20" fill="rgba(10,7,20,0.68)" stroke="#f5f3ff" strokeOpacity="0.22" strokeWidth="0.9" />
            <rect x="220" y="82" width="68" height="68" rx="14" fill={`url(#${gA})`} />
            <circle cx="254" cy="116" r="18" fill="none" stroke="#f5f3ff" strokeOpacity="0.42" strokeWidth="1" />
          </g>
        </svg>
      );

    case 'prompts':
      return (
        <svg viewBox="0 0 400 280" className="h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <radialGradient id={gA} cx="50%" cy="46%" r="55%">
              <stop offset="0%" stopColor={primary} stopOpacity="0.42" />
              <stop offset="100%" stopColor={secondary} stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="200" cy="134" r="128" fill={`url(#${gA})`} />
          <g stroke="#f5f3ff" strokeOpacity="0.22" strokeWidth="0.85" fill="none">
            <rect x="58" y="64" width="284" height="152" rx="18" />
            <line x1="84" y1="102" x2="220" y2="102" stroke={primary} strokeOpacity="0.6" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="84" y1="128" x2="306" y2="128" stroke="#f5f3ff" strokeOpacity="0.34" strokeWidth="1.6" strokeLinecap="round" />
            <line x1="84" y1="150" x2="262" y2="150" stroke="#f5f3ff" strokeOpacity="0.24" strokeWidth="1.6" strokeLinecap="round" />
            <line x1="84" y1="176" x2="180" y2="176" stroke={primary} strokeOpacity="0.52" strokeWidth="1.6" strokeLinecap="round" />
          </g>
          <path d="M300 78 L305 92 L319 97 L305 102 L300 116 L295 102 L281 97 L295 92 Z" fill="#f5f3ff" fillOpacity="0.52" />
        </svg>
      );

    case 'skills':
      return (
        <svg viewBox="0 0 400 280" className="h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id={gA} x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={secondary} stopOpacity="0.16" />
              <stop offset="100%" stopColor={primary} stopOpacity="0.55" />
            </linearGradient>
          </defs>
          <path d="M40 230 Q140 80 240 160 T380 54" stroke={`url(#${gA})`} strokeWidth="2.2" fill="none" />
          <path d="M40 250 Q145 106 245 186 T380 82" stroke={primary} strokeOpacity="0.26" strokeWidth="1" fill="none" />
          <circle cx="116" cy="148" r="24" fill="rgba(255,255,255,0.04)" stroke={primary} strokeOpacity="0.5" strokeWidth="1" />
          <circle cx="240" cy="160" r="14" fill={primary} fillOpacity="0.45" />
          <circle cx="326" cy="96" r="32" fill="none" stroke="#f5f3ff" strokeOpacity="0.28" strokeWidth="0.9" strokeDasharray="4 6" />
          <circle cx="326" cy="96" r="8" fill="#f5f3ff" fillOpacity="0.65" />
        </svg>
      );

    case 'cooking':
      return (
        <svg viewBox="0 0 400 280" className="h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <radialGradient id={gA} cx="46%" cy="54%" r="52%">
              <stop offset="0%" stopColor={primary} stopOpacity="0.46" />
              <stop offset="100%" stopColor={secondary} stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="196" cy="148" r="118" fill={`url(#${gA})`} />
          <ellipse cx="200" cy="166" rx="116" ry="52" fill="none" stroke="#f5f3ff" strokeOpacity="0.28" strokeWidth="1" />
          <ellipse cx="200" cy="166" rx="84" ry="36" fill={secondary} fillOpacity="0.25" stroke={primary} strokeOpacity="0.42" strokeWidth="0.9" />
          <path d="M162 118 C152 94 172 80 162 56" stroke="#f5f3ff" strokeOpacity="0.42" strokeWidth="1.2" fill="none" strokeLinecap="round" />
          <path d="M200 112 C190 86 212 72 200 44" stroke={primary} strokeOpacity="0.58" strokeWidth="1.4" fill="none" strokeLinecap="round" />
          <path d="M238 118 C228 94 248 80 238 56" stroke="#f5f3ff" strokeOpacity="0.34" strokeWidth="1.2" fill="none" strokeLinecap="round" />
        </svg>
      );

    case 'coding':
      return (
        <svg viewBox="0 0 400 280" className="h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id={gA} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={primary} stopOpacity="0.25" />
              <stop offset="100%" stopColor={secondary} stopOpacity="0.06" />
            </linearGradient>
          </defs>
          <g stroke={primary} strokeOpacity="0.14" strokeWidth="0.65">
            <path d="M0 70H400M0 140H400M0 210H400" />
            <path d="M80 0V280M160 0V280M240 0V280M320 0V280" />
          </g>
          <rect x="64" y="54" width="272" height="172" rx="14" fill={`url(#${gA})`} stroke={primary} strokeOpacity="0.35" strokeWidth="0.9" />
          <path d="M118 118 L94 140 L118 162" stroke="#f5f3ff" strokeOpacity="0.56" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M282 118 L306 140 L282 162" stroke="#f5f3ff" strokeOpacity="0.56" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="216" y1="106" x2="184" y2="174" stroke={primary} strokeOpacity="0.72" strokeWidth="2" strokeLinecap="round" />
          <rect x="140" y="76" width="54" height="5" rx="2.5" fill={primary} fillOpacity="0.4" />
          <rect x="206" y="76" width="32" height="5" rx="2.5" fill="#f5f3ff" fillOpacity="0.24" />
        </svg>
      );

    case 'security':
      return (
        <svg viewBox="0 0 400 280" className="h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <radialGradient id={gA} cx="50%" cy="50%" r="48%">
              <stop offset="0%" stopColor={primary} stopOpacity="0.4" />
              <stop offset="100%" stopColor={secondary} stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="200" cy="140" r="120" fill={`url(#${gA})`} />
          <circle cx="200" cy="140" r="96" fill="none" stroke={primary} strokeOpacity="0.28" strokeWidth="0.9" strokeDasharray="4 8" />
          <circle cx="200" cy="140" r="68" fill="none" stroke="#f5f3ff" strokeOpacity="0.22" strokeWidth="0.9" />
          <path
            d="M200 78 L244 96 V136 C244 166 225 188 200 202 C175 188 156 166 156 136 V96 Z"
            fill={secondary}
            fillOpacity="0.3"
            stroke="#f5f3ff"
            strokeOpacity="0.5"
            strokeWidth="1.2"
          />
          <circle cx="200" cy="134" r="10" fill={primary} fillOpacity="0.72" />
          <line x1="200" y1="144" x2="200" y2="162" stroke="#f5f3ff" strokeOpacity="0.65" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'templates':
      return (
        <svg viewBox="0 0 400 280" className="h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id={gA} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={primary} stopOpacity="0.36" />
              <stop offset="100%" stopColor={secondary} stopOpacity="0.06" />
            </linearGradient>
          </defs>
          <rect x="66" y="42" width="218" height="156" rx="12" fill="rgba(255,255,255,0.03)" stroke={primary} strokeOpacity="0.32" strokeWidth="0.9" />
          <rect x="116" y="78" width="218" height="158" rx="12" fill="rgba(8,6,18,0.72)" stroke="#f5f3ff" strokeOpacity="0.28" strokeWidth="0.9" />
          <rect x="134" y="98" width="182" height="58" rx="8" fill={`url(#${gA})`} />
          <rect x="134" y="170" width="84" height="48" rx="6" fill="rgba(255,255,255,0.04)" stroke={primary} strokeOpacity="0.24" strokeWidth="0.7" />
          <rect x="232" y="170" width="84" height="48" rx="6" fill="rgba(255,255,255,0.04)" stroke="#f5f3ff" strokeOpacity="0.16" strokeWidth="0.7" />
        </svg>
      );

    case 'tutorials':
    default:
      return (
        <svg viewBox="0 0 400 280" className="h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id={gA} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={primary} stopOpacity="0.48" />
              <stop offset="100%" stopColor={secondary} stopOpacity="0.08" />
            </linearGradient>
            <linearGradient id={gC} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={primary} stopOpacity="0" />
              <stop offset="50%" stopColor="#f5f3ff" stopOpacity="0.36" />
              <stop offset="100%" stopColor={primary} stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d="M-20 198 C90 92 220 232 420 96" stroke={`url(#${gC})`} strokeWidth="1.4" fill="none" />
          <path d="M-20 228 C110 128 240 250 420 126" stroke={primary} strokeOpacity="0.34" strokeWidth="1" fill="none" />
          <circle cx="200" cy="138" r="56" fill={`url(#${gA})`} stroke="#f5f3ff" strokeOpacity="0.28" strokeWidth="0.9" />
          <path d="M188 118 L222 138 L188 158 Z" fill="#f5f3ff" fillOpacity="0.72" />
        </svg>
      );
  }
}

export function ArtworkCover({
  title,
  category,
  imageUrl,
  className = '',
  compact = false,
  priority = false,
}: ArtworkCoverProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const primary = category?.theme.primaryColor || '#a78bfa';
  const secondary = category?.theme.secondaryColor || '#5b21b6';
  const slug = category?.slug || 'tutorials';
  const safeUid = `${slug}-${title.length}`;

  if (imageUrl && !imgFailed) {
    return (
      <div data-vital-keep-dark="true" className={`relative overflow-hidden bg-[#080512] ${className}`}>
        <img
          src={imageUrl}
          alt={title}
          loading={priority ? 'eager' : 'lazy'}
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#05030a]/75 via-transparent to-transparent" />
      </div>
    );
  }

  return (
    <div
      data-vital-keep-dark="true"
      className={`relative overflow-hidden bg-[#070512] ${className}`}
      style={{
        backgroundImage: `radial-gradient(ellipse 88% 72% at 24% 12%, ${primary}38, transparent 60%), radial-gradient(ellipse 75% 75% at 88% 92%, ${secondary}3e, transparent 64%), linear-gradient(155deg, #0b0719 0%, #05030a 100%)`,
      }}
    >
      {/* Unique procedural SVG illustration per category */}
      <div className="absolute inset-0 transition-transform duration-700 ease-out group-hover:scale-[1.035]">
        <CategoryMotifSvg slug={slug} primary={primary} secondary={secondary} uid={safeUid} />
      </div>

      {/* Subtle grain texture */}
      <div className="vital-grain pointer-events-none absolute inset-0 opacity-[0.06]" />

      {/* Crisp dark edge vignette */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#040308]/70 via-transparent to-[#040308]/12" />

      {/* Editorial corner label */}
      <div className="relative flex h-full w-full flex-col justify-end p-5">
        <span
          className={`${compact ? 'text-[10px]' : 'text-[11px]'} font-mono uppercase tracking-[0.2em] text-white/55`}
        >
          {category?.name || 'Digital Edition'}
        </span>
      </div>
    </div>
  );
}
