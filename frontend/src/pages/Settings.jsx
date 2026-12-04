import { useCallback, useEffect, useState } from 'react';
import { History, List, Shield, UserRound, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { accountsApi, siteApi } from '../services/api';
import AccountForm from '../components/AddUserModal';
import RoleForm from '../components/RoleForm';
import UserAvatar from '../components/UserAvatar';
import { ActivityList } from '../components/PerformedBy';
import DropdownManager from '../components/DropdownManager';

const tableCell = 'px-4 py-3';
const button = 'rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-100 disabled:opacity-50';
const primary = 'rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800';

export default function Settings() {
  const { can, user, refresh } = useAuth();
  const admin = user?.role.key === 'admin';
  const readUsers = can('users:view');
  const readRoles = can('roles:view');
  const tabs = [
    readUsers && ['users', 'User Management', Users],
    readRoles && ['roles', 'Roles & Permissions', Shield],
    can('dropdowns:edit') && ['dropdowns', 'Dropdowns', List],
    ['activity', 'Activity History', History],
  ].filter(Boolean);
  const [selected, setSelected] = useState(tabs[0][0]);
  const tab = tabs.some(item => item[0] === selected) ? selected : tabs[0][0];
  const [users, setUsers] = useState([]);
  const [summary, setSummary] = useState({ total: 0, active: 0, inactive: 0, byRole: [] });
  const [roles, setRoles] = useState([]);
  const [metadata, setMetadata] = useState({ modules: {}, scoped: [] });
  const [sites, setSites] = useState([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [dialog, setDialog] = useState(null);
  const [state, setState] = useState({ loading: true, error: '' });

  const load = useCallback(async () => {
    setState({ loading: true, error: '' });
    const results = await Promise.allSettled([
      readUsers ? accountsApi.users() : null,
      readRoles ? accountsApi.roles() : null,
      admin ? siteApi.getAll() : null,
    ]);
    const [userResult, roleResult, siteResult] = results.map(item => item.value);
    if (userResult) { setUsers(userResult.data); setSummary(userResult.summary); }
    if (roleResult) { setRoles(roleResult.data); setMetadata({ modules: roleResult.modules, scoped: roleResult.scoped }); }
    if (siteResult) setSites(siteResult.data);
    const failure = results.find(item => item.status === 'rejected');
    setState({ loading: false, error: failure?.reason.message || '' });
  }, [readUsers, readRoles, admin]);

  useEffect(() => { load(); }, [load]);

  const filter = search.trim().toLowerCase();
  const filtered = users.filter(account => (!roleFilter || account.role?._id === roleFilter) &&
    [account.name, account.email, account.role?.name].some(value => value?.toLowerCase().includes(filter)));
  const roleOptions = [...new Map(users.filter(account => account.role).map(account => [account.role._id, account.role])).values()];

  return <main className="space-y-5 p-5 md:p-8">
    <div>
      <h2 className="text-2xl font-bold text-slate-900">Settings</h2>
      <div role="tablist" aria-label="Settings" className="mt-4 flex flex-wrap gap-2">
        {tabs.map(([id, title, Icon]) => <button type="button" role="tab" aria-selected={tab === id} key={id} onClick={() => setSelected(id)} className={
          'flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold ' +
          (tab === id ? 'bg-emerald-100 text-emerald-900' : 'border bg-white text-slate-600 hover:bg-slate-100')
        }><Icon size={16} />{title}</button>)}
      </div>
    </div>
    {state.error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{state.error}</p>}
    {tab === 'users' && <section aria-label="User Management" className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        {[[summary.total, 'Total users'], [summary.active, 'Active users'], [summary.inactive, 'Inactive users']].map(([count, label]) =>
          <div key={label} className="rounded-2xl border bg-white p-4"><p className="text-sm text-slate-600">{label}</p><p className="mt-1 text-2xl font-bold">{count}</p></div>)}
      </div>
      <div className="flex flex-wrap gap-2">
        {summary.byRole.map(role => <span className="rounded-full border bg-white px-3 py-1 text-xs font-semibold" key={role.name}>{role.name} · {role.count}</span>)}
      </div>
      <div className="rounded-2xl border bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex flex-wrap gap-2">
            <input aria-label="Search users" placeholder="Search by name, email or role" className="rounded-lg border px-3 py-2 text-sm" value={search} onChange={event => setSearch(event.target.value)} />
            <select aria-label="Filter users by role" value={roleFilter} className="rounded-lg border px-3 py-2 text-sm" onChange={event => setRoleFilter(event.target.value)}>
              <option value="">All roles</option>{roleOptions.map(role => <option value={role._id} key={role._id}>{role.name}</option>)}
            </select>
          </div>
          {admin && <button disabled={state.loading} className={primary} onClick={() => setDialog({ type: 'account' })}>Add User</button>}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-slate-100"><tr>{['User', 'Role', 'Site access', 'Status', ...(admin ? ['Actions'] : [])].map(label => <th className={tableCell} scope="col" key={label}>{label}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 && <tr><td className={tableCell} colSpan={admin ? 5 : 4}>{state.loading ? 'Loading users…' : 'No matching users.'}</td></tr>}
              {filtered.map(account => <tr key={account._id}>
                <td className={tableCell}><div className="flex items-center gap-2"><UserAvatar name={account.name} photoUrl={account.photoUrl} size="lg" /><div><p className="font-semibold">{account.name}</p><p className="text-xs text-slate-600">{account.email}</p></div></div></td>
                <td className={tableCell}>{account.role?.name || 'Unassigned'}</td>
                <td className={tableCell}>{account.role?.scope === 'all' ? 'All sites' : account.sites.length + ' assigned'}</td>
                <td className={tableCell}><span className={account.active ? 'font-semibold text-emerald-700' : 'text-slate-500'}>{account.active ? 'Active' : 'Inactive'}</span></td>
                {admin && <td className={tableCell}><div className="flex flex-wrap gap-2">
                  <button className={button} onClick={() => setDialog({ type: 'account', account })}>Edit</button>
                  <button className={button} onClick={() => setDialog({ type: 'reset', account })}>Reset Password</button>
                </div></td>}
              </tr>)}
            </tbody>
          </table>
        </div>
      </div>
    </section>}
    {tab === 'roles' && <section aria-label="Roles and permissions" className="rounded-2xl border bg-white p-4">
      <div className="mb-4 flex items-center justify-between gap-3"><h2 className="font-bold">{roles.length} roles</h2>{admin && <button className={primary} disabled={state.loading} onClick={() => setDialog({ type: 'role' })}>Add Role</button>}</div>
      <div className="grid gap-3 lg:grid-cols-2">{roles.map(role => <div key={role._id} className="flex flex-wrap items-start justify-between gap-2 rounded-xl border p-4">
        <div><h3 className="font-semibold">{role.name}</h3><p className="text-xs text-slate-600">{role.permissions.length} permissions · {role.scope === 'all' ? 'All sites' : 'Assigned sites'}</p>
          <details className="mt-2 text-xs text-slate-600"><summary className="cursor-pointer font-semibold">View permissions</summary><ul className="mt-2 list-inside list-disc">{role.permissions.map(key => <li key={key}>{key.replace(':', ' · ')}</li>)}</ul></details></div>
        {admin && role.key !== 'admin' && <button className={button} onClick={() => setDialog({ type: 'role', role })}>Edit Permissions</button>}
      </div>)}</div>
    </section>}
    {tab === 'dropdowns' && <DropdownManager />}
    {tab === 'activity' && <section aria-label="Activity History" className="rounded-2xl border bg-white p-5"><h2 className="mb-3 font-bold">Activity History</h2><ActivityList /></section>}

    {dialog?.type === 'account' && <AccountForm account={dialog.account} roles={roles} sites={sites} onClose={() => setDialog(null)} onSaved={async () => {
      await load();
      if (dialog.account?._id === user._id) await refresh();
    }} />}
    {dialog?.type === 'role' && <RoleForm role={dialog.role} metadata={metadata} onSaved={load} onClose={() => setDialog(null)} />}
    {dialog?.type === 'reset' && <ResetPassword account={dialog.account} onClose={() => setDialog(null)} onSaved={dialog.account._id === user._id ? refresh : load} />}
  </main>;
}

function ResetPassword({ account, onClose, onSaved }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await accountsApi.resetPassword(account._id, new FormData(event.currentTarget).get('password'));
      await onSaved();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
    <form onSubmit={submit} aria-label="Reset password" role="dialog" aria-modal="true" className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6">
      <h2 className="flex items-center gap-2 text-lg font-bold"><UserRound size={17} />Reset password for {account.name}</h2>
      <p className="text-sm text-slate-600">This ends their current sessions. They’ll change the temporary password when they sign in.</p>
      <label className="block text-sm font-semibold">Temporary password<input autoFocus type="password" name="password" minLength={12} autoComplete="new-password" className="mt-1 block w-full rounded-lg border px-3 py-2" required /></label>
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      <div className="flex justify-end gap-2"><button type="button" className={button} onClick={onClose} disabled={busy}>Cancel</button><button className={primary} disabled={busy}>{busy ? 'Saving…' : 'Reset Password'}</button></div>
    </form>
  </div>;
}
