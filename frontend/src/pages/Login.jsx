import { useState } from 'react';
import { ArrowRight, LockKeyhole } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Login({ changeRequired = false, onCancel }) {
  const { login, changePassword, logout } = useAuth();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const change = changeRequired || Boolean(onCancel);

  async function submit(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    if (change && fields.newPassword !== fields.confirmPassword) {
      setError('The new passwords do not match.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      if (change) await changePassword({ currentPassword: fields.password, newPassword: fields.newPassword });
      else await login({ email: fields.email, password: fields.password });
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="grid min-h-screen bg-slate-50 lg:grid-cols-[1.1fr_1fr]">
      <div className="relative hidden overflow-hidden bg-slate-900 lg:block">
        <img src="/construction-bg.jpg" alt="" className="absolute h-full w-full object-cover opacity-55" />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/25 to-transparent" />
        <div className="absolute bottom-14 left-14 text-white"><p className="text-4xl font-bold">K SQUARE</p><p className="mt-2 text-lg text-slate-200">Construction Management</p></div>
      </div>
      <section className="flex min-h-screen items-center justify-center px-6 py-10">
        <div className="w-full max-w-sm">
          <img src="/logo.png" alt="K Square" className="mb-8 h-16 max-w-52 object-contain object-left" />
          <div className="mb-4 inline-flex rounded-xl bg-emerald-100 p-3 text-emerald-800"><LockKeyhole size={21} /></div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">{change ? 'Change password' : 'Sign in'}</h1>
          {changeRequired && <p className="mt-2 text-sm text-slate-600">Choose a new password to activate your account.</p>}
          <form className="mt-7 space-y-4" onSubmit={submit}>
            {!change && <label className="block text-sm font-semibold text-slate-700">Email<input className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3" name="email" type="email" autoComplete="username" required /></label>}
            <label className="block text-sm font-semibold text-slate-700">{change ? 'Current password' : 'Password'}
              <input className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3" name="password" type="password" autoComplete="current-password" required />
            </label>
            {change && <>
              <label className="block text-sm font-semibold text-slate-700">New password<input className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3" name="newPassword" type="password" autoComplete="new-password" minLength={12} required /></label>
              <label className="block text-sm font-semibold text-slate-700">Confirm password<input className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3" name="confirmPassword" type="password" autoComplete="new-password" minLength={12} required /></label>
            </>}
            {error && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800" role="alert">{error}</p>}
            <button disabled={saving} className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 p-3 font-bold text-white hover:bg-emerald-800 disabled:opacity-60">
              {saving ? 'Please wait…' : change ? 'Save password' : 'Sign in'} <ArrowRight size={17} />
            </button>
            {change && <button type="button" onClick={onCancel || (() => logout().catch(err => setError(err.message)))} className="w-full text-sm font-semibold text-slate-600">{onCancel ? 'Cancel' : 'Sign out'}</button>}
          </form>
        </div>
      </section>
    </main>
  );
}
