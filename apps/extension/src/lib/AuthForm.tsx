import { useEffect, useState, type FormEvent } from 'react';
import { useT } from './I18nProvider';
import { sendToBackground } from './messages';
import { Spinner } from './ui';

/** Sign in / create account form shared by the popup and the side panel. */
export function AuthForm({ apiBase, compact, onDone }: { apiBase: string; compact?: boolean; onDone?: () => void }) {
  const t = useT();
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
      setError(t('common.url.invalid'));
      return;
    }
    if (!email.trim() || !password) {
      setError(t('common.auth.emailPasswordRequired'));
      return;
    }
    if (mode === 'register' && password.length < 10) {
      setError(t('common.auth.passwordMin'));
      return;
    }
    if (mode === 'register') {
      if (!agree) {
        setError(t('common.auth.acceptTerms'));
        return;
      }
      if (!ageBand) {
        setError(t('common.auth.selectAge'));
        return;
      }
      if (ageBand === 'underage') {
        setError(t('common.auth.age13Plus'));
        return;
      }
      if (ageBand === 'minor13' && !parentalConsent) {
        setError(t('common.auth.parentalConsentRequired'));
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
      setError(res.error || t('common.auth.signInFailed'));
      return;
    }
    setPassword('');
    onDone?.();
  }

  return (
    <form onSubmit={submit} className="col" style={{ gap: 10 }} noValidate>
      <div className="row" style={{ gap: 6 }}>
        <button type="button" className={`btn btn-sm ${mode === 'login' ? '' : 'btn-secondary'}`} aria-pressed={mode === 'login'} onClick={() => setMode('login')}>
          {t('common.auth.signIn')}
        </button>
        <button type="button" className={`btn btn-sm ${mode === 'register' ? '' : 'btn-secondary'}`} aria-pressed={mode === 'register'} onClick={() => setMode('register')}>
          {t('common.auth.createAccount')}
        </button>
      </div>

      {error && (
        <div className="alert" role="alert">
          {error}
        </div>
      )}

      <div>
        <label className="label" htmlFor="auth-server">
          {t('common.auth.serverUrl')}
        </label>
        <input id="auth-server" className="input" type="url" value={server} onChange={(e) => setServer(e.target.value)} placeholder="http://localhost:8787" autoComplete="url" spellCheck={false} />
      </div>

      {mode === 'register' && (
        <div>
          <label className="label" htmlFor="auth-name">
            {t('common.auth.displayNameOptional')}
          </label>
          <input id="auth-name" className="input" value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={30} placeholder={t('common.auth.displayNamePlaceholder')} autoComplete="nickname" />
        </div>
      )}

      <div>
        <label className="label" htmlFor="auth-email">
          {t('common.auth.email')}
        </label>
        <input id="auth-email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t('common.auth.emailPlaceholder')} autoComplete="email" required />
      </div>

      <div>
        <label className="label" htmlFor="auth-password">
          {t('common.auth.password')}
        </label>
        <input
          id="auth-password"
          className="input"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={mode === 'register' ? t('common.auth.passwordPlaceholderRegister') : t('common.auth.passwordPlaceholderLogin')}
          autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
          required
        />
      </div>

      {mode === 'register' && (
        <>
          <div>
            <label className="label" htmlFor="auth-age">
              {t('common.auth.ageGroup')}
            </label>
            <select id="auth-age" className="input" value={ageBand} onChange={(e) => setAgeBand(e.target.value as typeof ageBand)} required>
              <option value="">{t('common.auth.ageGroupPlaceholder')}</option>
              <option value="adult">{t('common.auth.ageAdult')}</option>
              <option value="minor16">{t('common.auth.ageMinor16')}</option>
              <option value="minor13">{t('common.auth.ageMinor13')}</option>
              <option value="underage">{t('common.auth.ageUnderage')}</option>
            </select>
          </div>
          {ageBand === 'underage' && <p className="tiny" role="alert">{t('common.auth.age13Plus')}</p>}
          {ageBand === 'minor13' && (
            <label className="row" style={{ gap: 6, alignItems: 'flex-start', fontSize: 11 }}>
              <input id="auth-parental" type="checkbox" checked={parentalConsent} onChange={(e) => setParentalConsent(e.target.checked)} required />
              <span>{t('common.auth.parentalConsentLabel')}</span>
            </label>
          )}
          <label className="row" style={{ gap: 6, alignItems: 'flex-start', fontSize: 11 }}>
            <input id="auth-agree" type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} required />
            <span>
              {t('common.auth.agreePrefix')}{' '}
              <button type="button" className="btn-link" onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: '/terms' })}>{t('common.auth.terms')}</button>,{' '}
              <button type="button" className="btn-link" onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: '/privacy' })}>{t('common.auth.privacy')}</button> {t('common.auth.and')}{' '}
              <button type="button" className="btn-link" onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: '/cookies' })}>{t('common.auth.cookies')}</button>{t('common.auth.agreeSuffix')}
            </span>
          </label>
        </>
      )}

      <button type="submit" className="btn btn-block" disabled={busy}>
        {busy ? <Spinner /> : null}
        {busy ? t('common.auth.pleaseWait') : mode === 'login' ? t('common.auth.signIn') : t('common.auth.createAccount')}
      </button>

      {!compact && (
        <p className="tiny muted center">
          {t('common.auth.newHerePrefix')}{' '}
          <button type="button" className="btn btn-ghost btn-sm" style={{ padding: '0 2px', textDecoration: 'underline' }} onClick={() => void sendToBackground({ type: 'OPEN_WEB', path: '/register' })}>
            {t('common.auth.newHereLink')}
          </button>
          {t('common.auth.newHereSuffix')}
        </p>
      )}
      <p className="tiny faint center">
        {t('common.auth.privacyNote')}{' '}
        <a href="mailto:erdalbirinci@gmail.com" style={{ textDecoration: 'underline' }}>erdalbirinci@gmail.com</a>
      </p>
    </form>
  );
}
