import { handler, int, str, num, fail } from '@pillar/core/route';
import { db, SITE_COLS } from '@/lib/db';
import { siteFields } from '@/lib/fields';
export const dynamic = 'force-dynamic';
/** @param {number} uid @param {unknown} id */
const own = async (uid, id) => {
  const s = await db.one(
    "SELECT *, to_char(launch_date, 'YYYY-MM-DD') AS launch_date FROM cc_sites WHERE id = $1 AND user_id = $2",
    [int(id), uid],
  );
  if (!s) throw fail(404, 'Site not found.');
  return s;
};
export const PATCH = handler(db, async ({ user, params, body }) => {
  const s = await own(user.id, params.id);
  const f = siteFields(body, s);
  await db.q(
    `UPDATE cc_sites SET ${SITE_COLS.map((k, i) => `${k} = $${i + 1}`).join(', ')} WHERE id = $${SITE_COLS.length + 1}`,
    [...SITE_COLS.map((k) => f[k]), s.id],
  );
  return { ok: true };
});
export const DELETE = handler(db, async ({ user, params }) => {
  const s = await own(user.id, params.id);
  await db.q('DELETE FROM cc_sites WHERE id = $1', [s.id]);
  return { ok: true };
});
