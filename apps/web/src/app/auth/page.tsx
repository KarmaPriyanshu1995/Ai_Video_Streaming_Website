'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff } from 'lucide-react';
import { apiFetch, User as UserType } from '@/lib/api';
import { Toggle } from '@/components/motion/Toggle';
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

  // The code step is much shorter than the form before it, which left phones scrolled past it.
  useEffect(() => {
    if (mode === 'verify') window.scrollTo(0, 0);
  }, [mode]);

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
    <div className="wrap grid gap-x-16 pb-20 pt-10 sm:pt-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="w-full max-w-md lg:justify-self-end">
        {(mode === 'login' || mode === 'register') && (
          <div className="flex gap-6 border-b border-stoneBorder">
            <button type="button" aria-pressed={mode === 'login'} onClick={() => setMode('login')} className="tab text-lg">
              Sign In
            </button>
            <button type="button" aria-pressed={mode === 'register'} onClick={() => setMode('register')} className="tab text-lg">
              Create Account
            </button>
          </div>
        )}

        <h1 className="mt-8 text-4xl sm:text-5xl">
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
        <p className="mt-2 text-lg text-inkMuted">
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
          <div role="alert" className="mt-5 border-l-2 border-danger bg-dangerSoft px-4 py-3 text-base text-danger">
            {error}
          </div>
        )}

        {notice && (
          <div role="status" className="mt-5 border-l-2 border-ink bg-sand px-4 py-3 text-base text-ink">
            {notice}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          {mode === 'register' && (
            <>
              <div>
                <p className="mb-1.5 text-base font-semibold">
                  Account Type
                </p>
                <div role="group" aria-label="Account type" className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    aria-pressed={role === 'viewer'}
                    onClick={() => setRole('viewer')}
                    className={`btn btn-line ${role === 'viewer' ? 'border-2 border-ink' : 'text-inkMuted'}`}
                  >
                    Viewer
                  </button>
                  <button
                    type="button"
                    aria-pressed={role === 'creator'}
                    onClick={() => setRole('creator')}
                    className={`btn btn-line ${role === 'creator' ? 'border-2 border-ink' : 'text-inkMuted'}`}
                  >
                    Creator
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="auth-name" className="mb-1.5 block text-base font-semibold">Full Name</label>
                <input
                  id="auth-name"
                  name="name"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Aarav Mehta"
                  className="field"
                />
              </div>

              {role === 'creator' && (
                <>
                  <div>
                    <label htmlFor="auth-studio" className="mb-1.5 block text-base font-semibold">
                      Studio / Channel Name
                    </label>
                    <input
                  id="auth-studio"
                      value={channelName}
                      onChange={(e) => setChannelName(e.target.value)}
                      placeholder="Mehta AI Studios"
                      className="field"
                    />
                  </div>
                  <div>
                    <label htmlFor="auth-bio" className="mb-1.5 block text-base font-semibold">
                      Short Bio
                    </label>
                    <textarea
                  id="auth-bio"
                      rows={2}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="Tell viewers what kind of AI webseries you create…"
                      className="field"
                    />
                  </div>
                </>
              )}
            </>
          )}

          {mode !== 'verify' && (
            <div>
              <label htmlFor="auth-email" className="mb-1.5 block text-base font-semibold">Email</label>
              <input
                id="auth-email"
                name="email"
                autoComplete="email"
                spellCheck={false}
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="field"
              />
            </div>
          )}

          {(mode === 'reset' || mode === 'verify') && (
            <div>
              {devOtpHint && (
                <p className="mb-1.5 text-xs font-semibold text-accent">
                  Verification Code (Dev): {devOtpHint}
                </p>
              )}
              <label htmlFor="auth-otp" className="mb-1.5 block text-base font-semibold">
                6-Digit Verification Code
              </label>
              <input
                id="auth-otp"
                name="code"
                required
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="123456"
                className="field"
              />
            </div>
          )}

          {mode !== 'forgot' && mode !== 'verify' && (
            <div>
              <label htmlFor="auth-password" className="mb-1.5 block text-base font-semibold">
                {mode === 'reset' ? 'New Password' : 'Password'}
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={mode === 'login' ? undefined : 8}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="field pr-10"
                />
                <button
                  type="button"
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPass((s) => !s)}
                  className="absolute right-0 top-0 flex h-full w-12 items-center justify-center text-inkMuted hover:text-ink"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          )}

          {(mode === 'register' || mode === 'reset') && (
            <>
              <div>
                <label htmlFor="auth-confirm" className="mb-1.5 block text-base font-semibold">
                  Confirm Password
                </label>
                <input
                  id="auth-confirm"
                  autoComplete="new-password"
                  type={showPass ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="field"
                />
                <p className="mt-1.5 text-sm text-inkMuted">
                  {password.length < 8 ? 'At least 8 characters' : `Password strength: ${strength}`}
                </p>
              </div>
              {mode === 'register' && (
                <Toggle checked={acceptedTerms} onChange={setAcceptedTerms}>
                  I accept the Terms &amp; Privacy Policy.
                </Toggle>
              )}
            </>
          )}

          {mode === 'login' && (
            <div className="flex items-center justify-between text-base">
              <button
                type="button"
                onClick={() => setMode('forgot')}
                className="link min-h-11"
              >
                Forgot Password?
              </button>
              <Link href="/browse" className="link inline-flex min-h-11 items-center">
                Continue browsing
              </Link>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn btn-accent w-full"
          >
            {loading
              ? 'Please wait…'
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
            <div className="flex items-center justify-between text-base">
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setNotice('');
                  setMode('register');
                }}
                className="link min-h-11"
              >
                Change email
              </button>
              <button
                type="button"
                onClick={resendCode}
                disabled={loading || resendIn > 0}
                className="link min-h-11 disabled:text-inkMuted disabled:no-underline"
              >
                {resendIn > 0 ? `Send again in ${resendIn}s` : 'Send code again'}
              </button>
            </div>
          )}

          {(mode === 'forgot' || mode === 'reset') && (
            <button
              type="button"
              onClick={() => setMode('login')}
              className="link min-h-11 text-base"
            >
              Back to sign in
            </button>
          )}
        </form>

        {/* Demo accounts exist only in local development */}
        {process.env.NODE_ENV !== 'production' && (
          <div className="mt-6 border-t border-stoneBorder pt-5">
            <p className="text-xs font-semibold text-inkLight">
              Quick Demo Access
            </p>
            <div className="mt-2.5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => quickDemoLogin('viewer@storyloom.in')}
                className="btn btn-line px-4 text-sm"
              >
                Demo Viewer
              </button>
              <button
                type="button"
                onClick={() => quickDemoLogin('creator@storyloom.in')}
                className="btn btn-line px-4 text-sm"
              >
                Demo Creator
              </button>
            </div>
          </div>
        )}
      </div>
      <img
        src="/home/still-letter.webp"
        alt=""
        width={480}
        height={600}
        loading="lazy"
        className="hidden aspect-[4/5] w-full max-w-lg rounded-lg object-cover lg:block"
      />
    </div>
  );
}
