import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import UserAvatar from './UserAvatar';
import { activityApi } from '../services/api';

export function ActorName({ actor }) {
  if (!actor?.name) return <span className="text-slate-400" aria-label="User not recorded">—</span>;
  return <span className="inline-flex items-center gap-2 whitespace-nowrap text-xs font-medium text-slate-700">
    <UserAvatar name={actor.name} photoUrl={actor.userId ? '/api/auth/avatars/' + actor.userId : ''} />
    {actor.name}
  </span>;
}

export default function PerformedBy({ record, entity }) {
  const [opened, setOpened] = useState(false);
  const id = record?._id;
  const actor = record?.performedBy;
  if (!actor || !entity || !id) return <ActorName actor={actor} />;
  return <>
    <button type="button" title="View record activity" className="rounded hover:underline focus-visible:outline-2 focus-visible:outline-emerald-600"
      onClick={event => { event.stopPropagation(); setOpened(true); }}>
      <ActorName actor={actor} />
    </button>
    {opened && <ActivityDialog entity={entity} recordId={id} label={record.name || record.description || record.title || record.code} onClose={() => setOpened(false)} />}
  </>;
}

function ActivityDialog({ entity, recordId, label, onClose }) {
  return createPortal(<div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/55 p-4 text-left" onClick={event => event.stopPropagation()}>
    <section role="dialog" aria-modal="true" aria-label="Record activity" className="w-full max-w-xl rounded-2xl bg-white p-5 shadow-xl">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div><h2 className="font-bold text-slate-900">Record activity</h2>{label && <p className="text-xs text-slate-500">{label}</p>}</div>
        <button autoFocus type="button" onClick={onClose} className="rounded-lg border px-3 py-1 text-xs">Close</button>
      </div>
      <ActivityList entity={entity} recordId={recordId} />
    </section>
  </div>, document.body);
}


export function ActivityList({ entity, recordId }) {
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState({ loading: true, error: '', hasMore: false });
  useEffect(() => {
    let current = true;
    setStatus({ loading: true, error: '', hasMore: false });
    activityApi.list({ entity, recordId, page }).then(result => {
      if (!current) return;
      setRows(result.data);
      setStatus({ loading: false, error: '', hasMore: result.hasMore });
    }).catch(error => {
      if (current) setStatus({ loading: false, error: error.message, hasMore: false });
    });
    return () => { current = false; };
  }, [entity, recordId, page]);

  if (status.loading) return <p role="status" className="text-sm text-slate-500">Loading activity…</p>;
  if (status.error) return <p role="alert" className="text-sm text-rose-700">{status.error}</p>;
  return <>
    {rows.length === 0 && <p className="text-sm text-slate-500">No activity recorded.</p>}
    <ul className="max-h-[55vh] divide-y divide-slate-100 overflow-auto">
      {rows.map(event => <li key={event._id} className="flex flex-wrap items-center justify-between gap-2 py-3">
        <div><ActorName actor={event.actor} /><p className="text-xs text-slate-600 capitalize">{event.action} · {event.label}</p></div>
        <time className="text-xs text-slate-500" dateTime={event.createdAt}>{new Date(event.createdAt).toLocaleString('en-IN')}</time>
      </li>)}
    </ul>
    {(page > 1 || status.hasMore) && <div className="mt-3 flex items-center justify-end gap-3 text-xs">
      <button disabled={page === 1} type="button" onClick={() => setPage(page - 1)} className="disabled:opacity-40">Previous</button>
      <span>Page {page}</span>
      <button disabled={!status.hasMore} type="button" onClick={() => setPage(page + 1)} className="disabled:opacity-40">Next</button>
    </div>}
  </>;
}
