'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PageHead, Card, Kpi, Chart, Modal, Empty } from '@pillar/core/ui';
import { api, signed } from '@pillar/core/fmt';
import { settle } from '@/lib/plan';
import { jmd, jk, n0, pct, todayJm, ymNow, ymAdd, ymLabel } from './util';

const DEAL = { rent: 'Fixed rent', share: 'Revenue share', greater: 'Greater of rent or share' };
const dealText = (s) =>
  s.deal === 'rent'
    ? `${jk(s.rent_monthly)}/mo`
    : s.deal === 'share'
      ? `${s.share_pct}% of sales`
      : `${jk(s.rent_monthly)}/mo or ${s.share_pct}%`;
const range = (ym) => {
  const [y, m] = ym.split('-').map(Number);
  return [`${ym}-01`, new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10)];
};

function StallForm({ stall, parkId, onDone, onClose }) {
  const [f, setF] = useState(
    stall || {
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
  const set = (k, n) => (e) => setF({ ...f, [k]: n ? +e.target.value : e.target.value });
  const save = async (e) => {
    e.preventDefault();
    setErr('');
    try {
      if (stall) await api(`/api/stalls/${stall.id}`, { method: 'PATCH', body: f });
      else await api(`/api/parks/${parkId}/stalls`, { body: f });
      onDone();
    } catch (x) {
      setErr(x.message);
    }
  };
  const del = async () => {
    if (!confirm(`Remove stall ${stall.code}?`)) return;
    setErr('');
    try {
      await api(`/api/stalls/${stall.id}`, { method: 'DELETE' });
      onDone();
    } catch (x) {
      setErr(x.message);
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
        {Object.entries(DEAL).map(([k, l]) => (
          <button
            type="button"
            key={k}
            className={f.deal === k ? 'on' : ''}
            onClick={() => setF({ ...f, deal: k })}
          >
            {l}
          </button>
        ))}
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
          ? 'Each period the park takes whichever is higher: the rent or the share of sales. Vendors are protected in slow months less than with a pure share, and the park shares the upside in busy ones.'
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

function ParkForm({ park, sites, onDone, onClose }) {
  const router = useRouter();
  const [f, setF] = useState(
    park
      ? {
          name: park.name,
          site_id: park.site_id || '',
          service_charge_monthly: park.service_charge_monthly,
        }
      : { name: '', site_id: '', service_charge_monthly: 15000, stalls: 8 },
  );
  const [err, setErr] = useState('');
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
      setErr(x.message);
    }
  };
  const del = async () => {
    if (!confirm(`Delete ${park.name}, its stalls, sales and settlements?`)) return;
    try {
      await api(`/api/parks/${park.id}`, { method: 'DELETE' });
      router.replace('/parks');
      onDone();
    } catch (x) {
      setErr(x.message);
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

export default function Parks({ initial, sites, initialPark }) {
  const router = useRouter();
  const [parks, setParks] = useState(initial);
  const [pid, setPid] = useState(
    initial.some((p) => p.id === initialPark) ? initialPark : initial[0]?.id,
  );
  const park = parks.find((p) => p.id === pid);
  const [ym, setYm] = useState(ymNow());
  const [sales, setSales] = useState([]);
  const [prev, setPrev] = useState([]);
  const [day, setDay] = useState(todayJm());
  const [entry, setEntry] = useState({});
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [modal, setModal] = useState(null);
  const [loading, setLoading] = useState(false);
  const reloadParks = async (newest) => {
    const r = await api('/api/parks');
    setParks(r.parks);
    if (newest || !r.parks.some((p) => p.id === pid))
      setPid(
        r.parks.reduce(
          (a, p) => (newest ? Math.max(a, p.id) : (a ?? p.id)),
          newest ? 0 : undefined,
        ),
      );
    router.refresh();
  };
  const loadSales = useCallback(async () => {
    if (!park) return;
    setLoading(true);
    try {
      const [a, b] = range(ym),
        [c, d] = range(ymAdd(ym, -1));
      const [x, y] = await Promise.all([
        api(`/api/parks/${park.id}/sales?from=${a}&to=${b}`),
        api(`/api/parks/${park.id}/sales?from=${c}&to=${d}`),
      ]);
      setSales(x.sales);
      setPrev(y.sales);
    } catch (e) {
      setErr(e.message);
    }
    setLoading(false);
  }, [park?.id, ym]); // eslint-disable-line
  useEffect(() => {
    loadSales();
  }, [loadSales]);
  // Prefill the entry grid with what's saved for the chosen day.
  useEffect(() => {
    if (day.slice(0, 7) !== ym) return;
    setEntry(
      Object.fromEntries(
        sales.filter((s) => s.day === day).map((s) => [s.stall_id, String(s.gross)]),
      ),
    );
  }, [day, sales, ym]);

  const closed = park?.settlements.find((s) => s.period === ym);
  const [from, to] = range(ym);
  const today = todayJm();
  const toEff = ym === today.slice(0, 7) ? today : to;
  const st = useMemo(
    () => (park ? (closed ? null : settle(park, park.stalls, sales, from, toEff)) : null),
    [park, sales, closed, from, toEff],
  );
  const view = closed
    ? closed.data
    : st && {
        ...st,
        rows: st.rows.map((r) => ({
          ...r,
          stall_id: r.stall.id,
          code: r.stall.code,
          vendor: r.stall.vendor_name,
          deal: r.stall.deal,
          rent_monthly: r.stall.rent_monthly,
          share_pct: r.stall.share_pct,
        })),
      };
  // Month to date is compared with the same days of last month; a full month with all of last month.
  const isMtd = ym === today.slice(0, 7);
  const prevYm = ymAdd(ym, -1);
  const prevSt = useMemo(() => {
    if (!park) return null;
    const [a, b] = range(prevYm);
    if (isMtd) {
      const cut = `${prevYm}-${today.slice(8)}` < b ? `${prevYm}-${today.slice(8)}` : b;
      return settle(
        park,
        park.stalls,
        prev.filter((s) => s.day <= cut),
        a,
        cut,
      );
    }
    const c = park.settlements.find((s) => s.period === prevYm);
    return c ? c.data : settle(park, park.stalls, prev, a, b);
  }, [park, prev, prevYm, isMtd, today]);
  const daily = useMemo(() => {
    const m = {};
    for (const s of sales) m[s.day] = (m[s.day] || 0) + s.gross;
    const days = Object.keys(m).sort();
    return { labels: days.map((d) => d.slice(8)), values: days.map((d) => m[d]) };
  }, [sales]);

  if (!park)
    return (
      <>
        <PageHead title="Vendor parks">
          <button className="btn p" onClick={() => setModal({ park: true })}>
            New park
          </button>
        </PageHead>
        <Empty title="No parks yet">Create a park and set its stalls and deals.</Empty>
        <Modal open={!!modal} onClose={() => setModal(null)} title="New park">
          {modal && (
            <ParkForm
              sites={sites}
              onDone={() => {
                setModal(null);
                reloadParks(true);
              }}
              onClose={() => setModal(null)}
            />
          )}
        </Modal>
      </>
    );

  const occupied = park.stalls.filter((s) => s.vendor_name);
  const saveDay = async (e) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      const rows = occupied.map((s) => ({ stall_id: s.id, gross: entry[s.id] ?? '' }));
      const r = await api(`/api/parks/${park.id}/sales`, { body: { day, rows } });
      setMsg(
        `Saved ${r.saved} stall${r.saved === 1 ? '' : 's'} for ${day}${r.cleared ? `, cleared ${r.cleared}` : ''}.`,
      );
      if (day.slice(0, 7) !== ym) setYm(day.slice(0, 7));
      else loadSales();
    } catch (x) {
      setErr(x.message);
    }
  };
  const close = async () => {
    if (
      !confirm(
        `Close ${ymLabel(ym)}? The statement is frozen and that month's sales can't be changed until you reopen it.`,
      )
    )
      return;
    setErr('');
    try {
      await api(`/api/parks/${park.id}/settlements`, { body: { period: ym } });
      reloadParks();
    } catch (x) {
      setErr(x.message);
    }
  };
  const reopen = async () => {
    if (
      !confirm(
        `Reopen ${ymLabel(ym)}? Its sales can be edited again and the statement will recalculate.`,
      )
    )
      return;
    try {
      await api(`/api/settlements/${closed.id}`, { method: 'DELETE' });
      reloadParks();
    } catch (x) {
      setErr(x.message);
    }
  };
  const mtd = (sid) => sales.filter((s) => s.stall_id === sid).reduce((a, s) => a + s.gross, 0);
  const canClose = !closed && to < today;
  const change = prevSt?.due ? (view.due - prevSt.due) / prevSt.due : null;

  return (
    <>
      <PageHead
        title="Vendor parks"
        sub={park.site_name ? `Part of ${park.site_name}` : 'Not linked to a site plan'}
      >
        <select
          value={pid}
          onChange={(e) => setPid(+e.target.value)}
          style={{ width: 'auto' }}
          aria-label="Park"
        >
          {parks.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <button className="btn ghost" onClick={() => setModal({ park: park })}>
          Settings
        </button>
        <button className="btn p" onClick={() => setModal({ park: true })}>
          New park
        </button>
      </PageHead>
      <div className="row month-nav">
        <button
          className="btn sm ghost"
          onClick={() => setYm(ymAdd(ym, -1))}
          aria-label="Previous month"
        >
          ‹
        </button>
        <b>{ymLabel(ym)}</b>
        <button
          className="btn sm ghost"
          onClick={() => setYm(ymAdd(ym, 1))}
          disabled={ym >= ymNow()}
          aria-label="Next month"
        >
          ›
        </button>
        {closed ? (
          <span className="tag ok">
            Closed {new Date(closed.closed_at).toLocaleDateString('en-JM')}
          </span>
        ) : ym === ymNow() ? (
          <span className="tag">Month to date</span>
        ) : (
          <span className="tag warn">Open</span>
        )}
        <span className="sp" />
        {loading && <span className="note">Loading…</span>}
      </div>
      <div className="grid g4" style={{ margin: '12px 0 16px' }}>
        <Kpi
          label="Vendor sales"
          value={jk(view.gross)}
          note={`${occupied.length} of ${park.stalls.length} stalls let`}
        />
        <Kpi
          label="Due to the park"
          value={jk(view.due)}
          note={
            change != null
              ? `${signed(change * 100, 0)}% vs ${isMtd ? `${ymLabel(prevYm)}, days 1–${+today.slice(8)}` : ymLabel(prevYm)}`
              : 'Deals plus service charges'
          }
          tone={change != null && change < 0 ? 'warn' : ''}
        />
        <Kpi
          label="Park's share of sales"
          value={view.gross ? pct(view.due / view.gross, 1) : '—'}
          note="All-in effective rate"
        />
        <Kpi
          label="Vendors keep"
          value={jk(view.vendorNet)}
          note={view.gross ? `${pct(view.vendorNet / view.gross)} of their sales` : ''}
        />
      </div>
      <div className="grid park-grid">
        <Card
          title="Stalls"
          right={
            <button className="btn sm ghost" onClick={() => setModal({ stall: true })}>
              Add stall
            </button>
          }
        >
          <div className="stalls">
            {park.stalls.map((s) => (
              <button
                key={s.id}
                type="button"
                className={'stall' + (s.vendor_name ? '' : ' empty')}
                onClick={() => setModal({ stall: s })}
              >
                <span className="row">
                  <b>{s.code}</b>
                  <span className="note">{s.size}</span>
                </span>
                {s.vendor_name ? (
                  <>
                    <span className="s-v">{s.vendor_name}</span>
                    <span className="note">{dealText(s)}</span>
                    <span className="s-m">{jk(mtd(s.id))}</span>
                  </>
                ) : (
                  <span className="note">Empty stall</span>
                )}
              </button>
            ))}
          </div>
        </Card>
        <Card
          title="Log a day's sales"
          sub="Vendors report their takings; leave a box blank if they didn't trade."
        >
          <form className="stack" onSubmit={saveDay}>
            <div className="row">
              <label className="f">Date</label>
              <input
                type="date"
                value={day}
                max={today}
                onChange={(e) => setDay(e.target.value)}
                style={{ width: 'auto' }}
              />
            </div>
            <div className="entry">
              {occupied.map((s) => (
                <label key={s.id} className="row">
                  <span className="e-name">
                    <b>{s.code}</b> {s.vendor_name}
                  </span>
                  <input
                    type="number"
                    min={0}
                    step={100}
                    value={entry[s.id] ?? ''}
                    onChange={(e) => setEntry({ ...entry, [s.id]: e.target.value })}
                    placeholder="—"
                  />
                </label>
              ))}
            </div>
            {err && <div className="err">{err}</div>}
            {msg && <div className="note ok-text">{msg}</div>}
            <button className="btn p" disabled={!occupied.length}>
              Save {day}
            </button>
          </form>
        </Card>
      </div>
      <Card
        title={`Settlement: ${ymLabel(ym)}`}
        sub={
          closed
            ? 'Closed and frozen. These are the figures sent to vendors.'
            : ym === ymNow()
              ? 'Month to date. Rent is prorated to the days so far.'
              : 'Draft. Close the month to freeze it.'
        }
        style={{ marginTop: 16 }}
        right={
          <div className="btns">
            <a className="btn sm ghost" href={`/api/parks/${park.id}/export?period=${ym}`}>
              CSV
            </a>
            {canClose && (
              <button className="btn sm p" onClick={close}>
                Close month
              </button>
            )}
            {closed && (
              <button className="btn sm ghost" onClick={reopen}>
                Reopen
              </button>
            )}
          </div>
        }
      >
        <div className="tbl-wrap">
          <table>
            <thead>
              <tr>
                <th>Stall</th>
                <th>Deal</th>
                <th>Days</th>
                <th>Sales</th>
                <th>Rent</th>
                <th>Share</th>
                <th>Park takes</th>
                <th>Service</th>
                <th>Due</th>
                <th>Vendor keeps</th>
              </tr>
            </thead>
            <tbody>
              {view.rows
                .filter((r) => r.vendor)
                .map((r) => (
                  <tr key={r.stall_id}>
                    <td>
                      <b>{r.code}</b> {r.vendor}
                    </td>
                    <td className="note">{DEAL[r.deal]}</td>
                    <td>{r.days}</td>
                    <td>{jmd(r.gross)}</td>
                    <td className={r.basis === 'rent' ? 'pick' : 'note'}>
                      {r.deal === 'share' ? '—' : jmd(r.rent)}
                    </td>
                    <td className={r.basis === 'share' ? 'pick' : 'note'}>
                      {r.deal === 'rent' ? '—' : jmd(r.share)}
                    </td>
                    <td>{jmd(r.take)}</td>
                    <td>{jmd(r.service)}</td>
                    <td>
                      <b>{jmd(r.due)}</b>
                    </td>
                    <td className={r.vendorNet < 0 ? 'neg' : ''}>{jmd(r.vendorNet)}</td>
                  </tr>
                ))}
              <tr className="tot">
                <td>Total</td>
                <td />
                <td />
                <td>{jmd(view.gross)}</td>
                <td />
                <td />
                <td>{jmd(view.take)}</td>
                <td>{jmd(view.service)}</td>
                <td>{jmd(view.due)}</td>
                <td>{jmd(view.vendorNet)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="note">
          Bold figures are what each greater-of deal was charged on. A negative "vendor keeps" means
          the vendor's sales didn't cover the rent and service charge.
        </p>
      </Card>
      {daily.values.length > 0 && (
        <Card title="Park sales by day" style={{ marginTop: 16 }}>
          <Chart
            kind="bar"
            labels={daily.labels}
            values={daily.values}
            color="#0f766e"
            yFmt={(v) => jk(v)}
            h={200}
          />
        </Card>
      )}
      {park.settlements.length > 0 && (
        <Card title="Closed months" style={{ marginTop: 16 }}>
          <div className="tbl-wrap">
            <table>
              <thead>
                <tr>
                  <th>Month</th>
                  <th>Sales</th>
                  <th>Due to park</th>
                  <th>Vendors keep</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {park.settlements.map((s) => (
                  <tr key={s.id}>
                    <td>{ymLabel(s.period)}</td>
                    <td>{jmd(s.data.gross)}</td>
                    <td>{jmd(s.data.due)}</td>
                    <td>{jmd(s.data.vendorNet)}</td>
                    <td>
                      <button className="btn sm ghost" onClick={() => setYm(s.period)}>
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      <Modal
        open={!!modal}
        onClose={() => setModal(null)}
        title={
          modal?.park
            ? modal.park === true
              ? 'New park'
              : 'Park settings'
            : modal?.stall === true
              ? 'Add stall'
              : `Stall ${modal?.stall?.code || ''}`
        }
      >
        {modal?.park && (
          <ParkForm
            park={modal.park === true ? null : modal.park}
            sites={sites}
            onDone={() => {
              const n = modal.park === true;
              setModal(null);
              reloadParks(n);
            }}
            onClose={() => setModal(null)}
          />
        )}
        {modal?.stall && (
          <StallForm
            stall={modal.stall === true ? null : modal.stall}
            parkId={park.id}
            onDone={() => {
              setModal(null);
              reloadParks();
            }}
            onClose={() => setModal(null)}
          />
        )}
      </Modal>
    </>
  );
}
