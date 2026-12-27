import { handler, int, str, num, fail } from '@pillar/core/route';
import { db, numStall, STALL_COLS } from '@/lib/db';
import { stallFields } from '@/lib/fields';
export const dynamic = 'force-dynamic';
/** @param {number} uid @param {unknown} id */
const own = async (uid, id) => {
  const s = await db.one('SELECT * FROM cc_stalls WHERE id = $1 AND user_id = $2', [int(id), uid]);
  if (!s) throw fail(404, 'Stall not found.');
  return numStall(s);
};
export const PATCH = handler(db, async ({ user, params, body }) => {
  const s = await own(user.id, params.id);
  const f = stallFields(body, s);
  if (
    f.code !== s.code &&
    (await db.one('SELECT 1 FROM cc_stalls WHERE park_id = $1 AND code = $2', [s.park_id, f.code]))
  )
    throw fail(409, `Stall ${f.code} already exists.`);
  return {
    stall: numStall(
      await db.one(
        `UPDATE cc_stalls SET ${STALL_COLS.map((k, i) => `${k} = $${i + 1}`).join(', ')} WHERE id = $${STALL_COLS.length + 1} RETURNING *`,
        [...STALL_COLS.map((k) => f[k]), s.id],
      ),
    ),
  };
});
export const DELETE = handler(db, async ({ user, params }) => {
  const s = await own(user.id, params.id);
  const { n } = await db.one('SELECT count(*)::int AS n FROM cc_sales WHERE stall_id = $1', [s.id]);
  if (n)
    throw fail(
      409,
      `Stall ${s.code} has ${n} days of sales on record. Clear the vendor to leave it empty instead.`,
    );
  await db.q('DELETE FROM cc_stalls WHERE id = $1', [s.id]);
  return { ok: true };
});
