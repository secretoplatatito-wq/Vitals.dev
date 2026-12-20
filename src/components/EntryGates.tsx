import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiFetch, ApiError } from '../services/api';
import { sfx } from '../utils/sfx';

interface ChallengePayload {
  mode: 'turnstile' | 'server_challenge';
  siteKey?: string;
  challengeToken?: string;
  question?: string;
  options?: number[];
}

export function BetaAnnouncementModal() {
  const { settings, betaVisible, acceptBeta } = useApp();
  if (!betaVisible || !settings) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="beta-modal-title"
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#030207]/88 p-5 backdrop-blur-md"
    >
      <div className="w-full max-w-md rounded-2xl border border-white/[0.14] bg-[#0a0714]/96 p-7 shadow-2xl animate-fade-up">
        <div className="flex items-center gap-2 text-xs text-[#c4b5fd]">
          <span className="font-semibold">{settings.betaStatus}</span>
          <span aria-hidden="true" className="text-white/25">·</span>
          <span className="font-mono tabular-nums">v{settings.betaVersion}</span>
        </div>
        <h2 id="beta-modal-title" className="mt-2 font-display text-2xl font-semibold tracking-[-0.02em] text-white">
          Welcome to vital.dev
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-[#b2a9cc]">
          {settings.betaAnnouncement}
        </p>
        <div className="mt-7 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={acceptBeta}
            className="vital-btn-primary inline-flex h-10 items-center justify-center rounded-full bg-white px-6 text-sm font-semibold text-[#06040d] hover:bg-[#ede9fe] cursor-pointer"
          >
            Continue
          </button>
        </div>
      </div>
    </div>
  );
}

export function CaptchaGate() {
  const { betaVisible, verifiedVisit, markCaptchaPassed, loading } = useApp();
  const [challenge, setChallenge] = useState<ChallengePayload | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadChallenge = useCallback(async () => {
    setErrorMsg(null);
    try {
      const data = await apiFetch<ChallengePayload>('/api/captcha/challenge');
      setChallenge(data);
    } catch {
      setErrorMsg('Unable to load verification challenge. Please retry.');
    }
  }, []);

  useEffect(() => {
    if (!loading && !betaVisible && !verifiedVisit) {
      loadChallenge();
    }
  }, [loading, betaVisible, verifiedVisit, loadChallenge]);

  if (loading || betaVisible || verifiedVisit) return null;

  const submitAnswer = async (ans: number) => {
    if (!challenge?.challengeToken || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await apiFetch<{ verified: boolean }>('/api/captcha/verify', {
        method: 'POST',
        body: JSON.stringify({
          challengeToken: challenge.challengeToken,
          answer: ans,
        }),
      });
      markCaptchaPassed();
    } catch (err) {
      sfx.play('error', 0.35);
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Verification failed. Please try the new check.',
      );
      await loadChallenge();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="captcha-gate-title"
      className="fixed inset-0 z-[75] flex items-center justify-center bg-[#030207]/88 p-5 backdrop-blur-md"
    >
      <div className="w-full max-w-md rounded-2xl border border-white/[0.14] bg-[#0a0714]/96 p-7 shadow-2xl animate-fade-up">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#a78bfa]/30 bg-[#7c3aed]/15 text-[#c4b5fd]">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <h2 id="captcha-gate-title" className="mt-4 font-display text-2xl font-semibold tracking-[-0.02em] text-white">
          Quick visitor verification
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#a8a0c2]">
          Please confirm you are human before entering vital.dev. Your answer is verified on the server so only real sessions are counted.
        </p>

        {challenge?.mode === 'turnstile' ? (
          <div className="mt-5 rounded-xl border border-white/[0.1] bg-black/40 p-4 text-xs text-[#b5add0]">
            Cloudflare Turnstile site key is configured (<span className="font-mono">{challenge.siteKey}</span>). Complete the Turnstile widget in your deployed production host to verify.
          </div>
        ) : (
          <div className="mt-6">
            <div className="flex items-center justify-between text-xs text-[#958cb0]">
              <span>Server-signed check</span>
              <button
                type="button"
                onClick={() => {
                  sfx.play('click', 0.25);
                  loadChallenge();
                }}
                className="inline-flex items-center gap-1 text-[#c4b5fd] hover:text-white cursor-pointer"
              >
                <RefreshCw className="h-3 w-3" />
                Refresh
              </button>
            </div>
            <p className="mt-3 font-display text-xl font-semibold text-white">
              {challenge?.question || 'Loading challenge...'}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              {(challenge?.options || []).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  disabled={submitting}
                  onClick={() => submitAnswer(opt)}
                  className="flex h-12 items-center justify-center rounded-xl border border-white/[0.14] bg-white/[0.035] font-mono text-base font-semibold text-white transition-all hover:border-[#c4b5fd]/60 hover:bg-[#7c3aed]/20 disabled:opacity-50 cursor-pointer"
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        )}

        {errorMsg && (
          <p role="alert" className="mt-4 rounded-xl border border-rose-500/35 bg-rose-950/50 px-3 py-2 text-xs text-rose-200">
            {errorMsg}
          </p>
        )}
      </div>
    </div>
  );
}
