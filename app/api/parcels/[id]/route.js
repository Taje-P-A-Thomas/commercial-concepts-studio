import { handler, int, str, num, fail } from '@pillar/core/route';
import { db } from '@/lib/db';
import { pickupCode, hashCode } from '@/lib/codes';
export const dynamic = 'force-dynamic';
// Operator actions on a waiting parcel: issue a new code, or send it back to the courier.
export const POST = handler(db, async ({ user, params, body }) => {
  const p = await db.one('SELECT * FROM cc_parcels WHERE id = $1 AND user_id = $2', [
    int(params.id),
    user.id,
  ]);
  if (!p) throw fail(404, 'Parcel not found.');
  if (p.status !== 'waiting') throw fail(409, 'This parcel has already left the locker.');
  if (body.action === 'reissue') {
    const code = pickupCode();
    await db.q('UPDATE cc_parcels SET code_hash = $1, tries = 0 WHERE id = $2', [
      hashCode(p.ref, code),
      p.id,
    ]);
    return { code };
  }
  if (body.action === 'return') {
    await db.q("UPDATE cc_parcels SET status = 'returned', closed_at = now() WHERE id = $1", [
      p.id,
    ]);
    return { ok: true };
  }
  throw fail(400, 'Unknown action.');
});
