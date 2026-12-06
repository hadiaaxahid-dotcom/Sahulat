'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ShieldCheck, Sparkles } from 'lucide-react';

export default function PasswordHelp({ mode }: { mode: 'forgot' | 'reset' }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [token, setToken] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (mode === 'reset') setToken(new URLSearchParams(window.location.search).get('token') || '');
  }, [mode]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      if (mode === 'forgot') {
        const response = await fetch('/api/auth/forgot-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email })
        });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || 'Could not request a reset.');
        const devToken = response.headers.get('X-Development-Reset-Token');
        if (devToken && process.env.NODE_ENV !== 'production') {
          setToken(devToken);
          setMessage('Local development reset token created. Continue to choose a new password.');
        } else {
          setMessage(result.message || 'If your account exists, check your email for reset instructions.');
        }
      } else {
        const response = await fetch('/api/auth/reset-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token, password })
        });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || 'Could not reset the password.');
        setMessage('Password updated. You can sign in with your new password.');
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-backdrop" />
      <Link href="/login" className="auth-back-home"><ArrowLeft size={16} /> Back to sign in</Link>
      <section className="password-card">
        <Link className="brand" href="/"><span className="brand-mark"><Sparkles size={19} /></span><span>sahulat<span className="brand-period">.</span></span></Link>
        <span className="eyebrow">{mode === 'forgot' ? 'ACCOUNT RECOVERY' : 'SECURE YOUR ACCOUNT'}</span>
        <h1>{mode === 'forgot' ? 'Forgot your password?' : 'Choose a new password.'}</h1>
        <p>{mode === 'forgot' ? 'Enter the email linked to your Sahulat account and we’ll help you get back in.' : 'Enter the reset token from your email and set a new password.'}</p>
        <form className="auth-form" onSubmit={submit}>
          {mode === 'forgot' ? <><label className="field-label" htmlFor="reset-email">Email address</label><input id="reset-email" className="auth-input" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></> : <>
            <label className="field-label" htmlFor="reset-token">Reset token</label><input id="reset-token" className="auth-input" value={token} onChange={(event) => setToken(event.target.value)} minLength={32} required />
            <label className="field-label" htmlFor="new-password">New password</label><input id="new-password" className="auth-input" type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={8} required />
          </>}
          {error ? <div className="form-alert form-alert-error" role="alert">{error}</div> : null}
          {message ? <div className="form-alert form-alert-success" role="status">{message}</div> : null}
          {token && mode === 'forgot' && process.env.NODE_ENV !== 'production' ? <Link className="button button-outline password-reset-link" href={`/reset-password?token=${encodeURIComponent(token)}`}>Continue to reset <ArrowRight size={15} /></Link> : <button className="button button-primary auth-submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'forgot' ? 'Send reset instructions' : 'Reset password'} {!busy && <ArrowRight size={16} />}</button>}
        </form>
        <div className="auth-footer-note"><ShieldCheck size={14} /> Password reset links expire for your security.</div>
      </section>
    </main>
  );
}
