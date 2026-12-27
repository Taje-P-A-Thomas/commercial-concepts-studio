import { handler, int, str, num, fail } from '@pillar/core/route';
import { db, salesFor } from '@/lib/db';
import { money, day } from '@/lib/fields';
import { ownPark } from '@/lib/own';
export const dynamic = 'force-dynamic';
export const GET = handler(db, async ({ user, params, url }) => {
  const p = await ownPark(user.id, params.id);
  const from = day(url.searchParams.get('from')),
    to = day(url.searchParams.get('to'));
  if (!from || !to || to < from) throw fail(400, 'Give a from and to date.');
  return { sales: await salesFor(p.id, from, to) };
});
// One day's takings for some or all stalls. A blank amount removes that stall's entry for the day.
export const POST = handler(db, async ({ user, params, body }) => {
  const p = await ownPark(user.id, params.id);
  const d = day(body.day);
  if (!d) throw fail(400, 'Pick a date.');
  const today = new Date(Date.now() - 5 * 36e5).toISOString().slice(0, 10);
  if (d > today) throw fail(400, "You can't log sales for a future date.");
  const closed = await db.one(
    'SELECT period FROM cc_settlements WHERE park_id = $1 AND period = $2',
    [p.id, d.slice(0, 7)],
  );
  if (closed)
    throw fail(409, `${d.slice(0, 7)} is settled and closed. Reopen it to change its sales.`);
  const rows = Array.isArray(body.rows) ? body.rows.slice(0, 60) : [];
  if (!rows.length) throw fail(400, 'Nothing to save.');
  const stalls = await db.q('SELECT id FROM cc_stalls WHERE park_id = $1', [p.id]);
  const ids = new Set(stalls.map((s) => s.id));
  let saved = 0,
    cleared = 0;
  await db.tx(async (c) => {
    for (const r of rows) {
      const sid = int(r.stall_id);
      if (!ids.has(sid)) throw fail(400, 'One of those stalls is not in this park.');
      if (r.gross === '' || r.gross == null) {
        cleared +=
          (await c.query('DELETE FROM cc_sales WHERE stall_id = $1 AND day = $2', [sid, d]))
            .rowCount ?? 0;
        continue;
      }
      const g = Number(r.gross);
      if (!Number.isFinite(g) || g < 0 || g > 1e9) throw fail(400, 'Amounts must be zero or more.');
      await c.query(
        'INSERT INTO cc_sales (user_id, park_id, stall_id, day, gross) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (stall_id, day) DO UPDATE SET gross = EXCLUDED.gross',
        [user.id, p.id, sid, d, Math.round(g * 100) / 100],
      );
      saved++;
    }
  });
  return { saved, cleared };
});
