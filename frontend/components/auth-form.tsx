'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, ArrowRight, Eye, EyeOff, ShieldCheck, Sparkles } from 'lucide-react';
import ThemeToggle from './theme-toggle';

const authSchema = z.object({
  mode: z.enum(['login', 'register']),
  name: z.string().trim().max(100),
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(8, 'Use at least 8 characters').max(128),
  role: z.enum(['Customer', 'Provider', 'Admin']),
  phone: z.string().max(30)
}).superRefine((data, context) => {
  if (data.mode === 'register' && data.name.trim().length < 2) {
    context.addIssue({ code: 'custom', path: ['name'], message: 'Enter your name' });
  }
});

type AuthValues = z.infer<typeof authSchema>;
type DemoRole = 'Customer' | 'Provider' | 'Admin';
const demoRolesEnabled = process.env.NODE_ENV !== 'production' || process.env.NEXT_PUBLIC_ENABLE_DEMO_ACCOUNTS === 'true';

const demoAccounts: Record<DemoRole, { email: string; password: string; title: string; initials: string }> = {
  Customer: { email: 'customer@sahulat.local', password: 'Customer123!', title: 'Customer', initials: 'C' },
  Provider: { email: 'provider@sahulat.local', password: 'Provider123!', title: 'Provider', initials: 'P' },
  Admin: { email: 'admin@sahulat.local', password: 'Admin123!', title: 'Admin', initials: 'A' }
};

export default function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [adminInviteCode, setAdminInviteCode] = useState('');
  const isRegister = mode === 'register';
  const form = useForm<AuthValues>({
    resolver: zodResolver(authSchema),
    defaultValues: { mode, name: '', email: '', password: '', role: 'Customer', phone: '' }
  });

  useEffect(() => {
    const requestedRole = new URLSearchParams(window.location.search).get('role');
    if (isRegister && (requestedRole === 'Provider' || requestedRole === 'Admin')) {
      form.setValue('role', requestedRole);
    }
  }, [form, isRegister]);

  async function submit(values: AuthValues) {
    setBusy(true);
    setErrorMessage('');
    setNotice('');
    try {
      if (mode === 'login') {
        const response = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: values.email, password: values.password })
        });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || 'Could not sign in');
        router.replace('/dashboard');
        router.refresh();
        return;
      }

      if (values.role === 'Admin' && !adminInviteCode.trim()) {
        throw new Error('An administrator invite code is required.');
      }
      const registeringAdmin = values.role === 'Admin';
      const response = await fetch(registeringAdmin ? '/api/auth/admin-register' : '/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: values.name,
          email: values.email,
          password: values.password,
          phone: values.phone,
          ...(registeringAdmin ? { inviteCode: adminInviteCode.trim() } : { role: values.role })
        })
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        const message = response.status === 409
          ? 'This email is already registered. Sign in or reset your password.'
          : result.message || 'Could not create account';
        throw new Error(message);
      }
      if (registeringAdmin) {
        router.replace('/dashboard');
        router.refresh();
        return;
      }
      const verificationToken = response.headers.get('X-Development-Verification-Token');
      if (verificationToken && process.env.NODE_ENV !== 'production') {
        const verified = await fetch('/api/auth/verify-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: verificationToken })
        });
        if (!verified.ok) throw new Error('Account created, but development email verification failed');
        const signedIn = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: values.email, password: values.password })
        });
        const loginResult = await signedIn.json();
        if (!signedIn.ok || !loginResult.success) throw new Error(loginResult.message || 'Account verified, but sign-in failed.');
        router.replace('/dashboard');
        router.refresh();
        return;
      } else {
        setNotice(result.message || 'Account created. Check your email to verify it before signing in.');
      }
      form.reset({ mode, name: '', email: values.email, password: '', role: values.role, phone: '' });
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'Something went wrong. Please try again.';
      setErrorMessage(!isRegister && ['customer@sahulat.local', 'provider@sahulat.local', 'admin@sahulat.local'].includes(values.email.toLowerCase()) && message === 'Invalid email or password'
        ? 'This demo account is not available in the connected database.'
        : message);
    } finally {
      setBusy(false);
    }
  }

  async function signInAs(role: DemoRole) {
    const account = demoAccounts[role];
    setBusy(true);
    setErrorMessage('');
    setNotice('');
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: account.email, password: account.password })
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || 'Could not open this demo dashboard');
      router.replace('/dashboard');
      router.refresh();
    } catch (caught) {
      setErrorMessage(caught instanceof Error ? caught.message : 'Could not open this demo dashboard');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-backdrop" />
      <Link href="/" className="auth-back-home"><ArrowLeft size={16} /> Back to Sahulat</Link>
      <div className="auth-layout">
        <section className="auth-story">
          <Link className="brand brand-light" href="/"><span className="brand-mark"><Sparkles size={20} /></span><span>sahulat<span className="brand-period">.</span></span></Link>
          <div className="auth-story-content">
            <span className="eyebrow eyebrow-light">A LITTLE HELP, A LOT OF HEART</span>
            <h1>Make room for<br /><span>what matters.</span></h1>
            <p>Everyday services, trusted local people, and a little more ease in your day.</p>
            <div className="auth-story-note"><ShieldCheck size={18} /><span>Every provider is reviewed before earning a Sahulat verified badge.</span></div>
          </div>
          <span className="auth-story-footer">Made for everyday life in Pakistan</span>
        </section>
        <section className="auth-panel">
          <div className="auth-panel-top"><span className="auth-step">{isRegister ? '01 / JOIN SAHULAT' : 'WELCOME BACK'}</span><span className="auth-top-actions"><ThemeToggle /><span className="auth-secure"><ShieldCheck size={14} /> Secure sign-in</span></span></div>
          <h2>{isRegister ? 'Create your account' : 'Good to see you.'}</h2>
          <p className="auth-subtitle">{isRegister ? 'Start with the essentials. You can add more details later.' : 'Sign in to pick up right where you left off.'}</p>
          <form className="auth-form" onSubmit={form.handleSubmit(submit)}>
            {isRegister ? (
              <>
                <label className="field-label">I’m joining as</label>
                <div className="role-choice">
                  {(['Customer', 'Provider', 'Admin'] as const).map((role) => (
                    <button className={`role-option ${form.watch('role') === role ? 'selected' : ''}`} type="button" key={role} onClick={() => form.setValue('role', role)}>
                      <span className="role-radio" /><span><b>{role}</b><small>{role === 'Customer' ? 'Find trusted local help' : role === 'Provider' ? 'Offer services in your area' : 'Invite code required'}</small></span>
                    </button>
                  ))}
                </div>
                <label className="field-label" htmlFor="name">Your name</label>
                <input id="name" className="auth-input" placeholder="e.g. Ayesha Khan" autoComplete="name" {...form.register('name')} />
                {form.formState.errors.name && <span className="field-error">{form.formState.errors.name.message}</span>}
              </>
            ) : null}
            <label className="field-label" htmlFor="email">Email address</label>
            <input id="email" type="email" className="auth-input" placeholder="you@example.com" autoComplete="email" {...form.register('email')} />
            {form.formState.errors.email && <span className="field-error">{form.formState.errors.email.message}</span>}
            <label className="field-label" htmlFor="password">Password</label>
            <div className="password-wrap">
              <input id="password" type={showPassword ? 'text' : 'password'} className="auth-input" placeholder="At least 8 characters" autoComplete={isRegister ? 'new-password' : 'current-password'} {...form.register('password')} />
              <button type="button" className="password-toggle" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button>
            </div>
            {form.formState.errors.password && <span className="field-error">{form.formState.errors.password.message}</span>}
            {isRegister ? <>
              <label className="field-label" htmlFor="phone">Phone <span className="optional-label">Optional</span></label>
              <input id="phone" className="auth-input" placeholder="+92 300 0000000" autoComplete="tel" {...form.register('phone')} />
              {form.watch('role') === 'Admin' ? <>
                <label className="field-label" htmlFor="admin-invite-code">Admin invite code</label>
                <input id="admin-invite-code" type="password" className="auth-input" autoComplete="off" value={adminInviteCode} onChange={(event) => setAdminInviteCode(event.target.value)} required />
              </> : null}
            </> : <div className="forgot-link"><span>Protected by Sahulat</span><Link href="/forgot-password">Forgot password?</Link></div>}
            {errorMessage ? <div className="form-alert form-alert-error" role="alert">{errorMessage}</div> : null}
            {notice ? <div className="form-alert form-alert-success" role="status">{notice}</div> : null}
            <button type="submit" className="button button-primary auth-submit" disabled={busy}>{busy ? <span className="spinner" /> : null}{busy ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}{!busy && <ArrowRight size={17} />}</button>
          </form>

          {demoRolesEnabled ? (
            <div className="demo-access">
              <div className="demo-heading"><span>QUICK DEMO ACCESS</span><span className="demo-live"><i />{process.env.NODE_ENV === 'production' ? ' PROTECTED' : ' LOCAL'}</span></div>
              <p>Choose a role to open its dashboard directly. This does not create an account.</p>
              <div className="demo-role-grid">
                {(Object.keys(demoAccounts) as DemoRole[]).map((role) => (
                  <button type="button" key={role} className="demo-role" disabled={busy} onClick={() => void signInAs(role)}>
                    <span className={`demo-avatar demo-${role.toLowerCase()}`}>{demoAccounts[role].initials}</span><span><b>{role}</b><small>{busy ? 'Opening…' : 'Open dashboard'}</small></span><ArrowRight size={15} />
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <div className="auth-switch">{isRegister ? <>Already have an account? <Link href="/login">Sign in</Link></> : <>New to Sahulat? <Link href="/register">Create an account</Link></>}</div>
          <div className="auth-footer-note"><ShieldCheck size={14} /> Your account is protected with secure, private sign-in.</div>
        </section>
      </div>
    </main>
  );
}
