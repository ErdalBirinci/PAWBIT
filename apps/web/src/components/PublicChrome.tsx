import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { PixelGlyph } from './PixelGlyph';
import { useApp } from '../lib/store';
import { LOCALES, type Locale } from '../lib/i18n';

const SECTION_LINKS = [
  { href: '/#companions', key: 'nav.companions' },
  { href: '/#remember', key: 'nav.care' },
  { href: '/#world', key: 'nav.world' },
  { href: '/#social', key: 'nav.social' },
  { href: '/#extension', key: 'nav.extension' },
  { href: '/#pricing', key: 'nav.pricing' },
  { href: '/#faq', key: 'nav.faq' },
];

export function PublicHeader() {
  const { me, t, theme, toggleTheme, locale, setLocale } = useApp();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname, location.hash]);

  function goSection(href: string) {
    const [path, hash] = href.split('#');
    setOpen(false);
    if (location.pathname === (path || '/')) {
      const el = document.getElementById(hash);
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      navigate(href);
    }
  }

  return (
    <header
      className="fixed top-0 inset-x-0 z-50 transition-all"
      style={{
        background: scrolled ? 'color-mix(in srgb, var(--bg) 84%, transparent)' : 'transparent',
        backdropFilter: scrolled ? 'blur(16px)' : 'none',
        borderBottom: scrolled ? '1px solid var(--border)' : '1px solid transparent',
      }}
    >
      <div className="pw-container flex items-center justify-between h-[68px] gap-3">
        <Link to="/" className="flex items-center gap-2.5 shrink-0" aria-label="PAWBIT home">
          <span className="w-9 h-9 rounded-lg grid place-items-center" style={{ background: 'linear-gradient(135deg, var(--primary), var(--primary-2))', border: '2px solid var(--pixel-edge)', boxShadow: '2px 2px 0 var(--pixel-shadow)' }}>
            <PixelGlyph name="paw" size={20} accent="#fff" />
          </span>
          <span className="font-pixel text-[16px] tracking-wider">PAWBIT</span>
        </Link>

        <nav className="hidden xl:flex items-center gap-1" aria-label="Landing sections">
          {SECTION_LINKS.map((l) => (
            <button key={l.href} onClick={() => goSection(l.href)} className="px-3 py-2 rounded-full text-[13px] font-bold pw-muted hover:text-[var(--text)] hover:bg-[var(--surface)] transition-colors">
              {t(l.key)}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <div className="hidden sm:block">
            <select
              className="pw-select !w-auto !py-1.5 !px-2.5 !pr-7 text-xs"
              value={locale}
              onChange={(e) => setLocale(e.target.value as Locale)}
              aria-label={t('common.language')}
            >
              {LOCALES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>
          <button className="pw-icon-btn !w-9 !h-9" onClick={toggleTheme} aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>
            {theme === 'dark' ? <PixelGlyph name="sun" size={17} /> : <PixelGlyph name="moon" size={17} />}
          </button>
          {me ? (
            <div className="hidden sm:block">
              <Link to="/dashboard" className="pw-btn pw-btn-sm">
                {t('nav.dashboard')}
              </Link>
            </div>
          ) : (
            <>
              <div className="hidden md:block">
                <Link to="/login" className="pw-btn pw-btn-ghost pw-btn-sm">
                  {t('nav.login')}
                </Link>
              </div>
              <div className="hidden sm:block">
                <Link to="/register" className="pw-btn pw-btn-sm">
                  <PixelGlyph name="heart" size={15} /> {t('nav.start')}
                </Link>
              </div>
            </>
          )}
          <div className="xl:hidden">
            <button className="pw-icon-btn !w-9 !h-9" onClick={() => setOpen((v) => !v)} aria-label="Toggle navigation menu" aria-expanded={open}>
              {open ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>
      </div>

      {open && (
        <div className="xl:hidden border-t" style={{ background: 'var(--bg-2)', borderColor: 'var(--border)' }}>
          <div className="pw-container py-4 grid grid-cols-2 gap-1.5">
            {SECTION_LINKS.map((l) => (
              <button key={l.href} onClick={() => goSection(l.href)} className="text-left px-3 py-2.5 rounded-xl font-bold text-sm hover:bg-[var(--surface)]">
                {t(l.key)}
              </button>
            ))}
            <div className="col-span-2 flex gap-2 pt-2 border-t mt-1" style={{ borderColor: 'var(--border)' }}>
              {me ? (
                <Link to="/dashboard" className="pw-btn flex-1">
                  {t('nav.dashboard')}
                </Link>
              ) : (
                <>
                  <Link to="/login" className="pw-btn pw-btn-secondary flex-1">
                    {t('nav.login')}
                  </Link>
                  <Link to="/register" className="pw-btn flex-1">
                    {t('nav.start')}
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

export function PublicFooter() {
  const { t } = useApp();
  const col = 'flex flex-col gap-2 text-sm';
  const link = 'pw-muted hover:text-[var(--text)] transition-colors';
  return (
    <footer className="border-t pt-14 pb-8" style={{ borderColor: 'var(--border)', background: 'var(--bg-2)' }}>
      <div className="pw-container">
        <div className="grid gap-10 md:grid-cols-[1.4fr_repeat(4,1fr)]">
          <div>
            <Link to="/" className="flex items-center gap-2.5 mb-3">
              <span className="w-9 h-9 rounded-lg grid place-items-center" style={{ background: 'linear-gradient(135deg, var(--primary), var(--primary-2))', border: '2px solid var(--pixel-edge)' }}>
                <PixelGlyph name="paw" size={20} accent="#fff" />
              </span>
              <span className="font-pixel text-[16px] tracking-wider">PAWBIT</span>
            </Link>
            <p className="pw-muted text-sm max-w-xs">{t('footer.tagline')}</p>
            <p className="pw-faint text-xs mt-4">Original pixel-art companions, a living simulation engine and an optional Chrome companion. No trackers, no third-party ads.</p>
          </div>
          <div>
            <p className="pw-eyebrow mb-3">Product</p>
            <div className={col}>
              <Link to="/about" className={link}>{t('footer.about')}</Link>
              <Link to="/#companions" className={link}>{t('footer.companions')}</Link>
              <Link to="/#pricing" className={link}>{t('footer.pricing')}</Link>
              <Link to="/#extension" className={link}>Chrome Extension</Link>
            </div>
          </div>
          <div>
            <p className="pw-eyebrow mb-3">Explore</p>
            <div className={col}>
              <Link to="/#remember" className={link}>AI Companions</Link>
              <Link to="/#care" className={link}>Care & Mini-games</Link>
              <Link to="/#world" className={link}>Habitats</Link>
              <Link to="/#social" className={link}>Friends & Visits</Link>
            </div>
          </div>
          <div>
            <p className="pw-eyebrow mb-3">Support</p>
            <div className={col}>
              <Link to="/help" className={link}>{t('footer.help')}</Link>
              <Link to="/privacy" className={link}>{t('footer.privacy')}</Link>
              <Link to="/terms" className={link}>{t('footer.terms')}</Link>
              <Link to="/cookies" className={link}>Cookies</Link>
              <Link to="/accessibility" className={link}>Accessibility</Link>
              <Link to="/contact" className={link}>{t('footer.contact')}</Link>
            </div>
          </div>
          <div>
            <p className="pw-eyebrow mb-3">Community</p>
            <div className={col}>
              <Link to="/about" className={link}>Community guidelines</Link>
              <Link to="/help" className={link}>Extension setup</Link>
              <Link to="/help" className={link}>How AI works</Link>
              <Link to="/contact" className={link}>Press & feedback</Link>
            </div>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-12 pt-5 border-t text-xs pw-faint" style={{ borderColor: 'var(--border)' }}>
          <p>© {new Date().getFullYear()} PAWBIT · operated by Erdal Birinci. {t('footer.rights')}</p>
          <p className="flex flex-wrap items-center gap-3">
            <NavLink to="/privacy" className="hover:text-[var(--text)]">Privacy</NavLink>
            <span aria-hidden>·</span>
            <NavLink to="/terms" className="hover:text-[var(--text)]">Terms</NavLink>
            <span aria-hidden>·</span>
            <NavLink to="/cookies" className="hover:text-[var(--text)]">Cookies</NavLink>
            <span aria-hidden>·</span>
            <NavLink to="/accessibility" className="hover:text-[var(--text)]">Accessibility</NavLink>
            <span aria-hidden>·</span>
            <NavLink to="/contact" className="hover:text-[var(--text)]">Contact</NavLink>
            <span aria-hidden>·</span>
            <a href="mailto:erdalbirinci@gmail.com" className="hover:text-[var(--text)]">erdalbirinci@gmail.com</a>
          </p>
        </div>
      </div>
    </footer>
  );
}
