import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { planSite, stallTake, settle, lockerFees } from '../lib/plan.js';
import { hashCode, sameCode, pickupCode, parcelRef } from '../lib/codes.js';

register('./helpers/next-resolve.mjs', import.meta.url);
const { phaseFields, stallFields, money } = await import('../lib/fields.js');
const { monthRange, validMonth } = await import('../lib/own.js');

const phase = (over = {}) => ({
  id: 1,
  start_month: 0,
  build_months: 2,
  capex: 1000,
  revenue_monthly: 500,
  opex_monthly: 100,
  ramp_months: 1,
  end_month: 0,
  ...over,
});

test('planSite spreads capex over the build and finds payback', () => {
  const r = planSite({ growth_pct: 0 }, [phase()], 12);
  assert.equal(r.months[0].capex, 500);
  assert.equal(r.months[1].capex, 500);
  assert.equal(r.months[2].revenue, 500);
  assert.deepEqual(
    r.months.slice(0, 5).map((m) => m.cum),
    [-500, -1000, -600, -200, 200],
  );
  assert.equal(r.payback, 4); // cash is positive for good from month index 4
  assert.equal(r.peakFunding, 1000);
  assert.equal(r.capex, 1000);
  assert.equal(r.endCash, 3000); // 10 operating months x 400 - 1000 capex
  assert.equal(r.roi, 3);
  assert.equal(r.stableYearProfit, 4000);
  assert.equal(r.neverNegative, false);
  assert.equal(r.years.length, 1);
});

test('planSite ramps revenue up and grows it each year', () => {
  const r = planSite(
    { growth_pct: 10 },
    [phase({ build_months: 0, capex: 0, ramp_months: 4 })],
    24,
  );
  assert.deepEqual(
    r.months.slice(0, 4).map((m) => m.revenue),
    [125, 250, 375, 500],
  );
  assert.ok(Math.abs(r.months[12].revenue - 550) < 1e-9);
  assert.equal(r.neverNegative, true);
  assert.equal(r.payback, null);
});

test('stallTake keeps the greater of rent and revenue share', () => {
  /** @type {Pick<import('../lib/types.js').Stall, 'deal' | 'rent_monthly' | 'share_pct'>} */
  const stall = { deal: 'greater', rent_monthly: 30000, share_pct: 10 };
  const t = stallTake(stall, 400000);
  assert.equal(t.take, 40000);
  assert.equal(t.basis, 'share');
  assert.equal(t.vendor, 360000);
  assert.equal(stallTake({ ...stall, deal: 'rent' }, 400000).take, 30000);
  assert.equal(stallTake(stall, 100000, 0.5).take, 15000); // half-month rent beats a 10k share
});

test('settle prorates rent and the service charge for part of a month', () => {
  /** @type {Pick<import('../lib/types.js').Stall, 'id' | 'vendor_name' | 'deal' | 'rent_monthly' | 'share_pct'>[]} */
  const stalls = [
    { id: 1, vendor_name: 'Jerk Hut', deal: 'rent', rent_monthly: 30000, share_pct: 0 },
    { id: 2, vendor_name: '', deal: 'rent', rent_monthly: 30000, share_pct: 0 },
  ];
  const sales = [
    { stall_id: 1, day: '2026-04-02', gross: 10000 },
    { stall_id: 1, day: '2026-04-20', gross: 99999 },
  ];
  const s = settle({ service_charge_monthly: 2000 }, stalls, sales, '2026-04-01', '2026-04-15');
  assert.equal(s.days, 15);
  assert.equal(s.frac, 0.5);
  assert.equal(s.rows[0].gross, 10000);
  assert.equal(s.rows[0].take, 15000);
  assert.equal(s.rows[0].service, 1000);
  assert.equal(s.rows[0].due, 16000);
  assert.equal(s.rows[1].due, 0); // an empty stall owes nothing
  assert.equal(s.due, 16000);
});

test('lockerFees charges whole late days after the free days', () => {
  const f = lockerFees(
    { free_days: 3, price_hold_day: 200 },
    '2026-01-01T00:00:00Z',
    '2026-01-06T12:00:00Z',
  );
  assert.equal(f.heldDays, 5.5);
  assert.equal(f.lateDays, 3);
  assert.equal(f.overdue, 600);
  assert.equal(
    lockerFees({ free_days: 3, price_hold_day: 200 }, '2026-01-01', '2026-01-02').overdue,
    0,
  );
});

test('pickup codes are stored as hashes and checked safely', () => {
  const code = pickupCode();
  assert.match(code, /^\d{6}$/);
  assert.match(parcelRef(), /^P[A-HJ-NP-Z2-9]{7}$/);
  const h = hashCode('PABC', code);
  assert.equal(sameCode('PABC', code, h), true);
  assert.equal(sameCode('PABC', code === '000000' ? '000001' : '000000', h), false);
});

test('month helpers', () => {
  assert.deepEqual(monthRange('2028-02'), ['2028-02-01', '2028-02-29']);
  assert.equal(validMonth('2026-13'), null);
  assert.equal(validMonth('2026-07'), '2026-07');
});

test('form fields are checked and cleaned', () => {
  assert.equal(money('J$1,500'), 1500);
  assert.throws(
    () => phaseFields({ name: 'Build', start_month: 2, build_months: 4, end_month: 5 }),
    /has to end after its build/,
  );
  assert.throws(() => stallFields({ code: 'a1', share_pct: 70 }), /at most 60%/);
  const s = stallFields({
    code: 'a-1!',
    vendor_name: 'Patty Shop',
    deal: 'rent',
    rent_monthly: '25000',
  });
  assert.equal(s.code, 'A-1');
  assert.equal(s.rent_monthly, 25000);
  assert.equal(s.size, 'Medium');
});
