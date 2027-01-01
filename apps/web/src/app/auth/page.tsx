'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Clapperboard, Eye, EyeOff, User } from 'lucide-react';
import { apiFetch, User as UserType } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { SITE_NAME } from '@/lib/site';

export default function AuthPage() {
  const router = useRouter();
  const { setSession } = useAuth();
  const [mode, setMode] = useState<'login' | 'register' | 'forgot' | 'reset'>('login');
  const [role, setRole] = useState<'viewer' | 'creator'>('viewer');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [otp, setOtp] = useState('');
  const [devOtpHint, setDevOtpHint] = useState('');
  const [channelName, setChannelName] = useState('');
  const [bio, setBio] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const strength =
    password.length >= 10 && /[A-Z]/.test(password) && /\d/.test(password)
      ? 'Strong'
      : password.length >= 8
        ? 'Fair'
        : 'Weak';

  const finishAuth = async (token: string, user: UserType) => {
    const returnTo = await setSession(token, user);
    // Only paths on this site, never another address.
    const asked = new URLSearchParams(window.location.search).get('redirect') || '';
    const wanted = /^\/(?![\/\\])/.test(asked) ? asked : null;
    if (returnTo || wanted) {
      router.push(returnTo || wanted!);
    } else {
      router.push(user.role === 'creator' ? '/creator' : '/');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if ((mode === 'register' || mode === 'reset') && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (mode === 'register' && !acceptedTerms) {
      setError('Please accept the Terms & Privacy Policy.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'forgot') {
        const res = await apiFetch<{ ok: boolean; devOtp?: string }>('/api/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email }),
        });
        if (res.devOtp) setDevOtpHint(res.devOtp);
        setMode('reset');
        return;
      }

      if (mode === 'reset') {
        const res = await apiFetch<{ token: string; user: UserType }>('/api/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify({ email, otp, newPassword: password }),
        });
        await finishAuth(res.token, res.user);
        return;
      }

      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body =
        mode === 'login'
          ? { email, password }
          : { name, email, password, role, creatorChannelName: channelName, creatorBio: bio };

      const res = await apiFetch<{ token: string; user: UserType }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      await finishAuth(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const quickDemoLogin = async (demoEmail: string) => {
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: UserType }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: demoEmail, password: 'Demo@1234' }),
      });
      await finishAuth(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
      <div className="rounded border border-line bg-panel p-6 sm:p-8">
        {(mode === 'login' || mode === 'register') && (
          <div className="flex rounded bg-raised p-2">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`flex-1 rounded py-2 text-ui font-semibold transition-colors ${
                mode === 'login' ? 'bg-panel text-surface' : 'text-muted'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`flex-1 rounded py-2 text-ui font-semibold transition-colors ${
                mode === 'register' ? 'bg-panel text-surface' : 'text-muted'
              }`}
            >
              Create Account
            </button>
          </div>
        )}

        <h1 className="mt-6 font-display text-title font-semibold text-surface">
          {mode === 'login'
            ? `Welcome back to ${SITE_NAME}`
            : mode === 'register'
              ? `Join ${SITE_NAME}`
              : mode === 'forgot'
                ? 'Forgot Password'
                : 'Create New Password'}
        </h1>
        <p className="mt-2 text-ui text-muted">
          {mode === 'login'
            ? 'Sign in to sync your watchlist, unlocks, or creator studio.'
            : mode === 'register'
              ? 'Choose whether you want to watch series or publish your own.'
              : mode === 'forgot'
                ? 'Enter your email to receive a 6-digit verification code.'
                : 'Enter your verification code and choose a new password.'}
        </p>

        {error && (
          <div className="mt-4 rounded border border-accent/40 bg-accent/10 px-4 py-2 text-ui text-accent">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {mode === 'register' && (
            <>
              <div>
                <label className="mb-2 block text-label font-semibold uppercase tracking-wide text-muted">
                  Account Type
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRole('viewer')}
                    className={`flex items-center justify-center gap-2 rounded border py-2 text-ui font-medium transition-colors ${
                      role === 'viewer'
                        ? 'border-accent bg-accent/5 text-accent'
                        : 'border-line bg-panel text-muted'
                    }`}
                  >
                    <User className="h-4 w-4" />
                    Viewer
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('creator')}
                    className={`flex items-center justify-center gap-2 rounded border py-2 text-ui font-medium transition-colors ${
                      role === 'creator'
                        ? 'border-surface bg-surface/5 text-surface'
                        : 'border-line bg-panel text-muted'
                    }`}
                  >
                    <Clapperboard className="h-4 w-4" />
                    Creator
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-label font-semibold text-muted">Full Name</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Aarav Mehta"
                  className="w-full rounded border border-line bg-ink px-4 py-2 text-ui focus:border-accent focus:outline-none"
                />
              </div>

              {role === 'creator' && (
                <>
                  <div>
                    <label className="mb-2 block text-label font-semibold text-muted">
                      Studio / Channel Name
                    </label>
                    <input
                      value={channelName}
                      onChange={(e) => setChannelName(e.target.value)}
                      placeholder="Mehta AI Studios"
                      className="w-full rounded border border-line bg-ink px-4 py-2 text-ui focus:border-surface focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-2 block text-label font-semibold text-muted">
                      Short Bio
                    </label>
                    <textarea
                      rows={2}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="Tell viewers what kind of AI webseries you create..."
                      className="w-full rounded border border-line bg-ink px-4 py-2 text-ui focus:border-surface focus:outline-none"
                    />
                  </div>
                </>
              )}
            </>
          )}

          <div>
            <label className="mb-2 block text-label font-semibold text-muted">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded border border-line bg-ink px-4 py-2 text-ui focus:border-accent focus:outline-none"
            />
          </div>

          {mode === 'reset' && (
            <div>
              {devOtpHint && (
                <p className="mb-2 text-label font-semibold text-accent">
                  Verification Code (Dev): {devOtpHint}
                </p>
              )}
              <label className="mb-2 block text-label font-semibold text-muted">
                6-Digit Verification Code
              </label>
              <input
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="123456"
                className="w-full rounded border border-line bg-ink px-4 py-2 text-ui"
              />
            </div>
          )}

          {mode !== 'forgot' && (
            <div>
              <label className="mb-2 block text-label font-semibold text-muted">
                {mode === 'reset' ? 'New Password' : 'Password'}
              </label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={mode === 'login' ? undefined : 8}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded border border-line bg-ink px-4 py-2 pr-12 text-ui focus:border-accent focus:outline-none"
                />
                <button
                  type="button"
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPass((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          )}

          {(mode === 'register' || mode === 'reset') && (
            <>
              <div>
                <label className="mb-2 block text-label font-semibold text-muted">
                  Confirm Password
                </label>
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded border border-line bg-ink px-4 py-2 text-ui"
                />
                <p className="mt-2 text-label font-semibold text-surface">
                  {password.length < 8 ? 'At least 8 characters' : `Password Strength: ${strength}`}
                </p>
              </div>
              {mode === 'register' && (
                <label className="flex items-center gap-2 text-label text-muted">
                  <input
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                  />
                  I accept the Terms &amp; Privacy Policy.
                </label>
              )}
            </>
          )}

          {mode === 'login' && (
            <div className="flex items-center justify-between text-label">
              <button
                type="button"
                onClick={() => setMode('forgot')}
                className="font-semibold text-surface hover:underline"
              >
                Forgot Password?
              </button>
              <Link href="/browse" className="font-medium text-muted hover:text-surface">
                Continue Browsing →
              </Link>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded bg-accent py-4 text-ui font-semibold text-ink transition-colors hover:bg-accentLit disabled:opacity-60"
          >
            {loading
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In'
                : mode === 'register'
                  ? 'Create Account'
                  : mode === 'forgot'
                    ? 'Send Verification Code'
                    : 'Save New Password'}
          </button>

          {(mode === 'forgot' || mode === 'reset') && (
            <button
              type="button"
              onClick={() => setMode('login')}
              className="w-full text-center text-label font-semibold text-muted hover:text-surface"
            >
              ← Back to Sign In
            </button>
          )}
        </form>

        {/* Demo accounts exist only in local development */}
        {process.env.NODE_ENV !== 'production' && (
          <div className="mt-6 border-t border-line pt-6">
            <p className="text-label font-semibold uppercase tracking-wider text-soft">
              Quick Demo Access
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => quickDemoLogin('viewer@storyloom.in')}
                className="rounded border border-line bg-ink px-4 py-2 text-label font-semibold text-surface hover:bg-raised"
              >
                Demo Viewer
              </button>
              <button
                type="button"
                onClick={() => quickDemoLogin('creator@storyloom.in')}
                className="rounded border border-line bg-ink px-4 py-2 text-label font-semibold text-surface hover:bg-raised"
              >
                Demo Creator
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
