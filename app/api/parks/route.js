import { handler, int, str, num, fail } from '@pillar/core/route';
import { db, getParks } from '@/lib/db';
import { money } from '@/lib/fields';
import { ownSite } from '@/lib/own';
export const dynamic = 'force-dynamic';
export const GET = handler(db, async ({ user }) => ({ parks: await getParks(user.id) }));
export const POST = handler(db, async ({ user, body }) => {
  const { n } = await db.one('SELECT count(*)::int AS n FROM cc_parks WHERE user_id = $1', [
    user.id,
  ]);
  if (n >= 10) throw fail(400, 'You can keep up to 10 parks.');
  const name = str(body.name, 80) || 'New park';
  const site = await ownSite(user.id, body.site_id ? int(body.site_id) : null);
  const stalls = Math.min(40, Math.max(1, Math.round(num(body.stalls, 6))));
  return await db.tx(async (c) => {
    const p = (
      await c.query(
        'INSERT INTO cc_parks (user_id, site_id, name, service_charge_monthly) VALUES ($1,$2,$3,$4) RETURNING id',
        [user.id, site, name, money(body.service_charge_monthly ?? 15000)],
      )
    ).rows[0];
    for (let i = 0; i < stalls; i++)
      await c.query(
        'INSERT INTO cc_stalls (user_id, park_id, code, position) VALUES ($1,$2,$3,$4)',
        [user.id, p.id, String.fromCharCode(65 + Math.floor(i / 6)) + ((i % 6) + 1), i],
      );
    return { id: p.id };
  });
});
