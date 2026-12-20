import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';

interface MagneticButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  strength?: number;
  children: React.ReactNode;
}

/**
 * Refined magnetic interaction using GSAP quickTo for tactile studio CTAs.
 * Automatically inert on coarse touch pointers and prefers-reduced-motion.
 */
export function MagneticButton({
  strength = 0.22,
  className = '',
  children,
  onMouseMove,
  onMouseLeave,
  ...props
}: MagneticButtonProps) {
  const ref = useRef<HTMLButtonElement>(null);
  const xTo = useRef<gsap.QuickToFunc | null>(null);
  const yTo = useRef<gsap.QuickToFunc | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    if (window.matchMedia?.('(pointer: coarse)').matches) return;

    xTo.current = gsap.quickTo(el, 'x', { duration: 0.45, ease: 'power3.out' });
    yTo.current = gsap.quickTo(el, 'y', { duration: 0.45, ease: 'power3.out' });

    return () => {
      xTo.current = null;
      yTo.current = null;
    };
  }, []);

  const handleMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (xTo.current && yTo.current && ref.current) {
      const rect = ref.current.getBoundingClientRect();
      const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
      const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
      xTo.current(Math.max(-8, Math.min(8, dx)));
      yTo.current(Math.max(-6, Math.min(6, dy)));
    }
    onMouseMove?.(e);
  };

  const handleLeave = (e: React.MouseEvent<HTMLButtonElement>) => {
    xTo.current?.(0);
    yTo.current?.(0);
    onMouseLeave?.(e);
  };

  return (
    <button
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className={className}
      {...props}
    >
      {children}
    </button>
  );
}
