import { handler, int, str, num, fail } from '@pillar/core/route';
import { db, hubDetail, HUB_COLS } from '@/lib/db';
import { hubFields } from '@/lib/fields';
import { ownHub, ownSite } from '@/lib/own';
export const dynamic = 'force-dynamic';
export const GET = handler(db, async ({ user, params }) => {
  const h = await ownHub(user.id, params.id);
  return { hub: h, ...(await hubDetail(h.id)) };
});
export const PATCH = handler(db, async ({ user, params, body }) => {
  const h = await ownHub(user.id, params.id);
  const f = hubFields(body, h);
  f.site_id = body.site_id !== undefined ? await ownSite(user.id, f.site_id) : h.site_id;
  await db.q(
    `UPDATE cc_hubs SET ${HUB_COLS.map((k, i) => `${k} = $${i + 1}`).join(', ')} WHERE id = $${HUB_COLS.length + 1}`,
    [...HUB_COLS.map((k) => f[k]), h.id],
  );
  return { ok: true };
});
export const DELETE = handler(db, async ({ user, params }) => {
  const h = await ownHub(user.id, params.id);
  const { n } = await db.one(
    "SELECT count(*)::int AS n FROM cc_parcels WHERE hub_id = $1 AND status = 'waiting'",
    [h.id],
  );
  if (n)
    throw fail(
      409,
      `${n} parcel${n > 1 ? 's are' : ' is'} still waiting in this hub. They need to be collected or returned to the courier first.`,
    );
  await db.q('DELETE FROM cc_hubs WHERE id = $1', [h.id]);
  return { ok: true };
});
