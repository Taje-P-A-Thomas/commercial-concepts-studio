import { handler, int, str, num, fail } from '@pillar/core/route';
import { db } from '@/lib/db';
export const dynamic = 'force-dynamic';
export const DELETE = handler(db, async ({ user, params }) => {
  const s = await db.one('SELECT id FROM cc_settlements WHERE id = $1 AND user_id = $2', [
    int(params.id),
    user.id,
  ]);
  if (!s) throw fail(404, 'Settlement not found.');
  await db.q('DELETE FROM cc_settlements WHERE id = $1', [s.id]);
  return { ok: true };
});
