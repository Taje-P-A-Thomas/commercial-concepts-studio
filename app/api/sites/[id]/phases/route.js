import { handler, int, str, num, fail } from '@pillar/core/route';
import { db, PHASE_COLS } from '@/lib/db';
import { phaseFields } from '@/lib/fields';
export const dynamic = 'force-dynamic';
export const POST = handler(db, async ({ user, params, body }) => {
  const s = await db.one('SELECT id FROM cc_sites WHERE id = $1 AND user_id = $2', [
    int(params.id),
    user.id,
  ]);
  if (!s) throw fail(404, 'Site not found.');
  const { n, p } = await db.one(
    'SELECT count(*)::int AS n, coalesce(max(position), -1)::int + 1 AS p FROM cc_phases WHERE site_id = $1',
    [s.id],
  );
  if (n >= 15) throw fail(400, 'A site can have up to 15 phases.');
  const f = phaseFields({
    name: 'New phase',
    kind: 'other',
    start_month: 6,
    build_months: 2,
    ramp_months: 3,
    ...body,
  });
  const r = await db.one(
    `INSERT INTO cc_phases (user_id, site_id, position, ${PHASE_COLS.join(', ')}) VALUES ($1, $2, $3, ${PHASE_COLS.map((_, i) => '$' + (i + 4)).join(', ')}) RETURNING *`,
    [user.id, s.id, p, ...PHASE_COLS.map((k) => f[k])],
  );
  return { phase: r };
});
