'use client';
// Vendor parks: the stall and park forms shown in the settings dialog.
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@pillar/core/fmt';
/** @typedef {import('@/lib/types').Stall} Stall */
/** @typedef {import('@/lib/types').Deal} Deal */
/** @typedef {import('react').ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>} FieldChange */
/** A stall's fields while they are edited. */
/** @typedef {Omit<Stall, 'id' | 'park_id'> & { id?: number }} StallDraft */
/** A park's fields while they are edited; site_id is '' when not linked. */
/** @typedef {{ name: string, site_id: number | string, service_charge_monthly: number, stalls?: number }} ParkDraft */

/** @type {Record<Deal, string>} */
export const DEAL = {
  rent: 'Fixed rent',
  share: 'Revenue share',
  greater: 'Greater of rent or share',
};

/** @param {{ stall?: Stall | null, parkId: number, onDone: () => void, onClose: () => void }} props */
export function StallForm({ stall, parkId, onDone, onClose }) {
  const [f, setF] = useState(
    /** @type {StallDraft} */ (stall) || {
      code: '',
      size: 'Medium',
      vendor_name: '',
      category: '',
      deal: 'greater',
      rent_monthly: 60000,
      share_pct: 12,
    },
  );
  const [err, setErr] = useState('');
  /** @param {keyof StallDraft} k @param {1} [n] read the field as a number */
  const set = (k, n) => (/** @type {FieldChange} */ e) =>
    setF({ ...f, [k]: n ? +e.target.value : e.target.value });
  /** @param {import('react').FormEvent} e */
  const save = async (e) => {
    e.preventDefault();
    setErr('');
    try {
      if (stall) await api(`/api/stalls/${stall.id}`, { method: 'PATCH', body: f });
      else await api(`/api/parks/${parkId}/stalls`, { body: f });
      onDone();
    } catch (x) {
      setErr(/** @type {Error} */ (x).message);
    }
  };
  const del = async () => {
    if (!stall) return; // only an existing stall has a Remove button
    if (!confirm(`Remove stall ${stall.code}?`)) return;
    setErr('');
    try {
      await api(`/api/stalls/${stall.id}`, { method: 'DELETE' });
      onDone();
    } catch (x) {
      setErr(/** @type {Error} */ (x).message);
    }
  };
  return (
    <form className="stack" onSubmit={save}>
      <div className="grid g2">
        <div className="stack">
          <label className="f">Stall code</label>
          <input value={f.code} onChange={set('code')} maxLength={8} required placeholder="A1" />
        </div>
        <div className="stack">
          <label className="f">Size</label>
          <select value={f.size} onChange={set('size')}>
            {['Small', 'Medium', 'Large'].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        <div className="stack">
          <label className="f">Vendor (blank = empty stall)</label>
          <input value={f.vendor_name} onChange={set('vendor_name')} maxLength={80} />
        </div>
        <div className="stack">
          <label className="f">What they sell</label>
          <input value={f.category} onChange={set('category')} maxLength={40} />
        </div>
      </div>
      <label className="f">Deal</label>
      <div className="seg">
        {
          /** @type {[Deal, string][]} */ (Object.entries(DEAL)).map(([k, l]) => (
            <button
              type="button"
              key={k}
              className={f.deal === k ? 'on' : ''}
              onClick={() => setF({ ...f, deal: k })}
            >
              {l}
            </button>
          ))
        }
      </div>
      <div className="grid g2">
        {f.deal !== 'share' && (
          <div className="stack">
            <label className="f">Monthly rent (J$)</label>
            <input
              type="number"
              min={0}
              step={1000}
              value={f.rent_monthly}
              onChange={set('rent_monthly', 1)}
            />
          </div>
        )}
        {f.deal !== 'rent' && (
          <div className="stack">
            <label className="f">Share of sales (%)</label>
            <input
              type="number"
              min={0}
              max={60}
              step={0.5}
              value={f.share_pct}
              onChange={set('share_pct', 1)}
            />
          </div>
        )}
      </div>
      <p className="note">
        {f.deal === 'greater'
          ? 'Each period the park takes whichever is higher: the rent or the share of sales. ' +
            'Vendors are protected in slow months less than with a pure share, and the park shares ' +
            'the upside in busy ones.'
          : f.deal === 'share'
            ? 'The park takes a share of everything the vendor sells, so a slow month costs both sides.'
            : 'The vendor pays the same rent whatever they sell.'}
      </p>
      {err && <div className="err">{err}</div>}
      <div className="row">
        {stall && (
          <button type="button" className="btn sm danger" onClick={del}>
            Remove stall
          </button>
        )}
        <span className="sp" />
        <button type="button" className="btn ghost" onClick={onClose}>
          Cancel
        </button>
        <button className="btn p">{stall ? 'Save' : 'Add stall'}</button>
      </div>
    </form>
  );
}

/**
 * @param {{ park?: import('@/lib/types').Park | null, sites: import('@/lib/types').SiteRef[],
 *   onDone: () => void, onClose: () => void }} props
 */
export function ParkForm({ park, sites, onDone, onClose }) {
  const router = useRouter();
  const [f, setF] = useState(
    /** @type {ParkDraft} */ (
      park
        ? {
            name: park.name,
            site_id: park.site_id || '',
            service_charge_monthly: park.service_charge_monthly,
          }
        : { name: '', site_id: '', service_charge_monthly: 15000, stalls: 8 }
    ),
  );
  const [err, setErr] = useState('');
  /** @param {import('react').FormEvent} e */
  const save = async (e) => {
    e.preventDefault();
    setErr('');
    try {
      if (park) await api(`/api/parks/${park.id}`, { method: 'PATCH', body: f });
      else {
        const r = await api('/api/parks', { body: f });
        router.replace(`/parks?park=${r.id}`);
      }
      onDone();
    } catch (x) {
      setErr(/** @type {Error} */ (x).message);
    }
  };
  const del = async () => {
    if (!park) return; // only an existing park has a Delete button
    if (!confirm(`Delete ${park.name}, its stalls, sales and settlements?`)) return;
    try {
      await api(`/api/parks/${park.id}`, { method: 'DELETE' });
      router.replace('/parks');
      onDone();
    } catch (x) {
      setErr(/** @type {Error} */ (x).message);
    }
  };
  return (
    <form className="stack" onSubmit={save}>
      <label className="f">Name</label>
      <input
        value={f.name}
        onChange={(e) => setF({ ...f, name: e.target.value })}
        required
        maxLength={80}
      />
      <label className="f">Site (for plan vs actual)</label>
      <select value={f.site_id} onChange={(e) => setF({ ...f, site_id: e.target.value })}>
        <option value="">Not linked</option>
        {sites.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </select>
      <label className="f">Service charge per occupied stall (J$ a month)</label>
      <input
        type="number"
        min={0}
        step={1000}
        value={f.service_charge_monthly}
        onChange={(e) => setF({ ...f, service_charge_monthly: +e.target.value })}
      />
      <p className="note">
        Covers shared costs such as security, cleaning, water and seating. It is charged on top of
        the deal.
      </p>
      {!park && (
        <>
          <label className="f">Stalls to start with</label>
          <input
            type="number"
            min={1}
            max={40}
            value={f.stalls}
            onChange={(e) => setF({ ...f, stalls: +e.target.value })}
          />
        </>
      )}
      {err && <div className="err">{err}</div>}
      <div className="row">
        {park && (
          <button type="button" className="btn sm danger" onClick={del}>
            Delete park
          </button>
        )}
        <span className="sp" />
        <button type="button" className="btn ghost" onClick={onClose}>
          Cancel
        </button>
        <button className="btn p">{park ? 'Save' : 'Create park'}</button>
      </div>
    </form>
  );
}
