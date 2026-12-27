'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PageHead, Card, Kpi, Chart, Modal, Empty } from '@pillar/core/ui';
import { api, signed } from '@pillar/core/fmt';
import { settle } from '@/lib/plan';
import { jk, pct, todayJm, ymNow, ymAdd, ymLabel } from './util';
import { StallForm, ParkForm } from './ParkForms';
import { SettlementTable, ClosedMonths } from './ParkTables';

/** @typedef {import('@/lib/types').ParkRow} ParkRow */
/** @typedef {import('@/lib/types').Stall} Stall */
/** @typedef {import('@/lib/types').Sale} Sale */
/** Which dialog is open: a park's settings (true for a new park) or a stall (true for a new stall). */
/** @typedef {{ park?: ParkRow | true, stall?: Stall | true } | null} ParkModal */

/** @param {Stall} s */
const dealText = (s) =>
  s.deal === 'rent'
    ? `${jk(s.rent_monthly)}/mo`
    : s.deal === 'share'
      ? `${s.share_pct}% of sales`
      : `${jk(s.rent_monthly)}/mo or ${s.share_pct}%`;

/** @param {string} ym @returns {[string, string]} */
const range = (ym) => {
  const [y, m] = ym.split('-').map(Number);
  return [`${ym}-01`, new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10)];
};

/**
 * @param {{ initial: ParkRow[], sites: import('@/lib/types').SiteRef[], initialPark: number | null }} props
 */
export default function Parks({ initial, sites, initialPark }) {
  const router = useRouter();
  const [parks, setParks] = useState(initial);
  const [pid, setPid] = useState(
    /** @type {number | null | undefined} */ (
      initial.some((p) => p.id === initialPark) ? initialPark : initial[0]?.id
    ),
  );
  const park = parks.find((p) => p.id === pid);
  const [ym, setYm] = useState(ymNow());
  const [sales, setSales] = useState(/** @type {Sale[]} */ ([]));
  const [prev, setPrev] = useState(/** @type {Sale[]} */ ([]));
  const [day, setDay] = useState(todayJm());
  // The day's takings as typed, by stall id.
  const [entry, setEntry] = useState(/** @type {Record<number, string>} */ ({}));
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [modal, setModal] = useState(/** @type {ParkModal} */ (null));
  const [loading, setLoading] = useState(false);
  /** @param {boolean} [newest] pick the newest park afterwards */
  const reloadParks = async (newest) => {
    /** @type {{ parks: ParkRow[] }} */
    const r = await api('/api/parks');
    setParks(r.parks);
    if (newest || !r.parks.some((p) => p.id === pid))
      setPid(
        r.parks.reduce(
          // a starts at 0 when picking the newest
          (a, p) => (newest ? Math.max(/** @type {number} */ (a), p.id) : (a ?? p.id)),
          /** @type {number | undefined} */ (newest ? 0 : undefined),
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
      setErr(/** @type {Error} */ (e).message);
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
    /** @type {Record<string, number>} */
    const m = {};
    for (const s of sales) m[s.day] = (m[s.day] || 0) + s.gross;
    const days = Object.keys(m).sort();
    return { labels: days.map((d) => d.slice(8)), values: days.map((d) => m[d]) };
  }, [sales]);

  // view is set whenever park is.
  if (!park || !view)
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
  /** @param {import('react').FormEvent} e */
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
      setErr(/** @type {Error} */ (x).message);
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
      setErr(/** @type {Error} */ (x).message);
    }
  };
  const reopen = async () => {
    if (!closed) return; // Reopen shows only for a closed month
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
      setErr(/** @type {Error} */ (x).message);
    }
  };
  /** @param {number} sid */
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
          value={park.id}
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
        <SettlementTable view={view} />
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
          <ClosedMonths settlements={park.settlements} onView={setYm} />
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
