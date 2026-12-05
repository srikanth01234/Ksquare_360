import { useState } from 'react';
import { accountsApi } from '../services/api';
import { useDropdowns } from '../context/DropdownContext';
import UserAvatar from './UserAvatar';

const input = 'mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm';

export async function prepareProfilePhoto(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 12 * 1024 * 1024) {
    throw new Error('Choose a JPEG, PNG, or WebP image up to 12 MB.');
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const context = canvas.getContext('2d');
    const edge = Math.min(image.width, image.height);
    context.drawImage(image, (image.width - edge) / 2, (image.height - edge) / 2, edge, edge, 0, 0, 128, 128);
    const photo = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', 0.85));
    if (!photo) throw new Error('Could not process the photo.');
    return photo;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function AccountForm({ account, roles, sites, onClose, onSaved }) {
  const { getOptions } = useDropdowns();
  const designationOptions = getOptions('masterData.employeeDesignations', [
    'Admin',
    'Manager',
    'Site Engineer',
    'Developer',
    'Project Manager',
    'Site Supervisor',
    'Quantity Surveyor',
  ]);
  const [saved, setSaved] = useState(account);
  const [roleId, setRoleId] = useState(account?.role?._id || roles.find(role => role.key === 'site-staff')?._id || '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const fields = new FormData(event.currentTarget);
      const file = fields.get('photo');
      const photo = file?.size ? await prepareProfilePhoto(file) : null;
      const payload = {
        name: fields.get('name'),
        username: fields.get('username'),
        email: fields.get('email'),
        phone: fields.get('phone'),
        designation: fields.get('designation'),
        roleId,
        siteIds: fields.getAll('siteIds'),
        active: !saved || fields.get('active') === 'true',
      };
      if (!saved) payload.password = fields.get('password');
      const result = await accountsApi.saveUser(saved?._id, payload);
      setSaved(result.data);
      if (photo) await accountsApi.uploadPhoto(result.data._id, photo);
      await onSaved();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
    <form onSubmit={submit} role="dialog" aria-modal="true" aria-label={account ? 'Edit user' : 'Add user'} className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-auto rounded-2xl bg-white p-6 shadow-lg">
      <div className="flex items-center gap-3"><UserAvatar name={account?.name} photoUrl={account?.photoUrl} size="lg" /><h2 className="text-xl font-bold">{saved ? 'Edit user' : 'Add user'}</h2></div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block text-sm font-semibold">Full name<input autoFocus name="name" defaultValue={account?.name} className={input} maxLength={100} required /></label>
        <label className="block text-sm font-semibold">Username<input name="username" defaultValue={account?.username} placeholder="e.g. manoj" className={input} maxLength={50} /></label>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block text-sm font-semibold">Email<input name="email" defaultValue={account?.email} type="email" className={input} required /></label>
        <label className="block text-sm font-semibold">Phone<input name="phone" defaultValue={account?.phone} placeholder="+91 98765 43210" className={input} maxLength={30} /></label>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block text-sm font-semibold">Employee Type / Designation
          <select name="designation" defaultValue={account?.designation || ''} className={input}>
            <option value="">Select type (optional)</option>
            {designationOptions.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </label>
        {!saved && <label className="block text-sm font-semibold">Password<input name="password" type="password" className={input} autoComplete="new-password" minLength={6} required /></label>}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-sm font-semibold">Role<select value={roleId} onChange={event => setRoleId(event.target.value)} className={input} required>
          <option value="">Select role</option>{roles.map(role => <option key={role._id} value={role._id}>{role.name}</option>)}
        </select></label>
        <label className="block text-sm font-semibold">Status<select name="active" defaultValue={String(account?.active ?? true)} className={input} disabled={!saved}><option value="true">Active</option><option value="false">Inactive</option></select></label>
      </div>
      {roles.find(role => role._id === roleId)?.scope === 'assigned' && <fieldset className="rounded-lg border p-3">
        <legend className="px-1 text-sm font-semibold">Assigned sites</legend>
        {sites.length ? <div className="grid max-h-32 gap-2 overflow-auto text-sm">{sites.map(site => <label key={site._id} className="flex items-center gap-2">
          <input type="checkbox" name="siteIds" value={site._id} defaultChecked={account?.sites?.includes(site._id)} /> {site.name} ({site.code})
        </label>)}</div> : <p className="text-sm text-slate-600">No sites available.</p>}
      </fieldset>}
      <label className="block text-sm font-semibold">Profile photo<input name="photo" type="file" accept="image/jpeg,image/png,image/webp" className={input} /></label>
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" disabled={busy} onClick={onClose} className="rounded-lg border px-4 py-2 text-sm">Cancel</button>
        <button disabled={busy} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Saving…' : 'Save user'}</button>
      </div>
    </form>
  </div>;
}
