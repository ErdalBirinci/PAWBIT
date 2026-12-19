import { useEffect, type CSSProperties, type ReactNode } from 'react';
import { AlertTriangle, Check, Info, Loader2, Sparkles, X } from 'lucide-react';
import { useApp } from '../lib/store';

// ── Loading & empty states ────────────────────────────────────────────

export function Spinner({ size = 18, className = '' }: { size?: number; className?: string }) {
  return <Loader2 size={size} className={`animate-spin ${className}`} aria-hidden />;
}

export function PageLoader({ label }: { label?: string }) {
  const { t } = useApp();
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-24" role="status" aria-live="polite">
      <Spinner size={30} className="text-[var(--lav)]" />
      <p className="pw-muted text-sm font-bold">{label ?? t('ui.loading')}</p>
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { t } = useApp();
  return (
    <div className="pw-card p-5 flex items-start gap-3 border-[rgba(255,107,122,0.35)]" role="alert">
      <AlertTriangle size={20} className="text-[var(--danger)] shrink-0 mt-0.5" />
      <div className="flex-1">
        <p className="font-bold">{t('ui.errorTitle')}</p>
        <p className="pw-muted text-sm mt-1">{message}</p>
      </div>
      {onRetry && (
        <button className="pw-btn pw-btn-secondary pw-btn-sm" onClick={onRetry}>
          {t('ui.tryAgain')}
        </button>
      )}
    </div>
  );
}

export function EmptyState({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="pw-panel p-8 text-center flex flex-col items-center gap-3">
      {icon && <div className="w-14 h-14 rounded-2xl bg-[var(--surface-2)] flex items-center justify-center text-[var(--lav)]">{icon}</div>}
      <h3 className="text-xl font-semibold">{title}</h3>
      {text && <p className="pw-muted text-sm max-w-md">{text}</p>}
      {action}
    </div>
  );
}

// ── Page header ───────────────────────────────────────────────────────

export function PageHeader({ eyebrow, title, subtitle, actions }: { eyebrow?: string; title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
      <div>
        {eyebrow && <p className="pw-eyebrow mb-2">{eyebrow}</p>}
        <h1 className="text-3xl md:text-4xl font-semibold">{title}</h1>
        {subtitle && <p className="pw-muted mt-2 max-w-2xl">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

// ── Modal ─────────────────────────────────────────────────────────────

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  const { t } = useApp();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-0 sm:p-5" role="dialog" aria-modal="true" aria-label={title || t('ui.dialog')}>
      <div className="absolute inset-0 bg-[rgba(8,5,24,0.72)] backdrop-blur-sm" onClick={onClose} />
      <div
        className={`relative pw-card-solid w-full ${wide ? 'max-w-3xl' : 'max-w-lg'} max-h-[92vh] overflow-y-auto rounded-b-none sm:rounded-[24px] pw-anim-rise`}
        style={{ background: 'var(--surface-2)' }}
      >
        <div className="flex items-center justify-between gap-3 px-6 pt-5 pb-3 sticky top-0 z-10" style={{ background: 'var(--surface-2)' }}>
          <h2 className="text-xl font-semibold">{title}</h2>
          <button className="pw-icon-btn" onClick={onClose} aria-label={t('ui.closeDialog')}>
            <X size={18} />
          </button>
        </div>
        <div className="px-6 pb-6 pt-1">{children}</div>
        {footer && <div className="px-6 pb-6 flex flex-wrap justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}

// ── Tabs ──────────────────────────────────────────────────────────────

export interface TabDef<T extends string = string> {
  id: T;
  label: string;
  icon?: ReactNode;
  count?: number;
}

export function Tabs<T extends string>({ tabs, active, onChange, className = '' }: { tabs: TabDef<T>[]; active: T; onChange: (id: T) => void; className?: string }) {
  return (
    <div className={`pw-scroll-x ${className}`} role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          role="tab"
          aria-selected={active === tab.id}
          className={`pw-tab ${active === tab.id ? 'pw-tab-active' : ''}`}
          onClick={() => onChange(tab.id)}
        >
          {tab.icon}
          {tab.label}
          {typeof tab.count === 'number' && <span className="pw-chip !px-2 !py-0 text-[11px]">{tab.count}</span>}
        </button>
      ))}
    </div>
  );
}

// ── Stat bar ──────────────────────────────────────────────────────────

export function StatBar({
  label,
  value,
  max = 100,
  color = 'var(--primary)',
  icon,
  hint,
  compact,
  decimals,
}: {
  label: string;
  value: number;
  max?: number;
  color?: string;
  icon?: ReactNode;
  hint?: ReactNode;
  compact?: boolean;
  decimals?: number;
}) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  const shown = decimals !== undefined ? value.toFixed(decimals) : Math.round(value);
  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-1">
        <span className="flex items-center gap-1.5 text-xs font-bold pw-muted">
          {icon}
          {label}
        </span>
        <span className="text-xs font-extrabold tabular-nums">
          {shown}
          {max === 100 ? '' : `/${max}`}
        </span>
      </div>
      <div className="pw-bar" style={{ height: compact ? 9 : 13 }} role="progressbar" aria-label={label} aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={max}>
        <div className="pw-bar-fill" style={{ width: `${pct}%`, ['--bar-color' as any]: color }} />
      </div>
      {hint && <p className="text-[11px] pw-faint mt-1">{hint}</p>}
    </div>
  );
}

export function ProgressRing({ value, size = 92, stroke = 8, color = 'var(--gold)', children, label }: { value: number; size?: number; stroke?: number; color?: string; children?: ReactNode; label?: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }} role="img" aria-label={label || `${Math.round(pct)}%`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-3)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c - (pct / 100) * c} style={{ transition: 'stroke-dashoffset 0.6s ease' }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}

// ── Form helpers ──────────────────────────────────────────────────────

export function Field({ label, hint, error, children, htmlFor }: { label: string; hint?: string; error?: string | null; children: ReactNode; htmlFor?: string }) {
  return (
    <div>
      <label className="pw-label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint && !error && <p className="text-xs pw-faint mt-1.5">{hint}</p>}
      {error && (
        <p className="text-xs text-[var(--danger)] font-bold mt-1.5" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function Toggle({ checked, onChange, label, description, disabled }: { checked: boolean; onChange: (next: boolean) => void; label: string; description?: string; disabled?: boolean }) {
  return (
    <label className="flex items-start justify-between gap-4 py-2 cursor-pointer">
      <span>
        <span className="font-bold text-sm block">{label}</span>
        {description && <span className="text-xs pw-muted block mt-0.5">{description}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="relative w-12 h-7 rounded-full shrink-0 transition-colors disabled:opacity-50"
        style={{ background: checked ? 'linear-gradient(120deg, var(--primary), var(--primary-2))' : 'var(--surface-3)', border: '1px solid var(--border)' }}
      >
        <span className="absolute top-0.5 left-0.5 w-6 h-6 rounded-full bg-white shadow transition-transform" style={{ transform: checked ? 'translateX(20px)' : 'translateX(0)' }} />
      </button>
    </label>
  );
}

// ── Toaster ───────────────────────────────────────────────────────────

export function Toaster() {
  const { toasts, dismissToast, t } = useApp();
  return (
    <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 items-end px-3 sm:px-0 pointer-events-none" aria-live="polite">
      {toasts.map((item) => (
        <div
          key={item.id}
          className="pw-toast pointer-events-auto"
          style={{
            borderLeftColor: item.kind === 'error' ? 'var(--danger)' : item.kind === 'achievement' ? 'var(--gold)' : item.kind === 'success' ? 'var(--ok)' : 'var(--primary)',
          }}
          role={item.kind === 'error' ? 'alert' : 'status'}
        >
          <span className="mt-0.5 shrink-0" style={{ color: item.kind === 'error' ? 'var(--danger)' : item.kind === 'achievement' ? 'var(--gold)' : item.kind === 'success' ? 'var(--ok)' : 'var(--lav)' }}>
            {item.kind === 'error' ? <AlertTriangle size={17} /> : item.kind === 'achievement' ? <Sparkles size={17} /> : item.kind === 'success' ? <Check size={17} /> : <Info size={17} />}
          </span>
          <div className="flex-1 min-w-0">
            {item.title && <p className="font-extrabold text-sm">{item.title}</p>}
            <p className="text-sm break-words">{item.message}</p>
          </div>
          <button onClick={() => dismissToast(item.id)} aria-label={t('ui.dismissNotification')} className="pw-faint hover:text-[var(--text)]">
            <X size={15} />
          </button>
        </div>
      ))}
    </div>
  );
}

// ── Confetti (CSS only) ───────────────────────────────────────────────

export function Confetti({ count = 46 }: { count?: number }) {
  const colors = ['#FFD166', '#FF8FB8', '#8B6CFF', '#6FE7C8', '#7FD8FF', '#FFFFFF'];
  const pieces = Array.from({ length: count }, (_, i) => {
    const style: CSSProperties = {
      position: 'fixed',
      top: 0,
      left: `${(i * 37) % 100}%`,
      width: 8 + (i % 3) * 3,
      height: 10 + (i % 4) * 3,
      background: colors[i % colors.length],
      borderRadius: i % 2 ? 2 : 999,
      animation: `pw-confetti-fall ${2.4 + (i % 5) * 0.35}s linear ${(i % 7) * 0.12}s forwards`,
      zIndex: 90,
      pointerEvents: 'none',
    };
    return <span key={i} style={style} aria-hidden />;
  });
  return <>{pieces}</>;
}

// ── Misc ──────────────────────────────────────────────────────────────

export function Pill({ children, tone = 'default', className = '' }: { children: ReactNode; tone?: 'default' | 'pink' | 'mint' | 'gold' | 'lav' | 'danger'; className?: string }) {
  const toneClass = tone === 'default' ? '' : `pw-chip-${tone}`;
  return <span className={`pw-chip ${toneClass} ${className}`}>{children}</span>;
}

export function CoinPill({ amount, currency = 'coins' }: { amount: number; currency?: 'coins' | 'gems' }) {
  const { t, locale } = useApp();
  return (
    <span className="pw-chip pw-chip-gold">
      <span aria-hidden style={{ display: 'inline-block', width: 9, height: 9, borderRadius: 999, background: currency === 'gems' ? 'linear-gradient(135deg,#7FD8FF,#C9A7FF)' : 'linear-gradient(135deg,#FFE066,#FFB84D)' }} />
      {amount.toLocaleString(locale)} {currency === 'gems' ? t('common.gems') : t('common.coins')}
    </span>
  );
}

export function SectionDivider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 my-5">
      <div className="pw-divider flex-1 !my-0" />
      <span className="pw-eyebrow">{label}</span>
      <div className="pw-divider flex-1 !my-0" />
    </div>
  );
}
