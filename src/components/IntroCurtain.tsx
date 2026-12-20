import { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';

const INTRO_SESSION_KEY = 'vital_intro_seen_v2';

/**
 * Brief agency-grade entrance curtain (~750ms) showing a crisp counter reveal.
 * Runs at most once per session, yields automatically to beta/captcha gates and
 * prefers-reduced-motion so visitors are never delayed or double-blocked.
 */
export function IntroCurtain() {
  const { betaVisible, captchaPassed } = useApp();
  const [visible, setVisible] = useState(false);
  const [count, setCount] = useState(0);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    if (betaVisible || !captchaPassed) return;

    try {
      if (window.sessionStorage.getItem(INTRO_SESSION_KEY) === '1') return;
      window.sessionStorage.setItem(INTRO_SESSION_KEY, '1');
    } catch {
      return;
    }

    setVisible(true);
    let current = 0;
    const stepTimer = window.setInterval(() => {
      current = Math.min(100, current + (current < 70 ? 18 : 15));
      setCount(current);
      if (current >= 100) {
        window.clearInterval(stepTimer);
        window.setTimeout(() => setExiting(true), 120);
        window.setTimeout(() => setVisible(false), 680);
      }
    }, 52);

    return () => window.clearInterval(stepTimer);
  }, [betaVisible, captchaPassed]);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-[95] flex flex-col justify-between bg-[#040308] px-6 py-7 transition-transform duration-700 ease-[cubic-bezier(0.76,0,0.24,1)] sm:px-10 sm:py-9 ${
        exiting ? '-translate-y-full' : 'translate-y-0'
      }`}
    >
      <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.2em] text-[#9b91b8]">
        <span>vital.dev</span>
        <span>Studio · Digital Essentials</span>
      </div>

      <div className="flex items-end justify-between border-t border-white/[0.09] pt-5">
        <p className="font-display text-[clamp(2rem,6vw,4.5rem)] font-semibold leading-none tracking-[-0.04em] text-white">
          Curated differently<span className="text-[#a78bfa]">.</span>
        </p>
        <span className="font-mono text-[clamp(1.75rem,4.5vw,3.5rem)] font-medium leading-none text-[#c4b5fd] tabular-nums">
          {String(count).padStart(2, '0')}
        </span>
      </div>
    </div>
  );
}
