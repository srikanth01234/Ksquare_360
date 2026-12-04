import { useState } from 'react';

export default function UserAvatar({ name = '', photoUrl, size = 'sm' }) {
  const [failedUrl, setFailedUrl] = useState('');
  const initials = name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  const shape = size === 'lg' ? 'size-10 text-sm' : 'size-6 text-[9px]';
  return (
    <span aria-hidden="true" className={shape + ' inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-emerald-100 font-bold text-emerald-800'}>
      {photoUrl && failedUrl !== photoUrl
        ? <img src={photoUrl} alt="" loading="lazy" className="h-full w-full object-cover" onError={() => setFailedUrl(photoUrl)} />
        : initials || '?'}
    </span>
  );
}
