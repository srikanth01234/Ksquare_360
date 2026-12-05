import { useState, useEffect } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Eye, EyeOff, Lock, User, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const DEFAULT_ADMIN_EMAIL = 'admin@ksquare.com';
const DEFAULT_ADMIN_PASSWORD = 'admin123';
const REMEMBER_KEY = 'ksquare_remembered_user';

export default function Login({ changeRequired = false, onCancel }) {
  const { login, changePassword, logout } = useAuth();
  const prefersReducedMotion = useReducedMotion();

  const [email, setEmail] = useState(() => {
    try {
      return localStorage.getItem(REMEMBER_KEY) || '';
    } catch {
      return '';
    }
  });
  const [rememberMe, setRememberMe] = useState(() => {
    try {
      return Boolean(localStorage.getItem(REMEMBER_KEY));
    } catch {
      return false;
    }
  });
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const change = changeRequired || Boolean(onCancel);

  useEffect(() => {
    if (!rememberMe) {
      try {
        localStorage.removeItem(REMEMBER_KEY);
      } catch {}
    }
  }, [rememberMe]);

  async function submit(event) {
    event.preventDefault();
    if (change && newPassword !== confirmPassword) {
      setError('The new passwords do not match.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      if (change) {
        await changePassword({ currentPassword: password, newPassword });
      } else {
        const cleanId = email.trim();
        if (rememberMe && cleanId) {
          localStorage.setItem(REMEMBER_KEY, cleanId);
        } else {
          localStorage.removeItem(REMEMBER_KEY);
        }
        await login({ email: cleanId, password });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickAdminLogin() {
    setEmail(DEFAULT_ADMIN_EMAIL);
    setPassword(DEFAULT_ADMIN_PASSWORD);
    setSaving(true);
    setError('');
    try {
      await login({ email: DEFAULT_ADMIN_EMAIL, password: DEFAULT_ADMIN_PASSWORD });
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const dur = (d) => (prefersReducedMotion ? 0 : d);
  const del = (d) => (prefersReducedMotion ? 0 : d);

  return (
    <main className="relative min-h-screen w-full overflow-x-hidden overflow-y-auto bg-[#040914] flex items-center justify-center px-4 py-8 sm:px-6">
      {/* 1. Architectural Background Image (0.0s – 0.8s) */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: dur(0.8), ease: 'easeOut' }}
        className="pointer-events-none fixed inset-0 z-0"
      >
        <img
          src="/login-bg.jpg"
          alt=""
          className="h-full w-full object-cover object-center"
        />
        {/* Subtle dark cinematic overlay for card readability */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 45%, rgba(6, 15, 34, 0.26) 0%, rgba(3, 8, 20, 0.66) 100%)',
          }}
        />
      </motion.div>

      {/* 2. Floating Glassmorphism Login Card (0.2s – 1.0s) */}
      <motion.section
        initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 24, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: dur(0.8), delay: del(0.2), ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 w-full max-w-[460px] overflow-hidden rounded-[28px] border border-white/20 bg-white/[0.04] p-6 sm:p-9 text-white backdrop-blur-2xl"
        style={{
          boxShadow:
            '0 25px 60px -15px rgba(0, 0, 0, 0.65), inset 0 1px 1px rgba(255, 255, 255, 0.25), inset 0 -1px 1px rgba(255, 255, 255, 0.08)',
        }}
      >
        {/* Subtle ambient blue glass rim */}
        {!prefersReducedMotion && (
          <motion.div
            animate={{ opacity: [0.25, 0.55, 0.25] }}
            transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
            className="pointer-events-none absolute -inset-px rounded-[28px] border border-sky-400/20"
          />
        )}

        {/* 3. Branding & Logo Reveal (0.4s – 1.1s) */}
        <motion.div
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: dur(0.7), delay: del(0.4), ease: 'easeOut' }}
          className="-mx-6 -mt-6 px-6 pt-7 pb-8 sm:-mx-9 sm:-mt-9 sm:px-9 sm:pt-8 sm:pb-9 flex flex-col items-center text-center"
          style={{
            background:
              'linear-gradient(180deg, rgba(255, 255, 255, 0.98) 0%, rgba(255, 255, 255, 0.94) 48%, rgba(248, 250, 252, 0.72) 72%, rgba(241, 245, 249, 0.28) 88%, rgba(255, 255, 255, 0) 100%)',
          }}
        >
          <div className="mb-3 flex items-center justify-center gap-3.5">
            <img
              src="/logo.png"
              alt="K Square"
              className="h-14 sm:h-16 w-auto object-contain drop-shadow-[0_4px_12px_rgba(37,99,235,0.22)]"
            />
            <div className="text-left">
              <h1 className="text-2xl sm:text-[30px] font-extrabold tracking-tight leading-none text-[#0f172a]">
                {change ? 'Update ' : 'K Square '}
                <span className="bg-gradient-to-r from-[#1d4ed8] via-[#2563eb] to-[#0ea5e9] bg-clip-text text-transparent">
                  {change ? 'Password' : '360'}
                </span>
              </h1>
            </div>
          </div>

          <p className="text-[10px] sm:text-[11px] font-bold tracking-[0.22em] text-slate-600 uppercase">
            {change ? 'Secure Account Access' : 'Construction Management Software'}
          </p>

          <div className="mt-4 h-[2.5px] w-14 rounded-full bg-gradient-to-r from-[#1d4ed8] via-[#2563eb] to-[#0ea5e9] shadow-[0_2px_10px_rgba(37,99,235,0.4)]" />
        </motion.div>

        {/* 4. Input Fields Reveal (0.6s – 1.3s) */}
        <motion.form
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: dur(0.7), delay: del(0.6), ease: 'easeOut' }}
          onSubmit={submit}
          className="mt-3 space-y-4"
        >
          {!change && (
            <div className="group flex items-center rounded-xl border border-white/15 bg-white/[0.05] px-3.5 py-3 transition-all focus-within:border-sky-400/70 focus-within:bg-white/[0.09] focus-within:ring-2 focus-within:ring-sky-400/25">
              <User size={17} className="text-slate-300 shrink-0" />
              <span className="mx-3 h-4 w-px bg-white/15" />
              <input
                name="email"
                type="text"
                autoComplete="username"
                placeholder="Email or Username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full bg-transparent text-sm font-medium text-white placeholder-slate-400 focus:outline-none"
              />
            </div>
          )}

          <div className="group flex items-center rounded-xl border border-white/15 bg-white/[0.05] px-3.5 py-3 transition-all focus-within:border-sky-400/70 focus-within:bg-white/[0.09] focus-within:ring-2 focus-within:ring-sky-400/25">
            <Lock size={17} className="text-slate-300 shrink-0" />
            <span className="mx-3 h-4 w-px bg-white/15" />
            <input
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder={change ? 'Current password' : 'Password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full bg-transparent text-sm font-medium text-white placeholder-slate-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="ml-2 text-slate-300 hover:text-white transition-colors cursor-pointer"
              tabIndex={-1}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>

          {change && (
            <>
              <div className="group flex items-center rounded-xl border border-white/15 bg-white/[0.06] px-3.5 py-3 transition-all focus-within:border-emerald-400/70 focus-within:ring-2 focus-within:ring-emerald-400/20">
                <Lock size={17} className="text-slate-300 shrink-0" />
                <span className="mx-3 h-4 w-px bg-white/15" />
                <input
                  name="newPassword"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="New password (min 6 chars)"
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  className="w-full bg-transparent text-sm font-medium text-white placeholder-slate-400 focus:outline-none"
                />
              </div>
              <div className="group flex items-center rounded-xl border border-white/15 bg-white/[0.06] px-3.5 py-3 transition-all focus-within:border-emerald-400/70 focus-within:ring-2 focus-within:ring-emerald-400/20">
                <Lock size={17} className="text-slate-300 shrink-0" />
                <span className="mx-3 h-4 w-px bg-white/15" />
                <input
                  name="confirmPassword"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Confirm new password"
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  className="w-full bg-transparent text-sm font-medium text-white placeholder-slate-400 focus:outline-none"
                />
              </div>
            </>
          )}

          {error && (
            <p
              className="rounded-xl border border-rose-400/30 bg-rose-500/15 px-3.5 py-2.5 text-xs font-semibold text-rose-200"
              role="alert"
            >
              {error}
            </p>
          )}

          {/* 5. Sign-In Button Reveal (0.8s – 1.4s) */}
          <motion.div
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: dur(0.6), delay: del(0.8), ease: 'easeOut' }}
            className="pt-1 space-y-4"
          >
            <motion.button
              type="submit"
              disabled={saving}
              whileHover={prefersReducedMotion ? {} : { scale: 1.015 }}
              whileTap={prefersReducedMotion ? {} : { scale: 0.985 }}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#1d4ed8] via-[#2563eb] to-[#0ea5e9] py-3.5 text-sm font-extrabold text-white shadow-[0_10px_30px_-5px_rgba(37,99,235,0.55)] hover:brightness-110 transition-all disabled:opacity-60 cursor-pointer"
            >
              <span>{saving ? 'Please wait…' : change ? 'Save Password' : 'Sign In'}</span>
              <ArrowRight size={17} />
            </motion.button>

            {!change && (
              <div className="flex items-center justify-between text-xs text-slate-300">
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-white/25 bg-white/10 accent-sky-500 cursor-pointer"
                  />
                  <span>Remember me</span>
                </label>

                <button
                  type="button"
                  disabled={saving}
                  onClick={handleQuickAdminLogin}
                  className="inline-flex items-center gap-1.5 font-semibold text-sky-400 hover:text-sky-300 transition-colors cursor-pointer disabled:opacity-50"
                  title="Sign in with default Admin (admin@ksquare.com / admin123)"
                >
                  <ShieldCheck size={14} />
                  <span>Quick Admin Login</span>
                </button>
              </div>
            )}

            {change && (
              <button
                type="button"
                onClick={onCancel || (() => logout().catch((err) => setError(err.message)))}
                className="w-full text-center text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
              >
                {onCancel ? 'Cancel' : 'Sign out'}
              </button>
            )}
          </motion.div>
        </motion.form>
      </motion.section>
    </main>
  );
}
