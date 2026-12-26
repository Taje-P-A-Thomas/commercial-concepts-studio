import { handler, int, str, num, fail } from '@pillar/core/route';
import { db } from '@/lib/db';
export const dynamic = 'force-dynamic';
export const PATCH = handler(db, async ({ user, params, body }) => {
  const l = await db.one('SELECT * FROM cc_lockers WHERE id = $1 AND user_id = $2', [
    int(params.id),
    user.id,
  ]);
  if (!l) throw fail(404, 'Locker not found.');
  const status = body.status === 'out' ? 'out' : 'ok';
  if (
    status === 'out' &&
    (await db.one("SELECT 1 FROM cc_parcels WHERE locker_id = $1 AND status = 'waiting'", [l.id]))
  )
    throw fail(
      409,
      `Locker ${l.label} has a parcel in it. It needs to be collected or returned to the courier first.`,
    );
  return {
    locker: await db.one('UPDATE cc_lockers SET status = $1 WHERE id = $2 RETURNING *', [
      status,
      l.id,
    ]),
  };
});
