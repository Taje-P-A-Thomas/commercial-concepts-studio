// Pure planning maths, shared by the server and the browser.
/** @typedef {import('./types.js').Phase} Phase */
/** @typedef {import('./types.js').Stall} Stall */
/** @type {Record<import('./types.js').PhaseKind, string>} */
export const KINDS = {
  popup: 'Pop-up',
  park: 'Vendor park',
  lockers: 'Locker hub',
  build: 'Permanent build',
  other: 'Other',
};
export const HORIZON = 60; // months

// Monthly cash flow for a site's phases. Capex is spread evenly over the build months; operations start
// after the build, ramp up linearly over ramp_months, and grow by growth_pct a year from their own start.
/**
 * @typedef {{ m: number, capex: number, revenue: number, opex: number, net: number, cum: number,
 *   byPhase: Record<number, number> }} PlanMonth
 */
/** @typedef {{ revenue: number, opex: number, capex: number, net: number }} PlanYear */
/**
 * @param {{ growth_pct?: number }} site
 * @param {Pick<Phase, 'id' | 'start_month' | 'build_months' | 'ramp_months' | 'end_month' | 'capex'
 *   | 'revenue_monthly' | 'opex_monthly'>[]} phases
 * @param {number} [horizon] months
 */
export function planSite(site, phases, horizon = HORIZON) {
  const months = Array.from(
    { length: horizon },
    (_, m) =>
      /** @type {PlanMonth} */ ({
        m,
        capex: 0,
        revenue: 0,
        opex: 0,
        net: 0,
        cum: 0,
        byPhase: {},
      }),
  );
  const g = (site.growth_pct || 0) / 100;
  for (const p of phases) {
    const start = Math.max(0, Math.round(p.start_month)),
      build = Math.max(0, Math.round(p.build_months)),
      ramp = Math.max(1, Math.round(p.ramp_months));
    const open = start + build;
    const end = p.end_month != null && p.end_month > 0 ? p.end_month : horizon;
    for (let m = start; m < Math.min(horizon, start + build); m++) {
      months[m].capex += build ? p.capex / build : 0;
    }
    if (!build && start < horizon) months[start].capex += p.capex;
    for (let m = open; m < Math.min(horizon, end); m++) {
      const k = m - open;
      const r =
        p.revenue_monthly * Math.min(1, (k + 1) / ramp) * Math.pow(1 + g, Math.floor(k / 12));
      months[m].revenue += r;
      months[m].opex += p.opex_monthly;
      months[m].byPhase[p.id] = r - p.opex_monthly;
    }
  }
  // Payback is the month cumulative cash turns positive for good, so it matches the chart even when a later
  // build phase pulls cash below zero again. firstEven is the first time it got back to zero, if earlier.
  let cum = 0,
    peak = 0,
    /** @type {number | null} */
    firstEven = null,
    wasNeg = false,
    lastNeg = -1;
  for (const x of months) {
    x.net = x.revenue - x.opex - x.capex;
    cum += x.net;
    x.cum = cum;
    if (cum < peak) peak = cum;
    if (cum < 0) {
      wasNeg = true;
      lastNeg = x.m;
    }
    if (firstEven == null && wasNeg && cum >= 0) firstEven = x.m;
  }
  const payback = !wasNeg ? null : lastNeg + 1 < horizon ? lastNeg + 1 : null;
  const capex = phases.reduce((a, p) => a + p.capex, 0);
  /** @param {number} i @returns {PlanYear} */
  const y = (i) =>
    months.slice(i * 12, i * 12 + 12).reduce(
      (a, x) => ({
        revenue: a.revenue + x.revenue,
        opex: a.opex + x.opex,
        capex: a.capex + x.capex,
        net: a.net + x.net,
      }),
      { revenue: 0, opex: 0, capex: 0, net: 0 },
    );
  const years = Array.from({ length: Math.ceil(horizon / 12) }, (_, i) => y(i));
  const stable = months.slice(-12).reduce((a, x) => a + x.revenue - x.opex, 0);
  return {
    months,
    years,
    capex,
    peakFunding: -peak,
    payback,
    firstEven: firstEven != null && firstEven !== payback ? firstEven : null,
    neverNegative: !wasNeg,
    endCash: cum,
    stableYearProfit: stable,
    roi: capex ? cum / capex : null,
  };
}

// What the park operator keeps from one stall for a period. deal: rent | share | greater.
// rent is a monthly figure; days/daysInMonth prorates it for part months.
/**
 * @param {Pick<Stall, 'deal' | 'rent_monthly' | 'share_pct'>} stall
 * @param {number} gross the stall's sales
 * @param {number} [frac] the part of a month
 */
export function stallTake(stall, gross, frac = 1) {
  const rent = (stall.rent_monthly || 0) * frac,
    share = gross * ((stall.share_pct || 0) / 100);
  const take =
    stall.deal === 'rent' ? rent : stall.deal === 'share' ? share : Math.max(rent, share);
  const basis =
    stall.deal === 'rent'
      ? 'rent'
      : stall.deal === 'share'
        ? 'share'
        : share >= rent
          ? 'share'
          : 'rent';
  return { gross, rent, share, take, basis, vendor: gross - take };
}

// Settlement for a park over [from, to] (inclusive dates as YYYY-MM-DD). sales: [{ stall_id, day, gross }].
/**
 * @template {Pick<Stall, 'id' | 'vendor_name' | 'deal' | 'rent_monthly' | 'share_pct'>} S
 * @param {{ service_charge_monthly?: number }} park
 * @param {S[]} stalls
 * @param {import('./types.js').Sale[]} sales
 * @param {string} from
 * @param {string} to
 */
export function settle(park, stalls, sales, from, to) {
  const d0 = new Date(from + 'T00:00:00Z'),
    d1 = new Date(to + 'T00:00:00Z');
  const days = Math.round((d1.getTime() - d0.getTime()) / 864e5) + 1;
  const dim = new Date(Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth() + 1, 0)).getUTCDate();
  const frac = days / dim;
  const rows = stalls.map((s) => {
    const mine = sales.filter((x) => x.stall_id === s.id && x.day >= from && x.day <= to);
    const gross = mine.reduce((a, x) => a + x.gross, 0);
    const t = s.vendor_name
      ? stallTake(s, gross, frac)
      : { gross: 0, rent: 0, share: 0, take: 0, basis: '', vendor: 0 };
    const service = s.vendor_name ? (park.service_charge_monthly || 0) * frac : 0;
    return {
      stall: s,
      days: mine.length,
      ...t,
      service,
      due: t.take + service,
      vendorNet: t.vendor - service,
    };
  });
  /** @param {'gross' | 'take' | 'service' | 'due' | 'vendorNet'} k */
  const sum = (k) => rows.reduce((a, r) => a + r[k], 0);
  return {
    from,
    to,
    days,
    frac,
    rows,
    gross: sum('gross'),
    take: sum('take'),
    service: sum('service'),
    due: sum('due'),
    vendorNet: sum('vendorNet'),
  };
}

// Locker fees: the courier pays per drop; the recipient pays per day held past the free days.
/**
 * @param {{ free_days: number, price_hold_day: number }} hub
 * @param {string | Date} droppedAt
 * @param {string | Date} [at] defaults to now
 */
export function lockerFees(hub, droppedAt, at = new Date()) {
  const held = Math.max(0, (new Date(at).getTime() - new Date(droppedAt).getTime()) / 864e5);
  const late = Math.max(0, Math.ceil(held - hub.free_days));
  return { heldDays: held, lateDays: late, overdue: late * hub.price_hold_day };
}
