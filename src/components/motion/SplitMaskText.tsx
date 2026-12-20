import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

interface SplitMaskTextProps {
  text: string;
  accentWords?: number;
  accentClassName?: string;
  className?: string;
  as?: 'h1' | 'h2' | 'h3';
  triggerOnScroll?: boolean;
  delay?: number;
}

/**
 * Editorial masked baseline headline reveal inspired by studio motion typography.
 * Renders cleanly at opacity 1 if reduced-motion is preferred or after reveal completes.
 */
export function SplitMaskText({
  text,
  accentWords = 0,
  accentClassName = 'vital-lavender-text',
  className = '',
  as: Tag = 'h1',
  triggerOnScroll = false,
  delay = 0.08,
}: SplitMaskTextProps) {
  const containerRef = useRef<HTMLElement>(null);
  const words = text.trim().split(/\s+/).filter(Boolean);
  const accentStart = accentWords > 0 ? Math.max(0, words.length - accentWords) : words.length;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const spans = el.querySelectorAll<HTMLElement>('[data-word-inner]');
    if (spans.length === 0) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        spans,
        { yPercent: 108, opacity: 0.01 },
        {
          yPercent: 0,
          opacity: 1,
          duration: 0.9,
          ease: 'expo.out',
          stagger: 0.055,
          delay: triggerOnScroll ? 0 : delay,
          clearProps: 'transform',
          ...(triggerOnScroll
            ? {
                scrollTrigger: {
                  trigger: el,
                  start: 'top 86%',
                  once: true,
                },
              }
            : {}),
        },
      );
    }, containerRef);

    return () => ctx.revert();
  }, [text, triggerOnScroll, delay]);

  return (
    <Tag ref={containerRef as never} className={className}>
      {words.map((word, idx) => {
        const isAccent = idx >= accentStart;
        return (
          <span
            key={`${word}-${idx}`}
            className="inline-block overflow-hidden align-bottom pb-[0.06em] -mb-[0.06em]"
          >
            <span
              data-word-inner
              className={`inline-block ${isAccent ? accentClassName : ''}`}
            >
              {word}
            </span>
            {idx < words.length - 1 ? '\u00A0' : null}
          </span>
        );
      })}
    </Tag>
  );
}
