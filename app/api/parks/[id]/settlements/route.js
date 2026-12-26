import { handler, int, str, num, fail } from '@pillar/core/route';
import { db, numStall, salesFor, slimSettlement } from '@/lib/db';
import { settle } from '@/lib/plan';
import { ownPark, monthRange, validMonth } from '@/lib/own';
export const dynamic = 'force-dynamic';
// Close a month: freeze the settlement so the figures sent to vendors can't change underneath them.
export const POST = handler(db, async ({ user, params, body }) => {
  const p = await ownPark(user.id, params.id);
  const ym = validMonth(body.period);
  if (!ym) throw fail(400, 'Pick a month.');
  const [from, to] = monthRange(ym);
  const today = new Date(Date.now() - 5 * 36e5).toISOString().slice(0, 10);
  if (to >= today) throw fail(400, 'A month can be closed once it has ended.');
  if (await db.one('SELECT 1 FROM cc_settlements WHERE park_id = $1 AND period = $2', [p.id, ym]))
    throw fail(409, `${ym} is already closed.`);
  const stalls = (
    await db.q('SELECT * FROM cc_stalls WHERE park_id = $1 ORDER BY position, code', [p.id])
  ).map(numStall);
  const st = slimSettlement(settle(p, stalls, await salesFor(p.id, from, to), from, to));
  const r = await db.one(
    'INSERT INTO cc_settlements (user_id, park_id, period, data) VALUES ($1,$2,$3,$4) RETURNING id, park_id, period, data, closed_at',
    [user.id, p.id, ym, JSON.stringify(st)],
  );
  return { settlement: r };
});
