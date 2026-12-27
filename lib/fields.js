import { str, num, fail } from '@pillar/core/route';
import { KINDS } from './plan.js';
/** @typedef {import('./types.js').PhaseKind} PhaseKind */
/** @typedef {Record<string, unknown>} Body a request's JSON body */
/** @param {number} v @param {number} a @param {number} b */
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** A whole J$ amount from a number or text like "J$1,500". @param {unknown} v @param {number} [d] */
const money = (v, d = 0) => {
  const n = num(typeof v === 'string' ? v.replace(/[,J$\s]/g, '') : v, d);
  return clamp(Math.round(n), 0, 1e12);
};
/** @param {unknown} v @param {string} d @returns {string} */
const color = (v, d) => (/^#[0-9a-f]{6}$/i.test(String(v || '')) ? /** @type {string} */ (v) : d);
/** A YYYY-MM-DD day, or null. @param {unknown} v @returns {string | null} */
const day = (v) =>
  /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) &&
  !Number.isNaN(Date.parse(/** @type {string} */ (v)))
    ? /** @type {string} */ (v)
    : null;

/** @param {Body} b @param {Partial<import('./types.js').Site>} [cur] */
export function siteFields(b, cur = {}) {
  /** @param {string} k @returns {unknown} */
  const g = (k) => (b[k] !== undefined ? b[k] : /** @type {Record<string, unknown>} */ (cur)[k]);
  const name = str(g('name'), 100);
  if (!name) throw fail(400, 'Name the site.');
  return {
    name,
    location: str(g('location'), 120),
    area_sqft: clamp(num(g('area_sqft')), 0, 1e8),
    growth_pct: clamp(num(g('growth_pct')), -20, 50),
    launch_date: day(g('launch_date')) || cur.launch_date || new Date().toISOString().slice(0, 10),
    notes: str(g('notes'), 2000),
    color: color(g('color'), cur.color || '#0f766e'),
  };
}
/** @param {Body} b @param {Partial<import('./types.js').Phase>} [cur] */
export function phaseFields(b, cur = {}) {
  /** @param {string} k @returns {unknown} */
  const g = (k) => (b[k] !== undefined ? b[k] : /** @type {Record<string, unknown>} */ (cur)[k]);
  const name = str(g('name'), 80);
  if (!name) throw fail(400, 'Name the phase.');
  const start = clamp(Math.round(num(g('start_month'))), 0, 59),
    end = clamp(Math.round(num(g('end_month'))), 0, 60);
  const build = clamp(Math.round(num(g('build_months'))), 0, 36);
  if (end && end <= start + build)
    throw fail(
      400,
      'The phase has to end after its build finishes (or leave the end month at 0 to run to the end).',
    );
  return {
    name,
    kind: KINDS[/** @type {PhaseKind} */ (g('kind'))]
      ? /** @type {PhaseKind} */ (g('kind'))
      : /** @type {PhaseKind} */ ('other'),
    start_month: start,
    build_months: build,
    capex: money(g('capex')),
    opex_monthly: money(g('opex_monthly')),
    revenue_monthly: money(g('revenue_monthly')),
    ramp_months: clamp(Math.round(num(g('ramp_months'), 1)), 1, 36),
    end_month: end,
  };
}
/** @param {Body} b @param {Partial<import('./types.js').Stall>} [cur] */
export function stallFields(b, cur = {}) {
  /** @param {string} k @returns {unknown} */
  const g = (k) => (b[k] !== undefined ? b[k] : /** @type {Record<string, unknown>} */ (cur)[k]);
  const code = str(g('code'), 8)
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '');
  if (!code) throw fail(400, 'Give the stall a code, like A1.');
  /** @type {import('./types.js').Deal} */
  const deal = ['rent', 'share', 'greater'].includes(/** @type {string} */ (g('deal')))
    ? /** @type {import('./types.js').Deal} */ (g('deal'))
    : 'greater';
  const f = {
    code,
    size: ['Small', 'Medium', 'Large'].includes(/** @type {string} */ (g('size')))
      ? /** @type {string} */ (g('size'))
      : 'Medium',
    vendor_name: str(g('vendor_name'), 80),
    category: str(g('category'), 40),
    deal,
    rent_monthly: money(g('rent_monthly')),
    share_pct: clamp(Math.round(num(g('share_pct')) * 10) / 10, 0, 100),
  };
  if (f.share_pct > 60) throw fail(400, 'Revenue share can be at most 60%.');
  if (f.vendor_name && deal !== 'share' && !f.rent_monthly)
    throw fail(400, 'Set the monthly rent for this deal.');
  if (f.vendor_name && deal !== 'rent' && !f.share_pct)
    throw fail(400, 'Set the revenue share % for this deal.');
  return f;
}
/** @param {Body} b @param {Partial<import('./types.js').Hub>} [cur] */
export function hubFields(b, cur = {}) {
  /** @param {string} k @returns {unknown} */
  const g = (k) => (b[k] !== undefined ? b[k] : /** @type {Record<string, unknown>} */ (cur)[k]);
  const name = str(g('name'), 80);
  if (!name) throw fail(400, 'Name the hub.');
  return {
    name,
    location: str(g('location'), 120),
    site_id: g('site_id')
      ? Number.parseInt(/** @type {string} */ (g('site_id')), 10) || null
      : null,
    price_drop: money(g('price_drop')),
    price_hold_day: money(g('price_hold_day')),
    free_days: clamp(Math.round(num(g('free_days'), 3)), 0, 30),
    rent_monthly: money(g('rent_monthly')),
    power_monthly: money(g('power_monthly')),
    color: color(g('color'), cur.color || '#0f766e'),
  };
}
export { money, day, clamp };
