'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { CheckCircle2, LoaderCircle, ShieldAlert } from 'lucide-react';

export default function VerifyEmail() {
  const router = useRouter();
  const [state, setState] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('Verifying your email…');

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get('token');
    if (!token) {
      setState('error');
      setMessage('This verification link is missing its token.');
      return;
    }
    fetch('/api/auth/verify-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token })
    }).then(async (response) => {
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || 'This link is invalid or expired.');
      setState('success');
      setMessage('Your email is verified. Opening your Sahulat dashboard…');
      window.setTimeout(() => {
        router.replace('/dashboard');
        router.refresh();
      }, 700);
    }).catch((caught: unknown) => {
      setState('error');
      setMessage(caught instanceof Error ? caught.message : 'Verification failed. Please try again.');
    });
  }, []);

  return (
    <main className="verify-page">
      <div className="verify-card">
        {state === 'loading' ? <LoaderCircle className="spin-icon" size={38} /> : state === 'success' ? <CheckCircle2 className="success-icon" size={42} /> : <ShieldAlert className="error-icon" size={42} />}
        <span className="eyebrow">SAHULAT ACCOUNT</span>
        <h1>{state === 'success' ? 'You’re all set.' : state === 'error' ? 'Could not verify.' : 'One moment…'}</h1>
        <p>{message}</p>
        {state !== 'loading' ? <Link className="button button-primary" href="/login">Continue to sign in</Link> : null}
      </div>
    </main>
  );
}
