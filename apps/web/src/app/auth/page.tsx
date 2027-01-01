'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Clapperboard, Eye, EyeOff, User } from 'lucide-react';
import { apiFetch, User as UserType } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { SITE_NAME } from '@/lib/site';

interface SignupAnswer {
  signupId: string;
  resendAfterSeconds: number;
  devOtp?: string;
}

export default function AuthPage() {
  const router = useRouter();
  const { setSession } = useAuth();
  const [mode, setMode] = useState<'login' | 'register' | 'verify' | 'forgot' | 'reset'>('login');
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
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [signupId, setSignupId] = useState('');
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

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

  const showCodeStep = (res: SignupAnswer) => {
    setSignupId(res.signupId);
    setResendIn(res.resendAfterSeconds);
    setDevOtpHint(res.devOtp || '');
    setOtp('');
  };

  const resendCode = async () => {
    setError('');
    setNotice('');
    setLoading(true);
    try {
      showCodeStep(
        await apiFetch<SignupAnswer>('/api/auth/register/resend', {
          method: 'POST',
          body: JSON.stringify({ signupId }),
        })
      );
      setNotice('We sent a new code. The old one no longer works.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send a new code');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');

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

      if (mode === 'register') {
        showCodeStep(
          await apiFetch<SignupAnswer>('/api/auth/register', {
            method: 'POST',
            body: JSON.stringify({
              name,
              email,
              password,
              role,
              creatorChannelName: channelName,
              creatorBio: bio,
            }),
          })
        );
        setMode('verify');
        return;
      }

      const res = await apiFetch<{ token: string; user: UserType }>(
        mode === 'verify' ? '/api/auth/register/verify' : '/api/auth/login',
        {
          method: 'POST',
          body: JSON.stringify(mode === 'verify' ? { signupId, otp } : { email, password }),
        }
      );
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
      <div className="rounded-2xl border border-stoneBorder bg-white p-6 shadow-xs sm:p-8">
        {(mode === 'login' || mode === 'register') && (
          <div className="flex rounded-xl bg-sand p-1">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`flex-1 rounded-lg py-2 text-sm font-semibold transition-colors ${
                mode === 'login' ? 'bg-white text-ink shadow-xs' : 'text-inkMuted'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`flex-1 rounded-lg py-2 text-sm font-semibold transition-colors ${
                mode === 'register' ? 'bg-white text-ink shadow-xs' : 'text-inkMuted'
              }`}
            >
              Create Account
            </button>
          </div>
        )}

        <h1 className="mt-6 font-serif text-2xl font-semibold text-ink">
          {mode === 'login'
            ? `Welcome back to ${SITE_NAME}`
            : mode === 'register'
              ? `Join ${SITE_NAME}`
              : mode === 'verify'
                ? 'Check your email'
                : mode === 'forgot'
                  ? 'Forgot Password'
                  : 'Create New Password'}
        </h1>
        <p className="mt-1 text-sm text-inkMuted">
          {mode === 'login'
            ? 'Sign in to sync your watchlist, unlocks, or creator studio.'
            : mode === 'register'
              ? 'Choose whether you want to watch series or publish your own.'
              : mode === 'verify'
                ? `We sent a 6-digit code to ${email}. It works for 10 minutes. Check your spam folder too.`
                : mode === 'forgot'
                  ? 'Enter your email to receive a 6-digit verification code.'
                  : 'Enter your verification code and choose a new password.'}
        </p>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            {error}
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="mt-4 rounded-xl border border-stoneBorder bg-sand px-3.5 py-2.5 text-sm text-ink"
          >
            {notice}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === 'register' && (
            <>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-inkMuted">
                  Account Type
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setRole('viewer')}
                    className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-medium transition-colors ${
                      role === 'viewer'
                        ? 'border-terracotta bg-terracotta/5 text-terracotta'
                        : 'border-stoneBorder bg-white text-inkMuted'
                    }`}
                  >
                    <User className="h-4 w-4" />
                    Viewer
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('creator')}
                    className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-medium transition-colors ${
                      role === 'creator'
                        ? 'border-petrol bg-petrol/5 text-petrol'
                        : 'border-stoneBorder bg-white text-inkMuted'
                    }`}
                  >
                    <Clapperboard className="h-4 w-4" />
                    Creator
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-inkMuted">Full Name</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Aarav Mehta"
                  className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3.5 py-2.5 text-sm focus:border-terracotta focus:outline-none"
                />
              </div>

              {role === 'creator' && (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-inkMuted">
                      Studio / Channel Name
                    </label>
                    <input
                      value={channelName}
                      onChange={(e) => setChannelName(e.target.value)}
                      placeholder="Mehta AI Studios"
                      className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3.5 py-2.5 text-sm focus:border-petrol focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-inkMuted">
                      Short Bio
                    </label>
                    <textarea
                      rows={2}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="Tell viewers what kind of AI webseries you create..."
                      className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3.5 py-2.5 text-sm focus:border-petrol focus:outline-none"
                    />
                  </div>
                </>
              )}
            </>
          )}

          {mode !== 'verify' && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-inkMuted">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3.5 py-2.5 text-sm focus:border-terracotta focus:outline-none"
              />
            </div>
          )}

          {(mode === 'reset' || mode === 'verify') && (
            <div>
              {devOtpHint && (
                <p className="mb-1.5 text-xs font-semibold text-terracotta">
                  Verification Code (Dev): {devOtpHint}
                </p>
              )}
              <label
                htmlFor="verification-code"
                className="mb-1 block text-xs font-semibold text-inkMuted"
              >
                6-Digit Verification Code
              </label>
              <input
                id="verification-code"
                required
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="123456"
                className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3.5 py-2.5 text-sm"
              />
            </div>
          )}

          {mode !== 'forgot' && mode !== 'verify' && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-inkMuted">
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
                  className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3.5 py-2.5 pr-10 text-sm focus:border-terracotta focus:outline-none"
                />
                <button
                  type="button"
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPass((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-inkMuted"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          )}

          {(mode === 'register' || mode === 'reset') && (
            <>
              <div>
                <label className="mb-1 block text-xs font-semibold text-inkMuted">
                  Confirm Password
                </label>
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3.5 py-2.5 text-sm"
                />
                <p className="mt-1 text-[11px] font-semibold text-petrol">
                  {password.length < 8 ? 'At least 8 characters' : `Password Strength: ${strength}`}
                </p>
              </div>
              {mode === 'register' && (
                <label className="flex items-center gap-2 text-xs text-inkMuted">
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
            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => setMode('forgot')}
                className="font-semibold text-petrol hover:underline"
              >
                Forgot Password?
              </button>
              <Link href="/browse" className="font-medium text-inkMuted hover:text-ink">
                Continue Browsing →
              </Link>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-terracotta py-3 text-sm font-semibold text-white transition-colors hover:bg-terracottaHover disabled:opacity-60"
          >
            {loading
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In'
                : mode === 'register'
                  ? 'Create Account'
                  : mode === 'verify'
                    ? 'Verify & Create Account'
                    : mode === 'forgot'
                      ? 'Send Verification Code'
                      : 'Save New Password'}
          </button>

          {mode === 'verify' && (
            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setNotice('');
                  setMode('register');
                }}
                className="font-semibold text-inkMuted hover:text-ink"
              >
                ← Change email
              </button>
              <button
                type="button"
                onClick={resendCode}
                disabled={loading || resendIn > 0}
                className="font-semibold text-petrol hover:underline disabled:text-inkMuted disabled:no-underline"
              >
                {resendIn > 0 ? `Send again in ${resendIn}s` : 'Send code again'}
              </button>
            </div>
          )}

          {(mode === 'forgot' || mode === 'reset') && (
            <button
              type="button"
              onClick={() => setMode('login')}
              className="w-full text-center text-xs font-semibold text-inkMuted hover:text-ink"
            >
              ← Back to Sign In
            </button>
          )}
        </form>

        {/* Demo accounts exist only in local development */}
        {process.env.NODE_ENV !== 'production' && (
          <div className="mt-6 border-t border-stoneBorder pt-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-inkLight">
              Quick Demo Access
            </p>
            <div className="mt-2.5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => quickDemoLogin('viewer@storyloom.in')}
                className="rounded-xl border border-stoneBorder bg-alabaster px-3 py-2 text-xs font-semibold text-ink hover:bg-sand"
              >
                Demo Viewer
              </button>
              <button
                type="button"
                onClick={() => quickDemoLogin('creator@storyloom.in')}
                className="rounded-xl border border-stoneBorder bg-alabaster px-3 py-2 text-xs font-semibold text-petrol hover:bg-sand"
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
