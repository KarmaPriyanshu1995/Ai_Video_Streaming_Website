'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Clapperboard, User } from 'lucide-react';
import { apiFetch, User as UserType } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

export default function AuthPage() {
  const router = useRouter();
  const { setSession } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [role, setRole] = useState<'viewer' | 'creator'>('viewer');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [channelName, setChannelName] = useState('');
  const [bio, setBio] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body =
        mode === 'login'
          ? { email, password }
          : { name, email, password, role, creatorChannelName: channelName, creatorBio: bio };

      const res = await apiFetch<{ token: string; user: UserType }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setSession(res.token, res.user);
      router.push(res.user.role === 'creator' ? '/creator' : '/');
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
      setSession(res.token, res.user);
      router.push(res.user.role === 'creator' ? '/creator' : '/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
      <div className="rounded-2xl border border-stoneBorder bg-white p-6 shadow-xs sm:p-8">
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

        <h1 className="mt-6 font-serif text-2xl font-semibold text-ink">
          {mode === 'login' ? 'Welcome back to StoryLoom' : 'Join StoryLoom'}
        </h1>
        <p className="mt-1 text-sm text-inkMuted">
          {mode === 'login'
            ? 'Sign in to watch episodes or manage your creator studio.'
            : 'Choose whether you want to watch series or publish your own.'}
        </p>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            {error}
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

          <div>
            <label className="mb-1 block text-xs font-semibold text-inkMuted">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3.5 py-2.5 text-sm focus:border-terracotta focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-terracotta py-3 text-sm font-semibold text-white transition-colors hover:bg-terracottaHover disabled:opacity-60"
          >
            {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        {/* Instant MVP Demo Buttons */}
        <div className="mt-6 border-t border-stoneBorder pt-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-inkLight">
            Quick MVP Demo Access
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
      </div>
    </div>
  );
}
