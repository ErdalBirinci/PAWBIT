import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { seasonForDate, type UIGlyphName } from '@pawbit/engine';
import { translate, type Locale } from './i18n';
import { useT } from './I18nProvider';
import { PixelGlyph } from './PixelGlyph';
import { SEASON_AMBIENT } from './room';

export interface ToastItem {
  id: number;
  kind: 'info' | 'success' | 'error' | 'achievement';
  message: string;
  title?: string;
}

export function useToasts() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const dismiss = useCallback((id: number) => setToasts((list) => list.filter((t) => t.id !== id)), []);
  const push = useCallback(
    (message: string, kind: ToastItem['kind'] = 'info', title?: string) => {
      const id = nextId.current++;
      setToasts((list) => [...list.slice(-2), { id, message, kind, title }]);
      window.setTimeout(() => dismiss(id), kind === 'error' ? 5200 : 3600);
    },
    [dismiss],
  );
  return { toasts, push, dismiss };
}

export function ToastHost({ toasts, dismiss }: { toasts: ToastItem[]; dismiss: (id: number) => void }) {
  const t = useT();
  return (
    <div className="toast-host" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast toast-${toast.kind}`} role={toast.kind === 'error' ? 'alert' : 'status'}>
          <div className="grow">
            {toast.title && <div className="bold">{toast.title}</div>}
            <div>{toast.message}</div>
          </div>
          <button className="btn btn-ghost btn-sm" style={{ padding: '0 4px' }} onClick={() => dismiss(toast.id)} aria-label={t('common.ui.dismiss')}>
            ×
          </button>
        </div>
      ))}
    </div>
  );
}

export function Spinner({ size = 16 }: { size?: number }) {
  return <span className="spinner" style={{ width: size, height: size }} aria-hidden />;
}

export function Logo({ compact }: { compact?: boolean }) {
  return (
    <span className="logo" aria-label="PAWBIT">
      <svg className="logo-mark" width="20" height="20" viewBox="0 0 16 16" aria-hidden shapeRendering="crispEdges">
        <rect x="0" y="0" width="16" height="16" rx="4" fill="#2A2068" />
        <path fill="#FF8FB8" d="M4 3h2v2H4zm6 0h2v2h-2zM2 6h2v4H2zm10 0h2v4h-2zM4 9h2v3H4zm6 0h2v3h-2zM6 11h4v2H6z" />
        <rect x="7" y="7" width="2" height="2" fill="#FFE066" />
      </svg>
      {compact ? 'PAW' : (
        <>
          PAW<b>BIT</b>
        </>
      )}
    </span>
  );
}

export function StatBar({
  label,
  value,
  color = 'var(--primary)',
  icon,
  compact,
  light,
  max = 100,
}: {
  label: string;
  value: number;
  color?: string;
  icon?: ReactNode;
  compact?: boolean;
  light?: boolean;
  max?: number;
}) {
  const pct = Math.max(0, Math.min(100, ((Number.isFinite(value) ? value : 0) / Math.max(1, max)) * 100));
  return (
    <div>
      <div className="row-between" style={{ marginBottom: 3 }}>
        <span className="row" style={{ gap: 4, fontSize: 11, fontWeight: 800, color: 'var(--muted)' }}>
          {icon}
          {label}
        </span>
        <span className="tiny bold" style={{ color: light ? '#fff' : undefined, fontVariantNumeric: 'tabular-nums' }}>
          {Math.round(pct)}
        </span>
      </div>
      <div
        className={`bar ${compact ? 'bar-sm' : ''}`}
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={Math.round(value)}
      >
        <div className="bar-fill" style={{ width: `${pct}%`, ['--bar-color' as any]: color }} />
      </div>
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <label className="row-between" style={{ alignItems: 'flex-start', gap: 12, padding: '3px 0', cursor: 'pointer' }}>
      <span className="grow">
        <span className="bold small" style={{ display: 'block' }}>
          {label}
        </span>
        {description && (
          <span className="tiny muted" style={{ display: 'block', marginTop: 2 }}>
            {description}
          </span>
        )}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        style={{
          position: 'relative',
          width: 40,
          height: 23,
          borderRadius: 999,
          border: '1px solid var(--border)',
          background: checked ? 'linear-gradient(120deg, var(--primary), var(--primary-2))' : 'var(--surface-3)',
          flexShrink: 0,
          transition: 'background 0.15s ease',
        }}
      >
        <span
          style={{
            position: 'absolute',
            top: 2,
            left: 2,
            width: 17,
            height: 17,
            borderRadius: 999,
            background: '#fff',
            boxShadow: '0 1px 3px rgba(0,0,0,.35)',
            transition: 'transform 0.15s ease',
            transform: checked ? 'translateX(17px)' : 'translateX(0)',
          }}
        />
      </button>
    </label>
  );
}

export function CoinChip({ coins, gems }: { coins: number; gems: number }) {
  const t = useT();
  return (
    <span className="row" style={{ gap: 5 }}>
      <span className="chip chip-gold" title={t('common.ui.coins')}>
        <PixelGlyph name="coin" size={12} accent="#FFE066" />
        {coins}
      </span>
      <span className="chip" title={t('common.ui.gems')} style={{ color: '#BFE9FF', borderColor: 'rgba(127,216,255,.35)', background: 'rgba(127,216,255,.12)' }}>
        <PixelGlyph name="gem" size={12} accent="#7FD8FF" />
        {gems}
      </span>
    </span>
  );
}

/** Small floating "+XP" / "+coins" label shown over the pet after a care action. */
export function FloatingGains({ items }: { items: { id: number; text: string; style?: CSSProperties }[] }) {
  return (
    <>
      {items.map((g, i) => (
        <span key={g.id} className="float-up" style={{ left: `${38 + ((i * 22) % 40)}%`, top: '42%', ...(g.style || {}) }}>
          {g.text}
        </span>
      ))}
    </>
  );
}

const ACTION_BURST: Record<string, { glyph: UIGlyphName; labelKeys: string[]; accent: string }> = {
  feed: { glyph: 'food', labelKeys: ['common.burst.hunger', 'common.burst.joy'], accent: '#FFB84D' },
  water: { glyph: 'water', labelKeys: ['common.burst.thirst'], accent: '#7FD8FF' },
  pet: { glyph: 'heart', labelKeys: ['common.burst.happiness', 'common.burst.bond'], accent: '#FF8FB8' },
  hug: { glyph: 'heart', labelKeys: ['common.burst.happiness', 'common.burst.bond'], accent: '#FF8FB8' },
  comfort: { glyph: 'heart', labelKeys: ['common.burst.comfort'], accent: '#6FE7C8' },
  play: { glyph: 'star', labelKeys: ['common.burst.happiness'], accent: '#FFE066' },
  train: { glyph: 'evolve', labelKeys: ['common.burst.discipline'], accent: '#C9B8FF' },
  bathe: { glyph: 'bath', labelKeys: ['common.burst.hygiene'], accent: '#7FD8FF' },
  brush: { glyph: 'brush', labelKeys: ['common.burst.hygiene'], accent: '#C9B8FF' },
  'clean-room': { glyph: 'sparkles', labelKeys: ['common.burst.cleanRoom'], accent: '#6FE7C8' },
  reward: { glyph: 'gift', labelKeys: ['common.burst.happiness'], accent: '#FFD166' },
  medicine: { glyph: 'health', labelKeys: ['common.burst.health'], accent: '#FF8FB8' },
  sleep: { glyph: 'moon', labelKeys: ['common.burst.energy'], accent: '#C9B8FF' },
  wake: { glyph: 'sun', labelKeys: ['common.burst.energy'], accent: '#FFE066' },
  hatch: { glyph: 'star', labelKeys: ['common.burst.hello'], accent: '#FFD166' },
};

/** Particle burst shown in the pet room after a successful care action. */
export function CareBurst({ burst }: { burst: { id: number; action: string } | null }) {
  const t = useT();
  if (!burst) return null;
  const meta = ACTION_BURST[burst.action] || { glyph: 'sparkles' as UIGlyphName, labelKeys: ['common.burst.care'], accent: '#FFD166' };
  return (
    <div className="care-fx" key={burst.id} aria-hidden>
      <span className="care-fx-ring" />
      <span className="care-fx-labels">
        {meta.labelKeys.map((key, i) => (
          <span key={key} className="care-fx-chip" style={{ animationDelay: `${i * 90}ms` }}>
            {t(key)}
          </span>
        ))}
      </span>
      {Array.from({ length: 7 }).map((_, i) => {
        const angle = ((-170 + i * 27) * Math.PI) / 180;
        const dist = 48 + (i % 3) * 22;
        return (
          <span
            key={i}
            className="care-fx-particle"
            style={
              {
                '--fx-dx': `${Math.round(Math.cos(angle) * dist)}px`,
                '--fx-dy': `${Math.round(Math.sin(angle) * dist)}px`,
                '--fx-rot': `${(i - 3) * 28}deg`,
                animationDelay: `${(i % 3) * 55}ms`,
                color: meta.accent,
              } as CSSProperties
            }
          >
            <PixelGlyph name={meta.glyph} size={i % 2 === 0 ? 17 : 13} accent={meta.accent} />
          </span>
        );
      })}
    </div>
  );
}

/** Seasonal garland, ambient particles, night sky and foreground silhouette for compact pet rooms. */
export function RoomAtmosphere({ night, wallpaper, now = Date.now() }: { night?: boolean; wallpaper?: string; now?: number }) {
  const season = seasonForDate(new Date(now));
  const meta = SEASON_AMBIENT[season];
  const showGarland = !['wall-holiday', 'wall-winter', 'wall-spooky', 'wall-forest'].includes(wallpaper || '');
  return (
    <>
      <div className="room-atmo-light" aria-hidden />
      {night && (
        <div className="room-atmo-night" aria-hidden>
          <span className="room-atmo-moon" />
          <span className="room-atmo-star s1" />
          <span className="room-atmo-star s2" />
          <span className="room-atmo-star s3" />
        </div>
      )}
      {showGarland && (
        <div className="room-atmo-garland" aria-hidden>
          {Array.from({ length: 12 }).map((_, i) => (
            <span key={i} style={{ animationDelay: `${(i % 5) * 0.35}s` }} />
          ))}
        </div>
      )}
      <div className={`room-atmo-ambient ambient-${season}`} aria-hidden>
        {Array.from({ length: meta.count }).map((_, i) => (
          <span
            key={i}
            style={{
              left: `${8 + ((i * 37) % 84)}%`,
              animationDelay: `${(i * 0.71) % 4}s`,
              animationDuration: `${5 + (i % 4)}s`,
            }}
          >
            {meta.glyph}
          </span>
        ))}
      </div>
      <div className="room-atmo-spot" aria-hidden />
      <div className="room-atmo-fg" aria-hidden>
        <span className="room-atmo-plant" />
        <span className="room-atmo-tuft t1" />
        <span className="room-atmo-tuft t2" />
      </div>
    </>
  );
}

export function timeAgo(ts: number | null | undefined, now = Date.now(), locale: Locale = 'en'): string {
  if (!ts) return translate(locale, 'common.time.never');
  const sec = Math.max(0, Math.round((now - ts) / 1000));
  if (sec < 10) return translate(locale, 'common.time.justNow');
  if (sec < 60) return translate(locale, 'common.time.secondsAgo', { sec });
  const min = Math.round(sec / 60);
  if (min < 60) return translate(locale, 'common.time.minutesAgo', { min });
  const h = Math.round(min / 60);
  if (h < 24) return translate(locale, 'common.time.hoursAgo', { h });
  return translate(locale, 'common.time.daysAgo', { d: Math.round(h / 24) });
}

export function useNow(intervalMs = 30000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(t);
  }, [intervalMs]);
  return now;
}

export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
