import { useCallback, useEffect, useState } from 'react';
import { ChevronDown, LogOut, Package, ShieldCheck, Wallet } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiFetch, ApiError } from '../services/api';
import { signInWithGooglePopup, syncUserProfileToFirestore } from '../lib/firebase';
import { formatPhp, formatPoints } from '../shared/marketplace';
import type { OrderRecord, PointsTransaction, SupportRequest, UserProfile } from '../shared/types';
import { ThemePicker } from '../components/ThemePicker';

function GoogleMark() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3.01h3.88c2.27-2.09 3.54-5.17 3.54-8.88Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.01c-1.08.72-2.45 1.15-4.05 1.15-3.12 0-5.76-2.1-6.7-4.93H1.3v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.43-3.43C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.3 6.6l4 3.1c.94-2.83 3.58-4.93 6.7-4.93Z"
      />
    </svg>
  );
}

export function AccountPage() {
  const { user, setUser, hasAdmin, navigate, logout, toast } = useApp();
  const [authTab, setAuthTab] = useState<'login' | 'register' | 'claim-admin'>('login');
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [mfaRequired, setMfaRequired] = useState(false);
  const [pendingGoogleToken, setPendingGoogleToken] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [supportRequests, setSupportRequests] = useState<SupportRequest[]>([]);
  const [pointsTx, setPointsTx] = useState<PointsTransaction[]>([]);
  const [activeTab, setActiveTab] = useState<'orders' | 'wallet' | 'support' | 'settings'>('orders');
  const [profileName, setProfileName] = useState('');

  const loadAccountData = useCallback(async () => {
    try {
      const [ordRes, ptsRes] = await Promise.all([
        apiFetch<{ orders: OrderRecord[]; supportRequests: SupportRequest[] }>('/api/orders/mine'),
        apiFetch<{ balanceHalf: number; transactions: PointsTransaction[] }>('/api/points/history'),
      ]);
      setOrders(ordRes.orders);
      setSupportRequests(ordRes.supportRequests);
      setPointsTx(ptsRes.transactions);
    } catch {
      // Ignore transient error
    }
  }, []);

  useEffect(() => {
    if (user) {
      setProfileName(user.displayName);
      loadAccountData();
    }
  }, [user, loadAccountData]);

  const exchangeGoogleToken = async (idToken: string, code?: string) => {
    const res = await apiFetch<{ user: UserProfile; isNewUser?: boolean }>('/api/auth/google', {
      method: 'POST',
      body: JSON.stringify({ idToken, ...(code ? { mfaCode: code } : {}) }),
    });
    setUser(res.user);
    setPendingGoogleToken(null);
    setMfaCode('');
    setMfaRequired(false);
    toast(
      res.isNewUser
        ? 'Account created and signed in with Google.'
        : 'Signed in with Google.',
      'success',
    );
  };

  const handleGoogleSignIn = async () => {
    setSubmitting(true);
    try {
      const { user: fbUser, idToken } = await signInWithGooglePopup();
      await exchangeGoogleToken(idToken);
      syncUserProfileToFirestore(fbUser).catch(() => {});
    } catch (err) {
      if (
        err instanceof ApiError &&
        (err.payload as { mfaRequired?: boolean } | null)?.mfaRequired
      ) {
        try {
          const { auth } = await import('../lib/firebase');
          const refreshed = await auth.currentUser?.getIdToken();
          if (refreshed) setPendingGoogleToken(refreshed);
        } catch {
          // Ignore
        }
        setMfaRequired(true);
        toast(err.message, 'info');
      } else {
        const fbCode = (err as { code?: string } | null)?.code;
        if (fbCode === 'auth/popup-closed-by-user') {
          toast('Google sign-in popup was closed.', 'info');
        } else if (fbCode === 'auth/popup-blocked') {
          toast('Please allow pop-ups in your browser to sign in with Google.', 'error');
        } else {
          toast(
            err instanceof ApiError
              ? err.message
              : 'Could not complete Google sign-in. Please try again.',
            'error',
          );
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleMfaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingGoogleToken) {
      setMfaRequired(false);
      return;
    }
    setSubmitting(true);
    try {
      await exchangeGoogleToken(pendingGoogleToken, mfaCode);
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Invalid authenticator code.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const path =
        authTab === 'login'
          ? '/api/auth/login'
          : authTab === 'claim-admin'
            ? '/api/auth/claim-admin'
            : '/api/auth/register';
      const body =
        authTab === 'login'
          ? { email, password, ...(mfaCode ? { mfaCode } : {}) }
          : { email, password, displayName };
      const res = await apiFetch<{ user: UserProfile }>(path, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setUser(res.user);
      setPassword('');
      setMfaCode('');
      setMfaRequired(false);
      toast(
        authTab === 'claim-admin'
          ? 'Administrator account claimed. Welcome, Yuan.'
          : authTab === 'register'
            ? 'Account created and signed in.'
            : 'Signed in successfully.',
        'success',
      );
      if (authTab === 'claim-admin') {
        navigate('/admin');
      }
    } catch (err) {
      if (
        err instanceof ApiError &&
        (err.payload as { mfaRequired?: boolean } | null)?.mfaRequired
      ) {
        setMfaRequired(true);
      }
      toast(err instanceof ApiError ? err.message : 'Authentication failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ user: UserProfile }>('/api/account/profile', {
        method: 'PATCH',
        body: JSON.stringify({ displayName: profileName }),
      });
      setUser(res.user);
      toast('Profile updated.', 'success');
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not update profile.', 'error');
    }
  };

  if (!user) {
    return (
      <div className="relative z-10 mx-auto max-w-md px-5 py-20 sm:px-8 sm:py-24">
        <div className="rounded-3xl border border-white/[0.12] bg-[#0a0714]/94 p-8 shadow-2xl animate-hero">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#c4b5fd]/85">
            Member Access
          </p>
          <h1 className="mt-2.5 font-display text-2xl font-semibold tracking-[-0.025em] text-white sm:text-3xl">
            Your vital.dev account
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#a8a0c2]">
            Track orders, earn 0.5 pts per PHP spent, and access private downloads.
          </p>

          <div className="mt-7 flex gap-1 border-b border-white/[0.08]">
            <button
              type="button"
              onClick={() => {
                setAuthTab('login');
                setMfaRequired(false);
                setPendingGoogleToken(null);
              }}
              className={`flex-1 border-b-2 pb-2.5 text-xs font-medium transition-colors cursor-pointer ${
                authTab === 'login'
                  ? 'border-[#c4b5fd] text-white'
                  : 'border-transparent text-[#958cb0] hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthTab('register');
                setMfaRequired(false);
                setPendingGoogleToken(null);
              }}
              className={`flex-1 border-b-2 pb-2.5 text-xs font-medium transition-colors cursor-pointer ${
                authTab === 'register'
                  ? 'border-[#c4b5fd] text-white'
                  : 'border-transparent text-[#958cb0] hover:text-white'
              }`}
            >
              Register
            </button>
            {!hasAdmin && (
              <button
                type="button"
                onClick={() => setAuthTab('claim-admin')}
                className={`flex-1 border-b-2 pb-2.5 text-xs font-medium transition-colors cursor-pointer ${
                  authTab === 'claim-admin'
                    ? 'border-amber-300 text-amber-100'
                    : 'border-transparent text-amber-200/70 hover:text-amber-100'
                }`}
              >
                Admin Setup
              </button>
            )}
          </div>

          {authTab !== 'claim-admin' ? (
            <div className="mt-7 space-y-5">
              {pendingGoogleToken && mfaRequired ? (
                <form onSubmit={handleGoogleMfaSubmit} className="space-y-4">
                  <div>
                    <label htmlFor="google-mfa" className="block text-xs font-medium text-[#c4bcd9]">
                      6-digit authenticator code
                    </label>
                    <input
                      id="google-mfa"
                      required
                      inputMode="numeric"
                      maxLength={6}
                      pattern="\d{6}"
                      value={mfaCode}
                      onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="123456"
                      className="mt-1.5 h-11 w-full rounded-xl border border-white/[0.14] bg-black/35 px-3.5 font-mono text-sm text-white focus:border-[#a78bfa] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="vital-btn-primary h-11 w-full rounded-full bg-white text-sm font-semibold text-[#06040d] hover:bg-[#ede9fe] disabled:opacity-50 cursor-pointer"
                  >
                    {submitting ? 'Verifying...' : 'Verify & Continue'}
                  </button>
                </form>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleGoogleSignIn}
                    className="vital-btn-primary inline-flex h-12 w-full items-center justify-center gap-3 rounded-full bg-white px-5 text-sm font-semibold text-[#06040d] hover:bg-[#ede9fe] disabled:opacity-50 cursor-pointer"
                  >
                    <GoogleMark />
                    {submitting
                      ? 'Connecting to Google...'
                      : authTab === 'register'
                        ? 'Register with Google'
                        : 'Continue with Google'}
                  </button>
                  <p className="text-center text-xs leading-relaxed text-[#8d84a9]">
                    {authTab === 'register'
                      ? 'Your verified Google account creates your vital.dev profile instantly — no password needed.'
                      : 'Sign in quickly and securely with your verified Google account.'}
                  </p>
                </>
              )}

              <div className="border-t border-white/[0.08] pt-5">
                <button
                  type="button"
                  onClick={() => setShowPasswordForm((v) => !v)}
                  className="mx-auto flex items-center gap-1.5 text-xs text-[#a8a0c2] hover:text-white cursor-pointer"
                >
                  <span>Use email &amp; password instead</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform duration-200 ${showPasswordForm ? 'rotate-180' : ''}`}
                  />
                </button>
                {showPasswordForm && (
                  <form onSubmit={handleAuth} className="mt-4 space-y-3">
                    {authTab === 'register' && (
                      <input
                        aria-label="Display name"
                        required
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Display name"
                        className="h-10 w-full rounded-xl border border-white/[0.12] bg-black/35 px-3.5 text-sm text-white placeholder:text-[#7a7196] focus:border-[#a78bfa]/70 focus:outline-none"
                      />
                    )}
                    <input
                      aria-label="Email address"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Email address"
                      className="h-10 w-full rounded-xl border border-white/[0.12] bg-black/35 px-3.5 text-sm text-white placeholder:text-[#7a7196] focus:border-[#a78bfa]/70 focus:outline-none"
                    />
                    <input
                      aria-label="Password"
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Password (min. 8 characters)"
                      className="h-10 w-full rounded-xl border border-white/[0.12] bg-black/35 px-3.5 text-sm text-white placeholder:text-[#7a7196] focus:border-[#a78bfa]/70 focus:outline-none"
                    />
                    {authTab === 'login' && mfaRequired && !pendingGoogleToken && (
                      <input
                        aria-label="6-digit authenticator code"
                        required
                        inputMode="numeric"
                        maxLength={6}
                        pattern="\d{6}"
                        value={mfaCode}
                        onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ''))}
                        placeholder="6-digit authenticator code"
                        className="h-10 w-full rounded-xl border border-white/[0.12] bg-black/35 px-3.5 font-mono text-sm text-white focus:border-[#a78bfa]/70 focus:outline-none"
                      />
                    )}
                    <button
                      type="submit"
                      disabled={submitting}
                      className="h-10 w-full rounded-full border border-white/[0.16] text-xs font-semibold text-white transition-colors hover:bg-white/[0.06] disabled:opacity-50 cursor-pointer"
                    >
                      {submitting
                        ? 'Please wait...'
                        : authTab === 'login'
                          ? 'Sign In with Email'
                          : 'Create Account with Email'}
                    </button>
                  </form>
                )}
              </div>
            </div>
          ) : (
            <form onSubmit={handleAuth} className="mt-6 space-y-4">
              <div>
                <label htmlFor="auth-name" className="block text-xs font-medium text-[#c4bcd9]">
                  Display name
                </label>
                <input
                  id="auth-name"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Yuan"
                  className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.12] bg-black/35 px-3.5 text-sm text-white focus:border-[#a78bfa]/70 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="auth-email" className="block text-xs font-medium text-[#c4bcd9]">
                  Email address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.12] bg-black/35 px-3.5 text-sm text-white focus:border-[#a78bfa]/70 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="auth-password" className="block text-xs font-medium text-[#c4bcd9]">
                  Password
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.12] bg-black/35 px-3.5 text-sm text-white focus:border-[#a78bfa]/70 focus:outline-none"
                />
              </div>
              <p className="rounded-xl border border-amber-400/25 bg-amber-950/35 p-3 text-xs text-amber-100/85">
                First-run owner setup: once claimed, this form permanently locks. Passwords are stored securely with salted scrypt hashing on the server.
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="vital-btn-primary h-11 w-full rounded-full bg-white text-sm font-semibold text-[#06040d] hover:bg-[#ede9fe] disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Please wait...' : 'Claim Administrator Account'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="relative z-10 mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-16">
      <div className="flex flex-col gap-5 border-b border-white/[0.08] pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs text-[#c4b5fd]/85">{user.id} · {user.role}</p>
          <h1 className="mt-1.5 font-display text-3xl font-semibold tracking-[-0.025em] text-white sm:text-4xl">
            {user.displayName}
          </h1>
          <p className="mt-1 text-sm text-[#9e96b8]">{user.email}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2.5 rounded-2xl border border-white/[0.11] bg-[#0a0714]/80 px-4 py-2.5">
            <Wallet className="h-4 w-4 text-[#c4b5fd]" />
            <div>
              <p className="text-[10px] uppercase tracking-[0.12em] text-[#8d84a9]">Points Wallet</p>
              <p className="font-mono text-sm font-semibold text-white tabular-nums">
                {formatPoints(user.pointsBalanceHalf)} pts
              </p>
            </div>
          </div>

          {user.role === 'admin' && (
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="inline-flex h-11 items-center gap-2 rounded-full border border-[#a78bfa]/40 bg-[#7c3aed]/16 px-4 text-xs font-semibold text-[#ede9fe] hover:bg-[#7c3aed]/28 cursor-pointer"
            >
              <ShieldCheck className="h-4 w-4" />
              Admin Dashboard
            </button>
          )}

          <button
            type="button"
            onClick={logout}
            className="inline-flex h-11 items-center gap-2 rounded-full border border-white/[0.14] px-4 text-xs font-medium text-[#e9e3f7] hover:bg-white/[0.06] cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Underline tabs */}
      <div className="mt-8 flex items-center gap-6 overflow-x-auto border-b border-white/[0.08] pb-px">
        {(['orders', 'wallet', 'support', 'settings'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`shrink-0 whitespace-nowrap border-b-2 pb-3 text-[13px] font-medium capitalize transition-colors cursor-pointer ${
              activeTab === tab
                ? 'border-[#c4b5fd] text-white'
                : 'border-transparent text-[#958cb0] hover:text-white'
            }`}
          >
            {tab === 'wallet' ? 'Points Ledger' : tab === 'support' ? 'Support Requests' : tab}
          </button>
        ))}
      </div>

      {activeTab === 'orders' && (
        <div className="mt-7">
          {orders.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.09] bg-[#0a0714]/65 p-12 text-center">
              <Package className="mx-auto h-7 w-7 text-[#a78bfa]/70" />
              <p className="mt-3 font-display text-lg font-semibold text-white">No orders yet</p>
              <p className="mt-1 text-xs text-[#958cb0]">Browse the store to make your first purchase.</p>
              <button
                type="button"
                onClick={() => navigate('/store')}
                className="vital-btn-primary mt-6 h-10 rounded-full bg-white px-6 text-xs font-semibold text-[#06040d] cursor-pointer"
              >
                Explore Store
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-white/[0.1] bg-[#0a0714]/75">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/[0.08] text-xs text-[#8d84a9]">
                  <tr>
                    <th className="px-5 py-3.5 font-medium">Order</th>
                    <th className="px-5 py-3.5 font-medium">Product</th>
                    <th className="px-5 py-3.5 font-medium">Method</th>
                    <th className="px-5 py-3.5 font-medium">Amount</th>
                    <th className="px-5 py-3.5 font-medium">Status</th>
                    <th className="px-5 py-3.5 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {orders.map((o) => (
                    <tr key={o.id} className="transition-colors hover:bg-white/[0.025]">
                      <td className="px-5 py-3.5 font-mono text-xs text-[#c4b5fd] tabular-nums">{o.id}</td>
                      <td className="px-5 py-3.5 text-white">{o.productName}</td>
                      <td className="px-5 py-3.5 text-xs uppercase text-[#a8a0c2]">{o.paymentMethod}</td>
                      <td className="px-5 py-3.5 font-mono text-xs text-white tabular-nums">{formatPhp(o.amountPhp)}</td>
                      <td className="px-5 py-3.5 font-mono text-xs text-[#d8d0ec]">{o.state}</td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => navigate(`/orders/${o.id}`)}
                          className="vital-link-underline text-xs font-medium text-[#c4b5fd] hover:text-white cursor-pointer"
                        >
                          Open
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'wallet' && (
        <div className="mt-7">
          {pointsTx.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.09] bg-[#0a0714]/65 p-12 text-center text-sm text-[#9e96b8]">
              No points activity yet. Confirmed GCash and ShopeePay orders earn 0.5 points per PHP 1.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-white/[0.1] bg-[#0a0714]/75">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/[0.08] text-xs text-[#8d84a9]">
                  <tr>
                    <th className="px-5 py-3.5 font-medium">Type</th>
                    <th className="px-5 py-3.5 font-medium">Description</th>
                    <th className="px-5 py-3.5 font-medium">Order</th>
                    <th className="px-5 py-3.5 text-right font-medium">Delta</th>
                    <th className="px-5 py-3.5 text-right font-medium">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {pointsTx.map((t) => (
                    <tr key={t.id}>
                      <td className="px-5 py-3.5 font-mono text-xs text-[#c4b5fd]">{t.type}</td>
                      <td className="px-5 py-3.5 text-xs text-[#c4bcd9]">{t.description}</td>
                      <td className="px-5 py-3.5 font-mono text-xs text-[#958cb0]">{t.orderId || '—'}</td>
                      <td
                        className={`px-5 py-3.5 text-right font-mono text-xs tabular-nums ${
                          t.deltaHalf >= 0 ? 'text-emerald-300' : 'text-rose-300'
                        }`}
                      >
                        {t.deltaHalf >= 0 ? '+' : ''}
                        {formatPoints(t.deltaHalf)} pts
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-xs text-white tabular-nums">
                        {formatPoints(t.balanceAfterHalf)} pts
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'support' && (
        <div className="mt-7 space-y-3">
          {supportRequests.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.09] bg-[#0a0714]/65 p-12 text-center text-sm text-[#9e96b8]">
              No failed-delivery support requests submitted.
            </div>
          ) : (
            supportRequests.map((sr) => (
              <div key={sr.id} className="rounded-2xl border border-white/[0.1] bg-[#0a0714]/75 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs text-[#c4b5fd]">
                    {sr.id} · {sr.orderId}
                  </span>
                  <span className="font-mono text-xs font-semibold text-white">{sr.status}</span>
                </div>
                <p className="mt-2 text-sm font-medium text-white">{sr.productName}</p>
                <p className="mt-1 text-xs text-[#a8a0c2]">{sr.issueDescription}</p>
                {sr.adminNote && (
                  <p className="mt-3 border-t border-white/[0.08] pt-2.5 text-xs text-emerald-300">
                    Owner reply: {sr.adminNote}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'settings' && (
        <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form onSubmit={handleProfileSave} className="space-y-4 rounded-2xl border border-white/[0.1] bg-[#0a0714]/75 p-7 lg:col-span-5">
            <h2 className="font-display text-lg font-semibold text-white">Profile Settings</h2>
            <div>
              <label htmlFor="profile-display-name" className="block text-xs text-[#a8a0c2]">
                Display name
              </label>
              <input
                id="profile-display-name"
                required
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl border border-white/[0.14] bg-black/35 px-3.5 text-sm text-white focus:border-[#a78bfa] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="vital-btn-primary h-10 rounded-full bg-white px-6 text-xs font-semibold text-[#06040d] cursor-pointer"
            >
              Save Changes
            </button>
          </form>

          <div className="rounded-2xl border border-white/[0.1] bg-[#0a0714]/75 p-7 lg:col-span-7">
            <h2 className="font-display text-lg font-semibold text-white">Appearance</h2>
            <p className="mt-1 text-xs text-[#a8a0c2]">
              Pick your preferred studio theme. Saved automatically on this device.
            </p>
            <div className="mt-4">
              <ThemePicker variant="grid" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
