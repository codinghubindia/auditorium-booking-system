import React, { useState, useEffect } from 'react';

export const PwaInstallBanner: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  
  // Standalone mode is true ONLY when running inside the installed PWA window
  const [isStandalone, setIsStandalone] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true
    );
  });

  // In-memory dismissal only: resets to false on refresh, and hidden when installed/standalone
  const [isDismissed, setIsDismissed] = useState<boolean>(false);
  const [isIos, setIsIos] = useState<boolean>(false);
  const [showInstructionsModal, setShowInstructionsModal] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Detect iOS
    const ua = navigator.userAgent || '';
    const ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    setIsIos(ios);

    // Watch display-mode changes (when user opens or enters standalone mode)
    const mediaQuery = window.matchMedia('(display-mode: standalone)');
    const handleDisplayChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        setIsStandalone(true);
      }
    };
    mediaQuery.addEventListener('change', handleDisplayChange);

    // Sync already captured prompt from window
    const syncPrompt = () => {
      const prompt = (window as any).__gatPwaPrompt;
      if (prompt) setDeferredPrompt(prompt);
    };
    syncPrompt();

    // Listen for beforeinstallprompt
    const handleBeforeInstall = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
      (window as any).__gatPwaPrompt = e;
    };

    const handleCustomPwaReady = () => syncPrompt();

    const handleAppInstalled = () => {
      setIsStandalone(true);
      setDeferredPrompt(null);
      (window as any).__gatPwaPrompt = null;
      setShowInstructionsModal(false);
    };

    const handleTriggerFromOther = () => {
      handleInstallClick();
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('gat-pwa-ready', handleCustomPwaReady);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('gat-trigger-install', handleTriggerFromOther);

    // Clean up any stale persistent storage flags that previously blocked visibility
    try {
      localStorage.removeItem('gat_pwa_installed');
      localStorage.removeItem('gat_pwa_notification_dismissed');
      sessionStorage.removeItem('gat_pwa_notification_dismissed');
    } catch {}

    return () => {
      mediaQuery.removeEventListener('change', handleDisplayChange);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('gat-pwa-ready', handleCustomPwaReady);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('gat-trigger-install', handleTriggerFromOther);
    };
  }, []);

  const handleInstallClick = async () => {
    let promptEvent = deferredPrompt || (window as any).__gatPwaPrompt;

    // If promptEvent is not ready yet (e.g. user clicked quickly right after page load),
    // wait briefly for beforeinstallprompt event before falling back to manual instructions
    if (!promptEvent && !isIos) {
      promptEvent = await new Promise((resolve) => {
        let resolved = false;
        const handler = () => {
          if (!resolved) {
            resolved = true;
            window.removeEventListener('gat-pwa-ready', handler);
            resolve((window as any).__gatPwaPrompt || null);
          }
        };
        window.addEventListener('gat-pwa-ready', handler);
        setTimeout(() => {
          if (!resolved) {
            resolved = true;
            window.removeEventListener('gat-pwa-ready', handler);
            resolve((window as any).__gatPwaPrompt || null);
          }
        }, 800);
      });
    }

    if (promptEvent) {
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice && choice.outcome === 'accepted') {
          setIsStandalone(true);
          setDeferredPrompt(null);
          (window as any).__gatPwaPrompt = null;
        }
      } catch (err) {
        console.error('PWA install prompt error:', err);
        setShowInstructionsModal(true);
      }
    } else {
      // iOS Safari or browser without beforeinstallprompt support
      setShowInstructionsModal(true);
    }
  };

  const handleDismiss = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setIsDismissed(true);
    // Dismiss only in-memory; will show again when page is refreshed
  };

  // Visibility criteria:
  // 1. NEVER show if running in standalone installed app
  // 2. NEVER show if dismissed in current page session
  // 3. Otherwise, ALWAYS show in browser tabs so user can install
  const shouldShow = !isStandalone && !isDismissed;

  if (!shouldShow) return null;

  return (
    <>
      {/* ── Floating Install Notification ── */}
      <aside
        role="region"
        aria-label="Install GAT VenueDesk Application"
        className="fixed z-[100] bottom-3 inset-x-3 sm:inset-x-auto sm:right-5 sm:bottom-5 sm:max-w-sm w-auto bg-white/95 backdrop-blur-md rounded-2xl p-4 shadow-2xl border border-slate-200/90 anim-slide-right flex items-start gap-3.5 select-none"
        style={{
          marginBottom: 'env(safe-area-inset-bottom, 0px)',
        }}
      >
        {/* Crest monogram badge */}
        <div className="w-11 h-11 rounded-xl bg-white flex items-center justify-center shrink-0 shadow-md border border-slate-200 p-1 mt-0.5">
          <img
            src="/pwa-gat-192.png"
            alt="GAT"
            className="w-full h-full object-contain"
          />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-xs sm:text-sm font-black text-[#003087] tracking-tight truncate">
              Install GAT VenueDesk
            </span>
            <button
              type="button"
              onClick={handleDismiss}
              className="text-slate-400 hover:text-slate-700 w-6 h-6 rounded-lg hover:bg-slate-100 flex items-center justify-center text-base font-bold transition-colors shrink-0"
              title="Dismiss notification (reappears on refresh)"
              aria-label="Dismiss"
            >
              &times;
            </button>
          </div>

          <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 leading-snug">
            {isIos
              ? 'Add to your Home Screen for instant 1-tap campus venue booking.'
              : 'Install on your device for fast offline-ready venue reservations.'}
          </p>

          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={handleInstallClick}
              className="px-4 py-1.5 rounded-xl bg-[#003087] hover:bg-[#002570] text-white text-xs font-bold uppercase tracking-wider shadow-sm transition-all border-b-2 border-[#D4A017]/40 active:scale-95 flex items-center gap-1.5"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              <span>Install App</span>
            </button>
            <button
              type="button"
              onClick={handleDismiss}
              className="text-xs text-slate-500 hover:text-slate-700 font-medium px-2 py-1 transition-colors"
            >
              Not now
            </button>
          </div>
        </div>
      </aside>

      {/* ── Mobile / iOS / Desktop Step-by-Step Instructions Modal (Fallback) ── */}
      {showInstructionsModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs anim-fade-in"
          onClick={() => setShowInstructionsModal(false)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl border border-slate-200 anim-scale-in text-center relative overflow-hidden"
            onClick={(e) => e.stopPropagation()}
            style={{
              marginBottom: 'env(safe-area-inset-bottom, 0px)',
            }}
          >
            {/* Top gold bar */}
            <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-[#003087] via-[#D4A017] to-[#003087]" />

            <div className="w-14 h-14 rounded-2xl bg-white border border-slate-200 p-1.5 flex items-center justify-center mx-auto mb-4 shadow-md">
              <img src="/pwa-gat-192.png" alt="GAT Crest" className="w-full h-full object-contain" />
            </div>

            <h3 className="text-base sm:text-lg font-black text-[#003087] tracking-tight">
              {isIos ? 'Install on iPhone / iPad' : 'Install on Your Device'}
            </h3>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              Follow these simple steps in your browser:
            </p>

            {isIos ? (
              <div className="space-y-3 text-left text-xs bg-slate-50 p-4 rounded-2xl border border-slate-200 font-medium">
                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#003087] text-white flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">1</span>
                  <span>Tap the <strong>Share</strong> button <svg className="w-4 h-4 inline-block text-blue-600 align-text-bottom mx-0.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg> in Safari.</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#003087] text-white flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">2</span>
                  <span>Scroll down and select <strong>Add to Home Screen</strong> <svg className="w-4 h-4 inline-block text-slate-700 align-text-bottom mx-0.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" /></svg>.</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#003087] text-white flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">3</span>
                  <span>Tap <strong>Add</strong> in the top-right corner.</span>
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-left text-xs bg-slate-50 p-4 rounded-2xl border border-slate-200 font-medium">
                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#003087] text-white flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">1</span>
                  <span>Tap the browser menu (<strong>⋮</strong> or app install icon in address bar).</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#003087] text-white flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">2</span>
                  <span>Select <strong>Install app</strong> or <strong>Add to Home screen</strong>.</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#003087] text-white flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">3</span>
                  <span>Confirm to install GAT VenueDesk as a standalone app.</span>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowInstructionsModal(false)}
              className="mt-5 w-full py-2.5 rounded-xl bg-[#003087] hover:bg-[#002570] text-white text-xs font-bold uppercase tracking-wider transition-all shadow-sm active:scale-95"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
