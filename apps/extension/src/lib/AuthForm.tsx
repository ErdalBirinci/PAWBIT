import { useEffect, useState, type FormEvent } from 'react';
import { sendToBackground } from './messages';
import { Spinner } from './ui';

/** Sign in / create account form shared by the popup and the side panel. */
export function AuthForm({ apiBase, compact, onDone }: { apiBase: string; compact?: boolean; onDone?: () => void }) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [server, setServer] = useState(apiBase);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [ageBand, setAgeBand] = useState<'' | 'adult' | 'minor16' | 'minor13' | 'underage'>('');
  const [agree, setAgree] = useState(false);
  const [parentalConsent, setParentalConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setServer(apiBase);
  }, [apiBase]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(null);
    if (!/^https?:\/\/[^\s/]+/i.test(server.trim())) {
      setError('Enter a valid server URL starting with http:// or https://');
      return;
    }
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    if (mode === 'register' && password.length < 10) {
      setError('Passwords need at least 10 characters.');
      return;
    }
    if (mode === 'register') {
      if (!agree) {
        setError('Please accept the Terms of Service, Privacy Policy and Cookie Policy to continue.');
        return;
      }
      if (!ageBand) {
        setError('Select your age group to create an account.');
        return;
      }
      if (ageBand === 'underage') {
        setError('PAWBIT accounts are for people aged 13 and older.');
        return;
      }
      if (ageBand === 'minor13' && !parentalConsent) {
        setError('A parent or guardian must agree to the Terms and Privacy Policy for users aged 13 to 15.');
        return;
      }
    }
    setBusy(true);
    const res =
      mode === 'login'
        ? await sendToBackground({ type: 'LOGIN', email, password, apiBase: server.trim() })
        : await sendToBackground({
            type: 'REGISTER',
            email,
            password,
            displayName: displayName.trim() || undefined,
            apiBase: server.trim(),
            acceptTerms: agree,
            acceptPrivacy: agree,
            ageBand: ageBand || 'underage',
            parentalConsent: ageBand === 'minor13' ? parentalConsent : undefined,
          });
    setBusy(false);
    if (!res.ok) {
      setError(res.error || 'Sign in failed. Please try again.');
      return;
    }
    setPassword('');
    onDone?.();
  }

  return (
    <form onSubmit={submit} className="col" style={{ gap: 10 }} noValidate>
      <div className="row" style={{ gap: 6 }}>
        <button type="button" className={`btn btn-sm ${mode === 'login' ? '' : 'btn-secondary'}`} aria-pressed={mode === 'login'} onClick={() => setMode('login')}>
          Sign in
        </button>
        <button type="button" className={`btn btn-sm ${mode === 'register' ? '' : 'btn-secondary'}`} aria-pressed={mode === 'register'} onClick={() => setMode('register')}>
          Create account
        </button>
      </div>

      {error && (
        <div className="alert" role="alert">
          {error}
        </div>
      )}

      <div>
        <label className="label" htmlFor="auth-server">
          PAWBIT server URL
        </label>
        <input id="auth-server" className="input" type="url" value={server} onChange={(e) => setServer(e.target.value)} placeholder="http://localhost:8787" autoComplete="url" spellCheck={false} />
      </div>

      {mode === 'register' && (
        <div>
          <label className="label" htmlFor="auth-name">
            Display name (optional)
          </label>
          <input id="auth-name" className="input" value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={30} placeholder="How should we call you?" autoComplete="nickname" />
        </div>
      )}

      <div>
        <label className="label" htmlFor="auth-email">
          Email
        </label>
        <input id="auth-email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required />
      </div>

      <div>
        <label className="label" htmlFor="auth-password">
          Password
        </label>
        <input
          id="auth-password"
          className="input"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={mode === 'register' ? 'At least 10 characters' : 'Your password'}
          autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
          required
        />
      </div>

      {mode === 'register' && (
        <>
          <div>
            <label className="label" htmlFor="auth-age">
              Age group
            </label>
            <select id="auth-age" className="input" value={ageBand} onChange={(e) => setAgeBand(e.target.value as typeof ageBand)} required>
              <option value="">Select your age group…</option>
              <option value="adult">18 or older</option>
              <option value="minor16">16 or 17 years old</option>
              <option value="minor13">13 to 15 years old</option>
              <option value="underage">Under 13</option>
            </select>
          </div>
          {ageBand === 'underage' && <p className="tiny" role="alert">PAWBIT accounts are for people aged 13 and older.</p>}
          {ageBand === 'minor13' && (
            <label className="row" style={{ gap: 6, alignItems: 'flex-start', fontSize: 11 }}>
              <input id="auth-parental" type="checkbox" checked={parentalConsent} onChange={(e) => setParentalConsent(e.target.checked)} required />
              <span>I am the parent or legal guardian and I agree to the Terms of Service and Privacy Policy on behalf of this user (aged 13 to 15).</span>
            </label>
          )}
          <label className="row" style={{ gap: 6, alignItems: 'flex-start', fontSize: 11 }}>
            <input id="auth-agree" type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} required />
            <span>
              I agree to the{' '}
              <button type="button" className="btn-link" onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: '/terms' })}>Terms of Service</button>,{' '}
              <button type="button" className="btn-link" onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: '/privacy' })}>Privacy Policy</button> and{' '}
              <button type="button" className="btn-link" onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: '/cookies' })}>Cookie Policy</button>. Optional analytics stay off unless I turn them on.
            </span>
          </label>
        </>
      )}

      <button type="submit" className="btn btn-block" disabled={busy}>
        {busy ? <Spinner /> : null}
        {busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}
      </button>

      {!compact && (
        <p className="tiny muted center">
          New here? Create an account above, or{' '}
          <button type="button" className="btn btn-ghost btn-sm" style={{ padding: '0 2px', textDecoration: 'underline' }} onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: '/register' })}>
            open the PAWBIT website
          </button>
          . Your pets and progress sync across every device.
        </p>
      )}
      <p className="tiny faint center">
        The extension talks only to the server URL above. No API keys are stored in the extension. Privacy questions or data requests:{' '}
        <a href="mailto:erdalbirinci@gmail.com" style={{ textDecoration: 'underline' }}>erdalbirinci@gmail.com</a>
      </p>
    </form>
  );
}
