import { handler, int, str, num, fail } from '@pillar/core/route';
import { db } from '@/lib/db';
import { ownHub } from '@/lib/own';
import { sameCode } from '@/lib/codes';
import { lockerFees } from '@/lib/plan';
export const dynamic = 'force-dynamic';
const MAX_TRIES = 5;
// The recipient enters the locker and their 6-digit code. Five wrong codes lock the parcel until the operator reissues one.
export const POST = handler(db, async ({ user, params, body }) => {
  const h = await ownHub(user.id, params.id);
  const label = str(body.locker, 6).toUpperCase();
  const code = str(body.code, 12).replace(/\D/g, '');
  if (!label || code.length !== 6) throw fail(400, 'Enter the locker number and the 6-digit code.');
  return await db.tx(async (c) => {
    const p = (
      await c.query(
        "SELECT p.* FROM cc_parcels p JOIN cc_lockers l ON l.id = p.locker_id WHERE l.hub_id = $1 AND l.label = $2 AND p.status = 'waiting' FOR UPDATE OF p",
        [h.id, label],
      )
    ).rows[0];
    if (!p) throw fail(404, `Locker ${label} has no parcel waiting.`);
    if (p.tries >= MAX_TRIES)
      throw fail(423, 'Too many wrong codes. The operator needs to issue a new code.');
    if (!sameCode(p.ref, code, p.code_hash)) {
      await c.query('UPDATE cc_parcels SET tries = tries + 1 WHERE id = $1', [p.id]);
      const left = MAX_TRIES - p.tries - 1;
      return {
        ok: false,
        message: left
          ? `Wrong code. ${left} tr${left > 1 ? 'ies' : 'y'} left.`
          : 'Wrong code. The parcel is now locked until a new code is issued.',
      };
    }
    const f = lockerFees(h, p.dropped_at);
    await c.query(
      "UPDATE cc_parcels SET status = 'collected', closed_at = now(), fee_overdue = $1 WHERE id = $2",
      [f.overdue, p.id],
    );
    return {
      ok: true,
      recipient: p.recipient,
      ref: p.ref,
      heldDays: Math.round(f.heldDays * 10) / 10,
      lateDays: f.lateDays,
      overdue: f.overdue,
    };
  });
});
