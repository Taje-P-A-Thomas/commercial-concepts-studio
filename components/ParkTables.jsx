// Vendor parks: the month's settlement statement and the list of closed months.
import { DEAL } from './ParkForms';
import { jmd, ymLabel } from './util';

/** One row per let stall, then the totals. `view` is a settlement from lib/plan's settle(). */
/** @param {{ view: import('@/lib/types').SettlementData }} props */
export function SettlementTable({ view }) {
  return (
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
  );
}

/** Months already closed, newest first, each with a button to open it. */
/**
 * @param {{ settlements: import('@/lib/types').Settlement[], onView: (period: string) => void }} props
 */
export function ClosedMonths({ settlements, onView }) {
  return (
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
          {settlements.map((s) => (
            <tr key={s.id}>
              <td>{ymLabel(s.period)}</td>
              <td>{jmd(s.data.gross)}</td>
              <td>{jmd(s.data.due)}</td>
              <td>{jmd(s.data.vendorNet)}</td>
              <td>
                <button className="btn sm ghost" onClick={() => onView(s.period)}>
                  View
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
