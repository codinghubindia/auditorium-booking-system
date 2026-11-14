import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.js';
import { Modal } from './Modal.js';
import { authApi } from '../../api/auth.api.js';

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdMsg, setPwdMsg] = useState<{ text: string; error: boolean } | null>(null);
  const [isUpdatingPwd, setIsUpdatingPwd] = useState(false);
  const [timeStr, setTimeStr] = useState('');
  const [dateStr, setDateStr] = useState('');
  const [scrolled, setScrolled] = useState(false);

  // PWA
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

  useEffect(() => {
    const mediaQuery = window.matchMedia('(display-mode: standalone)');
    const handleDisplayModeChange = (e: MediaQueryListEvent) => {
      if (e.matches) { setIsInstalled(true); localStorage.setItem('gat_pwa_installed', 'true'); }
    };
    mediaQuery.addEventListener('change', handleDisplayModeChange);

    const syncPrompt = () => {
      const prompt = (window as any).__gatPwaPrompt;
      if (prompt) setDeferredPrompt(prompt);
    };
    syncPrompt();

    const handleBeforeInstallPrompt = (e: any) => {
      e.preventDefault(); setDeferredPrompt(e); (window as any).__gatPwaPrompt = e;
    };
    const handleCustomPwaReady = () => syncPrompt();
    const handleAppInstalled = () => {
      setIsInstalled(true); localStorage.setItem('gat_pwa_installed', 'true');
      setDeferredPrompt(null); (window as any).__gatPwaPrompt = null;
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('gat-pwa-ready', handleCustomPwaReady);
    window.addEventListener('appinstalled', handleAppInstalled);

    try {
      sessionStorage.removeItem('gat_pwa_notification_dismissed');
      localStorage.removeItem('gat_pwa_notification_dismissed');
    } catch {}

    return () => {
      mediaQuery.removeEventListener('change', handleDisplayModeChange);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('gat-pwa-ready', handleCustomPwaReady);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleDirectInstall = async () => {
    const promptEvent = deferredPrompt || (window as any).__gatPwaPrompt;
    if (promptEvent) {
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice.outcome === 'accepted') {
          setIsInstalled(true); setDeferredPrompt(null);
          (window as any).__gatPwaPrompt = null;
          localStorage.setItem('gat_pwa_installed', 'true');
        }
      } catch (err) { console.error('PWA install error:', err); }
    }
  };

  const handleDismissNotification = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsDismissed(true);
    // Dismiss only for the current in-memory view; re-appears on page refresh
    try {
      sessionStorage.removeItem('gat_pwa_notification_dismissed');
      localStorage.removeItem('gat_pwa_notification_dismissed');
    } catch {}
  };

  // Live IST clock + date
  useEffect(() => {
    const update = () => {
      const now = new Date();
      setTimeStr(now.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true }));
      setDateStr(now.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short' }));
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, []);

  // Scroll shadow
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Nav Horizontal Smooth Scroll
  const navScrollRef = React.useRef<HTMLElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollButtons = React.useCallback(() => {
    const el = navScrollRef.current;
    if (!el) return;
    const isOverflowing = el.scrollWidth > el.clientWidth;
    setCanScrollLeft(isOverflowing && el.scrollLeft > 6);
    setCanScrollRight(isOverflowing && el.scrollLeft + el.clientWidth < el.scrollWidth - 6);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    document.body.style.overflow = mobileMenuOpen ? 'hidden' : 'unset';
    return () => { document.body.style.overflow = 'unset'; };
  }, [mobileMenuOpen]);

  const isSuperAdmin = user?.role === 'SUPER_ADMIN';

  const deptNavItems = [
    { label: 'Overview',      path: '/app/dashboard',    icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
    { label: 'Reserve Hall',  path: '/app/availability', icon: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z' },
    { label: 'My Bookings',   path: '/app/my-bookings',  icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2' },
  ];

  const adminNavItems = [
    { label: 'Dashboard',   path: '/admin/dashboard',   icon: 'M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zM16 13a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z' },
    { label: 'Venues',      path: '/admin/venues',      icon: 'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4' },
    { label: 'Departments', path: '/admin/departments', icon: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z' },
    { label: 'Users',       path: '/admin/users',       icon: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z' },
    { label: 'Schedule',    path: '/admin/bookings',    icon: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z' },
    { label: 'Reports',     path: '/admin/reports',     icon: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z' },
  ];

  const navItems = isSuperAdmin ? adminNavItems : deptNavItems;

  useEffect(() => {
    updateScrollButtons();
    window.addEventListener('resize', updateScrollButtons);
    return () => window.removeEventListener('resize', updateScrollButtons);
  }, [updateScrollButtons, navItems]);

  useEffect(() => {
    const el = navScrollRef.current;
    if (el) {
      const activeEl = el.querySelector<HTMLElement>('[data-active="true"]');
      if (activeEl) {
        activeEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
    }
    const timer = setTimeout(updateScrollButtons, 300);
    return () => clearTimeout(timer);
  }, [location.pathname, updateScrollButtons]);

  const handleNavWheel = (e: React.WheelEvent<HTMLElement>) => {
    const el = navScrollRef.current;
    if (!el) return;
    if (el.scrollWidth > el.clientWidth) {
      if (e.deltaY !== 0) {
        el.scrollLeft += e.deltaY;
        updateScrollButtons();
      } else if (e.deltaX !== 0) {
        el.scrollLeft += e.deltaX;
        updateScrollButtons();
      }
    }
  };

  const handleLogout = async () => { await logout(); navigate('/login'); };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setPwdMsg(null);
    if (newPassword !== confirmPassword) { setPwdMsg({ text: 'New passwords do not match.', error: true }); return; }
    if (newPassword.length < 8) { setPwdMsg({ text: 'Password must be at least 8 characters.', error: true }); return; }
    setIsUpdatingPwd(true);
    try {
      await authApi.changePassword({ currentPassword, newPassword });
      setPwdMsg({ text: 'Password successfully updated.', error: false });
      setTimeout(() => {
        setPasswordModalOpen(false); setCurrentPassword(''); setNewPassword(''); setConfirmPassword(''); setPwdMsg(null);
      }, 1500);
    } catch (err: any) {
      setPwdMsg({ text: err.message || 'Failed to update password', error: true });
    } finally { setIsUpdatingPwd(false); }
  };

  const hasPromptReady = Boolean(deferredPrompt || (typeof window !== 'undefined' && (window as any)?.__gatPwaPrompt));
  const showInstallNotification = !isInstalled && !isDismissed && hasPromptReady;

  if (!user) return null;

  return (
    <>
      <header
        className={`sticky top-0 z-50 bg-white/95 backdrop-blur-md font-sans transition-all duration-200 w-full ${
          scrolled ? 'shadow-md shadow-blue-950/6 border-b border-slate-200' : 'border-b border-slate-200/80'
        }`}
      >
        {/* ── Tri-colour top accent: navy | gold | navy ── */}
        <div className="flex h-[4px] w-full">
          <div className="flex-1 bg-[#003087]" />
          <div className="w-32 bg-[#D4A017]" />
          <div className="flex-1 bg-[#003087]" />
        </div>

        {/* ── Main Navbar (Increased Height & Institutional Stature) ── */}
        <div className="w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-[84px] sm:h-[88px] gap-2 lg:gap-3">

            {/* ── Left: Brand Identity ── */}
            <Link
              to={isSuperAdmin ? '/admin/dashboard' : '/app/dashboard'}
              className="flex items-center gap-2.5 sm:gap-3.5 group shrink-0"
            >
              <div className="relative">
                <div className="absolute -inset-1 rounded-2xl bg-gradient-to-br from-[#003087]/20 to-[#D4A017]/20 blur opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                <div className="relative p-2 rounded-2xl bg-white shadow-xs border border-slate-200 group-hover:shadow-md transition-all duration-200">
                  <img
                    src="/assets/main-logo.webp"
                    alt="GAT"
                    className="h-10 sm:h-12 w-auto object-contain"
                  />
                </div>
              </div>

              <div>
                <p className="text-[9px] sm:text-[10px] font-black uppercase tracking-[0.25em] text-[#D4A017] font-mono leading-none mb-1 hidden sm:block">
                  GAT · Venue Desk Platform
                </p>
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <div className="flex items-baseline tracking-tight">
                    <span className="font-black text-[#003087] text-xl sm:text-2xl leading-none tracking-tight">
                      Venue
                    </span>
                    <span
                      className="font-black text-xl sm:text-2xl leading-none ml-1 tracking-tight"
                      style={{
                        color: 'transparent',
                        WebkitTextStroke: '1.4px #003087',
                        letterSpacing: '-0.02em',
                      }}
                    >
                      Desk
                    </span>
                  </div>
                  <span className="text-[10px] font-mono font-black px-2 py-0.5 rounded-full bg-[#003087] text-white tracking-widest uppercase shadow-xs">
                    GAT
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 font-medium mt-1 tracking-wide hidden 2xl:block">
                  Global Academy of Technology &bull; Bengaluru
                </div>
              </div>
            </Link>

            {/* ── Middle: Middle-Aligned Navigation Tabs (Desktop screens: lg and above) ── */}
            <div className="hidden lg:flex flex-1 justify-center items-center min-w-0 px-1 xl:px-3">
              <div className="flex items-center gap-1.5 max-w-full relative">
                {canScrollLeft && (
                  <button
                    type="button"
                    onClick={() => {
                      navScrollRef.current?.scrollBy({ left: -140, behavior: 'smooth' });
                      setTimeout(updateScrollButtons, 250);
                    }}
                    className="p-2 rounded-xl bg-white border border-slate-200 shadow-xs hover:bg-slate-100 text-slate-600 transition-all active:scale-95 shrink-0 z-10"
                    title="Scroll left"
                    aria-label="Scroll navigation tabs left"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                    </svg>
                  </button>
                )}

                <nav
                  ref={navScrollRef}
                  onWheel={handleNavWheel}
                  onScroll={updateScrollButtons}
                  aria-label="Main Navigation"
                  className="flex items-center gap-1 bg-slate-50 border border-slate-200/90 rounded-2xl p-1.5 shadow-inner max-w-full overflow-x-auto no-scrollbar scroll-smooth overscroll-contain select-none"
                >
                  {navItems.map((item) => {
                    const isActive = location.pathname === item.path;
                    return (
                      <Link
                        key={item.path}
                        to={item.path}
                        data-active={isActive ? 'true' : 'false'}
                        className={`relative flex items-center gap-1.5 px-3 xl:px-3.5 py-2 rounded-xl text-xs xl:text-[13px] font-bold tracking-tight transition-all whitespace-nowrap shrink-0 ${
                          isActive
                            ? 'bg-[#003087] text-white shadow-md shadow-blue-900/20 border-b-2 border-[#D4A017]'
                            : 'text-slate-600 hover:text-[#003087] hover:bg-white hover:shadow-xs'
                        }`}
                      >
                        <svg
                          className={`w-4 h-4 shrink-0 transition-colors ${isActive ? 'text-[#D4A017]' : 'text-slate-400'}`}
                          fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" d={item.icon} />
                        </svg>
                        <span>{item.label}</span>
                        {isActive && (
                          <span className="w-1.5 h-1.5 rounded-full bg-[#D4A017] ml-0.5 shrink-0" />
                        )}
                      </Link>
                    );
                  })}
                </nav>

                {canScrollRight && (
                  <button
                    type="button"
                    onClick={() => {
                      navScrollRef.current?.scrollBy({ left: 140, behavior: 'smooth' });
                      setTimeout(updateScrollButtons, 250);
                    }}
                    className="p-2 rounded-xl bg-white border border-slate-200 shadow-xs hover:bg-slate-100 text-slate-600 transition-all active:scale-95 shrink-0 z-10"
                    title="Scroll right"
                    aria-label="Scroll navigation tabs right"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                    </svg>
                  </button>
                )}
              </div>
            </div>

            {/* ── Right: User Session Controls (Responsive) ── */}
            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">

              {/* User Identity Pill */}
              <div className="flex items-center gap-2.5 pl-2 pr-3 py-2 rounded-2xl bg-slate-50 border border-slate-200 shadow-xs">
                <div className="relative shrink-0">
                  <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#003087] flex items-center justify-center shadow-xs">
                    <span className="text-xs sm:text-sm font-black text-[#D4A017] font-mono uppercase">
                      {user.username.charAt(0)}
                    </span>
                  </div>
                  <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white shadow-xs" />
                </div>
                <div className="text-left hidden 2xl:block">
                  <div className="text-xs font-bold text-[#003087] leading-tight font-mono">
                    @{user.username}
                  </div>
                  <div className="text-[10px] text-[#D4A017] font-semibold leading-tight mt-0.5">
                    {user.department?.code || (isSuperAdmin ? 'ADMIN' : 'FACULTY')}
                  </div>
                </div>
              </div>

              {/* Password Action (Desktop only: lg and up) */}
              <button
                onClick={() => setPasswordModalOpen(true)}
                className="hidden lg:flex items-center gap-1.5 px-3 xl:px-3.5 py-2 rounded-xl text-xs xl:text-[13px] font-semibold text-slate-700 hover:text-[#003087] bg-white hover:bg-slate-50 border border-slate-200 hover:border-[#003087]/40 transition-all shadow-xs active:scale-95 shrink-0"
                title="Change Password"
              >
                <svg className="w-3.5 h-3.5 text-slate-400 shrink-0" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                </svg>
                <span className="hidden xl:inline">Password</span>
              </button>

              {/* Sign Out Action (Desktop only: lg and up) */}
              <button
                onClick={handleLogout}
                className="hidden lg:flex items-center gap-1.5 px-3 xl:px-3.5 py-2 rounded-xl text-xs xl:text-[13px] font-bold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 hover:border-rose-300 transition-all shadow-xs active:scale-95 shrink-0"
                title="Sign out"
              >
                <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
                <span className="hidden xl:inline">Sign Out</span>
              </button>

              {/* ── Mobile Hamburger Trigger (Shown on < lg screens) ── */}
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className={`lg:hidden flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-bold rounded-xl border transition-all active:scale-95 shrink-0 ${
                  mobileMenuOpen
                    ? 'bg-[#003087] text-white border-[#003087]'
                    : 'text-[#003087] border-slate-200 bg-white hover:bg-slate-50'
                }`}
                aria-label="Toggle navigation menu"
              >
                <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  {mobileMenuOpen
                    ? <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    : <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />}
                </svg>
                <span>{mobileMenuOpen ? 'Close' : 'Menu'}</span>
              </button>

            </div>
          </div>
        </div>

        {/* ── MOBILE DRAWER (For < lg screens: tablets & mobile) ── */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t-2 border-[#003087]/10 bg-white px-4 sm:px-6 py-5 space-y-4 shadow-2xl shadow-blue-950/10 anim-fade-up max-h-[calc(100vh-80px)] overflow-y-auto w-full">

            {/* Identity Card */}
            <div className="p-4 rounded-2xl bg-gradient-to-r from-blue-50 to-slate-50 border border-blue-200 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#003087] flex items-center justify-center shadow-md shrink-0">
                  <span className="text-base font-black text-[#D4A017] font-mono uppercase">
                    {user.username.charAt(0)}
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#003087] truncate">
                    {user.department ? user.department.name : 'Global Academy of Technology'}
                  </div>
                  <div className="text-xs text-slate-500 font-mono mt-0.5 truncate">
                    @{user.username} &bull;{' '}
                    <span className="text-[#D4A017] font-bold">{user.department?.code || (isSuperAdmin ? 'ADMIN' : 'GAT')}</span>
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-xs font-mono font-black text-[#003087] leading-tight">{timeStr}</div>
                <div className="text-[10px] text-slate-400 mt-0.5">{dateStr}</div>
              </div>
            </div>

            {/* Install banner (mobile) */}
            {!isInstalled && hasPromptReady && (
              <div
                onClick={handleDirectInstall}
                className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between cursor-pointer hover:bg-amber-100 transition-colors"
              >
                <div>
                  <div className="text-sm font-bold text-amber-800">Install System App</div>
                  <div className="text-xs text-amber-600 mt-0.5">Offline campus booking, instant access</div>
                </div>
                <span className="px-4 py-2 rounded-xl bg-[#003087] text-white font-bold text-xs uppercase tracking-wider shadow-sm active:scale-95 shrink-0">
                  Install
                </span>
              </div>
            )}

            {/* Navigation Links */}
            <div className="space-y-1">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1 block mb-2 font-mono">
                {isSuperAdmin ? 'Central Admin Navigation' : 'Faculty Portal Navigation'}
              </span>
              {navItems.map((item) => {
                const isActive = location.pathname === item.path;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                      isActive
                        ? 'bg-[#003087] text-white shadow-md shadow-blue-900/20 border-l-4 border-[#D4A017]'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-[#003087] border-l-4 border-transparent'
                    }`}
                  >
                    <svg
                      className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#D4A017]' : 'text-slate-400'}`}
                      fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d={item.icon} />
                    </svg>
                    <span className="flex-1">{item.label}</span>
                    {isActive && (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#D4A017] shrink-0" />
                    )}
                  </Link>
                );
              })}
            </div>

            {/* Footer Actions */}
            <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-3">
              <button
                onClick={() => { setMobileMenuOpen(false); setPasswordModalOpen(true); }}
                className="flex items-center gap-2 flex-1 justify-center py-2.5 px-4 rounded-xl text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:border-[#003087] hover:text-[#003087] transition-all"
              >
                <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                </svg>
                Password
              </button>
              <button
                onClick={handleLogout}
                className="flex items-center gap-2 flex-1 justify-center py-2.5 px-4 rounded-xl text-sm font-bold text-rose-600 bg-rose-50 border border-rose-200 hover:bg-rose-100 transition-all"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
                Sign Out
              </button>
            </div>
          </div>
        )}
      </header>

      {/* ── PASSWORD MODAL ── */}
      <Modal
        isOpen={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
        title="Update Account Password"
        maxWidth="md"
      >
        <form onSubmit={handlePasswordSubmit} className="space-y-5 font-sans">
          {pwdMsg && (
            <div className={`p-3.5 rounded-xl text-sm font-semibold border ${
              pwdMsg.error
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
            }`}>
              {pwdMsg.text}
            </div>
          )}

          {[
            { label: 'Current Password', value: currentPassword, setter: setCurrentPassword, placeholder: 'Enter current password' },
            { label: 'New Password', value: newPassword, setter: setNewPassword, placeholder: 'Enter new password (min. 8 chars)', extra: true },
            { label: 'Confirm New Password', value: confirmPassword, setter: setConfirmPassword, placeholder: 'Re-enter new password' },
          ].map((field) => (
            <div key={field.label}>
              <label className="block text-xs font-black text-slate-600 uppercase tracking-widest mb-2 font-mono">
                {field.label} <span className="text-rose-500">*</span>
              </label>
              <input
                type="password"
                required
                minLength={field.extra ? 8 : undefined}
                value={field.value}
                onChange={(e) => field.setter(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-slate-50 border-2 border-slate-200 text-slate-900 placeholder-slate-400 text-sm focus:outline-none focus:border-[#003087] focus:ring-2 focus:ring-[#003087]/10 font-mono transition-all"
                placeholder={field.placeholder}
              />
            </div>
          ))}

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setPasswordModalOpen(false)}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isUpdatingPwd}
              className="px-6 py-2.5 rounded-xl text-sm font-bold uppercase tracking-wider text-white bg-[#003087] hover:bg-[#002570] border-b-2 border-[#D4A017]/50 disabled:opacity-50 shadow-md active:scale-95 transition-all"
            >
              {isUpdatingPwd ? 'Updating...' : 'Save Password'}
            </button>
          </div>
        </form>
      </Modal>

      {/* ── Floating PWA Install Notification (Never pushes down or overflows the header) ── */}
      {showInstallNotification && (
        <aside
          role="region"
          aria-label="Install App"
          className="fixed bottom-5 right-5 z-50 max-w-sm w-[calc(100vw-2.5rem)] bg-white rounded-2xl p-4 shadow-2xl border border-slate-200 anim-slide-right flex items-start gap-3"
        >
          <div className="w-10 h-10 rounded-xl bg-[#003087] flex items-center justify-center shrink-0 shadow-sm mt-0.5">
            <span className="text-xs font-black text-[#D4A017] font-mono">GAT</span>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs font-bold text-[#003087]">GAT VenueDesk App</span>
              <button
                onClick={handleDismissNotification}
                className="text-slate-400 hover:text-slate-700 w-6 h-6 rounded-lg hover:bg-slate-100 flex items-center justify-center text-sm font-bold"
                title="Dismiss notification"
                aria-label="Dismiss"
              >
                &times;
              </button>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
              Install as a desktop or mobile application for instant offline-ready campus access.
            </p>
            <div className="mt-2.5 flex items-center gap-2">
              <button
                onClick={handleDirectInstall}
                className="px-3.5 py-1.5 rounded-lg bg-[#003087] hover:bg-[#002570] text-white text-xs font-bold uppercase tracking-wider shadow-sm transition-all border-b-2 border-[#D4A017]/40 active:scale-95"
              >
                Install App
              </button>
              <button
                onClick={handleDismissNotification}
                className="text-[11px] text-slate-400 hover:text-slate-600 font-medium px-2 py-1"
              >
                Not now
              </button>
            </div>
          </div>
        </aside>
      )}
    </>
  );
};
