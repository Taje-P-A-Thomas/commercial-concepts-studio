import { handler, int, str, num, fail } from '@pillar/core/route';
import { toCSV } from '@pillar/core/fmt';
import { db, numStall, salesFor, slimSettlement } from '@/lib/db';
import { settle } from '@/lib/plan';
import { ownPark, monthRange, validMonth } from '@/lib/own';
export const dynamic = 'force-dynamic';
export const GET = handler(db, async ({ user, params, url }) => {
  const p = await ownPark(user.id, params.id);
  const ym = validMonth(url.searchParams.get('period'));
  if (!ym) throw fail(400, 'Pick a month.');
  const closed = await db.one(
    'SELECT data FROM cc_settlements WHERE park_id = $1 AND period = $2',
    [p.id, ym],
  );
  let st = closed?.data;
  if (!st) {
    const [from, to] = monthRange(ym);
    const stalls = (
      await db.q('SELECT * FROM cc_stalls WHERE park_id = $1 ORDER BY position, code', [p.id])
    ).map(numStall);
    st = slimSettlement(settle(p, stalls, await salesFor(p.id, from, to), from, to));
  }
  const rows = [
    [
      'stall',
      'vendor',
      'deal',
      'monthly_rent',
      'share_pct',
      'trading_days',
      'gross_sales',
      'rent_due',
      'share_due',
      'charged_on',
      'operator_take',
      'service_charge',
      'total_due_to_park',
      'vendor_keeps',
    ],
  ];
  for (const r of st.rows)
    if (r.vendor)
      rows.push([
        r.code,
        r.vendor,
        r.deal,
        r.rent_monthly,
        r.share_pct,
        r.days,
        r.gross.toFixed(2),
        r.rent.toFixed(2),
        r.share.toFixed(2),
        r.basis,
        r.take.toFixed(2),
        r.service.toFixed(2),
        r.due.toFixed(2),
        r.vendorNet.toFixed(2),
      ]);
  rows.push([
    'TOTAL',
    '',
    '',
    '',
    '',
    '',
    st.gross.toFixed(2),
    '',
    '',
    '',
    st.take.toFixed(2),
    st.service.toFixed(2),
    st.due.toFixed(2),
    st.vendorNet.toFixed(2),
  ]);
  return new Response(toCSV(rows), {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="settlement-${ym}${closed ? '' : '-draft'}.csv"`,
    },
  });
});
