import { useCallback, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, Menu, Moon, Sun, X } from 'lucide-react';
import { api } from '../lib/api';
import { useApp } from '../lib/store';
import { PetCanvas } from './PetCanvas';
import { PixelGlyph } from './PixelGlyph';
import { AddToChromeButton } from './AddToChrome';
import type { UIGlyphName } from '@pawbit/engine';
import { LOCALES, type Locale } from '../lib/i18n';

interface PetSummary {
  id: string;
  name: string;
  characterId: string;
  stage: any;
  branch: string | null;
  level: number;
  sleeping: boolean;
  mood?: string;
}

export default function AppLayout() {
  const { me, refresh, logout, theme, toggleTheme, t, locale, setLocale, toast } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const [pets, setPets] = useState<PetSummary[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const loadPets = useCallback(async () => {
    try {
      const res = await api<{ pets: PetSummary[] }>('/pets');
      setPets(res.pets || []);
    } catch {
      /* sidebar stays without pets */
    }
  }, []);

  const onAdoptPage = location.pathname === '/adopt';
  useEffect(() => {
    void loadPets();
  }, [loadPets, onAdoptPage, me?.tier]);

  useEffect(() => {
    setDrawerOpen(false);
    setMenuOpen(false);
  }, [location.pathname]);

  // Light periodic refresh so sidebar pets and unread count stay fresh.
  useEffect(() => {
    const id = window.setInterval(() => {
      void refresh();
      void loadPets();
    }, 90_000);
    return () => window.clearInterval(id);
  }, [refresh, loadPets]);

  const match = location.pathname.match(/^\/play\/([^/]+)/);
  const activePet = pets.find((p) => p.id === match?.[1]) || pets[0] || null;
  const unread = me?.unreadNotifications?.length || 0;

  async function handleLogout() {
    // Leave the protected layout before clearing the user; otherwise RequireAuth redirects to /login.
    navigate('/');
    await logout();
    toast(t('layout.seeYouSoon'), 'success');
  }

  const sections: { label: string; items: { to: string; label: string; icon: UIGlyphName; end?: boolean; badge?: number }[] }[] = [
    {
      label: t('layout.sectionPlay'),
      items: [
        { to: '/dashboard', label: t('nav.home'), icon: 'home', end: true },
        { to: '/pets', label: t('layout.myPetsAlbum'), icon: 'paw' },
        { to: '/album', label: t('layout.stickerAlbum'), icon: 'star' },
        { to: '/adopt', label: t('layout.adoptCompanion'), icon: 'heart' },
        { to: '/arcade', label: t('layout.arcade'), icon: 'gamepad' },
        { to: '/quests', label: t('layout.quests'), icon: 'list' },
      ],
    },
    {
      label: t('layout.sectionWorld'),
      items: [
        { to: '/shop', label: t('layout.shop'), icon: 'bag' },
        { to: '/inventory', label: t('layout.inventory'), icon: 'gift' },
        { to: '/friends', label: t('layout.friendsVisits'), icon: 'users' },
        { to: '/notifications', label: t('common.notifications'), icon: 'bell', badge: unread },
      ],
    },
    {
      label: t('layout.sectionAccount'),
      items: [
        { to: '/membership', label: t('layout.membership'), icon: 'sparkles' },
        { to: '/settings', label: t('common.settings'), icon: 'settings' },
        ...(me?.user.role === 'admin' ? [{ to: '/admin', label: t('layout.adminPanel'), icon: 'shield' as const }] : []),
      ],
    },
  ];

  const quickTabs = activePet
    ? [
        { to: `/play/${activePet.id}`, label: t('layout.tabPlay'), icon: 'home' as const, end: true },
        { to: `/play/${activePet.id}/feed`, label: t('layout.feed'), icon: 'food' as const },
        { to: `/play/${activePet.id}/chat`, label: t('layout.chat'), icon: 'chat' as const },
        { to: `/play/${activePet.id}/habitat`, label: t('layout.room'), icon: 'room' as const },
        { to: `/play/${activePet.id}/diary`, label: t('layout.diary'), icon: 'diary' as const },
        { to: `/play/${activePet.id}/evolution`, label: t('layout.evolve'), icon: 'evolve' as const },
        { to: `/play/${activePet.id}/health`, label: t('layout.health'), icon: 'health' as const },
        { to: `/play/${activePet.id}/sleep`, label: t('layout.sleep'), icon: 'moon' as const },
      ]
    : [];

  const sidebar = (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 pt-5 pb-4">
        <NavLink to="/dashboard" className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-lg grid place-items-center text-lg" style={{ background: 'linear-gradient(135deg, var(--primary), var(--primary-2))', border: '2px solid var(--pixel-edge)', boxShadow: '2px 2px 0 var(--pixel-shadow)' }}>
            <PixelGlyph name="paw" size={20} accent="#fff" />
          </span>
          <span>
            <span className="font-pixel text-[15px] tracking-wider block leading-none">PAWBIT</span>
            <span className="text-[10px] pw-faint block mt-1">{t('layout.brandTagline')}</span>
          </span>
        </NavLink>
        <button className="pw-icon-btn lg:hidden" onClick={() => setDrawerOpen(false)} aria-label={t('layout.closeMenu')}>
          <X size={18} />
        </button>
      </div>

      {/* Companion card */}
      <div className="px-3 pb-3">
        {activePet ? (
          <div className="pw-panel p-3">
            <div className="flex items-center gap-3">
              <div className="w-[64px] h-[64px] rounded-2xl grid place-items-center shrink-0" style={{ background: 'radial-gradient(circle at 50% 40%, rgba(139,108,255,.35), transparent 70%)' }}>
                <PetCanvas characterId={activePet.characterId} stage={activePet.stage} branchId={activePet.branch} equipped={[]} size={62} sleeping={activePet.sleeping} title={activePet.name} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-bold text-sm truncate">{activePet.name}</p>
                <p className="text-[11px] pw-muted capitalize">
                  {t('layout.stageLevel', { stage: activePet.stage, level: activePet.level })}
                </p>
                <NavLink to={`/play/${activePet.id}`} className="text-[11px] font-extrabold text-[var(--lav)] hover:underline">
                  {t('layout.openCompanion')}
                </NavLink>
              </div>
            </div>
            {quickTabs.length > 0 && (
              <div className="grid grid-cols-4 gap-1.5 mt-3">
                {quickTabs.map((qt) => (
                  <NavLink
                    key={qt.to}
                    to={qt.to}
                    end={qt.end}
                    className={({ isActive }) =>
                      `flex flex-col items-center gap-1 py-1.5 rounded-xl text-[10px] font-bold transition-colors ${isActive ? 'bg-[var(--surface-3)] text-[var(--text)]' : 'pw-muted hover:bg-[var(--surface)]'}`
                    }
                  >
                    <PixelGlyph name={qt.icon} size={15} />
                    {qt.label}
                  </NavLink>
                ))}
              </div>
            )}
            {pets.length > 1 && (
              <div className="flex flex-wrap gap-1.5 mt-3">
                {pets.map((p) => (
                  <NavLink
                    key={p.id}
                    to={`/play/${p.id}`}
                    title={t('layout.petLevelTitle', { name: p.name, level: p.level })}
                    className={`shrink-0 rounded-xl p-1 border transition-all ${activePet.id === p.id ? 'border-[var(--lav)] bg-[var(--surface-3)]' : 'border-transparent hover:bg-[var(--surface)]'}`}
                  >
                    <PetCanvas characterId={p.characterId} stage={p.stage} branchId={p.branch} size={34} particles={false} title={p.name} />
                  </NavLink>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="pw-panel p-3 text-center">
            <p className="text-xs pw-muted mb-2">{t('layout.noPet')}</p>
            <NavLink to="/adopt" className="pw-btn pw-btn-sm w-full">
              <PixelGlyph name="heart" size={15} /> {t('layout.adoptFree')}
            </NavLink>
          </div>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-3 pb-4 space-y-4" aria-label={t('layout.mainNav')}>
        {sections.map((section) => (
          <div key={section.label}>
            <p className="pw-eyebrow px-3 mb-1.5 !text-[10px]">{section.label}</p>
            <div className="space-y-0.5">
              {section.items.map((item) => (
                <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => `pw-navlink ${isActive ? 'pw-navlink-active' : ''}`}>
                  <PixelGlyph name={item.icon} size={17} />
                  <span className="flex-1">{item.label}</span>
                  {!!item.badge && <span className="pw-chip pw-chip-pink !px-1.5 !py-0 text-[10px]">{item.badge}</span>}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
        <div className="px-3 pt-1">
          <p className="pw-eyebrow mb-2 !text-[10px]">{t('layout.getCompanion')}</p>
          <p className="text-[11px] pw-muted leading-relaxed mb-2">{t('layout.extensionPitch')}</p>
          <AddToChromeButton size="sm" className="w-full !text-xs" />
          <NavLink to="/settings?tab=extension" className="mt-2 text-[11px] font-extrabold text-[var(--lav)] hover:underline inline-flex items-center gap-1">
            <PixelGlyph name="compass" size={13} /> {t('layout.extensionGuide')}
          </NavLink>
        </div>
      </nav>

      <div className="px-3 py-3 border-t space-y-2" style={{ borderColor: 'var(--border)' }}>
        <div className="lg:hidden">
          <p className="pw-eyebrow mb-1.5 !text-[10px]">{t('common.language')}</p>
          <select
            className="pw-select w-full !py-1.5 !px-2.5 text-xs"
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
        <button onClick={handleLogout} className="pw-navlink w-full !text-left">
          <PixelGlyph name="logout" size={17} /> {t('nav.logout')}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg)' }}>
      {/* Desktop sidebar */}
      <aside className="hidden lg:block fixed inset-y-0 left-0 w-[272px] z-40 border-r overflow-hidden" style={{ borderColor: 'var(--border)', background: 'var(--bg-2)' }}>
        {sidebar}
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-[70] lg:hidden">
          <div className="absolute inset-0 bg-[rgba(8,5,24,0.7)] backdrop-blur-sm" onClick={() => setDrawerOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[290px] max-w-[86vw] overflow-y-auto" style={{ background: 'var(--bg-2)', borderRight: '1px solid var(--border)' }}>
            {sidebar}
          </aside>
        </div>
      )}

      <div className="lg:pl-[272px] flex flex-col min-h-screen">
        {/* Top bar */}
        <header className="sticky top-0 z-30 border-b backdrop-blur-xl" style={{ borderColor: 'var(--border)', background: 'color-mix(in srgb, var(--bg) 82%, transparent)' }}>
          <div className="flex items-center gap-2 px-3 sm:px-5 h-16">
            <button className="pw-icon-btn lg:hidden" onClick={() => setDrawerOpen(true)} aria-label={t('layout.openMenu')}>
              <Menu size={19} />
            </button>
            <div className="lg:hidden flex items-center gap-1.5 mr-auto">
              <PixelGlyph name="paw" size={18} />
              <span className="font-pixel text-[13px]">PAWBIT</span>
            </div>
            <div className="hidden lg:block flex-1" />

            <div className="flex items-center gap-1.5">
              <span className="pw-chip pw-chip-gold" title={t('common.coins')}>
                <span aria-hidden style={{ width: 9, height: 9, borderRadius: 999, background: 'linear-gradient(135deg,#FFE066,#FFB84D)', display: 'inline-block' }} />
                {me?.wallet.coins ?? 0}
              </span>
              <span className="pw-chip pw-chip-lav" title={t('common.gems')}>
                <span aria-hidden style={{ width: 9, height: 9, borderRadius: 999, background: 'linear-gradient(135deg,#7FD8FF,#C9A7FF)', display: 'inline-block' }} />
                {me?.wallet.gems ?? 0}
              </span>
              {me?.tier === 'premium' && <span className="pw-chip pw-chip-pink hidden sm:inline-flex">Premium</span>}
            </div>

            <select
              className="pw-select !w-auto !py-1.5 !px-2.5 !pr-8 text-xs hidden sm:block"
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
            <button className="pw-icon-btn" onClick={toggleTheme} aria-label={theme === 'dark' ? t('layout.switchLight') : t('layout.switchDark')} title={t('common.theme')}>
              {theme === 'dark' ? <PixelGlyph name="sun" size={17} /> : <PixelGlyph name="moon" size={17} />}
            </button>
            <NavLink to="/notifications" className="pw-icon-btn relative" aria-label={unread ? `${t('common.notifications')} ${unread > 9 ? '9+' : unread}` : t('common.notifications')}>
              <PixelGlyph name="bell" size={17} />
              {unread > 0 && <span aria-hidden="true" className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-extrabold grid place-items-center text-white" style={{ background: 'var(--coral)' }}>{unread > 9 ? '9+' : unread}</span>}
            </NavLink>
            <div className="relative">
              <button className="flex items-center gap-2 rounded-full pl-1 pr-2 py-1 hover:bg-[var(--surface)]" onClick={() => setMenuOpen((v) => !v)} aria-expanded={menuOpen} aria-haspopup="menu">
                <span className="w-8 h-8 rounded-full grid place-items-center font-display font-bold text-sm text-white" style={{ background: 'linear-gradient(135deg, var(--primary), var(--primary-2))' }}>
                  {(me?.user.displayName || '?').slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden md:block text-left leading-tight">
                  <span className="block text-xs font-extrabold max-w-[110px] truncate">{me?.user.displayName}</span>
                  <span className="block text-[10px] pw-faint">{me?.tier === 'premium' ? t('layout.premiumMember') : t('layout.freeMember')}</span>
                </span>
                <ChevronDown size={14} className="pw-muted" />
              </button>
              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                  <div className="absolute right-0 mt-2 w-56 pw-card-solid p-2 z-50" role="menu" style={{ background: 'var(--surface-2)' }}>
                    <div className="px-3 py-2">
                      <p className="text-sm font-extrabold truncate">{me?.user.displayName}</p>
                      <p className="text-[11px] pw-faint truncate">{me?.user.email}</p>
                    </div>
                    <hr className="pw-divider !my-1" />
                    <NavLink to="/settings" className="pw-navlink !py-2" role="menuitem" onClick={() => setMenuOpen(false)}>
                      <PixelGlyph name="settings" size={16} /> {t('common.settings')}
                    </NavLink>
                    <NavLink to="/membership" className="pw-navlink !py-2" role="menuitem" onClick={() => setMenuOpen(false)}>
                      <PixelGlyph name="sparkles" size={16} /> {t('layout.membership')}
                    </NavLink>
                    <NavLink to="/pets" className="pw-navlink !py-2" role="menuitem" onClick={() => setMenuOpen(false)}>
                      <PixelGlyph name="paw" size={16} /> {t('layout.myPets')}
                    </NavLink>
                    <button onClick={handleLogout} className="pw-navlink w-full !py-2 !text-left" role="menuitem">
                      <PixelGlyph name="logout" size={16} /> {t('nav.logout')}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1220px] mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-7 pb-24 lg:pb-10">
          <Outlet context={{ pets, reloadPets: loadPets }} />
        </main>

        {/* Mobile bottom nav */}
        <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t backdrop-blur-xl flex justify-around px-2 py-1.5" style={{ borderColor: 'var(--border)', background: 'color-mix(in srgb, var(--bg-2) 92%, transparent)' }} aria-label={t('layout.mobileQuickNav')}>
          {([
            { to: '/dashboard', label: t('layout.mobileHome'), icon: 'home', end: true },
            { to: activePet ? `/play/${activePet.id}` : '/adopt', label: t('layout.mobilePet'), icon: 'paw' },
            { to: '/arcade', label: t('layout.mobileArcade'), icon: 'gamepad' },
            { to: '/friends', label: t('layout.mobileFriends'), icon: 'users' },
            { to: '/shop', label: t('layout.shop'), icon: 'bag' },
          ] as { to: string; label: string; icon: UIGlyphName; end?: boolean }[]).map((item) => (
            <NavLink
              key={item.label}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[10px] font-bold ${isActive ? 'text-[var(--lav)]' : 'pw-muted'}`}
            >
              <PixelGlyph name={item.icon} size={19} />
              {item.label}
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
}
