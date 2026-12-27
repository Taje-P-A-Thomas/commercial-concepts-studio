import { F, noSept, fix } from '@pillar/core/fmt';
/** @param {number} v */
export const jmd = (v) => (Number.isFinite(v) ? F.m(v, 'JMD', 0) : '—');
/** @param {number} v */
export const jk = (v) => (Number.isFinite(v) ? F.k(v, 'JMD') : '—');
/** @param {number} v */
export const n0 = (v) => (Number.isFinite(v) ? F.n(v) : '—');
/** @param {number | null | undefined} v a fraction @param {number} [d] decimals */
export const pct = (v, d = 0) =>
  Number.isFinite(v) ? `${fix(/** @type {number} */ (v) * 100, d)}%` : '—';
export const todayJm = () => new Date(Date.now() - 5 * 36e5).toISOString().slice(0, 10);
export const ymNow = () => todayJm().slice(0, 7);
/** @param {string} ym @param {number} k months to add */
export const ymAdd = (ym, k) => {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + k, 1));
  return d.toISOString().slice(0, 7);
};
/** @param {string} ym */
export const ymLabel = (ym) =>
  noSept(
    new Date(ym + '-01T12:00:00Z').toLocaleDateString('en-JM', {
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }),
  );
/** The name of month m of a plan that starts at launch. @param {string} launch @param {number} m */
export const monthName = (launch, m) => {
  const [y, mm] = launch.split('-').map(Number);
  return noSept(
    new Date(Date.UTC(y, mm - 1 + m, 1)).toLocaleDateString('en-JM', {
      month: 'short',
      year: '2-digit',
      timeZone: 'UTC',
    }),
  );
};
/** @param {string | number | Date} d */
export const ago = (d) => {
  const h = (Date.now() - new Date(d).getTime()) / 36e5;
  return h < 1
    ? `${Math.max(1, Math.round(h * 60))} min`
    : h < 48
      ? `${Math.round(h)} h`
      : `${Math.round(h / 24)} days`;
};
/** @param {string | number | Date} d */
export const when = (d) =>
  noSept(
    new Date(d).toLocaleString('en-JM', {
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
      timeZone: 'America/Jamaica',
    }),
  );
