'use client';
import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  PageHead,
  Card,
  Kpi,
  Chart,
  Modal,
  Empty,
  Tabs,
  useAutosave,
  SaveState,
} from '@pillar/core/ui';
import { api, toCSV, download } from '@pillar/core/fmt';
import { planSite, KINDS, HORIZON } from '@/lib/plan';
import { jmd, jk, n0, pct, monthName, ymNow } from './util';

const PF = [
  'name',
  'kind',
  'start_month',
  'build_months',
  'capex',
  'opex_monthly',
  'revenue_monthly',
  'ramp_months',
  'end_month',
];
const KIND_COLOR = {
  popup: '#f59e0b',
  park: '#0f766e',
  lockers: '#7c3aed',
  build: '#2563eb',
  other: '#64748b',
};
const monthsSince = (launch) => {
  const [y, m] = launch.split('-').map(Number);
  const [Y, M] = ymNow().split('-').map(Number);
  return (Y - y) * 12 + (M - m);
};

function SiteForm({ site, onDone, onClose }) {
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

function PhaseRow({ p, onChange, onDelete }) {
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

export default function Sites({ initial, initialSite }) {
  const router = useRouter();
  const [sites, setSites] = useState(initial);
  const [sid, setSid] = useState(
    initial.some((s) => s.id === initialSite) ? initialSite : initial[0]?.id,
  );
  const site = sites.find((s) => s.id === sid);
  const [draft, setDraft] = useState(() =>
    Object.fromEntries(initial.map((s) => [s.id, s.phases])),
  );
  const [modal, setModal] = useState(null);
  const [err, setErr] = useState('');
  const [view, setView] = useState('cash');
  const phases = draft[sid] || [];
  const plan = useMemo(() => (site ? planSite(site, phases) : null), [site, phases]);
  const sitesRef = useRef(sites);
  sitesRef.current = sites;
  const changed = (a, b) => !b || PF.some((k) => a[k] !== b[k]);
  // Phase edits save on their own a moment after you stop typing (and at once if you leave the page).
  // Only rows that differ from what the server last returned are sent.
  const phaseSave = useAutosave(
    phases,
    async (rows) => {
      const saved = sitesRef.current.find((s) => s.id === rows[0]?.site_id)?.phases || [];
      for (const p of rows.filter((x) =>
        changed(
          x,
          saved.find((y) => y.id === x.id),
        ),
      )) {
        let r;
        try {
          r = await api(`/api/phases/${p.id}`, { method: 'PATCH', body: p });
          setErr('');
        } catch (x) {
          setErr(`${p.name || 'Phase'}: ${x.message}`);
          throw x;
        }
        setSites((ss) =>
          ss.map((x) =>
            x.id === p.site_id
              ? { ...x, phases: x.phases.map((y) => (y.id === p.id ? r.phase : y)) }
              : x,
          ),
        );
        // Take the server's cleaned-up numbers unless the row was edited again meanwhile (names stay as typed).
        setDraft((d) => ({
          ...d,
          [p.site_id]: (d[p.site_id] || []).map((x) =>
            x.id === p.id && !changed(x, p) ? { ...r.phase, name: x.name } : x,
          ),
        }));
      }
    },
    [sid],
  );
  // Reloading keeps any row whose edit is still waiting to save.
  const reload = async (newest) => {
    const r = await api('/api/sites');
    setDraft((prev) =>
      Object.fromEntries(
        r.sites.map((s) => [
          s.id,
          s.phases.map((p) => {
            const d = prev[s.id]?.find((x) => x.id === p.id);
            const old = sitesRef.current
              .find((x) => x.id === s.id)
              ?.phases.find((x) => x.id === p.id);
            return d && old && changed(d, old) ? d : p;
          }),
        ]),
      ),
    );
    setSites(r.sites);
    if (newest) setSid(Math.max(...r.sites.map((x) => x.id)));
    router.refresh();
  };

  if (!site)
    return (
      <>
        <PageHead title="Site plans">
          <button className="btn p" onClick={() => setModal('new')}>
            New site
          </button>
        </PageHead>
        <Empty title="No sites yet">Add a site to plan its phases.</Empty>
        <Modal open={modal === 'new'} onClose={() => setModal(null)} title="New site">
          <SiteForm
            onDone={() => {
              setModal(null);
              reload(true);
            }}
            onClose={() => setModal(null)}
          />
        </Modal>
      </>
    );

  const setPhase = (np) =>
    setDraft((d) => ({ ...d, [sid]: (d[sid] || []).map((x) => (x.id === np.id ? np : x)) }));
  const delPhase = async (p) => {
    if (!confirm(`Delete the phase "${p.name}"?`)) return;
    setErr('');
    try {
      await api(`/api/phases/${p.id}`, { method: 'DELETE' });
      reload();
    } catch (x) {
      setErr(x.message);
    }
  };
  const addPhase = async () => {
    setErr('');
    try {
      await api(`/api/sites/${sid}/phases`, { body: {} });
      reload();
    } catch (x) {
      setErr(x.message);
    }
  };
  const delSite = async () => {
    if (!confirm(`Delete ${site.name} and its phases? Linked parks and hubs stay, unlinked.`))
      return;
    try {
      await api(`/api/sites/${sid}`, { method: 'DELETE' });
      const rest = sites.filter((s) => s.id !== sid);
      setSid(rest[0]?.id);
      reload();
    } catch (x) {
      setErr(x.message);
    }
  };

  const labels = plan.months.map((x) => monthName(site.launch_date, x.m));
  const elapsed = monthsSince(site.launch_date);
  // Plan vs actual for the parts of the site this app runs: vendor parks and locker hubs.
  const opPhases = phases.filter((p) => p.kind === 'park' || p.kind === 'lockers');
  const actualMonths = Object.keys(site.actual).sort();
  const pa = (() => {
    if (!opPhases.length && !actualMonths.length) return null;
    const n = Math.max(1, Math.min(HORIZON, elapsed + 1));
    const planRev = Array.from({ length: n }, (_, m) =>
      opPhases.reduce((a, p) => {
        const open = p.start_month + p.build_months;
        if (m < open) return a;
        const k = m - open;
        return (
          a +
          p.revenue_monthly *
            Math.min(1, (k + 1) / Math.max(1, p.ramp_months)) *
            Math.pow(1 + site.growth_pct / 100, Math.floor(k / 12))
        );
      }, 0),
    );
    const [y, mm] = site.launch_date.split('-').map(Number);
    const act = Array.from({ length: n }, (_, m) => {
      const d = new Date(Date.UTC(y, mm - 1 + m, 1)).toISOString().slice(0, 7);
      const a = site.actual[d];
      return a ? a.park + a.lockers : 0;
    });
    return { labels: labels.slice(0, n), planRev, act };
  })();

  const csv = () => {
    const rows = [['month', 'label', 'capex', 'revenue', 'running_costs', 'net', 'cumulative']];
    plan.months.forEach((x) =>
      rows.push([
        x.m + 1,
        labels[x.m],
        x.capex.toFixed(0),
        x.revenue.toFixed(0),
        x.opex.toFixed(0),
        x.net.toFixed(0),
        x.cum.toFixed(0),
      ]),
    );
    download(`${site.name.replace(/\W+/g, '-').toLowerCase()}-plan.csv`, toCSV(rows), 'text/csv');
  };

  return (
    <>
      <PageHead
        title="Site plans"
        sub={
          <>
            Phase a site from first activation to permanent build. Changes preview instantly and
            save automatically. <SaveState state={phaseSave} />
          </>
        }
      >
        <select
          value={sid}
          onChange={(e) => setSid(+e.target.value)}
          style={{ width: 'auto' }}
          aria-label="Site"
        >
          {sites.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <button className="btn ghost" onClick={() => setModal('edit')}>
          Edit site
        </button>
        <button className="btn p" onClick={() => setModal('new')}>
          New site
        </button>
      </PageHead>
      {site.notes && (
        <p className="note" style={{ marginTop: -6 }}>
          {site.location ? `${site.location} · ` : ''}
          {n0(site.area_sqft)} sq ft · {site.notes}
        </p>
      )}
      <div className="grid g4" style={{ marginBottom: 16 }}>
        <Kpi
          label="Total build cost"
          value={jk(plan.capex)}
          note={`${phases.length} phase${phases.length === 1 ? '' : 's'}`}
        />
        <Kpi
          label="Peak funding needed"
          value={jk(plan.peakFunding)}
          note="Lowest point of cumulative cash"
          tone={plan.peakFunding > plan.capex * 0.8 ? 'warn' : ''}
        />
        <Kpi
          label="Pays back"
          value={
            plan.neverNegative
              ? 'From the start'
              : plan.payback != null
                ? `Month ${plan.payback + 1}`
                : 'Not within 5 years'
          }
          note={
            plan.payback != null
              ? plan.firstEven != null
                ? `${labels[plan.payback]}. First broke even ${labels[plan.firstEven]}; a later build dipped cash below zero again.`
                : `${labels[plan.payback]}; cash stays positive after`
              : plan.firstEven != null
                ? `Broke even in ${labels[plan.firstEven]}, but a later phase pulls cash below zero again`
                : ''
          }
          tone={
            plan.neverNegative ? 'ok' : plan.payback == null ? 'bad' : plan.payback < 36 ? 'ok' : ''
          }
        />
        <Kpi
          label="Cash after 5 years"
          value={jk(plan.endCash)}
          note={plan.roi != null ? `${pct(plan.roi)} of build cost` : ''}
          tone={plan.endCash < 0 ? 'bad' : 'ok'}
        />
      </div>
      <Card
        title="Five-year cash flow"
        right={
          <div className="btns">
            <Tabs
              tabs={[
                ['cash', 'Cumulative'],
                ['monthly', 'Monthly'],
                ['years', 'By year'],
              ]}
              value={view}
              onChange={setView}
            />
            <button className="btn sm ghost" onClick={csv}>
              CSV
            </button>
          </div>
        }
      >
        {view === 'cash' && (
          <Chart
            kind="line"
            labels={labels}
            series={[
              {
                name: 'Cumulative cash',
                color: site.color,
                data: plan.months.map((x) => x.cum),
                area: true,
              },
            ]}
            refLines={[{ v: 0, label: '' }]}
            yFmt={(v) => jk(v)}
            maxTicks={10}
          />
        )}
        {view === 'monthly' && (
          <Chart
            kind="bar"
            labels={labels}
            stacks={[
              {
                name: 'Operating profit',
                color: '#0f766e',
                data: plan.months.map((x) => x.revenue - x.opex),
              },
              { name: 'Build spend', color: '#dc2626', data: plan.months.map((x) => -x.capex) },
            ]}
            yFmt={(v) => jk(v)}
          />
        )}
        {view === 'years' && (
          <div className="tbl-wrap">
            <table>
              <thead>
                <tr>
                  <th />
                  <th>Revenue</th>
                  <th>Running costs</th>
                  <th>Build spend</th>
                  <th>Net</th>
                </tr>
              </thead>
              <tbody>
                {plan.years.map((y, i) => (
                  <tr key={i}>
                    <td>Year {i + 1}</td>
                    <td>{jmd(y.revenue)}</td>
                    <td>{jmd(y.opex)}</td>
                    <td>{jmd(y.capex)}</td>
                    <td className={y.net < 0 ? 'neg' : ''}>{jmd(y.net)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Card
        title="Phases"
        sub="Months count from the site's month 1. Revenue ramps up evenly over the ramp months after the build. An end month of 0 means the phase runs on."
        style={{ marginTop: 16 }}
        right={
          <button className="btn sm ghost" onClick={addPhase}>
            Add phase
          </button>
        }
      >
        <div className="gantt">
          {phases.map((p) => {
            const s = p.start_month,
              b = p.build_months,
              e = p.end_month || HORIZON;
            return (
              <div key={p.id} className="g-row">
                <span className="g-name">{p.name}</span>
                <div className="g-track">
                  {b > 0 && (
                    <i
                      className="g-build"
                      style={{
                        left: `${(s / HORIZON) * 100}%`,
                        width: `${(b / HORIZON) * 100}%`,
                        background: KIND_COLOR[p.kind],
                      }}
                    />
                  )}
                  <i
                    className="g-run"
                    style={{
                      left: `${((s + b) / HORIZON) * 100}%`,
                      width: `${(Math.max(0, Math.min(HORIZON, e) - s - b) / HORIZON) * 100}%`,
                      background: KIND_COLOR[p.kind],
                    }}
                  />
                  {elapsed >= 0 && elapsed < HORIZON && (
                    <b
                      className="g-now"
                      style={{ left: `${((elapsed + 0.5) / HORIZON) * 100}%` }}
                    />
                  )}
                </div>
              </div>
            );
          })}
          <div className="g-row note">
            <span className="g-name" />
            <div className="g-axis">
              {[0, 12, 24, 36, 48].map((m) => (
                <span key={m} style={{ left: `${(m / HORIZON) * 100}%` }}>
                  {labels[m]}
                </span>
              ))}
            </div>
          </div>
          <p className="note">Hatched: building. Solid: open. The line marks this month.</p>
        </div>
        <div className="tbl-wrap">
          <table className="phases">
            <thead>
              <tr>
                <th>Phase</th>
                <th>Kind</th>
                <th>Starts (month)</th>
                <th>Build (months)</th>
                <th>Build cost J$</th>
                <th>Revenue J$/mo</th>
                <th>Running J$/mo</th>
                <th>Ramp (months)</th>
                <th>Ends after</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {phases.map((p) => (
                <PhaseRow key={p.id} p={p} onChange={setPhase} onDelete={() => delPhase(p)} />
              ))}
            </tbody>
          </table>
        </div>
        {err && (
          <div className="err" style={{ marginTop: 8 }}>
            {err}
          </div>
        )}
      </Card>
      {pa && (
        <Card
          title="Plan vs actual: park and lockers"
          sub="Actual is what this app has recorded for the vendor parks and locker hubs linked to this site: the park's take and service charges, plus locker fees."
          style={{ marginTop: 16 }}
          right={
            <div className="btns">
              <Link className="btn sm ghost" href="/parks">
                Parks
              </Link>
              <Link className="btn sm ghost" href="/lockers">
                Lockers
              </Link>
            </div>
          }
        >
          {pa.act.some((v) => v > 0) ? (
            <Chart
              kind="line"
              labels={pa.labels}
              series={[
                { name: 'Planned revenue', color: '#94a3b8', data: pa.planRev, dash: true },
                { name: 'Actual income', color: site.color, data: pa.act },
              ]}
              yFmt={(v) => jk(v)}
            />
          ) : (
            <p className="note">
              No park sales or locker fees are linked to this site yet. Link a park or hub to this
              site from its settings.
            </p>
          )}
          {pa.act.length > 1 && (
            <p className="note">
              The current month is still in progress, so its actual is partial.
            </p>
          )}
        </Card>
      )}
      <div className="row" style={{ marginTop: 16 }}>
        <span className="sp" />
        <button className="btn sm danger" onClick={delSite}>
          Delete site
        </button>
      </div>
      <Modal
        open={!!modal}
        onClose={() => setModal(null)}
        title={modal === 'edit' ? 'Edit site' : 'New site'}
      >
        {modal && (
          <SiteForm
            site={modal === 'edit' ? site : null}
            onDone={() => {
              const n = modal === 'new';
              setModal(null);
              reload(n);
            }}
            onClose={() => setModal(null)}
          />
        )}
      </Modal>
    </>
  );
}
