import { useEffect, useState } from 'react';
import { Chrome, Download, X } from 'lucide-react';
import { useApp } from '../lib/store';

const STORE_URL = String((import.meta as any).env?.VITE_CHROME_WEB_STORE_URL || '').trim();
const EXTENSION_ZIP = `${import.meta.env.BASE_URL}pawbit-extension.zip`;

function validStoreUrl(): string | null {
  return /^https:\/\//i.test(STORE_URL) ? STORE_URL : null;
}

/**
 * "Add to Chrome" entry point. Chrome only installs extensions directly from the Chrome Web Store,
 * so a configured store listing opens in one click; without one, a short guided install dialog opens.
 */
export function AddToChromeButton({ size = 'md', className = '' }: { size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const { t } = useApp();
  const [open, setOpen] = useState(false);
  const storeUrl = validStoreUrl();
  const sizeClass = size === 'lg' ? 'pw-btn-lg' : size === 'sm' ? 'pw-btn-sm' : '';

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (storeUrl) {
    return (
      <a href={storeUrl} target="_blank" rel="noopener noreferrer" className={`pw-btn ${sizeClass} ${className}`}>
        <Chrome size={16} /> {t('chrome.add')}
      </a>
    );
  }

  return (
    <>
      <button type="button" className={`pw-btn ${sizeClass} ${className}`} onClick={() => setOpen(true)}>
        <Chrome size={16} /> {t('chrome.add')}
      </button>
      {open && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" role="presentation" onClick={() => setOpen(false)}>
          <div className="absolute inset-0 bg-black/60" aria-hidden />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-to-chrome-title"
            className="pw-card relative p-5 sm:p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <h2 id="add-to-chrome-title" className="font-display font-semibold text-xl flex items-center gap-2">
                <Chrome size={20} className="text-[var(--lav)] shrink-0" /> {t('chrome.title')}
              </h2>
              <button type="button" className="pw-icon-btn !w-8 !h-8 shrink-0" onClick={() => setOpen(false)} aria-label={t('chrome.close')}>
                <X size={16} />
              </button>
            </div>
            <p className="pw-muted text-sm mt-3">{t('chrome.pitch')}</p>
            <p className="text-xs pw-muted mt-3">{t('chrome.storeNote')}</p>
            <ol className="mt-3 space-y-2 text-sm list-decimal pl-5">
              <li>{t('chrome.step1')}</li>
              <li>{t('chrome.step2')}</li>
              <li>{t('chrome.step3')}</li>
            </ol>
            <a href={EXTENSION_ZIP} download="pawbit-extension.zip" className="pw-btn w-full mt-4">
              <Download size={16} /> {t('chrome.download')}
            </a>
            <p className="text-[11px] pw-faint mt-3 leading-relaxed">{t('chrome.note')}</p>
          </div>
        </div>
      )}
    </>
  );
}
