import { handler, int, str, num, fail } from '@pillar/core/route';
import { db, getSites, SITE_COLS } from '@/lib/db';
import { siteFields } from '@/lib/fields';
export const dynamic = 'force-dynamic';
export const GET = handler(db, async ({ user }) => ({ sites: await getSites(user.id) }));
export const POST = handler(db, async ({ user, body }) => {
  const { n } = await db.one('SELECT count(*)::int AS n FROM cc_sites WHERE user_id = $1', [
    user.id,
  ]);
  if (n >= 20) throw fail(400, 'You can keep up to 20 sites.');
  const f = siteFields({ name: 'New site', ...body });
  return await db.tx(async (c) => {
    const s = (
      await c.query(
        `INSERT INTO cc_sites (user_id, ${SITE_COLS.join(', ')}) VALUES ($1, ${SITE_COLS.map((_, i) => '$' + (i + 2)).join(', ')}) RETURNING id`,
        [user.id, ...SITE_COLS.map((k) => f[k])],
      )
    ).rows[0];
    await c.query(
      'INSERT INTO cc_phases (user_id, site_id, name, kind, start_month, build_months, ' +
        "capex, opex_monthly, revenue_monthly, ramp_months) VALUES ($1,$2,'Pop-up launch','popup',0,1,1500000,250000,600000,3)",
      [user.id, s.id],
    );
    return { id: s.id };
  });
});
