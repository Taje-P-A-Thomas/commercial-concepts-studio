import { handler, int, str, num, fail } from '@pillar/core/route';
import { db, getHubs, HUB_COLS } from '@/lib/db';
import { hubFields } from '@/lib/fields';
import { ownSite } from '@/lib/own';
export const dynamic = 'force-dynamic';
export const GET = handler(db, async ({ user }) => ({ hubs: await getHubs(user.id) }));
export const POST = handler(db, async ({ user, body }) => {
  const { n } = await db.one('SELECT count(*)::int AS n FROM cc_hubs WHERE user_id = $1', [
    user.id,
  ]);
  if (n >= 10) throw fail(400, 'You can keep up to 10 hubs.');
  const f = hubFields({
    name: 'New hub',
    price_drop: 250,
    price_hold_day: 150,
    free_days: 3,
    ...body,
  });
  f.site_id = await ownSite(user.id, f.site_id);
  /** @type {Record<string, number>} lockers of each size */
  const sizes = { S: body.s ?? 12, M: body.m ?? 8, L: body.l ?? 4 };
  let total = 0;
  for (const k in sizes) {
    sizes[k] = Math.max(0, Math.min(60, Math.round(num(sizes[k]))));
    total += sizes[k];
  }
  if (!total) throw fail(400, 'A hub needs at least one locker.');
  return await db.tx(async (c) => {
    const h = (
      await c.query(
        `INSERT INTO cc_hubs (user_id, ${HUB_COLS.join(', ')}) VALUES ($1, ${HUB_COLS.map((_, i) => '$' + (i + 2)).join(', ')}) RETURNING id`,
        [user.id, ...HUB_COLS.map((k) => f[k])],
      )
    ).rows[0];
    for (const [s, k] of Object.entries(sizes))
      for (let i = 1; i <= k; i++)
        await c.query(
          'INSERT INTO cc_lockers (user_id, hub_id, label, size) VALUES ($1,$2,$3,$4)',
          [user.id, h.id, s + String(i).padStart(2, '0'), s],
        );
    return { id: h.id };
  });
});
