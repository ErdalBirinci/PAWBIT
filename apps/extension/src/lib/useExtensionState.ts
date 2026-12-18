import { useEffect, useState } from 'react';
import { getSnapshot, isSnapshotKey, type ExtSnapshot } from './storage';

/** Subscribes to the extension's chrome.storage.local snapshot (token, prefs, cached pets...). */
export function useExtensionState(): ExtSnapshot | null {
  const [snap, setSnap] = useState<ExtSnapshot | null>(null);

  useEffect(() => {
    let alive = true;
    const load = () => {
      getSnapshot()
        .then((s) => {
          if (alive) setSnap(s);
        })
        .catch(() => undefined);
    };
    load();
    const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area !== 'local') return;
      if (Object.keys(changes).some(isSnapshotKey)) load();
    };
    chrome.storage.onChanged.addListener(listener);
    return () => {
      alive = false;
      chrome.storage.onChanged.removeListener(listener);
    };
  }, []);

  return snap;
}
