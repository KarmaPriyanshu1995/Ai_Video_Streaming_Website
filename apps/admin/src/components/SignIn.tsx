'use client';

import { useState } from 'react';
import { signIn } from '@/lib/adminApi';
import { Logo } from './Shell';
import { Button, Field } from './ui';

// Demo accounts exist only in local development.
const IS_DEV = process.env.NODE_ENV !== 'production';

export function SignIn({ onSignedIn }: { onSignedIn: () => void }) {
  const [email, setEmail] = useState(IS_DEV ? 'admin@storyloom.in' : '');
  const [password, setPassword] = useState(IS_DEV ? 'Demo@1234' : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await signIn(email, password);
      onSignedIn();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <Logo />
        <form
          onSubmit={submit}
          className="mt-5 space-y-4 rounded-xl border border-stoneBorder bg-white p-5 sm:p-6"
        >
          <h1 className="text-xl font-bold tracking-tight">Sign in to the admin panel</h1>
          {error && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
              {error}
            </p>
          )}
          <Field label="Email">
            {(field) => (
              <input
                {...field}
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            )}
          </Field>
          <Field label="Password">
            {(field) => (
              <input
                {...field}
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            )}
          </Field>
          <Button type="submit" kind="primary" busy={busy} className="w-full">
            {busy ? 'Signing in...' : 'Sign in'}
          </Button>
        </form>
      </div>
    </main>
  );
}
