import { useEffect, useState } from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';
import {
  getIntegrityLockReason,
  subscribeIntegrityLock,
  triggerIntegrityLock,
  verifyProtectedPriceNodes,
} from '../lib/integrity';
import { sfx } from '../utils/sfx';

/**
 * Monitors sealed price nodes and its own integrity sentinel for runtime DOM tampering
 * (such as editing displayed prices or protected markup in DevTools). When tampering is
 * detected, locks the UI until the visitor reloads the website.
 *
 * Note: Authoritative prices, orders, points, and downloads are always enforced server-side.
 */
export function IntegrityGuard() {
  const [lockReason, setLockReason] = useState<string | null>(() => getIntegrityLockReason());

  useEffect(() => {
    const unsubscribe = subscribeIntegrityLock((reason) => {
      setLockReason(reason);
      sfx.play('error', 0.45);
      // Freeze background application container
      const shell = document.getElementById('vital-app-shell');
      if (shell) {
        shell.setAttribute('inert', '');
        shell.setAttribute('aria-hidden', 'true');
      }
    });

    let scheduled = false;
    const checkNow = () => {
      scheduled = false;
      if (getIntegrityLockReason()) return;

      const root = document.getElementById('root');
      if (!root) return;

      // Ensure our sentinel node hasn't been stripped via DevTools
      const sentinel = document.querySelector('[data-vital-integrity="sentinel"]');
      if (!sentinel) {
        triggerIntegrityLock('Protected integrity guard was removed.');
        return;
      }

      const mismatch = verifyProtectedPriceNodes(root);
      if (mismatch) {
        triggerIntegrityLock(mismatch);
      }
    };

    const scheduleCheck = () => {
      if (scheduled || getIntegrityLockReason()) return;
      scheduled = true;
      window.setTimeout(checkNow, 120);
    };

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        const targetEl =
          m.target instanceof Element ? m.target : m.target.parentElement;
        if (!targetEl) continue;

        if (
          m.type === 'attributes' &&
          (m.attributeName === 'data-vital-price' ||
            m.attributeName === 'data-vital-product-id' ||
            m.attributeName === 'data-vital-integrity')
        ) {
          scheduleCheck();
          return;
        }
        if (
          targetEl.hasAttribute('data-vital-price') ||
          targetEl.closest?.('[data-vital-price]') ||
          targetEl.hasAttribute('data-vital-integrity')
        ) {
          scheduleCheck();
          return;
        }
        if (m.type === 'childList' && m.removedNodes.length > 0) {
          for (const node of m.removedNodes) {
            if (
              node instanceof Element &&
              (node.hasAttribute('data-vital-integrity') ||
                node.querySelector?.('[data-vital-integrity="sentinel"]'))
            ) {
              triggerIntegrityLock('Protected integrity guard was removed.');
              return;
            }
          }
        }
      }
    });

    observer.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['data-vital-price', 'data-vital-product-id', 'data-vital-integrity'],
    });

    // Periodic lightweight verification sweep
    const intervalId = window.setInterval(checkNow, 2500);

    return () => {
      unsubscribe();
      observer.disconnect();
      window.clearInterval(intervalId);
    };
  }, []);

  return (
    <>
      <span
        data-vital-integrity="sentinel"
        aria-hidden="true"
        className="pointer-events-none fixed bottom-0 left-0 h-px w-px opacity-0"
      />

      {lockReason && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="vital-lock-title"
          data-vital-keep-dark="true"
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#04020a]/96 p-6 text-white backdrop-blur-xl"
        >
          <div className="w-full max-w-md rounded-3xl border border-rose-500/35 bg-[#0e0712] p-8 text-center shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-500/40 bg-rose-500/15 text-rose-300">
              <ShieldAlert className="h-7 w-7" />
            </div>

            <p className="mt-5 font-mono text-[11px] uppercase tracking-[0.2em] text-rose-300">
              Integrity Protection Triggered
            </p>
            <h2
              id="vital-lock-title"
              className="mt-2 font-display text-2xl font-semibold tracking-[-0.025em] text-white"
            >
              Session temporarily locked
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#d4cde3]">
              An unauthorized modification to page code or displayed pricing was detected.
              For your protection, vital.dev is paused until you reload verified data.
            </p>
            <p className="mt-4 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 py-2 font-mono text-[11px] text-rose-200">
              {lockReason}
            </p>

            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-white text-sm font-semibold text-[#06040d] transition-colors hover:bg-rose-100 cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
              Reload Website
            </button>

            <p className="mt-4 text-[11px] text-[#9b92b5]">
              All prices, payments, points, and downloads are verified server-side.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
