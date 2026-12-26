import { handler, int, str, num, fail } from '@pillar/core/route';
import { db, numStall, STALL_COLS } from '@/lib/db';
import { stallFields } from '@/lib/fields';
import { ownPark } from '@/lib/own';
export const dynamic = 'force-dynamic';
export const POST = handler(db, async ({ user, params, body }) => {
  const p = await ownPark(user.id, params.id);
  const { n, pos } = await db.one(
    'SELECT count(*)::int AS n, coalesce(max(position), -1)::int + 1 AS pos FROM cc_stalls WHERE park_id = $1',
    [p.id],
  );
  if (n >= 60) throw fail(400, 'A park can have up to 60 stalls.');
  const f = stallFields({ code: 'S' + (n + 1), ...body });
  if (await db.one('SELECT 1 FROM cc_stalls WHERE park_id = $1 AND code = $2', [p.id, f.code]))
    throw fail(409, `Stall ${f.code} already exists.`);
  return {
    stall: numStall(
      await db.one(
        `INSERT INTO cc_stalls (user_id, park_id, position, ${STALL_COLS.join(', ')}) VALUES ($1, $2, $3, ${STALL_COLS.map((_, i) => '$' + (i + 4)).join(', ')}) RETURNING *`,
        [user.id, p.id, pos, ...STALL_COLS.map((k) => f[k])],
      ),
    ),
  };
});
