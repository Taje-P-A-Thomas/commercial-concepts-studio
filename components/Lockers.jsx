'use client';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PageHead, Card, Kpi, Chart, Modal, Empty } from '@pillar/core/ui';
import { api } from '@pillar/core/fmt';
import { lockerFees } from '@/lib/plan';
import { jmd, jk, n0, pct, ago, when } from './util';

function HubForm({ hub, sites, onDone, onClose }) {
  const router = useRouter();
  const [f, setF] = useState(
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
        },
  );
  const [err, setErr] = useState('');
  const set = (k, n) => (e) => setF({ ...f, [k]: n ? +e.target.value : e.target.value });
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
      setErr(x.message);
    }
  };
  const del = async () => {
    if (!confirm(`Delete ${hub.name} and its history?`)) return;
    setErr('');
    try {
      await api(`/api/hubs/${hub.id}`, { method: 'DELETE' });
      router.replace('/lockers');
      onDone(true);
    } catch (x) {
      setErr(x.message);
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

export default function Lockers({ hubs: initialHubs, sites, initialHub }) {
  const router = useRouter();
  const [hubs, setHubs] = useState(initialHubs);
  const [hid, setHid] = useState(
    initialHubs.some((h) => h.id === initialHub) ? initialHub : initialHubs[0]?.id,
  );
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  const [modal, setModal] = useState(null);
  const [sel, setSel] = useState(null);
  const [drop, setDrop] = useState({ recipient: '', phone4: '', courier: '', size: 'S' });
  const [dropRes, setDropRes] = useState(null);
  const [pick, setPick] = useState({ locker: '', code: '' });
  const [pickRes, setPickRes] = useState(null);
  const load = useCallback(async () => {
    if (!hid) return;
    try {
      setD(await api(`/api/hubs/${hid}`));
    } catch (x) {
      setErr(x.message);
    }
  }, [hid]);
  useEffect(() => {
    setD(null);
    setSel(null);
    setDropRes(null);
    setPickRes(null);
    load();
  }, [load]);
  const reloadHubs = async (pickNewest) => {
    const r = await api('/api/hubs');
    setHubs(r.hubs);
    if (pickNewest === true) setHid(Math.max(...r.hubs.map((h) => h.id)));
    else if (!r.hubs.some((h) => h.id === hid)) setHid(r.hubs[0]?.id);
    else load();
    router.refresh();
  };

  if (!hubs.length)
    return (
      <>
        <PageHead title="Locker hubs">
          <button className="btn p" onClick={() => setModal('new')}>
            New hub
          </button>
        </PageHead>
        <Empty title="No hubs yet">Create a hub to start taking parcels.</Empty>
        <Modal open={!!modal} onClose={() => setModal(null)} title="New hub">
          <HubForm
            sites={sites}
            onDone={() => {
              setModal(null);
              reloadHubs(true);
            }}
            onClose={() => setModal(null)}
          />
        </Modal>
      </>
    );
  if (!d) return <PageHead title="Locker hubs" sub="Loading…" />;

  const { hub, lockers, waiting, recent, daily, stats } = d;
  const byLocker = Object.fromEntries(waiting.map((p) => [p.locker_id, p]));
  const usable = lockers.filter((l) => l.status === 'ok').length,
    busy = waiting.length;
  const overdue = waiting.filter((p) => lockerFees(hub, p.dropped_at).lateDays > 0);
  const fees30 = daily.reduce((a, x) => a + x.fees, 0),
    drops30 = daily.reduce((a, x) => a + x.drops, 0);
  const cost30 = hub.rent_monthly + hub.power_monthly;
  const selL = sel && lockers.find((l) => l.id === sel);
  const selP = selL && byLocker[selL.id];

  const doDrop = async (e) => {
    e.preventDefault();
    setErr('');
    setDropRes(null);
    try {
      const r = await api(`/api/hubs/${hub.id}/drop`, { body: drop });
      setDropRes(r);
      setDrop({ recipient: '', phone4: '', courier: drop.courier, size: 'S' });
      load();
    } catch (x) {
      setErr(x.message);
    }
  };
  const doPick = async (e) => {
    e.preventDefault();
    setErr('');
    setPickRes(null);
    try {
      const r = await api(`/api/hubs/${hub.id}/pickup`, { body: pick });
      setPickRes(r);
      if (r.ok) {
        setPick({ locker: '', code: '' });
        load();
      }
    } catch (x) {
      setPickRes({ ok: false, message: x.message });
    }
  };
  const act = async (p, action) => {
    if (
      action === 'return' &&
      !confirm(`Send ${p.ref} back to ${p.courier || 'the courier'}? The locker is freed.`)
    )
      return;
    setErr('');
    try {
      const r = await api(`/api/parcels/${p.id}`, { body: { action } });
      if (r.code)
        setDropRes({
          reissued: true,
          code: r.code,
          locker: lockers.find((l) => l.id === p.locker_id)?.label,
          parcel: p,
        });
      load();
    } catch (x) {
      setErr(x.message);
    }
  };
  const toggle = async (l) => {
    setErr('');
    try {
      await api(`/api/lockers/${l.id}`, {
        method: 'PATCH',
        body: { status: l.status === 'ok' ? 'out' : 'ok' },
      });
      load();
    } catch (x) {
      setErr(x.message);
    }
  };

  return (
    <>
      <PageHead
        title="Locker hubs"
        sub={(() => {
          const sn = (sites.find((s) => s.id === hub.site_id) || {}).name;
          return (
            [hub.location, sn && sn !== hub.location ? `part of ${sn}` : '']
              .filter(Boolean)
              .join(' · ') || 'Smart parcel lockers'
          );
        })()}
      >
        <select
          value={hid}
          onChange={(e) => setHid(+e.target.value)}
          style={{ width: 'auto' }}
          aria-label="Hub"
        >
          {hubs.map((h) => (
            <option key={h.id} value={h.id}>
              {h.name}
            </option>
          ))}
        </select>
        <button className="btn ghost" onClick={() => setModal('edit')}>
          Settings
        </button>
        <button className="btn p" onClick={() => setModal('new')}>
          New hub
        </button>
      </PageHead>
      <div className="grid g4" style={{ marginBottom: 16 }}>
        <Kpi
          label="In use now"
          value={`${busy} / ${usable}`}
          note={`${pct(usable ? busy / usable : 0)} full${lockers.length > usable ? `, ${lockers.length - usable} out of service` : ''}`}
          tone={usable && busy / usable > 0.85 ? 'warn' : ''}
        />
        <Kpi
          label="Waiting past free days"
          value={n0(overdue.length)}
          note={`Free for ${hub.free_days} day${hub.free_days === 1 ? '' : 's'}, then ${jmd(hub.price_hold_day)} a day`}
          tone={overdue.length ? 'warn' : ''}
        />
        <Kpi
          label="Fees, last 30 days"
          value={jk(fees30)}
          note={`${n0(drops30)} drops · ${n0(drops30 / 30)} a day`}
        />
        <Kpi
          label="After rent and power"
          value={jk(fees30 - cost30)}
          note={`Costs ${jk(cost30)} a month`}
          tone={fees30 - cost30 < 0 ? 'bad' : 'ok'}
        />
      </div>
      {err && (
        <div className="err" style={{ marginBottom: 12 }}>
          {err}
        </div>
      )}
      <div className="grid lk-grid">
        <Card title="Lockers" sub="Tap a locker for details. Amber: waiting past the free days.">
          {['S', 'M', 'L'].map((sz) => {
            const ls = lockers.filter((l) => l.size === sz);
            if (!ls.length) return null;
            return (
              <div key={sz} className="lk-size">
                <div className="note">{sz === 'S' ? 'Small' : sz === 'M' ? 'Medium' : 'Large'}</div>
                <div className={`lk-row ${sz}`}>
                  {ls.map((l) => {
                    const p = byLocker[l.id];
                    const late = p && lockerFees(hub, p.dropped_at).lateDays > 0;
                    return (
                      <button
                        key={l.id}
                        type="button"
                        className={
                          'lk' +
                          (l.status === 'out' ? ' out' : p ? (late ? ' late' : ' full') : '') +
                          (sel === l.id ? ' sel' : '')
                        }
                        onClick={() => setSel(sel === l.id ? null : l.id)}
                        title={
                          p
                            ? `${p.recipient}, ${ago(p.dropped_at)}`
                            : l.status === 'out'
                              ? 'Out of service'
                              : 'Free'
                        }
                      >
                        {l.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
          <div className="row note legend-row">
            <span>
              <i className="lk-key" /> Free
            </span>
            <span>
              <i className="lk-key full" /> In use
            </span>
            <span>
              <i className="lk-key late" /> Overdue
            </span>
            <span>
              <i className="lk-key out" /> Out of service
            </span>
          </div>
          {selL && (
            <div className="lk-detail">
              <div className="row">
                <b>Locker {selL.label}</b>
                <span className="sp" />
                <button className="btn sm ghost" onClick={() => toggle(selL)} disabled={!!selP}>
                  {selL.status === 'ok' ? 'Mark out of service' : 'Back in service'}
                </button>
              </div>
              {selP ? (
                (() => {
                  const f = lockerFees(hub, selP.dropped_at);
                  return (
                    <div className="stack" style={{ gap: 4, marginTop: 6 }}>
                      <span>
                        {selP.recipient}
                        {selP.phone4 && <span className="note"> · phone ends {selP.phone4}</span>}
                      </span>
                      <span className="note">
                        {selP.courier || 'Courier not recorded'} · ref {selP.ref} · dropped{' '}
                        {when(selP.dropped_at)} ({ago(selP.dropped_at)} ago)
                      </span>
                      {f.lateDays > 0 && (
                        <span className="warn-text">
                          {f.lateDays} day{f.lateDays > 1 ? 's' : ''} overdue: {jmd(f.overdue)} due
                          at pickup
                        </span>
                      )}
                      {selP.tries >= 5 && (
                        <span className="neg">Locked after 5 wrong codes. Issue a new code.</span>
                      )}
                      <div className="btns">
                        <button className="btn sm ghost" onClick={() => act(selP, 'reissue')}>
                          Issue new code
                        </button>
                        <button className="btn sm ghost" onClick={() => act(selP, 'return')}>
                          Return to courier
                        </button>
                      </div>
                    </div>
                  );
                })()
              ) : (
                <p className="note">{selL.status === 'out' ? 'Out of service.' : 'Empty.'}</p>
              )}
            </div>
          )}
        </Card>
        <div className="stack" style={{ gap: 16 }}>
          <Card
            title="Courier drop-off"
            sub={`The hub picks the smallest free locker that fits. Courier fee ${jmd(hub.price_drop)}.`}
          >
            <form className="stack" onSubmit={doDrop}>
              <div className="grid g2">
                <div className="stack">
                  <label className="f">Recipient</label>
                  <input
                    value={drop.recipient}
                    onChange={(e) => setDrop({ ...drop, recipient: e.target.value })}
                    required
                    maxLength={80}
                  />
                </div>
                <div className="stack">
                  <label className="f">Phone ends in</label>
                  <input
                    value={drop.phone4}
                    onChange={(e) =>
                      setDrop({ ...drop, phone4: e.target.value.replace(/\D/g, '').slice(0, 4) })
                    }
                    inputMode="numeric"
                    placeholder="1234"
                  />
                </div>
                <div className="stack">
                  <label className="f">Courier</label>
                  <input
                    value={drop.courier}
                    onChange={(e) => setDrop({ ...drop, courier: e.target.value })}
                    maxLength={40}
                  />
                </div>
                <div className="stack">
                  <label className="f">Parcel size</label>
                  <div className="seg">
                    {['S', 'M', 'L'].map((s) => (
                      <button
                        type="button"
                        key={s}
                        className={drop.size === s ? 'on' : ''}
                        onClick={() => setDrop({ ...drop, size: s })}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <button className="btn p">Assign a locker</button>
            </form>
            {dropRes && (
              <div className="callout code-box">
                <div>
                  {dropRes.reissued ? 'New code' : 'Placed in locker'} <b>{dropRes.locker}</b>
                  {dropRes.reissued ? ` for ${dropRes.parcel.recipient}` : ''}. Pickup code:
                </div>
                <div className="code">{dropRes.code}</div>
                <div className="note">
                  In a live service this code would be texted to the recipient. It is shown once
                  here and stored only as a hash.
                </div>
              </div>
            )}
          </Card>
          <Card title="Recipient pickup">
            <form className="row" onSubmit={doPick} style={{ flexWrap: 'wrap' }}>
              <input
                value={pick.locker}
                onChange={(e) => setPick({ ...pick, locker: e.target.value.toUpperCase() })}
                placeholder="Locker, e.g. S03"
                maxLength={6}
                style={{ width: 130 }}
                aria-label="Locker"
              />
              <input
                value={pick.code}
                onChange={(e) =>
                  setPick({ ...pick, code: e.target.value.replace(/\D/g, '').slice(0, 6) })
                }
                placeholder="6-digit code"
                inputMode="numeric"
                className="mono"
                style={{ width: 130 }}
                aria-label="Code"
              />
              <button className="btn p" disabled={!pick.locker || pick.code.length !== 6}>
                Open locker
              </button>
            </form>
            {pickRes &&
              (pickRes.ok ? (
                <div className="callout ok-box" style={{ marginTop: 10 }}>
                  Opened for {pickRes.recipient}. Held {pickRes.heldDays} days
                  {pickRes.overdue > 0
                    ? `: ${pickRes.lateDays} day${pickRes.lateDays > 1 ? 's' : ''} late, ${jmd(pickRes.overdue)} to pay.`
                    : ', nothing to pay.'}
                </div>
              ) : (
                <div className="err" style={{ marginTop: 10 }}>
                  {pickRes.message}
                </div>
              ))}
          </Card>
        </div>
      </div>
      <div className="grid g2" style={{ marginTop: 16, alignItems: 'start' }}>
        <Card title="Drops and lockers in use, last 30 days">
          <Chart
            kind="line"
            labels={daily.map((x) => x.day.slice(5))}
            series={[
              { name: 'Drops', color: hub.color, data: daily.map((x) => x.drops) },
              { name: 'In use at day end', color: '#f59e0b', data: daily.map((x) => x.occupied) },
            ]}
            refLines={[{ v: usable, label: 'Lockers' }]}
            yFmt={(v) => n0(v)}
            yMin={0}
          />
          <p className="note">
            Average wait before pickup:{' '}
            {stats.dwell != null ? `${stats.dwell.toFixed(1)} days` : '—'}.{' '}
            {stats.late_share != null
              ? `${pct(stats.late_share)} of pickups paid an overdue fee.`
              : ''}{' '}
            {stats.returned ? `${stats.returned} returned to couriers.` : ''}
          </p>
        </Card>
        <Card title={`Waiting (${waiting.length})`}>
          {waiting.length ? (
            <div className="tbl-wrap scroll">
              <table>
                <thead>
                  <tr>
                    <th>Locker</th>
                    <th>Recipient</th>
                    <th>Waiting</th>
                    <th>Due now</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {[...waiting]
                    .reverse()
                    .sort((a, b) => new Date(a.dropped_at) - new Date(b.dropped_at))
                    .map((p) => {
                      const f = lockerFees(hub, p.dropped_at);
                      const L = lockers.find((l) => l.id === p.locker_id);
                      return (
                        <tr key={p.id}>
                          <td>
                            <b>{L?.label}</b>
                          </td>
                          <td>
                            {p.recipient}
                            <div className="note">{p.courier}</div>
                          </td>
                          <td>{ago(p.dropped_at)}</td>
                          <td className={f.overdue ? 'warn-text' : 'note'}>
                            {f.overdue ? jmd(f.overdue) : 'Free'}
                          </td>
                          <td className="btns nowrap">
                            <button className="btn sm ghost" onClick={() => act(p, 'reissue')}>
                              New code
                            </button>
                            {f.lateDays >= 4 && (
                              <button className="btn sm ghost" onClick={() => act(p, 'return')}>
                                Return
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="note">Every locker is empty.</p>
          )}
        </Card>
      </div>
      <Card title="Recently collected or returned" style={{ marginTop: 16 }}>
        {recent.length ? (
          <div className="tbl-wrap">
            <table>
              <thead>
                <tr>
                  <th>Locker</th>
                  <th>Recipient</th>
                  <th>Courier</th>
                  <th>Dropped</th>
                  <th>Left</th>
                  <th>Fees</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((p) => (
                  <tr key={p.id}>
                    <td>{p.label || '—'}</td>
                    <td>{p.recipient}</td>
                    <td className="note">{p.courier}</td>
                    <td className="note">{when(p.dropped_at)}</td>
                    <td>
                      {p.status === 'returned' ? (
                        <span className="tag warn">Returned</span>
                      ) : (
                        when(p.closed_at)
                      )}
                    </td>
                    <td>
                      {jmd(p.fee_drop + p.fee_overdue)}
                      {p.fee_overdue > 0 && (
                        <span className="note"> incl. {jmd(p.fee_overdue)} late</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="note">Nothing yet.</p>
        )}
      </Card>
      <Modal
        open={!!modal}
        onClose={() => setModal(null)}
        title={modal === 'edit' ? 'Hub settings' : 'New hub'}
        wide
      >
        {modal && (
          <HubForm
            hub={modal === 'edit' ? hub : null}
            sites={sites}
            onDone={(deleted) => {
              const n = modal === 'new';
              setModal(null);
              reloadHubs(n && !deleted);
            }}
            onClose={() => setModal(null)}
          />
        )}
      </Modal>
    </>
  );
}
