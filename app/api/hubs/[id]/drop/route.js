import { handler, int, str, num, fail } from '@pillar/core/route';
import { db } from '@/lib/db';
import { ownHub } from '@/lib/own';
import { parcelRef, pickupCode, hashCode } from '@/lib/codes';
export const dynamic = 'force-dynamic';
const ORDER = ['S', 'M', 'L'];
// A courier drops a parcel: take the smallest free locker that fits and issue a pickup code.
export const POST = handler(db, async ({ user, params, body }) => {
  const h = await ownHub(user.id, params.id);
  const recipient = str(body.recipient, 80);
  if (!recipient) throw fail(400, "Enter the recipient's name.");
  const phone4 = str(body.phone4, 4);
  if (phone4 && !/^\d{4}$/.test(phone4)) throw fail(400, 'Phone ending should be 4 digits.');
  const size = ORDER.includes(body.size) ? body.size : 'S';
  return await db.tx(async (c) => {
    await c.query('SELECT id FROM cc_hubs WHERE id = $1 FOR UPDATE', [h.id]); // one drop at a time per hub
    const L = (
      await c.query(
        `SELECT l.* FROM cc_lockers l WHERE l.hub_id = $1 AND l.status = 'ok' AND l.size = ANY($2)
      AND NOT EXISTS (SELECT 1 FROM cc_parcels p WHERE p.locker_id = l.id AND p.status = 'waiting') ORDER BY array_position($3::text[], l.size), l.label LIMIT 1`,
        [h.id, ORDER.slice(ORDER.indexOf(size)), ORDER],
      )
    ).rows[0];
    if (!L) throw fail(409, `No free locker fits a size ${size} parcel right now.`);
    const ref = parcelRef(),
      code = pickupCode();
    const p = (
      await c.query(
        'INSERT INTO cc_parcels (user_id, hub_id, locker_id, ref, recipient, phone4, courier, size, code_hash, fee_drop) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id, ref, dropped_at',
        [
          user.id,
          h.id,
          L.id,
          ref,
          recipient,
          phone4,
          str(body.courier, 40),
          size,
          hashCode(ref, code),
          h.price_drop,
        ],
      )
    ).rows[0];
    return { parcel: p, locker: L.label, code };
  });
});
