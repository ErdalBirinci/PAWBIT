import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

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
  return (
    <div className="toast-host" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast-${t.kind}`} role={t.kind === 'error' ? 'alert' : 'status'}>
          <div className="grow">
            {t.title && <div className="bold">{t.title}</div>}
            <div>{t.message}</div>
          </div>
          <button className="btn btn-ghost btn-sm" style={{ padding: '0 4px' }} onClick={() => dismiss(t.id)} aria-label="Dismiss">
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
  return (
    <span className="row" style={{ gap: 5 }}>
      <span className="chip chip-gold" title="Coins">
        <span aria-hidden style={{ width: 7, height: 7, borderRadius: 999, background: '#FFD166', display: 'inline-block' }} />
        {coins}
      </span>
      <span className="chip" title="Gems" style={{ color: '#BFE9FF', borderColor: 'rgba(127,216,255,.35)', background: 'rgba(127,216,255,.12)' }}>
        <span aria-hidden style={{ width: 7, height: 7, borderRadius: 2, background: '#7FD8FF', display: 'inline-block', transform: 'rotate(45deg)' }} />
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

export function timeAgo(ts: number | null | undefined, now = Date.now()): string {
  if (!ts) return 'never';
  const sec = Math.max(0, Math.round((now - ts) / 1000));
  if (sec < 10) return 'just now';
  if (sec < 60) return `${sec}s ago`;
  const min = Math.round(sec / 60);
  if (min < 60) return `${min}m ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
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
