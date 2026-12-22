import React, { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';

/**
 * Sales Order Management (and the temporary Financial Accounting pages) run as the original SOM application
 * (frontend/public/som) inside this frame, so every SOM feature stays exactly as built. The shell passes the
 * page and the SOM role; SOM reports back which page it shows, so the sidebar follows links inside SOM.
 */
export default function SomFrame({ view, role, refreshKey, onViewChange }) {
  const frame = useRef(null);
  const loaded = useRef(false);
  const fromFrame = useRef(null);
  const last = useRef({ view, role, refreshKey });
  const [src] = useState(() => `/som/index.html?embed=1&role=${encodeURIComponent(role)}&view=${encodeURIComponent(view)}`);
  const [busy, setBusy] = useState(true);

  // open another SOM page (and reload its data) when the sidebar selection changes
  useEffect(() => {
    const prev = last.current;
    last.current = { view, role, refreshKey };
    if (!loaded.current) return;
    const openedInsideSom = fromFrame.current === view && prev.role === role && prev.refreshKey === refreshKey;
    fromFrame.current = null;
    if (openedInsideSom) return;
    frame.current?.contentWindow?.postMessage({ type: 'som-go', view, role }, window.location.origin);
  }, [view, role, refreshKey]);

  useEffect(() => {
    const onMessage = (e) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow) return;
      if (e.data?.type !== 'som-view') return;
      loaded.current = true;
      setBusy(false);
      fromFrame.current = e.data.view;
      onViewChange?.(e.data.view);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [onViewChange]);

  return (
    <div className="relative h-[calc(100dvh-9rem)] min-h-[420px] overflow-hidden sm:h-[calc(100dvh-8rem)] lg:h-[calc(100dvh-7.5rem)] shadow-xs">
      {busy && (
        <div className="absolute inset-0 z-10 flex items-center justify-center gap-2 bg-white text-sm font-medium text-[#475569]">
          <RefreshCw className="h-4 w-4 animate-spin" />
          {role === 'fin' ? 'Loading financial records…' : role === 'ppic' ? 'Loading production planning…' : 'Loading sales records…'}
        </div>
      )}
      <iframe ref={frame} src={src} title={role === 'fin' ? 'Financial Accounting' : role === 'ppic' ? 'Production Planning' : 'Sales Order Management'} className="h-full w-full border-0" />
    </div>
  );
}

