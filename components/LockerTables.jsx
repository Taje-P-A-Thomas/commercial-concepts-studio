// Locker hubs: the parcels waiting in lockers and the ones recently collected or returned.
import { lockerFees } from '@/lib/plan';
import { jmd, ago, when } from './util';

/** Parcels still in a locker, oldest first, with the fee due now and the actions for each. */
/**
 * @param {{ hub: import('@/lib/types').Hub, lockers: import('@/lib/types').Locker[],
 *   waiting: import('@/lib/types').WaitingParcel[],
 *   onAct: (p: import('@/lib/types').WaitingParcel, what: 'reissue' | 'return') => void }} props
 */
export function WaitingTable({ hub, lockers, waiting, onAct }) {
  return (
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
            .sort((a, b) => new Date(a.dropped_at).getTime() - new Date(b.dropped_at).getTime())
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
                    <button className="btn sm ghost" onClick={() => onAct(p, 'reissue')}>
                      New code
                    </button>
                    {f.lateDays >= 4 && (
                      <button className="btn sm ghost" onClick={() => onAct(p, 'return')}>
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
  );
}

/** Parcels that left their locker lately, with the fees they paid. */
/** @param {{ recent: import('@/lib/types').ClosedParcel[] }} props */
export function RecentTable({ recent }) {
  return (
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
  );
}
