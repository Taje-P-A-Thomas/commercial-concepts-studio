import { handler, int, str, num, fail } from '@pillar/core/route';
import { db, PHASE_COLS } from '@/lib/db';
import { phaseFields } from '@/lib/fields';
export const dynamic = 'force-dynamic';
/** @param {number} uid @param {unknown} id */
const own = async (uid, id) => {
  const p = await db.one('SELECT * FROM cc_phases WHERE id = $1 AND user_id = $2', [int(id), uid]);
  if (!p) throw fail(404, 'Phase not found.');
  return p;
};
export const PATCH = handler(db, async ({ user, params, body }) => {
  const p = await own(user.id, params.id);
  const f = phaseFields(body, p);
  return {
    phase: await db.one(
      `UPDATE cc_phases SET ${PHASE_COLS.map((k, i) => `${k} = $${i + 1}`).join(', ')} WHERE id = $${PHASE_COLS.length + 1} RETURNING *`,
      [...PHASE_COLS.map((k) => f[k]), p.id],
    ),
  };
});
export const DELETE = handler(db, async ({ user, params }) => {
  const p = await own(user.id, params.id);
  const { n } = await db.one('SELECT count(*)::int AS n FROM cc_phases WHERE site_id = $1', [
    p.site_id,
  ]);
  if (n <= 1) throw fail(409, 'A site needs at least one phase.');
  await db.q('DELETE FROM cc_phases WHERE id = $1', [p.id]);
  return { ok: true };
});
