'use client';
import { useMemo, useRef, useState } from 'react';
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
import { planSite, HORIZON } from '@/lib/plan';
import { jk, n0, pct, monthName, ymNow } from './util';
import { KIND_COLOR, SiteForm, PhaseRow } from './SiteForms';
import { YearsTable, PlanVsActual } from './SiteTables';

/** @typedef {import('@/lib/types').SiteRow} SiteRow */
/** @typedef {import('@/lib/types').Phase} Phase */
/** The phase fields an edit can change. */
/** @type {(keyof Phase)[]} */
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

/** @param {string} launch */
const monthsSince = (launch) => {
  const [y, m] = launch.split('-').map(Number);
  const [Y, M] = ymNow().split('-').map(Number);
  return (Y - y) * 12 + (M - m);
};

/** @param {{ initial: SiteRow[], initialSite: number | null }} props */
export default function Sites({ initial, initialSite }) {
  const router = useRouter();
  const [sites, setSites] = useState(initial);
  const [sid, setSid] = useState(
    initial.some((s) => s.id === initialSite) ? initialSite : initial[0]?.id,
  );
  const site = sites.find((s) => s.id === sid);
  // The phases as edited, by site id; they save a moment after each edit.
  const [draft, setDraft] = useState(
    /** @returns {Record<number, Phase[]>} */ () =>
      Object.fromEntries(initial.map((s) => [s.id, s.phases])),
  );
  const [modal, setModal] = useState(/** @type {'new' | 'edit' | null} */ (null));
  const [err, setErr] = useState('');
  const [view, setView] = useState('cash');
  const phases = (sid != null && draft[sid]) || [];
  const plan = useMemo(() => (site ? planSite(site, phases) : null), [site, phases]);
  const sitesRef = useRef(sites);
  sitesRef.current = sites;
  /** @param {Phase} a @param {Phase | undefined} b */
  const changed = (a, b) => !b || PF.some((k) => a[k] !== b[k]);
  // Phase edits save on their own a moment after you stop typing (and at once if you leave the page).
  // Only rows that differ from what the server last returned are sent.
  const phaseSave = useAutosave(
    phases,
    async (/** @type {Phase[]} */ rows) => {
      const saved = sitesRef.current.find((s) => s.id === rows[0]?.site_id)?.phases || [];
      for (const p of rows.filter((x) =>
        changed(
          x,
          saved.find((y) => y.id === x.id),
        ),
      )) {
        /** @type {{ phase: Phase }} */
        let r;
        try {
          r = await api(`/api/phases/${p.id}`, { method: 'PATCH', body: p });
          setErr('');
        } catch (x) {
          setErr(`${p.name || 'Phase'}: ${/** @type {Error} */ (x).message}`);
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
  /** @param {boolean} [newest] pick the newest site afterwards */
  const reload = async (newest) => {
    /** @type {{ sites: SiteRow[] }} */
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

  // plan is set whenever site is.
  if (!site || !plan)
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

  const id = site.id; // the same as sid once a site is shown
  /** @param {Phase} np */
  const setPhase = (np) =>
    setDraft((d) => ({ ...d, [id]: (d[id] || []).map((x) => (x.id === np.id ? np : x)) }));
  /** @param {Phase} p */
  const delPhase = async (p) => {
    if (!confirm(`Delete the phase "${p.name}"?`)) return;
    setErr('');
    try {
      await api(`/api/phases/${p.id}`, { method: 'DELETE' });
      reload();
    } catch (x) {
      setErr(/** @type {Error} */ (x).message);
    }
  };
  const addPhase = async () => {
    setErr('');
    try {
      await api(`/api/sites/${sid}/phases`, { body: {} });
      reload();
    } catch (x) {
      setErr(/** @type {Error} */ (x).message);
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
      setErr(/** @type {Error} */ (x).message);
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
    /** @type {Array<Array<string | number>>} */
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
          value={id}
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
        {view === 'years' && <YearsTable years={plan.years} />}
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
      {pa && <PlanVsActual pa={pa} color={site.color} />}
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
