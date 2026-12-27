'use client';
// Site plans: the site form and one editable phase row.
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@pillar/core/fmt';
import { KINDS } from '@/lib/plan';

export const KIND_COLOR = {
  popup: '#f59e0b',
  park: '#0f766e',
  lockers: '#7c3aed',
  build: '#2563eb',
  other: '#64748b',
};

/** @param {{ site?: any, onDone: () => void, onClose: () => void }} props */
export function SiteForm({ site, onDone, onClose }) {
  const router = useRouter();
  const [f, setF] = useState(
    site || {
      name: '',
      location: '',
      area_sqft: 10000,
      growth_pct: 5,
      launch_date: new Date().toISOString().slice(0, 10),
      notes: '',
      color: '#0f766e',
    },
  );
  const [err, setErr] = useState('');
  const set = (k, n) => (e) => setF({ ...f, [k]: n ? +e.target.value : e.target.value });
  const save = async (e) => {
    e.preventDefault();
    setErr('');
    try {
      if (site) await api(`/api/sites/${site.id}`, { method: 'PATCH', body: f });
      else {
        const r = await api('/api/sites', { body: f });
        router.replace(`/?site=${r.id}`);
      }
      onDone();
    } catch (x) {
      setErr(x.message);
    }
  };
  return (
    <form className="stack" onSubmit={save}>
      <label className="f">Name</label>
      <input value={f.name} onChange={set('name')} required maxLength={100} />
      <div className="grid g2">
        <div className="stack">
          <label className="f">Location</label>
          <input value={f.location} onChange={set('location')} maxLength={120} />
        </div>
        <div className="stack">
          <label className="f">Area (sq ft)</label>
          <input type="number" min={0} value={f.area_sqft} onChange={set('area_sqft', 1)} />
        </div>
        <div className="stack">
          <label className="f">Month 1 starts</label>
          <input type="date" value={f.launch_date} onChange={set('launch_date')} />
        </div>
        <div className="stack">
          <label className="f">Yearly growth once open (%)</label>
          <input type="number" step={0.5} value={f.growth_pct} onChange={set('growth_pct', 1)} />
        </div>
      </div>
      <label className="f">Notes</label>
      <textarea rows={3} value={f.notes} onChange={set('notes')} maxLength={2000} />
      <div className="row">
        <label className="f">Colour</label>
        <input type="color" value={f.color} onChange={set('color')} style={{ width: 60 }} />
      </div>
      {err && <div className="err">{err}</div>}
      <div className="row">
        <span className="sp" />
        <button type="button" className="btn ghost" onClick={onClose}>
          Cancel
        </button>
        <button className="btn p">{site ? 'Save' : 'Create site'}</button>
      </div>
    </form>
  );
}

export function PhaseRow({ p, onChange, onDelete }) {
  const set = (k, n) => (e) =>
    onChange({ ...p, [k]: n ? (e.target.value === '' ? 0 : +e.target.value) : e.target.value });
  return (
    <tr>
      <td>
        <span className="dot" style={{ background: KIND_COLOR[p.kind] }} />{' '}
        <input
          value={p.name}
          onChange={set('name')}
          maxLength={80}
          className="w-name"
          aria-label="Phase name"
        />
      </td>
      <td>
        <select value={p.kind} onChange={set('kind')} aria-label="Kind">
          {Object.entries(KINDS).map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
      </td>
      <td>
        <input
          type="number"
          min={0}
          max={59}
          value={p.start_month + 1}
          onChange={(e) => onChange({ ...p, start_month: Math.max(0, +e.target.value - 1) })}
          className="w60"
          aria-label="Starts in month"
        />
      </td>
      <td>
        <input
          type="number"
          min={0}
          max={36}
          value={p.build_months}
          onChange={set('build_months', 1)}
          className="w60"
          aria-label="Build months"
        />
      </td>
      <td>
        <input
          type="number"
          min={0}
          step={100000}
          value={p.capex}
          onChange={set('capex', 1)}
          className="w110"
          aria-label="Capex"
        />
      </td>
      <td>
        <input
          type="number"
          min={0}
          step={10000}
          value={p.revenue_monthly}
          onChange={set('revenue_monthly', 1)}
          className="w110"
          aria-label="Revenue per month"
        />
      </td>
      <td>
        <input
          type="number"
          min={0}
          step={10000}
          value={p.opex_monthly}
          onChange={set('opex_monthly', 1)}
          className="w110"
          aria-label="Running cost per month"
        />
      </td>
      <td>
        <input
          type="number"
          min={1}
          max={36}
          value={p.ramp_months}
          onChange={set('ramp_months', 1)}
          className="w60"
          aria-label="Ramp months"
        />
      </td>
      <td>
        <input
          type="number"
          min={0}
          max={60}
          value={p.end_month}
          onChange={set('end_month', 1)}
          className="w60"
          aria-label="Ends after month (0 = runs on)"
        />
      </td>
      <td className="btns nowrap">
        <button type="button" className="btn sm ghost" onClick={onDelete} aria-label="Delete phase">
          ✕
        </button>
      </td>
    </tr>
  );
}
