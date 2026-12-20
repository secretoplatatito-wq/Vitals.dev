import { useCallback, useEffect, useState } from 'react';
import { KeyRound, Lock, RefreshCw, ShieldCheck } from 'lucide-react';
import { apiFetch, ApiError } from '../../services/api';
import type { SecurityOverview } from '../../shared/types';

export function SecurityCenterPanel({
  onSignOutRevoked,
  toast,
}: {
  onSignOutRevoked: () => void;
  toast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  const [data, setData] = useState<SecurityOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [mfaSetup, setMfaSetup] = useState<{ secret: string; otpauthUri: string } | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [disableInput, setDisableInput] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<SecurityOverview>('/api/admin/security');
      setData(res);
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Unable to load security overview.', 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleRotateKeys = async () => {
    setBusy(true);
    try {
      const res = await apiFetch<{ rotatedFields: number; activeKeyId: string | null }>(
        '/api/admin/security/rotate-keys',
        { method: 'POST' },
      );
      toast(`Rotated ${res.rotatedFields} encrypted field(s) to key "${res.activeKeyId}".`, 'success');
      await load();
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Key rotation unavailable.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleMfaSetup = async () => {
    setBusy(true);
    try {
      const res = await apiFetch<{ secret: string; otpauthUri: string }>(
        '/api/admin/security/mfa/setup',
        { method: 'POST' },
      );
      setMfaSetup(res);
      toast('Add the secret to your authenticator app, then enter the 6-digit code.', 'info');
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not initialize MFA.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleMfaEnable = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch('/api/admin/security/mfa/enable', {
        method: 'POST',
        body: JSON.stringify({ code: mfaCode }),
      });
      setMfaSetup(null);
      setMfaCode('');
      toast('Authenticator MFA enabled for your owner account.', 'success');
      await load();
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Invalid authenticator code.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleMfaDisable = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch('/api/admin/security/mfa/disable', {
        method: 'POST',
        body: JSON.stringify(
          /^\d{6}$/.test(disableInput.trim())
            ? { code: disableInput.trim() }
            : { password: disableInput },
        ),
      });
      setDisableInput('');
      toast('MFA disabled after re-authentication.', 'info');
      await load();
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not disable MFA.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleRevokeSessions = async () => {
    setBusy(true);
    try {
      await apiFetch('/api/auth/revoke-sessions', { method: 'POST' });
      toast('All active sessions revoked. Please sign in again.', 'info');
      onSignOutRevoked();
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not revoke sessions.', 'error');
    } finally {
      setBusy(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="rounded-2xl border border-violet-300/15 bg-[#0c0817]/80 p-8 text-xs text-violet-100/60">
        Loading live security status...
      </div>
    );
  }
  if (!data) return null;

  return (
    <div className="space-y-6">
      {/* Status Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-violet-300/15 bg-[#0c0817]/80 p-5">
          <div className="flex items-center gap-2 text-xs text-violet-200">
            <Lock className="h-4 w-4 text-violet-300" />
            <span>Encryption at Rest</span>
          </div>
          <p className="mt-2 font-mono text-sm font-semibold text-white">
            {data.encryptionAtRest.enabled ? `${data.encryptionAtRest.algorithm} Active` : 'Awaiting Key'}
          </p>
          <p className="mt-1 text-[11px] text-violet-100/55">
            {data.encryptionAtRest.enabled
              ? `Key ${data.encryptionAtRest.activeKeyId} · ${data.encryptionAtRest.encryptedDeliveryCount}/${data.encryptionAtRest.totalDeliveryCount} delivery records encrypted`
              : 'Set the 256-bit encryption-at-rest key in your server secrets.'}
          </p>
        </div>

        <div className="rounded-xl border border-violet-300/15 bg-[#0c0817]/80 p-5">
          <div className="flex items-center gap-2 text-xs text-violet-200">
            <ShieldCheck className="h-4 w-4 text-violet-300" />
            <span>Owner MFA (TOTP)</span>
          </div>
          <p className="mt-2 font-mono text-sm font-semibold text-white">
            {data.mfaEnabled ? 'Enabled' : 'Optional (Off)'}
          </p>
          <p className="mt-1 text-[11px] text-violet-100/55">
            Active sessions across store: {data.activeSessionsCount}
          </p>
        </div>

        <div className="rounded-xl border border-violet-300/15 bg-[#0c0817]/80 p-5">
          <div className="flex items-center gap-2 text-xs text-violet-200">
            <KeyRound className="h-4 w-4 text-violet-300" />
            <span>Server Integrations</span>
          </div>
          <ul className="mt-2 space-y-1 text-[11px] text-violet-100/75">
            <li>Turnstile: {data.integrations.turnstileConfigured ? 'Live' : 'Signed server challenge'}</li>
            <li>Payments Webhook: {data.integrations.paymentWebhookConfigured ? 'Live HMAC' : 'Sandbox/Manual'}</li>
            <li>Telegram Secret: {data.integrations.telegramWebhookSecretSet ? 'Set' : 'Unset'}</li>
          </ul>
        </div>
      </div>

      {/* Key Rotation & Session Revocation */}
      <div className="rounded-2xl border border-violet-300/15 bg-[#0c0817]/80 p-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={handleRotateKeys}
          className="inline-flex h-9 items-center gap-2 rounded-lg border border-violet-300/25 px-4 text-xs font-medium text-white hover:bg-white/5 disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Rotate Encryption Keys
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={handleRevokeSessions}
          className="inline-flex h-9 items-center rounded-lg border border-rose-400/35 px-4 text-xs font-medium text-rose-200 hover:bg-rose-500/10 disabled:opacity-50 cursor-pointer"
        >
          Revoke All Active Sessions
        </button>
      </div>

      {/* Optional Admin MFA Enrollment */}
      <div className="rounded-2xl border border-violet-300/15 bg-[#0c0817]/80 p-6 space-y-4">
        <h3 className="font-display text-base font-semibold text-white">Optional Authenticator MFA (TOTP)</h3>
        {!data.mfaEnabled ? (
          !mfaSetup ? (
            <button
              type="button"
              disabled={busy}
              onClick={handleMfaSetup}
              className="h-9 rounded-lg bg-white px-4 text-xs font-semibold text-[#080510] hover:bg-violet-100 cursor-pointer"
            >
              Set Up Authenticator App
            </button>
          ) : (
            <form onSubmit={handleMfaEnable} className="space-y-3">
              <p className="text-xs text-violet-100/70">
                Add this Base32 key to your authenticator app (e.g., 1Password, Authy, Google Authenticator), then enter the generated 6-digit code to activate:
              </p>
              <div className="rounded-lg border border-violet-300/20 bg-black/45 p-3 font-mono text-xs text-violet-200 break-all">
                {mfaSetup.secret}
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  required
                  pattern="\d{6}"
                  maxLength={6}
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="6-digit code"
                  className="h-9 w-36 rounded-lg border border-violet-300/20 bg-black/35 px-3 font-mono text-xs text-white"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="h-9 rounded-lg bg-white px-4 text-xs font-semibold text-[#080510] cursor-pointer"
                >
                  Confirm &amp; Enable
                </button>
              </div>
            </form>
          )
        ) : (
          <form onSubmit={handleMfaDisable} className="flex flex-wrap items-center gap-2">
            <input
              required
              type="password"
              value={disableInput}
              onChange={(e) => setDisableInput(e.target.value)}
              placeholder="Current password or 6-digit code"
              className="h-9 w-64 rounded-lg border border-violet-300/20 bg-black/35 px-3 text-xs text-white"
            />
            <button
              type="submit"
              disabled={busy}
              className="h-9 rounded-lg border border-rose-400/35 px-4 text-xs font-medium text-rose-200 hover:bg-rose-500/10 cursor-pointer"
            >
              Disable MFA
            </button>
          </form>
        )}
      </div>

      {/* Security Audit Log */}
      <div className="rounded-2xl border border-violet-300/15 bg-[#0c0817]/80 overflow-x-auto">
        <div className="border-b border-violet-300/12 px-5 py-3">
          <h3 className="font-display text-sm font-semibold text-white">Security Audit Log</h3>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-violet-300/10 text-violet-100/55">
            <tr>
              <th className="px-4 py-2.5">Action</th>
              <th className="px-4 py-2.5">Outcome</th>
              <th className="px-4 py-2.5">Actor</th>
              <th className="px-4 py-2.5">Detail</th>
              <th className="px-4 py-2.5">Time</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-violet-300/8">
            {data.auditLogs.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-violet-100/55">
                  No security events logged yet.
                </td>
              </tr>
            ) : (
              data.auditLogs.map((a) => (
                <tr key={a.id}>
                  <td className="px-4 py-2.5 font-mono text-violet-200">{a.action}</td>
                  <td
                    className={`px-4 py-2.5 font-mono ${
                      a.outcome === 'success'
                        ? 'text-emerald-300'
                        : a.outcome === 'denied'
                          ? 'text-amber-300'
                          : 'text-rose-300'
                    }`}
                  >
                    {a.outcome}
                  </td>
                  <td className="px-4 py-2.5 text-violet-100/70">{a.actorRole}</td>
                  <td className="px-4 py-2.5 text-violet-100/80">{a.detail}</td>
                  <td className="px-4 py-2.5 font-mono text-[10px] text-violet-100/55 whitespace-nowrap">
                    {a.createdAt.slice(0, 19).replace('T', ' ')}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Download Authorization Log */}
      <div className="rounded-2xl border border-violet-300/15 bg-[#0c0817]/80 overflow-x-auto">
        <div className="border-b border-violet-300/12 px-5 py-3">
          <h3 className="font-display text-sm font-semibold text-white">Download Authorization Log</h3>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-violet-300/10 text-violet-100/55">
            <tr>
              <th className="px-4 py-2.5">Order</th>
              <th className="px-4 py-2.5">Product</th>
              <th className="px-4 py-2.5">Outcome</th>
              <th className="px-4 py-2.5">Time</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-violet-300/8">
            {data.downloadLogs.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-violet-100/55">
                  No download authorization events logged yet.
                </td>
              </tr>
            ) : (
              data.downloadLogs.map((d) => (
                <tr key={d.id}>
                  <td className="px-4 py-2.5 font-mono text-violet-200">{d.orderId}</td>
                  <td className="px-4 py-2.5 text-white">{d.productId}</td>
                  <td
                    className={`px-4 py-2.5 font-mono ${
                      d.outcome === 'authorized' ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {d.outcome}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[10px] text-violet-100/55 whitespace-nowrap">
                    {d.createdAt.slice(0, 19).replace('T', ' ')}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
