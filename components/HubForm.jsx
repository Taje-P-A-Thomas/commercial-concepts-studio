'use client';
// Locker hubs: the form for a new hub or a hub's settings.
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@pillar/core/fmt';

/** @typedef {import('@/lib/types').Hub} Hub */
/** @typedef {import('react').ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>} FieldChange */
/** A hub's fields while they are edited; site_id is '' when not linked, s/m/l are new lockers by size. */
/** @typedef {Omit<Hub, 'id' | 'site_id'> & { id?: number, site_id: number | string, s?: number, m?: number, l?: number }} HubDraft */
/**
 * @param {{ hub?: Hub | null, sites: import('@/lib/types').SiteRef[], onDone: (deleted?: boolean) => void,
 *   onClose: () => void }} props
 */
export function HubForm({ hub, sites, onDone, onClose }) {
  const router = useRouter();
  const [f, setF] = useState(
    /** @type {HubDraft} */ (
      hub
        ? { ...hub, site_id: hub.site_id || '' }
        : {
            name: '',
            location: '',
            site_id: '',
            price_drop: 250,
            price_hold_day: 150,
            free_days: 3,
            rent_monthly: 30000,
            power_monthly: 9000,
            color: '#0f766e',
            s: 12,
            m: 8,
            l: 4,
          }
    ),
  );
  const [err, setErr] = useState('');
  /** @param {keyof HubDraft} k @param {1} [n] read the field as a number */
  const set = (k, n) => (/** @type {FieldChange} */ e) =>
    setF({ ...f, [k]: n ? +e.target.value : e.target.value });
  /** @param {import('react').FormEvent} e */
  const save = async (e) => {
    e.preventDefault();
    setErr('');
    try {
      if (hub) await api(`/api/hubs/${hub.id}`, { method: 'PATCH', body: f });
      else {
        const r = await api('/api/hubs', { body: f });
        router.replace(`/lockers?hub=${r.id}`);
      }
      onDone();
    } catch (x) {
      setErr(/** @type {Error} */ (x).message);
    }
  };
  const del = async () => {
    if (!hub) return; // only an existing hub has a Delete button
    if (!confirm(`Delete ${hub.name} and its history?`)) return;
    setErr('');
    try {
      await api(`/api/hubs/${hub.id}`, { method: 'DELETE' });
      router.replace('/lockers');
      onDone(true);
    } catch (x) {
      setErr(/** @type {Error} */ (x).message);
    }
  };
  return (
    <form className="stack" onSubmit={save}>
      <div className="grid g2">
        <div className="stack">
          <label className="f">Name</label>
          <input value={f.name} onChange={set('name')} required maxLength={80} />
        </div>
        <div className="stack">
          <label className="f">Location</label>
          <input value={f.location} onChange={set('location')} maxLength={120} />
        </div>
        <div className="stack">
          <label className="f">Site (for plan vs actual)</label>
          <select value={f.site_id} onChange={set('site_id')}>
            <option value="">Not linked</option>
            {sites.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <div className="stack">
          <label className="f">Colour</label>
          <input type="color" value={f.color} onChange={set('color')} />
        </div>
        <div className="stack">
          <label className="f">Courier fee per drop (J$)</label>
          <input type="number" min={0} value={f.price_drop} onChange={set('price_drop', 1)} />
        </div>
        <div className="stack">
          <label className="f">Free days before charges</label>
          <input
            type="number"
            min={0}
            max={30}
            value={f.free_days}
            onChange={set('free_days', 1)}
          />
        </div>
        <div className="stack">
          <label className="f">Overdue fee per day (J$)</label>
          <input
            type="number"
            min={0}
            value={f.price_hold_day}
            onChange={set('price_hold_day', 1)}
          />
        </div>
        <div className="stack">
          <label className="f">Space rent (J$ a month)</label>
          <input
            type="number"
            min={0}
            step={1000}
            value={f.rent_monthly}
            onChange={set('rent_monthly', 1)}
          />
        </div>
        <div className="stack">
          <label className="f">Power and data (J$ a month)</label>
          <input
            type="number"
            min={0}
            step={500}
            value={f.power_monthly}
            onChange={set('power_monthly', 1)}
          />
        </div>
      </div>
      {!hub && (
        <div className="grid g3">
          <div className="stack">
            <label className="f">Small lockers</label>
            <input type="number" min={0} max={60} value={f.s} onChange={set('s', 1)} />
          </div>
          <div className="stack">
            <label className="f">Medium</label>
            <input type="number" min={0} max={60} value={f.m} onChange={set('m', 1)} />
          </div>
          <div className="stack">
            <label className="f">Large</label>
            <input type="number" min={0} max={60} value={f.l} onChange={set('l', 1)} />
          </div>
        </div>
      )}
      {err && <div className="err">{err}</div>}
      <div className="row">
        {hub && (
          <button type="button" className="btn sm danger" onClick={del}>
            Delete hub
          </button>
        )}
        <span className="sp" />
        <button type="button" className="btn ghost" onClick={onClose}>
          Cancel
        </button>
        <button className="btn p">{hub ? 'Save' : 'Create hub'}</button>
      </div>
    </form>
  );
}
