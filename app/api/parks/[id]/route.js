import { handler, int, str, num, fail } from '@pillar/core/route';
import { db } from '@/lib/db';
import { money } from '@/lib/fields';
import { ownPark, ownSite } from '@/lib/own';
export const dynamic = 'force-dynamic';
export const PATCH = handler(db, async ({ user, params, body }) => {
  const p = await ownPark(user.id, params.id);
  const name = body.name !== undefined ? str(body.name, 80) : p.name;
  if (!name) throw fail(400, 'Name the park.');
  const site =
    body.site_id !== undefined
      ? await ownSite(user.id, body.site_id ? int(body.site_id) : null)
      : p.site_id;
  const sc =
    body.service_charge_monthly !== undefined
      ? money(body.service_charge_monthly)
      : p.service_charge_monthly;
  await db.q(
    'UPDATE cc_parks SET name = $1, site_id = $2, service_charge_monthly = $3 WHERE id = $4',
    [name, site, sc, p.id],
  );
  return { ok: true };
});
export const DELETE = handler(db, async ({ user, params }) => {
  const p = await ownPark(user.id, params.id);
  await db.q('DELETE FROM cc_parks WHERE id = $1', [p.id]);
  return { ok: true };
});
