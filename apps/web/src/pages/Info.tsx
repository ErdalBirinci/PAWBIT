import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, Heart, Mail, PawPrint } from 'lucide-react';
import { LEGAL } from '@pawbit/engine';
import { PublicFooter, PublicHeader } from '../components/PublicChrome';
import { useApp } from '../lib/store';
import { INFO_CONTENT } from '../lib/locales/infoContent';
import type { InfoKind } from '../lib/locales/info';

const MAIL = LEGAL.contactEmail;

export default function Info({ kind }: { kind: InfoKind }) {
  const { hash } = useLocation();
  const { me, t, locale } = useApp();
  const page = INFO_CONTENT[locale][kind];
  const adoptHref = me ? '/adopt' : '/register';

  useEffect(() => {
    if (hash) {
      const el = document.getElementById(hash.replace('#', ''));
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      else window.scrollTo(0, 0);
    } else {
      window.scrollTo(0, 0);
    }
  }, [hash, kind]);

  return (
    <div style={{ background: 'var(--bg)' }} className="min-h-screen flex flex-col">
      <PublicHeader />
      <main className="flex-1 pt-[112px] pb-20">
        <div className="pw-container max-w-3xl">
          <p className="pw-eyebrow mb-3 flex items-center gap-1.5">
            <PawPrint size={14} /> PAWBIT
          </p>
          <h1 className="font-display font-semibold text-4xl md:text-5xl break-words [overflow-wrap:anywhere]">{page.title}</h1>
          <p className="pw-muted text-lg mt-4 leading-relaxed">{page.intro}</p>
          {page.notice && (
            <p className="pw-card p-3.5 text-sm pw-muted mt-4 leading-relaxed" role="note">
              {page.notice}
            </p>
          )}
          <p className="text-xs pw-faint mt-3">
            {t('info.operator', { operator: LEGAL.operatorName })} · {t('info.contact')} <a href={`mailto:${MAIL}`} className="underline text-[var(--lav)]">{MAIL}</a> · {t('info.lastUpdated', { date: LEGAL.updatedAt })}
          </p>

          <div className="mt-10 space-y-5">
            {page.sections.map((s) => (
              <section key={s.heading} id={s.id} className="pw-card p-5 sm:p-7 scroll-mt-24">
                <h2 className="font-display font-semibold text-2xl mb-3">{s.heading}</h2>
                <div className="space-y-3">
                  {s.body.map((p, i) => (
                    <p key={i} className="pw-muted leading-relaxed text-[15px]">
                      {p}
                    </p>
                  ))}
                </div>
              </section>
            ))}
          </div>

          {kind === 'contact' && (
            <div className="pw-card p-5 mt-5 text-sm pw-muted flex flex-wrap items-center gap-3">
              <a href={`mailto:${MAIL}`} className="pw-btn pw-btn-sm">
                <Mail size={14} /> {MAIL}
              </a>
              <Link to="/privacy" className="underline text-[var(--lav)]">{t('footer.privacy')}</Link>
              <Link to="/terms" className="underline text-[var(--lav)]">{t('footer.terms')}</Link>
              <Link to="/cookies" className="underline text-[var(--lav)]">{t('info.cookies')}</Link>
              <Link to="/accessibility" className="underline text-[var(--lav)]">{t('info.accessibility')}</Link>
              <Link to="/help" className="underline text-[var(--lav)]">{t('footer.help')}</Link>
            </div>
          )}

          <div className="pw-card mt-10 p-6 flex flex-col sm:flex-row items-center justify-between gap-4" style={{ background: 'linear-gradient(120deg, rgba(139,108,255,.22), rgba(255,143,184,.14))' }}>
            <div className="flex items-center gap-3">
              <span className="w-11 h-11 rounded-2xl grid place-items-center" style={{ background: 'var(--surface-3)' }}>
                <Heart size={20} className="text-[var(--pink)]" />
              </span>
              <div>
                <p className="font-display font-semibold text-lg leading-tight">{t('info.readyTitle')}</p>
                <p className="pw-muted text-sm">{t('info.readySub')}</p>
              </div>
            </div>
            <Link to={adoptHref} className="pw-btn shrink-0">
              {me ? t('info.adoptCompanion') : t('hero.cta1')} <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
