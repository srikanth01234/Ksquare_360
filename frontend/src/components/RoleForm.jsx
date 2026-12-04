import { useState } from 'react';
import { accountsApi } from '../services/api';

const labels = {
  dailyUpdates: 'Daily updates', godown: 'Godown', dropdowns: 'Dropdown settings', users: 'User management', roles: 'Roles & permissions',
};

export default function RoleForm({ role, metadata, onClose, onSaved }) {
  const [name, setName] = useState(role?.name || '');
  const [scope, setScope] = useState(role?.scope || 'assigned');
  const [permissions, setPermissions] = useState(role?.permissions || []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const excluded = ['users:create', 'users:edit', 'roles:edit'];
  const enabled = key => !excluded.includes(key) && (scope === 'all' || metadata.scoped.includes(key));

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await accountsApi.saveRole(role?._id, { name, scope, permissions: permissions.filter(enabled) });
      await onSaved();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
    <form onSubmit={submit} role="dialog" aria-modal="true" aria-label={role ? 'Edit role' : 'Add role'} className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-auto rounded-2xl bg-white p-6 shadow-lg">
      <h2 className="text-xl font-bold">{role ? 'Edit role' : 'Add role'}</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-semibold">Name<input autoFocus className="mt-1 block w-full rounded-lg border p-2" maxLength={60} value={name} onChange={event => setName(event.target.value)} required /></label>
        <label className="text-sm font-semibold">Site access<select className="mt-1 block w-full rounded-lg border p-2" value={scope} onChange={event => setScope(event.target.value)}><option value="assigned">Assigned sites</option><option value="all">All sites</option></select></label>
      </div>
      <div className="max-h-[52vh] overflow-auto rounded-lg border">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100"><tr><th className="p-2">Module</th>{['View', 'Add', 'Edit', 'Delete'].map(label => <th scope="col" key={label} className="p-2 text-center">{label}</th>)}</tr></thead>
          <tbody className="divide-y divide-slate-100">{Object.entries(metadata.modules).map(([module, actions]) => <tr key={module}>
            <th scope="row" className="p-2 font-medium capitalize">{labels[module] || module}</th>
            {['view', 'create', 'edit', 'delete'].map(action => {
              const key = module + ':' + action;
              return <td className="p-2 text-center" key={action}>{actions.includes(action) && enabled(key) ? <input type="checkbox"
                aria-label={(labels[module] || module) + ' ' + action}
                checked={permissions.includes(key)}
                onChange={event => setPermissions(previous => event.target.checked ? [...previous, key] : previous.filter(item => item !== key))} /> : '—'}</td>;
            })}
          </tr>)}</tbody>
        </table>
      </div>
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      <div className="flex justify-end gap-2"><button type="button" onClick={onClose} disabled={busy} className="rounded-lg border px-4 py-2 text-sm">Cancel</button>
        <button disabled={busy} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Saving…' : 'Save role'}</button></div>
    </form>
  </div>;
}
