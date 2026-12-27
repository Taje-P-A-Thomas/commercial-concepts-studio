// Site plans: the year-by-year table and the plan-vs-actual chart for parks and lockers.
import Link from 'next/link';
import { Card, Chart } from '@pillar/core/ui';
import { jmd, jk } from './util';

/** Revenue, running costs, build spend and net for each year of the plan. */
/** @param {{ years: import('@/lib/plan').PlanYear[] }} props */
export function YearsTable({ years }) {
  return (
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
          {years.map((y, i) => (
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
  );
}

/** Planned revenue against what the linked parks and locker hubs actually brought in. */
/**
 * @param {{ pa: { labels: string[], planRev: number[], act: number[] }, color: string }} props
 *   month labels, planned revenue and actual income for each month so far
 */
export function PlanVsActual({ pa, color }) {
  return (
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
            { name: 'Actual income', color: color, data: pa.act },
          ]}
          yFmt={(v) => jk(v)}
        />
      ) : (
        <p className="note">
          No park sales or locker fees are linked to this site yet. Link a park or hub to this site
          from its settings.
        </p>
      )}
      {pa.act.length > 1 && (
        <p className="note">The current month is still in progress, so its actual is partial.</p>
      )}
    </Card>
  );
}
