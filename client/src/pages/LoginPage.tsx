import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.js';
import type { OtpChallengeResponse } from '../api/auth.api.js';
import { ParticleGlobe } from '../components/common/ParticleGlobe/index.js';
import { Footer } from '../components/common/Footer.js';

/* ─── Animated Canvas Orb & Node Constellation Mesh ─── */
const AnimatedOrb: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf: number;
    let t = 0;

    const resize = () => {
      canvas.width = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    // Nodes for connected-mesh
    const NODE_COUNT = 38;
    type Node = { x: number; y: number; vx: number; vy: number };
    const nodes: Node[] = Array.from({ length: NODE_COUNT }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 0.4,
      vy: (Math.random() - 0.5) * 0.4,
    }));

    const draw = () => {
      const W = canvas.width;
      const H = canvas.height;
      ctx.clearRect(0, 0, W, H);
      t += 0.008;

      // ── soft gradient background wash ──
      const bg = ctx.createRadialGradient(W * 0.5, H * 0.5, 0, W * 0.5, H * 0.5, W * 0.75);
      bg.addColorStop(0, 'rgba(0,48,135,0.07)');
      bg.addColorStop(0.5, 'rgba(0,48,135,0.03)');
      bg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // ── floating primary orb ──
      const ox = W * 0.5 + Math.sin(t * 0.7) * W * 0.12;
      const oy = H * 0.5 + Math.cos(t * 0.5) * H * 0.10;
      const orbGrad = ctx.createRadialGradient(ox, oy, 0, ox, oy, W * 0.38);
      orbGrad.addColorStop(0, 'rgba(0,48,135,0.13)');
      orbGrad.addColorStop(0.4, 'rgba(0,48,135,0.06)');
      orbGrad.addColorStop(1, 'rgba(0,48,135,0)');
      ctx.beginPath();
      ctx.arc(ox, oy, W * 0.38, 0, Math.PI * 2);
      ctx.fillStyle = orbGrad;
      ctx.fill();

      // ── secondary gold orb ──
      const gx = W * 0.75 + Math.cos(t * 0.6) * W * 0.08;
      const gy = H * 0.25 + Math.sin(t * 0.9) * H * 0.06;
      const goldGrad = ctx.createRadialGradient(gx, gy, 0, gx, gy, W * 0.22);
      goldGrad.addColorStop(0, 'rgba(212,160,23,0.14)');
      goldGrad.addColorStop(0.5, 'rgba(212,160,23,0.05)');
      goldGrad.addColorStop(1, 'rgba(212,160,23,0)');
      ctx.beginPath();
      ctx.arc(gx, gy, W * 0.22, 0, Math.PI * 2);
      ctx.fillStyle = goldGrad;
      ctx.fill();

      // ── update + draw nodes ──
      nodes.forEach((n) => {
        n.x += n.vx;
        n.y += n.vy;
        if (n.x < 0 || n.x > W) n.vx *= -1;
        if (n.y < 0 || n.y > H) n.vy *= -1;
      });

      // ── connect nearby nodes ──
      const LINK_DIST = W * 0.22;
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const dx = nodes[i].x - nodes[j].x;
          const dy = nodes[i].y - nodes[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < LINK_DIST) {
            const alpha = (1 - dist / LINK_DIST) * 0.18;
            ctx.beginPath();
            ctx.moveTo(nodes[i].x, nodes[i].y);
            ctx.lineTo(nodes[j].x, nodes[j].y);
            ctx.strokeStyle = `rgba(0,48,135,${alpha})`;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }
      }

      // ── draw node dots ──
      nodes.forEach((n) => {
        ctx.beginPath();
        ctx.arc(n.x, n.y, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0,48,135,0.22)';
        ctx.fill();
      });

      // ── rotating ring ──
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(t * 0.3);
      ctx.beginPath();
      ctx.arc(0, 0, W * 0.28, 0, Math.PI * 2);
      ctx.setLineDash([6, 18]);
      ctx.strokeStyle = 'rgba(0,48,135,0.08)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(-t * 0.18);
      ctx.beginPath();
      ctx.arc(0, 0, W * 0.38, 0, Math.PI * 2);
      ctx.setLineDash([3, 24]);
      ctx.strokeStyle = 'rgba(212,160,23,0.09)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      raf = requestAnimationFrame(draw);
    };

    draw();
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none"
      style={{ display: 'block' }}
    />
  );
};

/* ─── Main Login Page ─── */
export const LoginPage: React.FC = () => {
  const { login, verifyOtp, resendOtp, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [username, setUsername]       = useState('');
  const [password, setPassword]       = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading]     = useState(false);
  const [error, setError]             = useState<string | null>(null);
  const [infoMsg, setInfoMsg]         = useState<string | null>(null);
  const [istTime, setIstTime]         = useState('');
  const [mounted, setMounted]         = useState(false);

  // Two-Factor Email OTP state
  const [otpChallenge, setOtpChallenge]       = useState<OtpChallengeResponse | null>(null);
  const [otpCode, setOtpCode]                 = useState('');
  const [otpSecondsLeft, setOtpSecondsLeft]   = useState(0);
  const [resendCooldown, setResendCooldown]   = useState(0);
  const [isResending, setIsResending]         = useState(false);

  useEffect(() => {
    // stagger mount trigger
    const t = setTimeout(() => setMounted(true), 50);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setIstTime(
        now.toLocaleTimeString('en-IN', {
          timeZone: 'Asia/Kolkata',
          hour: '2-digit', minute: '2-digit', second: '2-digit',
          hour12: false,
        })
      );
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!otpChallenge) return;
    const timer = setInterval(() => {
      setOtpSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [otpChallenge]);

  useEffect(() => {
    if (user) {
      navigate(user.role === 'SUPER_ADMIN' ? '/admin/dashboard' : '/app/dashboard', { replace: true });
    }
  }, [user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setIsLoading(true);
    try {
      const result = await login({ username: username.toLowerCase().trim(), password });
      if (result.requires2FA) {
        setOtpChallenge(result.challenge);
        setOtpCode('');
        setOtpSecondsLeft(result.challenge.expiresInSeconds);
        setResendCooldown(result.challenge.resendCooldownSeconds);
        setInfoMsg(`Verification code sent to ${result.challenge.maskedEmail}`);
      } else {
        const from = (location.state as any)?.from?.pathname;
        navigate(from ?? (result.user.role === 'SUPER_ADMIN' ? '/admin/dashboard' : '/app/dashboard'), { replace: true });
      }
    } catch (err: any) {
      setError(err.message || 'Authentication failed. Please check your credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpChallenge) return;

    const cleanOtp = otpCode.replace(/\D/g, '').slice(0, 6);
    if (cleanOtp.length !== 6) {
      setError('Please enter the complete 6-digit verification code.');
      return;
    }

    setError(null);
    setInfoMsg(null);
    setIsLoading(true);
    try {
      const lu = await verifyOtp(otpChallenge.challengeToken, cleanOtp);
      const from = (location.state as any)?.from?.pathname;
      navigate(from ?? (lu.role === 'SUPER_ADMIN' ? '/admin/dashboard' : '/app/dashboard'), { replace: true });
    } catch (err: any) {
      setError(err.message || 'Verification failed. Please check your OTP code.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (!otpChallenge || resendCooldown > 0 || isResending) return;
    setError(null);
    setInfoMsg(null);
    setIsResending(true);
    try {
      const refreshed = await resendOtp(otpChallenge.challengeToken);
      setOtpChallenge(refreshed);
      setOtpCode('');
      setOtpSecondsLeft(refreshed.expiresInSeconds);
      setResendCooldown(refreshed.resendCooldownSeconds);
      setInfoMsg(`A fresh 6-digit code was sent to ${refreshed.maskedEmail}`);
    } catch (err: any) {
      setError(err.message || 'Unable to resend verification code.');
    } finally {
      setIsResending(false);
    }
  };

  const handleCancelOtp = () => {
    setOtpChallenge(null);
    setOtpCode('');
    setError(null);
    setInfoMsg(null);
    setOtpSecondsLeft(0);
    setResendCooldown(0);
  };

  const formatCountdown = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };


  return (
    <div className="min-h-screen bg-white font-sans text-slate-900 selection:bg-[#003087] selection:text-white flex flex-col overflow-x-hidden">

      {/* ══════════════════════════════════════════════
          HEADER
      ══════════════════════════════════════════════ */}
      <header
        className={`relative z-20 w-full bg-white border-b border-slate-200/80 shadow-[0_1px_12px_rgba(0,0,0,0.04)] transition-all duration-700 ${mounted ? 'anim-fade-in' : 'opacity-0'}`}
      >
        {/* Thin gold top bar */}
        <div className="h-[3px] bg-gradient-to-r from-[#003087] via-[#D4A017] to-[#003087]" />

        <div className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 py-4 sm:py-5 flex flex-col sm:flex-row items-center justify-between gap-4">
          {/* Logo + Institution */}
          <div className="flex items-center gap-4">
            <div className="relative shrink-0 group">
              <div className="absolute -inset-1 rounded-2xl bg-gradient-to-br from-[#003087]/10 to-[#D4A017]/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300 blur-sm" />
              <div className="relative p-2.5 rounded-2xl bg-white shadow-md border border-slate-100">
                <img src="/assets/main-logo.webp" alt="GAT" className="h-12 sm:h-16 lg:h-18 w-auto object-contain" />
              </div>
            </div>

            <div>
              <p className="text-[9px] sm:text-[10px] font-black uppercase tracking-[0.3em] text-[#D4A017] font-mono">
                National Education Foundation
              </p>
              <h1 className="text-lg sm:text-xl lg:text-2xl xl:text-3xl font-black text-[#003087] tracking-tight leading-tight">
                GLOBAL ACADEMY OF TECHNOLOGY
              </h1>
              <div className="flex flex-wrap items-center gap-1.5 mt-1">
                <span className="text-[10px] sm:text-xs text-slate-500 font-medium">Autonomous Institution</span>
                <span className="text-slate-300 text-xs">·</span>
                <span className="text-[10px] sm:text-xs text-slate-500 font-medium">VTU Belagavi</span>
                <span className="text-slate-300 text-xs">·</span>
                <span className="text-[10px] sm:text-xs font-bold text-[#003087] bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-full">NAAC 'A' Grade</span>
                <span className="text-[10px] sm:text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full hidden sm:inline-flex">NBA Accredited</span>
              </div>
            </div>
          </div>

          {/* Live time */}
          <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono text-sm shrink-0">
            <span className="w-2 h-2 rounded-full bg-emerald-500 pulse-ring" />
            <span className="text-[#003087] font-black tracking-wider">{istTime || '00:00:00'}</span>
            <span className="text-slate-400 text-xs font-normal hidden sm:inline">IST · Bengaluru</span>
          </div>
        </div>
      </header>

      {/* ══════════════════════════════════════════════
          MAIN — split layout
      ══════════════════════════════════════════════ */}
      <main className="flex-1 flex flex-col-reverse lg:flex-row min-h-0">

        {/* ── LEFT PANEL: Dual-Layer Particles (Constellation + Particle Globe Earth) + Product Identity ── */}
        <div className="relative hidden lg:flex lg:w-[52%] bg-gradient-to-br from-slate-50 to-blue-50/30 flex-col justify-between p-12 xl:p-16 overflow-hidden border-r border-slate-200/60">
          {/* 1. Ambient Connected Node Mesh & Floating Orbs (Previous Canvas Layer) */}
          <AnimatedOrb />

          {/* 2. ParticleGlobe Earth Visualization (Light ambient 3D Globe Layer) */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none overflow-hidden opacity-75">
            <ParticleGlobe
              width="100%"
              height="500px"
              globeScale={0.74}
              globeOffsetX={0}
              globeOffsetY={0}
              particleDensity={2}
              particleSize={2.4}
              rotationSpeed={0.95}
              rotationDirection="counterclockwise"
              animate={true}
              oceanColor="#003087"
              oceanSecondaryColor="#0055ff"
              landColor="#D4A017"
              landSecondaryColor="#d6ad32"
              oceanOpacity={0.22}
              landOpacity={0.40}
              showOrbits={true}
              orbitOpacity={0.32}
              orbitScale={1.45}
              orbitRoll={[-44, 44]}
              orbitCircling={true}
              orbitAnimation={true}
              atmosphereEnabled={true}
              atmosphereOpacity={0.12}
              background="transparent"
            />
          </div>

          {/* Dot grid overlay */}
          <div className="absolute inset-0 dot-grid opacity-30 pointer-events-none" />

          {/* Content above canvas */}
          <div className="relative z-10 flex flex-col h-full justify-between">

            {/* Top badge */}
            <div className={`${mounted ? 'anim-fade-up' : 'opacity-0'}`}>
              <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/90 backdrop-blur-sm border border-slate-200 shadow-sm text-xs font-black uppercase tracking-widest text-[#003087] font-mono">
                <span className="w-2 h-2 rounded-full bg-[#003087]" />
                GAT · Est. 2001
              </span>
            </div>

            {/* Hero text */}
            <div className="space-y-5 my-auto">
              <div className={`space-y-2 ${mounted ? 'anim-fade-up-d1' : 'opacity-0'}`}>
                <p className="text-xs font-black uppercase tracking-[0.3em] text-[#D4A017] font-mono">
                  GAT · Venue Desk Platform
                </p>
                <h2 className="text-6xl xl:text-7xl font-black text-[#003087] tracking-tight leading-none">
                  Venue
                </h2>
                <h2 className="text-6xl xl:text-7xl font-black tracking-tight leading-none" style={{
                  color: 'transparent',
                  WebkitTextStroke: '2.5px #003087',
                  letterSpacing: '-0.02em',
                }}>
                  Desk
                </h2>
              </div>

              <p className={`text-base xl:text-lg text-slate-600 leading-relaxed max-w-sm font-medium ${mounted ? 'anim-fade-up-d2' : 'opacity-0'}`}>
                Centralized Venue Booking Platform for the 10-Acre GAT Campus, Rajarajeshwari Nagar, Bengaluru.
              </p>

              {/* Stat strip */}
              <div className={`flex items-center gap-6 pt-2 ${mounted ? 'anim-fade-up-d3' : 'opacity-0'}`}>
                {[
                  { n: '5+',   l: 'Venues'    },
                  { n: '12+',  l: 'Depts'     },
                  { n: '10 Ac',l: 'Campus'    },
                  { n: '2001', l: 'Founded'   },
                ].map((s) => (
                  <div key={s.l} className="text-center">
                    <div className="text-xl xl:text-2xl font-black text-[#003087] font-mono">{s.n}</div>
                    <div className="text-[10px] uppercase tracking-widest text-slate-500 font-mono">{s.l}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Three pillar cards — removed */}
          </div>
        </div>

        {/* ── RIGHT PANEL: Sign-in Form ── */}
        <div className="flex-1 lg:w-[48%] flex flex-col items-center justify-center px-4 sm:px-8 py-10 sm:py-14 bg-white order-first lg:order-last">

          {/* Mobile-only: quick info BELOW form — shown after card on small screens */}
          <div
            className={`lg:hidden w-full max-w-sm mb-6 text-center space-y-1 ${mounted ? 'anim-fade-up' : 'opacity-0'}`}
          >
            <p className="text-xs font-black uppercase tracking-widest text-[#D4A017] font-mono">GAT · Venue Desk</p>
            <h2 className="text-3xl sm:text-4xl font-black text-[#003087] tracking-tight">Campus Venue Portal</h2>
            <p className="text-sm text-slate-500">Centralized venue booking platform for all campus venues.</p>
          </div>

          {/* Sign-in card */}
          <div
            className={`w-full max-w-sm sm:max-w-md space-y-7 ${mounted ? 'anim-scale-in' : 'opacity-0'}`}
            style={{ animationDelay: '0.15s' }}
          >
            {/* Card heading */}
            <div className={`${mounted ? 'anim-fade-up-d1' : 'opacity-0'}`}>
              <p className="text-xs font-black uppercase tracking-widest text-slate-400 font-mono mb-1">
                {otpChallenge ? 'Two-Factor Verification' : 'Secure Sign-in'}
              </p>
              <h3 className="text-2xl sm:text-3xl font-extrabold text-[#003087] tracking-tight">
                {otpChallenge ? 'Verify your identity' : 'Welcome back'}
              </h3>
              <p className="text-sm text-slate-500 mt-1">
                {otpChallenge
                  ? `Enter the 6-digit verification code sent to ${otpChallenge.maskedEmail}.`
                  : 'Enter your authorized institutional credentials to continue.'}
              </p>
            </div>

            {!otpChallenge ? (
              /* Step 1: Credentials Form */
              <form
                onSubmit={handleSubmit}
                className={`space-y-5 ${mounted ? 'anim-fade-up-d3' : 'opacity-0'}`}
              >
                {error && (
                  <div
                    role="alert"
                    className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 anim-fade-in"
                  >
                    <div className="mt-0.5 w-4 h-4 rounded-full bg-rose-100 border border-rose-300 flex items-center justify-center shrink-0">
                      <span className="block w-1.5 h-1.5 rounded-full bg-rose-500" />
                    </div>
                    <span className="text-xs sm:text-sm text-rose-800 font-semibold leading-relaxed">{error}</span>
                  </div>
                )}

                {/* Username */}
                <div>
                  <label htmlFor="username" className="block text-xs font-black uppercase tracking-widest text-slate-700 font-mono mb-2">
                    Username
                  </label>
                  <input
                    id="username"
                    type="text"
                    required
                    autoFocus
                    autoComplete="username"
                    value={username}
                    onChange={(e) => { setUsername(e.target.value); setError(null); }}
                    className="w-full px-4 py-3.5 rounded-xl border-2 border-slate-200 bg-slate-50 text-slate-900 placeholder-slate-400 text-base font-mono focus:outline-none focus:border-[#003087] focus:bg-white focus:ring-4 focus:ring-[#003087]/8 transition-all duration-200"
                    placeholder="e.g. ise_dept"
                  />
                </div>

                {/* Password */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label htmlFor="password" className="block text-xs font-black uppercase tracking-widest text-slate-700 font-mono">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="text-xs font-bold text-[#003087] hover:text-blue-900 transition-colors font-mono uppercase tracking-wider"
                    >
                      {showPassword ? 'Hide' : 'Show'}
                    </button>
                  </div>
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); setError(null); }}
                    className="w-full px-4 py-3.5 rounded-xl border-2 border-slate-200 bg-slate-50 text-slate-900 placeholder-slate-400 text-base font-mono focus:outline-none focus:border-[#003087] focus:bg-white focus:ring-4 focus:ring-[#003087]/8 transition-all duration-200"
                    placeholder="••••••••••••"
                  />
                </div>

                {/* CTA button */}
                <button
                  type="submit"
                  disabled={isLoading}
                  className="relative w-full py-4 px-6 rounded-xl text-sm sm:text-base font-black uppercase tracking-widest text-white bg-[#003087] hover:bg-[#002570] disabled:opacity-50 transition-all duration-200 shadow-lg shadow-[#003087]/20 hover:shadow-xl hover:shadow-[#003087]/25 active:scale-[0.98] flex items-center justify-center gap-3 overflow-hidden btn-shimmer border-b-2 border-[#D4A017]/50"
                >
                  {isLoading ? (
                    <>
                      <span className="w-5 h-5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                      <span>Sending OTP…</span>
                    </>
                  ) : (
                    <span>Sign In &rarr;</span>
                  )}
                </button>
              </form>
            ) : (
              /* Step 2: Email OTP Verification Form */
              <form
                onSubmit={handleOtpSubmit}
                className="space-y-5 anim-fade-in"
              >
                {error && (
                  <div
                    role="alert"
                    className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 anim-fade-in"
                  >
                    <div className="mt-0.5 w-4 h-4 rounded-full bg-rose-100 border border-rose-300 flex items-center justify-center shrink-0">
                      <span className="block w-1.5 h-1.5 rounded-full bg-rose-500" />
                    </div>
                    <span className="text-xs sm:text-sm text-rose-800 font-semibold leading-relaxed">{error}</span>
                  </div>
                )}

                {infoMsg && !error && (
                  <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 flex items-start gap-2.5 anim-fade-in">
                    <div className="mt-0.5 w-4 h-4 rounded-full bg-blue-100 border border-blue-300 flex items-center justify-center shrink-0">
                      <span className="block w-1.5 h-1.5 rounded-full bg-[#003087]" />
                    </div>
                    <span className="text-xs sm:text-sm text-[#003087] font-semibold leading-relaxed">{infoMsg}</span>
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label htmlFor="otp-code" className="block text-xs font-black uppercase tracking-widest text-slate-700 font-mono">
                      6-Digit Email OTP
                    </label>
                    <span
                      className={`text-xs font-bold font-mono px-2 py-0.5 rounded-full border ${
                        otpSecondsLeft === 0
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : otpSecondsLeft <= 60
                          ? 'bg-amber-50 text-amber-700 border-amber-200'
                          : 'bg-slate-50 text-[#003087] border-slate-200'
                      }`}
                    >
                      {otpSecondsLeft > 0 ? `Expires ${formatCountdown(otpSecondsLeft)}` : 'Code Expired'}
                    </span>
                  </div>
                  <input
                    id="otp-code"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    required
                    autoFocus
                    autoComplete="one-time-code"
                    value={otpCode}
                    onChange={(e) => {
                      const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 6);
                      setOtpCode(digitsOnly);
                      setError(null);
                    }}
                    className="w-full px-4 py-4 rounded-xl border-2 border-slate-200 bg-slate-50 text-[#003087] placeholder-slate-300 text-2xl sm:text-3xl font-black font-mono text-center tracking-[0.45em] focus:outline-none focus:border-[#003087] focus:bg-white focus:ring-4 focus:ring-[#003087]/8 transition-all duration-200"
                    placeholder="••••••"
                  />
                  <p className="text-[11px] text-slate-500 mt-2">
                    Account: <span className="font-mono font-bold text-slate-700">@{username.toLowerCase().trim()}</span>
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={isLoading || otpCode.length !== 6 || otpSecondsLeft === 0}
                  className="relative w-full py-4 px-6 rounded-xl text-sm sm:text-base font-black uppercase tracking-widest text-white bg-[#003087] hover:bg-[#002570] disabled:opacity-50 transition-all duration-200 shadow-lg shadow-[#003087]/20 hover:shadow-xl hover:shadow-[#003087]/25 active:scale-[0.98] flex items-center justify-center gap-3 overflow-hidden btn-shimmer border-b-2 border-[#D4A017]/50"
                >
                  {isLoading ? (
                    <>
                      <span className="w-5 h-5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                      <span>Verifying…</span>
                    </>
                  ) : (
                    <span>Verify &amp; Sign In &rarr;</span>
                  )}
                </button>

                <div className="flex items-center justify-between pt-1 text-xs">
                  <button
                    type="button"
                    onClick={handleCancelOtp}
                    className="font-semibold text-slate-500 hover:text-[#003087] transition-colors"
                  >
                    &larr; Back to Sign In
                  </button>

                  <button
                    type="button"
                    onClick={handleResendOtp}
                    disabled={resendCooldown > 0 || isResending}
                    className="font-bold font-mono uppercase tracking-wider text-[#003087] hover:text-blue-900 disabled:text-slate-400 disabled:cursor-not-allowed transition-colors"
                  >
                    {isResending
                      ? 'Sending…'
                      : resendCooldown > 0
                      ? `Resend in ${resendCooldown}s`
                      : 'Resend OTP'}
                  </button>
                </div>
              </form>
            )}

            {/* System trust row — removed */}
          </div>
        </div>
      </main>

      {/* ══════════════════════════════════════════════
          FOOTER (WITH ISE ATTRIBUTION)
      ══════════════════════════════════════════════ */}
      <Footer forceShow />
    </div>
  );
};
