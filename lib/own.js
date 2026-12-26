import { int, fail } from '@pillar/core/route';
import { db } from './db.js';
export async function ownPark(uid, id) {
  const p = await db.one('SELECT * FROM cc_parks WHERE id = $1 AND user_id = $2', [int(id), uid]);
  if (!p) throw fail(404, 'Park not found.');
  return { ...p, service_charge_monthly: +p.service_charge_monthly };
}
export async function ownHub(uid, id) {
  const h = await db.one('SELECT * FROM cc_hubs WHERE id = $1 AND user_id = $2', [int(id), uid]);
  if (!h) throw fail(404, 'Hub not found.');
  return h;
}
export async function ownSite(uid, id) {
  if (id == null) return null;
  const s = await db.one('SELECT id FROM cc_sites WHERE id = $1 AND user_id = $2', [id, uid]);
  if (!s) throw fail(400, 'That site was not found.');
  return s.id;
}
// Last full day of a month string 'YYYY-MM'.
export const monthRange = (ym) => {
  const [y, m] = ym.split('-').map(Number);
  return [`${ym}-01`, new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10)];
};
export const validMonth = (v) => (/^\d{4}-(0[1-9]|1[0-2])$/.test(String(v || '')) ? v : null);
