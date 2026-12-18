import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, Heart, Mail, ShieldCheck, Sparkles } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { useApp } from '../lib/store';
import { Field, Spinner } from '../components/ui';
import { PublicHeader } from '../components/PublicChrome';
import { PetCanvas } from '../components/PetCanvas';

type Mode = 'login' | 'register' | 'verify' | 'forgot' | 'reset';

function AuthShell({ children, pet = 'fixo' }: { children: React.ReactNode; pet?: string }) {
  return (
    <div className="min-h-screen pw-hero-bg relative overflow-hidden">
      <div className="pw-starfield" aria-hidden />
      <PublicHeader />
      <div className="pw-container relative pt-[104px] pb-16 grid lg:grid-cols-[1fr_1.05fr] gap-10 items-center max-w-5xl">
        <div className="hidden lg:flex flex-col items-center text-center">
          <div className="pw-anim-float">
            <div className="pw-card !rounded-[32px] p-7">
              <PetCanvas characterId={pet} stage="child" animation="happy" size={210} title="PAWBIT companion" />
            </div>
          </div>
          <p className="font-pixel text-xs mt-6 tracking-wider text-[var(--lav)]">A LITTLE FRIEND. A WHOLE NEW WORLD.</p>
          <ul className="mt-5 space-y-2 text-left text-sm pw-muted">
            <li className="flex gap-2"><Check size={16} className="text-[var(--mint)] shrink-0 mt-0.5" /> Twelve original companions, free first adoption</li>
            <li className="flex gap-2"><Check size={16} className="text-[var(--mint)] shrink-0 mt-0.5" /> Real-time care that keeps going while you are away</li>
            <li className="flex gap-2"><Check size={16} className="text-[var(--mint)] shrink-0 mt-0.5" /> AI chats with memory, ten mini-games, evolution</li>
          </ul>
        </div>
        <div className="pw-card p-6 sm:p-8 pw-anim-rise w-full max-w-md mx-auto">{children}</div>
      </div>
    </div>
  );
}

export default function Auth({ mode }: { mode: Mode }) {
  const { login, register, me, refresh, setMe, toast, t } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();

  // Shared fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [agree, setAgree] = useState(false);
  const [ageBand, setAgeBand] = useState<'' | 'adult' | 'minor16' | 'minor13' | 'underage'>('');
  const [parentalConsent, setParentalConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [devLink, setDevLink] = useState<string | null>(null);
  // Verify/reset state
  const [status, setStatus] = useState<'idle' | 'working' | 'done' | 'error'>(mode === 'verify' ? 'working' : 'idle');
  const [statusMsg, setStatusMsg] = useState('');
  const [verified, setVerified] = useState(false);
  const token = params.get('token') || '';
  const stateEmail: string | undefined = (location.state as any)?.email;
  const stateDevUrl: string | undefined = (location.state as any)?.devVerificationUrl;

  useEffect(() => {
    setError(null);
    setInfo(null);
    setStatusMsg('');
    setDevLink(mode === 'verify' ? stateDevUrl || null : null);
    setStatus(mode === 'verify' ? 'working' : 'idle');
    if (mode === 'verify' && stateEmail) setEmail(stateEmail);
    if (mode === 'reset' && !token) {
      setStatus('error');
      setStatusMsg('This reset link is missing a token. Request a new link from the forgot password page.');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // Refresh the session on the verify page. Registration navigates here before the app loads
  // the new user, so the PublicOnly guard on /register cannot redirect to /dashboard first.
  useEffect(() => {
    if (mode === 'verify') void refresh();
  }, [mode, refresh]);

  // On the verify page, fill the email from the signed-in account when the form has none.
  useEffect(() => {
    if (mode === 'verify' && !email && me?.user?.email) setEmail(me.user.email);
  }, [mode, email, me?.user?.email]);

  // Auto-verify when arriving with a token.
  useEffect(() => {
    if (mode !== 'verify' || !token) return;
    let alive = true;
    setStatus('working');
    api('/auth/verify-email', { body: { token } })
      .then(async (res: any) => {
        if (!alive) return;
        setStatus('done');
        setVerified(true);
        setStatusMsg(res?.message || 'Email verified. Thank you!');
        await refresh();
      })
      .catch((err) => {
        if (!alive) return;
        setStatus('error');
        setStatusMsg(errorMessage(err));
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, token]);

  async function onLogin(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setBusy(true);
    try {
      await login(email.trim(), password);
      let hasPets = true;
      try {
        const pets = await api<{ pets: any[] }>('/pets');
        hasPets = (pets.pets || []).length > 0;
      } catch {
        /* fall through to dashboard */
      }
      const from = (location.state as any)?.from;
      const target = typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : hasPets ? '/dashboard' : '/adopt';
      toast('Welcome back!', 'success');
      navigate(target, { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function onRegister(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.trim()) return setError('Enter your email address.');
    if (password.length < 10) return setError('Your password needs at least 10 characters.');
    if (password !== confirm) return setError('The two passwords do not match.');
    if (!agree) return setError('Please accept the Terms of Service, Privacy Policy and Cookie Policy to continue.');
    if (!ageBand) return setError('Select your age group to create an account.');
    if (ageBand === 'underage') return setError('PAWBIT accounts are for people aged 13 and older.');
    if (ageBand === 'minor13' && !parentalConsent) return setError('A parent or guardian must agree to the Terms and Privacy Policy for users aged 13 to 15.');
    setBusy(true);
    try {
      const { raw } = await register({
        email: email.trim(),
        password,
        displayName: displayName.trim() || undefined,
        acceptTerms: true,
        acceptPrivacy: true,
        ageBand,
        parentalConsent: ageBand === 'minor13' ? parentalConsent : undefined,
      });
      toast('Account created. Welcome to PAWBIT!', 'success');
      const devUrl = raw?.emailVerification?.devVerificationUrl as string | undefined;
      navigate('/verify-email', { state: { email: email.trim(), devVerificationUrl: devUrl }, replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function onForgot(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.trim()) return setError('Enter your email address.');
    setBusy(true);
    try {
      const res = await api<any>('/auth/forgot-password', { body: { email: email.trim() } });
      setInfo('If an account exists for that email, a reset link is on its way. Check your inbox and spam folder.');
      if (res?.devResetUrl) setDevLink(res.devResetUrl);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function onReset(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 10) return setError('Your new password needs at least 10 characters.');
    if (password !== confirm) return setError('The two passwords do not match.');
    setBusy(true);
    try {
      await api('/auth/reset-password', { body: { token, password } });
      setMe(null);
      setInfo('Password updated. You can log in with your new password now.');
      setPassword('');
      setConfirm('');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function resendVerification() {
    setError(null);
    if (!email.trim() && !me?.user?.email) return setError('Log in first so we can resend the link to your account email.');
    setBusy(true);
    try {
      const res = await api<any>('/auth/resend-verification', { body: { email: email.trim() } });
      if (res?.alreadyVerified) {
        setVerified(true);
        setInfo('This email is already verified. You can log in.');
      } else {
        setInfo('Verification email sent. Check your inbox.');
        if (res?.devVerificationUrl) setDevLink(res.devVerificationUrl);
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const pet = mode === 'register' ? 'mochi' : mode === 'login' ? 'fixo' : 'lumi';

  // ── VERIFY EMAIL ────────────────────────────────────────────────
  if (mode === 'verify') {
    const linkToken = token || (devLink ? new URL(devLink, window.location.origin).searchParams.get('token') || '' : '');
    return (
      <AuthShell pet="lumi">
        <div className="text-center">
          <span className="w-14 h-14 rounded-2xl grid place-items-center mx-auto mb-4" style={{ background: 'var(--surface-3)', color: 'var(--lav)' }}>
            <Mail size={26} />
          </span>
          <h1 className="text-2xl font-semibold">{t('auth.verify.title')}</h1>
          <p className="pw-muted text-sm mt-2">{t('auth.verify.sub')}</p>
        </div>

        {token ? (
          <div className="mt-6 text-center" role="status" aria-live="polite">
            {status === 'working' && (
              <p className="flex items-center justify-center gap-2 pw-muted text-sm">
                <Spinner /> Verifying your email…
              </p>
            )}
            {status === 'done' && (
              <div className="space-y-4">
                <p className="pw-chip pw-chip-mint mx-auto"><Check size={14} /> {statusMsg}</p>
                <Link to={me ? '/adopt' : '/login'} className="pw-btn w-full">
                  {me ? 'Continue to adoption' : 'Go to login'} <ArrowRight size={16} />
                </Link>
              </div>
            )}
            {status === 'error' && (
              <div className="space-y-3">
                <p className="text-sm text-[var(--danger)] font-bold" role="alert">{statusMsg}</p>
                <button
                  className="pw-btn pw-btn-secondary w-full"
                  onClick={() => {
                    setDevLink(null);
                    setStatus('idle');
                    setStatusMsg('');
                    navigate('/verify-email', { state: { email }, replace: true });
                  }}
                >
                  Request a new link
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            {!verified && (
              <Field label={t('auth.email')} htmlFor="verify-email">
                <input id="verify-email" className="pw-input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t('auth.email.ph')} />
              </Field>
            )}
            {status === 'done' && <p className="pw-chip pw-chip-mint"><Check size={14} /> {statusMsg}</p>}
            {info && !statusMsg && <p className="text-sm text-[var(--ok)] font-bold">{info}</p>}
            {error && <p className="text-sm text-[var(--danger)] font-bold" role="alert">{error}</p>}

            {devLink && (
              <div className="pw-panel p-3.5 text-sm">
                <p className="font-bold flex items-center gap-1.5"><Sparkles size={15} className="text-[var(--gold)]" /> Development mode</p>
                <p className="pw-muted text-xs mt-1">Email delivery uses console mode on this server, so no real email was sent. Use the one-time link below.</p>
                <a href={devLink} className="pw-btn pw-btn-sm mt-3 w-full" onClick={(e) => { if (linkToken) { e.preventDefault(); navigate(`/verify-email?token=${encodeURIComponent(linkToken)}`); } }}>
                  Verify email now
                </a>
              </div>
            )}

            {!verified && me && (
              <button className="pw-btn pw-btn-secondary w-full" onClick={resendVerification} disabled={busy}>
                {busy ? <Spinner size={16} /> : <Mail size={16} />} Resend verification email
              </button>
            )}
            {!verified && !me && <p className="text-xs pw-muted text-center">Log in to resend the verification email.</p>}
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              {me && (
                <Link to="/adopt" className="pw-btn pw-btn-ghost pw-btn-sm">
                  Skip for now — continue to adoption
                </Link>
              )}
              {!me && (
                <Link to="/login" className="pw-btn pw-btn-ghost pw-btn-sm">
                  Back to login
                </Link>
              )}
            </div>
            <p className="text-[11px] pw-faint text-center">You can verify later from Settings. Unverified accounts can still play.</p>
          </div>
        )}
      </AuthShell>
    );
  }

  // ── FORGOT PASSWORD ─────────────────────────────────────────────
  if (mode === 'forgot') {
    return (
      <AuthShell pet="lumi">
        <Link to="/login" className="text-xs font-bold pw-muted inline-flex items-center gap-1 hover:text-[var(--text)] mb-4">
          <ArrowLeft size={13} /> Back to login
        </Link>
        <h1 className="text-2xl font-semibold">{t('auth.forgot.title')}</h1>
        <p className="pw-muted text-sm mt-1.5">{t('auth.forgot.sub')}</p>
        <form className="mt-5 space-y-4" onSubmit={onForgot}>
          <Field label={t('auth.email')} htmlFor="forgot-email">
            <input id="forgot-email" className="pw-input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t('auth.email.ph')} />
          </Field>
          {error && <p className="text-sm text-[var(--danger)] font-bold" role="alert">{error}</p>}
          {info && <p className="text-sm text-[var(--ok)] font-bold" role="status">{info}</p>}
          {devLink && (
            <div className="pw-panel p-3.5">
              <p className="font-bold text-sm flex items-center gap-1.5"><Sparkles size={15} className="text-[var(--gold)]" /> Development mode</p>
              <p className="pw-muted text-xs mt-1">Email delivery is not configured, so use this one-time reset link.</p>
              <a href={devLink} className="pw-btn pw-btn-sm mt-3 w-full">Open reset link</a>
            </div>
          )}
          <button className="pw-btn w-full" type="submit" disabled={busy}>
            {busy ? <Spinner size={16} /> : <Mail size={16} />} Send reset link
          </button>
        </form>
      </AuthShell>
    );
  }

  // ── RESET PASSWORD ──────────────────────────────────────────────
  if (mode === 'reset') {
    return (
      <AuthShell pet="lumi">
        <h1 className="text-2xl font-semibold">{t('auth.reset.title')}</h1>
        <p className="pw-muted text-sm mt-1.5">Choose a strong password with at least 10 characters.</p>
        {status === 'error' && <p className="mt-4 text-sm text-[var(--danger)] font-bold" role="alert">{statusMsg}</p>}
        {info && (
          <div className="mt-5 space-y-3">
            <p className="pw-chip pw-chip-mint"><Check size={14} /> {info}</p>
            <Link to="/login" className="pw-btn w-full">Go to login</Link>
          </div>
        )}
        {!info && status !== 'error' && (
          <form className="mt-5 space-y-4" onSubmit={onReset}>
            <Field label="New password" htmlFor="reset-pass">
              <div className="relative">
                <input id="reset-pass" className="pw-input pr-11" type={showPass ? 'text' : 'password'} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 10 characters" />
                <button type="button" className="absolute right-2 top-1/2 -translate-y-1/2 pw-icon-btn !w-8 !h-8 !bg-transparent !border-0" onClick={() => setShowPass((v) => !v)} aria-label={showPass ? 'Hide password' : 'Show password'}>
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </Field>
            <Field label="Confirm new password" htmlFor="reset-confirm">
              <input id="reset-confirm" className="pw-input" type={showPass ? 'text' : 'password'} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </Field>
            {error && <p className="text-sm text-[var(--danger)] font-bold" role="alert">{error}</p>}
            <button className="pw-btn w-full" type="submit" disabled={busy}>
              {busy ? <Spinner size={16} /> : <ShieldCheck size={16} />} Update password
            </button>
            <p className="text-[11px] pw-faint text-center">For your safety, all other sessions are signed out.</p>
          </form>
        )}
      </AuthShell>
    );
  }

  // ── LOGIN / REGISTER ────────────────────────────────────────────
  const isRegister = mode === 'register';
  return (
    <AuthShell pet={pet}>
      <h1 className="text-2xl sm:text-3xl font-semibold">{t(isRegister ? 'auth.register.title' : 'auth.login.title')}</h1>
      <p className="pw-muted text-sm mt-1.5">{t(isRegister ? 'auth.register.sub' : 'auth.login.sub')}</p>

      <form className="mt-6 space-y-4" onSubmit={isRegister ? onRegister : onLogin} noValidate>
        {isRegister && (
          <Field label={t('auth.displayName')} htmlFor="auth-name">
            <input id="auth-name" className="pw-input" type="text" autoComplete="nickname" maxLength={30} value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder={t('auth.displayName.ph')} />
          </Field>
        )}
        <Field label={t('auth.email')} htmlFor="auth-email">
          <input id="auth-email" className="pw-input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t('auth.email.ph')} required />
        </Field>
        <Field label={t('auth.password')} htmlFor="auth-password" hint={isRegister ? 'Use 10 or more characters. A passphrase works great.' : undefined}>
          <div className="relative">
            <input
              id="auth-password"
              className="pw-input pr-11"
              type={showPass ? 'text' : 'password'}
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t('auth.password.ph')}
              required
            />
            <button type="button" className="absolute right-2 top-1/2 -translate-y-1/2 pw-icon-btn !w-8 !h-8 !bg-transparent !border-0" onClick={() => setShowPass((v) => !v)} aria-label={showPass ? 'Hide password' : 'Show password'}>
              {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </Field>
        {isRegister && (
          <>
            <Field label="Confirm password" htmlFor="auth-confirm">
              <input id="auth-confirm" className="pw-input" type={showPass ? 'text' : 'password'} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
            </Field>
            <Field label="Age group" htmlFor="auth-age" hint="PAWBIT is for people aged 13 and older. Users aged 13 to 15 need a parent or guardian's agreement.">
              <select id="auth-age" className="pw-select" value={ageBand} onChange={(e) => setAgeBand(e.target.value as typeof ageBand)} required>
                <option value="">Select your age group…</option>
                <option value="adult">18 or older</option>
                <option value="minor16">16 or 17 years old</option>
                <option value="minor13">13 to 15 years old</option>
                <option value="underage">Under 13</option>
              </select>
            </Field>
            {ageBand === 'underage' && (
              <p className="text-xs text-[var(--danger)] font-bold" role="alert">
                PAWBIT accounts are for people aged 13 and older. Thank you for being honest — please come back when you are older.
              </p>
            )}
            {ageBand === 'minor13' && (
              <label className="flex items-start gap-2.5 text-xs pw-muted cursor-pointer">
                <input id="auth-parental" type="checkbox" className="mt-0.5 accent-[var(--primary)]" checked={parentalConsent} onChange={(e) => setParentalConsent(e.target.checked)} required />
                <span>
                  I am the parent or legal guardian of this user and I agree to the <Link to="/terms" className="underline text-[var(--lav)]">Terms of Service</Link> and <Link to="/privacy" className="underline text-[var(--lav)]">Privacy Policy</Link> on their behalf. I understand that social discovery and AI chat are off by default.
                </span>
              </label>
            )}
            <label className="flex items-start gap-2.5 text-xs pw-muted cursor-pointer">
              <input id="auth-agree" type="checkbox" className="mt-0.5 accent-[var(--primary)]" checked={agree} onChange={(e) => setAgree(e.target.checked)} required />
              <span>
                I agree to the <Link to="/terms" className="underline text-[var(--lav)]">Terms of Service</Link>, <Link to="/privacy" className="underline text-[var(--lav)]">Privacy Policy</Link> and <Link to="/cookies" className="underline text-[var(--lav)]">Cookie Policy</Link>. Optional analytics stay off unless I turn them on.
              </span>
            </label>
          </>
        )}

        {error && (
          <p className="text-sm text-[var(--danger)] font-bold pw-anim-pop" role="alert">
            {error}
          </p>
        )}

        <button className="pw-btn w-full pw-btn-lg" type="submit" disabled={busy}>
          {busy ? <Spinner size={17} /> : isRegister ? <Heart size={17} /> : <ArrowRight size={17} />}
          {busy ? 'One moment…' : t(isRegister ? 'auth.submitRegister' : 'auth.submitLogin')}
        </button>
      </form>

      {!isRegister && (
        <div className="text-right mt-2">
          <Link to="/forgot-password" className="text-xs font-bold text-[var(--lav)] hover:underline">
            {t('auth.forgot')}
          </Link>
        </div>
      )}

      <div className="mt-5 pt-4 border-t text-center text-sm" style={{ borderColor: 'var(--border)' }}>
        {isRegister ? (
          <>
            <span className="pw-muted">{t('auth.haveAccount')} </span>
            <Link to="/login" className="font-extrabold text-[var(--lav)] hover:underline">Log in</Link>
          </>
        ) : (
          <>
            <span className="pw-muted">{t('auth.noAccount')} </span>
            <Link to="/register" className="font-extrabold text-[var(--lav)] hover:underline">Create an account</Link>
          </>
        )}
      </div>
      <p className="text-[11px] pw-faint text-center mt-3">Your first companion is free. No payment details needed.</p>
    </AuthShell>
  );
}
