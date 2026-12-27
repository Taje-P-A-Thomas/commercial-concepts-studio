import { F, noSept, fix } from '@pillar/core/fmt';
export const jmd = (v) => (Number.isFinite(v) ? F.m(v, 'JMD', 0) : '—');
export const jk = (v) => (Number.isFinite(v) ? F.k(v, 'JMD') : '—');
export const n0 = (v) => (Number.isFinite(v) ? F.n(v) : '—');
export const pct = (v, d = 0) => (Number.isFinite(v) ? `${fix(v * 100, d)}%` : '—');
export const todayJm = () => new Date(Date.now() - 5 * 36e5).toISOString().slice(0, 10);
export const ymNow = () => todayJm().slice(0, 7);
export const ymAdd = (ym, k) => {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + k, 1));
  return d.toISOString().slice(0, 7);
};
export const ymLabel = (ym) =>
  noSept(
    new Date(ym + '-01T12:00:00Z').toLocaleDateString('en-JM', {
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }),
  );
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
export const ago = (d) => {
  const h = (Date.now() - new Date(d).getTime()) / 36e5;
  return h < 1
    ? `${Math.max(1, Math.round(h * 60))} min`
    : h < 48
      ? `${Math.round(h)} h`
      : `${Math.round(h / 24)} days`;
};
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
