import React, { useState, useEffect } from 'react';

export const PwaInstallBanner: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true ||
      localStorage.getItem('gat_pwa_installed') === 'true'
    );
  });
  // In-memory dismissal only: resets to false on refresh, and hidden when installed
  const [isDismissed, setIsDismissed] = useState<boolean>(false);
  const [isIos, setIsIos] = useState<boolean>(false);
  const [isMobile, setIsMobile] = useState<boolean>(false);
  const [showInstructionsModal, setShowInstructionsModal] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Detect mobile device
    const ua = navigator.userAgent || '';
    const ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const mobile = /android|iphone|ipad|ipod|mobile/i.test(ua) || window.innerWidth < 768;
    setIsIos(ios);
    setIsMobile(mobile);

    // Watch display-mode changes (when user completes installation)
    const mediaQuery = window.matchMedia('(display-mode: standalone)');
    const handleDisplayChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        setIsInstalled(true);
        localStorage.setItem('gat_pwa_installed', 'true');
      }
    };
    mediaQuery.addEventListener('change', handleDisplayChange);

    // Sync already captured prompt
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
      setIsInstalled(true);
      setDeferredPrompt(null);
      (window as any).__gatPwaPrompt = null;
      localStorage.setItem('gat_pwa_installed', 'true');
      setShowInstructionsModal(false);
    };

    const handleTriggerFromOther = () => {
      handleInstallClick();
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('gat-pwa-ready', handleCustomPwaReady);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('gat-trigger-install', handleTriggerFromOther);

    // Clear any stale persistent storage dismissal from past sessions
    try {
      sessionStorage.removeItem('gat_pwa_notification_dismissed');
      localStorage.removeItem('gat_pwa_notification_dismissed');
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
    const promptEvent = deferredPrompt || (window as any).__gatPwaPrompt;

    if (promptEvent) {
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice.outcome === 'accepted') {
          setIsInstalled(true);
          setDeferredPrompt(null);
          (window as any).__gatPwaPrompt = null;
          localStorage.setItem('gat_pwa_installed', 'true');
        }
      } catch (err) {
        console.error('PWA install prompt error:', err);
        setShowInstructionsModal(true);
      }
    } else {
      // iOS or browser without beforeinstallprompt support
      setShowInstructionsModal(true);
    }
  };

  const handleDismiss = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setIsDismissed(true);
    // Dismiss only in-memory; will show again when page is refreshed
  };

  // Visibility criteria:
  // 1. NEVER show if installed
  // 2. NEVER show if dismissed in current page session
  // 3. On phones/mobile: ALWAYS show if not installed
  // 4. On desktop: show if beforeinstallprompt is ready
  const hasPromptReady = Boolean(deferredPrompt || (typeof window !== 'undefined' && (window as any)?.__gatPwaPrompt));
  const shouldShow = !isInstalled && !isDismissed && (isMobile || hasPromptReady);

  if (!shouldShow) return null;

  return (
    <>
      {/* ── Floating Install Notification ── */}
      <aside
        role="region"
        aria-label="Install GAT VenueDesk Application"
        className="fixed z-50 bottom-3 inset-x-3 sm:inset-x-auto sm:right-5 sm:bottom-5 sm:max-w-sm w-auto bg-white/95 backdrop-blur-md rounded-2xl p-4 shadow-2xl border border-slate-200/90 anim-slide-right flex items-start gap-3.5 select-none"
        style={{
          marginBottom: 'env(safe-area-inset-bottom, 0px)',
        }}
      >
        {/* Crest monogram badge */}
        <div className="w-11 h-11 rounded-xl bg-[#003087] flex items-center justify-center shrink-0 shadow-md border border-blue-900/40 mt-0.5">
          <span className="text-xs font-black text-[#D4A017] font-mono tracking-wider">GAT</span>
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
              : 'Install as a mobile app for fast offline-ready venue reservations.'}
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

      {/* ── Mobile / iOS Step-by-Step Instructions Modal (Fallback) ── */}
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

            <div className="w-12 h-12 rounded-2xl bg-[#003087] text-[#D4A017] flex items-center justify-center mx-auto mb-4 font-mono font-black text-sm shadow-md">
              GAT
            </div>

            <h3 className="text-base sm:text-lg font-black text-[#003087] tracking-tight">
              {isIos ? 'Install on iPhone / iPad' : 'Install on Your Device'}
            </h3>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              Follow these simple steps in your mobile browser:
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
                  <span>Tap the browser menu (<strong>⋮</strong>) in the top-right corner.</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#003087] text-white flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">2</span>
                  <span>Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#003087] text-white flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">3</span>
                  <span>Confirm to install GAT VenueDesk on your home screen.</span>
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

