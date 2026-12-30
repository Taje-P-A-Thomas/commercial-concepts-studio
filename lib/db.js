import { createDb } from '@pillar/core/db';
import { OWNED } from './owned.js';
import { rng } from '@pillar/core/fmt';
import { SITES, PARK, SALES_BASE, HUBS, COURIERS, NAMES } from './seeddata.js';
import { stallTake } from './plan.js';
import { hashCode, parcelRef } from './codes.js';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS cc_sites (
  id SERIAL PRIMARY KEY, user_id INT NOT NULL REFERENCES cc_users(id) ON DELETE CASCADE,
  name TEXT NOT NULL, location TEXT NOT NULL DEFAULT '', area_sqft DOUBLE PRECISION NOT NULL DEFAULT 0, growth_pct DOUBLE PRECISION NOT NULL DEFAULT 0,
  launch_date DATE NOT NULL DEFAULT CURRENT_DATE, notes TEXT NOT NULL DEFAULT '', color TEXT NOT NULL DEFAULT '#0f766e', created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS cc_phases (
  id SERIAL PRIMARY KEY, user_id INT NOT NULL REFERENCES cc_users(id) ON DELETE CASCADE, site_id INT NOT NULL REFERENCES cc_sites(id) ON DELETE CASCADE,
  name TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'other', start_month INT NOT NULL DEFAULT 0, build_months INT NOT NULL DEFAULT 0,
  capex DOUBLE PRECISION NOT NULL DEFAULT 0, opex_monthly DOUBLE PRECISION NOT NULL DEFAULT 0, revenue_monthly DOUBLE PRECISION NOT NULL DEFAULT 0,
  ramp_months INT NOT NULL DEFAULT 1, end_month INT NOT NULL DEFAULT 0, position INT NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS cc_parks (
  id SERIAL PRIMARY KEY, user_id INT NOT NULL REFERENCES cc_users(id) ON DELETE CASCADE, site_id INT REFERENCES cc_sites(id) ON DELETE SET NULL,
  name TEXT NOT NULL, service_charge_monthly DOUBLE PRECISION NOT NULL DEFAULT 0, color TEXT NOT NULL DEFAULT '#0f766e'
);
CREATE TABLE IF NOT EXISTS cc_stalls (
  id SERIAL PRIMARY KEY, user_id INT NOT NULL REFERENCES cc_users(id) ON DELETE CASCADE, park_id INT NOT NULL REFERENCES cc_parks(id) ON DELETE CASCADE,
  code TEXT NOT NULL, size TEXT NOT NULL DEFAULT 'Medium', vendor_name TEXT NOT NULL DEFAULT '', category TEXT NOT NULL DEFAULT '',
  deal TEXT NOT NULL DEFAULT 'greater' CHECK (deal IN ('rent','share','greater')), rent_monthly DOUBLE PRECISION NOT NULL DEFAULT 0, share_pct DOUBLE PRECISION NOT NULL DEFAULT 0,
  position INT NOT NULL DEFAULT 0, UNIQUE (park_id, code)
);
CREATE TABLE IF NOT EXISTS cc_sales (
  id SERIAL PRIMARY KEY, user_id INT NOT NULL REFERENCES cc_users(id) ON DELETE CASCADE, park_id INT NOT NULL REFERENCES cc_parks(id) ON DELETE CASCADE,
  stall_id INT NOT NULL REFERENCES cc_stalls(id) ON DELETE CASCADE, day DATE NOT NULL, gross DOUBLE PRECISION NOT NULL CHECK (gross >= 0), UNIQUE (stall_id, day)
);
CREATE INDEX IF NOT EXISTS cc_sales_park_day ON cc_sales(park_id, day);
CREATE TABLE IF NOT EXISTS cc_settlements (
  id SERIAL PRIMARY KEY, user_id INT NOT NULL REFERENCES cc_users(id) ON DELETE CASCADE, park_id INT NOT NULL REFERENCES cc_parks(id) ON DELETE CASCADE,
  period TEXT NOT NULL, data JSONB NOT NULL, closed_at TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE (park_id, period)
);
CREATE TABLE IF NOT EXISTS cc_hubs (
  id SERIAL PRIMARY KEY, user_id INT NOT NULL REFERENCES cc_users(id) ON DELETE CASCADE, site_id INT REFERENCES cc_sites(id) ON DELETE SET NULL,
  name TEXT NOT NULL, location TEXT NOT NULL DEFAULT '', price_drop DOUBLE PRECISION NOT NULL DEFAULT 250, price_hold_day DOUBLE PRECISION NOT NULL DEFAULT 150,
  free_days INT NOT NULL DEFAULT 3, rent_monthly DOUBLE PRECISION NOT NULL DEFAULT 0, power_monthly DOUBLE PRECISION NOT NULL DEFAULT 0, color TEXT NOT NULL DEFAULT '#0f766e'
);
CREATE TABLE IF NOT EXISTS cc_lockers (
  id SERIAL PRIMARY KEY, user_id INT NOT NULL REFERENCES cc_users(id) ON DELETE CASCADE, hub_id INT NOT NULL REFERENCES cc_hubs(id) ON DELETE CASCADE,
  label TEXT NOT NULL, size TEXT NOT NULL CHECK (size IN ('S','M','L')), status TEXT NOT NULL DEFAULT 'ok' CHECK (status IN ('ok','out')), UNIQUE (hub_id, label)
);
CREATE TABLE IF NOT EXISTS cc_parcels (
  id SERIAL PRIMARY KEY, user_id INT NOT NULL REFERENCES cc_users(id) ON DELETE CASCADE, hub_id INT NOT NULL REFERENCES cc_hubs(id) ON DELETE CASCADE,
  locker_id INT REFERENCES cc_lockers(id) ON DELETE SET NULL, ref TEXT NOT NULL UNIQUE, recipient TEXT NOT NULL, phone4 TEXT NOT NULL DEFAULT '', courier TEXT NOT NULL DEFAULT '',
  size TEXT NOT NULL DEFAULT 'S', code_hash TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting','collected','returned')),
  dropped_at TIMESTAMPTZ NOT NULL DEFAULT now(), closed_at TIMESTAMPTZ, fee_drop DOUBLE PRECISION NOT NULL DEFAULT 0, fee_overdue DOUBLE PRECISION NOT NULL DEFAULT 0, tries INT NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX IF NOT EXISTS cc_parcels_one_per_locker ON cc_parcels(locker_id) WHERE status = 'waiting';
CREATE INDEX IF NOT EXISTS cc_parcels_hub ON cc_parcels(hub_id, dropped_at);
`;
// The columns each form can set, in the order the INSERT and UPDATE queries list them.
/** @type {(keyof ReturnType<typeof import('./fields.js').siteFields>)[]} */
export const SITE_COLS = [
  'name',
  'location',
  'area_sqft',
  'growth_pct',
  'launch_date',
  'notes',
  'color',
];
/** @type {(keyof ReturnType<typeof import('./fields.js').phaseFields>)[]} */
export const PHASE_COLS = [
  'name',
  'kind',
  'start_month',
  'build_months',
  'capex',
  'opex_monthly',
  'revenue_monthly',
  'ramp_months',
  'end_month',
];
/** @type {(keyof ReturnType<typeof import('./fields.js').stallFields>)[]} */
export const STALL_COLS = [
  'code',
  'size',
  'vendor_name',
  'category',
  'deal',
  'rent_monthly',
  'share_pct',
];
/** @type {(keyof ReturnType<typeof import('./fields.js').hubFields>)[]} */
export const HUB_COLS = [
  'name',
  'location',
  'site_id',
  'price_drop',
  'price_hold_day',
  'free_days',
  'rent_monthly',
  'power_monthly',
  'color',
];
/** @typedef {import('./types.js').Stall} Stall */
/** @param {Date} d */
const ymd = (d) => d.toISOString().slice(0, 10);

/** @type {import('@pillar/core/db').SeedUser} */
export async function seedUser(c, uid) {
  const R = rng(uid * 7919 + 3);
  const now = new Date();
  /** @type {number[]} */
  const siteIds = [];
  for (const [si, s] of SITES.entries()) {
    const launch = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (si === 0 ? 10 : 7), 1),
    );
    const site = (
      await c.query(
        'INSERT INTO cc_sites (user_id, name, location, area_sqft, growth_pct, launch_date, notes, color) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id',
        [uid, s.name, s.location, s.area_sqft, s.growth_pct, ymd(launch), s.notes, s.color],
      )
    ).rows[0];
    siteIds.push(site.id);
    for (const [i, p] of s.phases.entries())
      await c.query(
        'INSERT INTO cc_phases (user_id, site_id, name, kind, start_month, build_months, ' +
          'capex, opex_monthly, revenue_monthly, ramp_months, end_month, position) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)',
        [uid, site.id, ...p, i],
      );
  }
  // Vendor park with ~4 months of daily sales, ending yesterday. Every full past month is settled (closed).
  const park = (
    await c.query(
      'INSERT INTO cc_parks (user_id, site_id, name, service_charge_monthly, color) VALUES ($1,$2,$3,$4,$5) RETURNING id',
      [uid, siteIds[0], PARK.name, PARK.service_charge_monthly, '#0f766e'],
    )
  ).rows[0];
  /** @type {Stall[]} */
  const stalls = [];
  for (const [i, [code, size, vendor, cat, deal, rent, share]] of PARK.stalls.entries())
    stalls.push(
      (
        await c.query(
          'INSERT INTO cc_stalls (user_id, park_id, code, size, vendor_name, category, deal, rent_monthly, share_pct, position) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *',
          [uid, park.id, code, size, vendor, cat, deal, rent, share, i],
        )
      ).rows[0],
    );
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 3, 1));
  /** @type {number[]} stall ids */
  const S = [];
  /** @type {string[]} days */
  const D = [];
  /** @type {number[]} gross sales */
  const G = [];
  for (
    let d = new Date(start);
    d < new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    d = new Date(d.getTime() + 864e5)
  ) {
    const wd = d.getUTCDay();
    if (wd === 1) continue; // closed Mondays
    const f = (wd === 5 || wd === 6 ? 1.8 : wd === 0 ? 1.4 : 1) * (0.75 + R() * 0.5);
    for (const s of stalls) {
      const b = SALES_BASE[s.code];
      if (!b) continue;
      S.push(s.id);
      D.push(ymd(d));
      G.push(Math.round((b * f) / 100) * 100);
    }
  }
  await c.query(
    'INSERT INTO cc_sales (user_id, park_id, stall_id, day, gross) SELECT $1, $2, s, d::date, g FROM unnest($3::int[], $4::text[], $5::float8[]) AS x(s, d, g)',
    [uid, park.id, S, D, G],
  );
  for (let k = 3; k >= 1; k--) {
    const a = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - k, 1)),
      b = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - k + 1, 0));
    const { settle } = await import('./plan.js');
    const sales = S.map((s, i) => ({ stall_id: s, day: D[i], gross: G[i] }));
    const st = settle(
      { service_charge_monthly: PARK.service_charge_monthly },
      stalls.map(numStall),
      sales,
      ymd(a),
      ymd(b),
    );
    await c.query(
      'INSERT INTO cc_settlements (user_id, park_id, period, data) VALUES ($1,$2,$3,$4)',
      [uid, park.id, ymd(a).slice(0, 7), JSON.stringify(slimSettlement(st))],
    );
  }
  // Locker hubs with 45 days of parcels. A small queue model assigns real lockers, so today's occupancy is consistent.
  for (const h of HUBS) {
    const hub = (
      await c.query(
        'INSERT INTO cc_hubs (user_id, site_id, name, location, price_drop, price_hold_day, free_days, rent_monthly, power_monthly, color) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *',
        [
          uid,
          siteIds[h.site],
          h.name,
          h.location,
          h.price_drop,
          h.price_hold_day,
          h.free_days,
          h.rent_monthly,
          h.power_monthly,
          h.color,
        ],
      )
    ).rows[0];
    /** @type {import('./types.js').Locker[]} */
    const lockers = [];
    for (const [size, n] of /** @type {Array<[string, number]>} */ (h.sizes))
      for (let i = 1; i <= n; i++)
        lockers.push(
          (
            await c.query(
              'INSERT INTO cc_lockers (user_id, hub_id, label, size, status) VALUES ($1,$2,$3,$4,$5) RETURNING *',
              [
                uid,
                hub.id,
                `${size}${String(i).padStart(2, '0')}`,
                size,
                size === 'M' && i === 7 ? 'out' : 'ok',
              ],
            )
          ).rows[0],
        );
    const freeAt = new Map(lockers.map((l) => [l.id, 0]));
    // locker, ref, recipient, phone4, courier, size, status, dropped_at, closed_at, fee_drop, fee_overdue
    /** @type {[number, string, string, string, string, string, string, string, string | null, number, number][]} */
    const P = [];
    const t0 = now.getTime() - 45 * 864e5;
    for (let day = 0; day < 45; day++) {
      const wd = new Date(t0 + day * 864e5).getUTCDay();
      const n = Math.round(
        h.perDay *
          (wd === 0 ? 0.4 : wd === 6 ? 0.8 : 1) *
          (0.7 + R() * 0.6) *
          (0.75 + (day / 45) * 0.4),
      );
      for (let j = 0; j < n; j++) {
        const at = t0 + day * 864e5 + (13 + R() * 9) * 36e5;
        if (at > now.getTime() - 20 * 6e4) continue;
        const sz = R() < 0.6 ? 'S' : R() < 0.75 ? 'M' : 'L';
        const ok = ['S', 'M', 'L'].slice(['S', 'M', 'L'].indexOf(sz));
        const L = lockers.find(
          (l) =>
            l.status === 'ok' &&
            ok.includes(l.size) &&
            /** @type {number} every locker is in the map */ (freeAt.get(l.id)) <= at,
        );
        if (!L) continue;
        const dwell = R() < 0.04 ? 9 : -Math.log(1 - R()) * 1.3 + 0.05; // days
        let end = at + dwell * 864e5,
          status = 'collected';
        if (dwell >= 9) {
          end = at + 7 * 864e5;
          status = 'returned';
        }
        if (end > now.getTime()) {
          status = 'waiting';
          end = Infinity;
        }
        freeAt.set(L.id, end);
        const late = status === 'collected' ? Math.max(0, Math.ceil(dwell - h.free_days)) : 0;
        P.push([
          L.id,
          parcelRef(),
          NAMES[Math.floor(R() * NAMES.length)],
          String(1000 + Math.floor(R() * 9000)),
          COURIERS[Math.floor(R() * COURIERS.length)],
          sz,
          status,
          new Date(at).toISOString(),
          status === 'waiting' ? null : new Date(end).toISOString(),
          h.price_drop,
          late * h.price_hold_day,
        ]);
      }
    }
    for (const p of P)
      await c.query(
        'INSERT INTO cc_parcels (user_id, hub_id, locker_id, ref, recipient, phone4, courier, ' +
          'size, status, dropped_at, closed_at, fee_drop, fee_overdue, code_hash) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)',
        [uid, hub.id, ...p, hashCode(p[1], String(Math.floor(R() * 1e6)).padStart(6, '0'))],
      );
  }
}
/**
 * A settlement trimmed to what is stored when a month is closed.
 * @param {ReturnType<typeof import('./plan.js').settle<Stall>>} st
 * @returns {import('./types.js').SettlementData}
 */
export const slimSettlement = (st) => ({
  from: st.from,
  to: st.to,
  days: st.days,
  gross: st.gross,
  take: st.take,
  service: st.service,
  due: st.due,
  vendorNet: st.vendorNet,
  rows: st.rows.map((r) => ({
    stall_id: r.stall.id,
    code: r.stall.code,
    vendor: r.stall.vendor_name,
    deal: r.stall.deal,
    rent_monthly: r.stall.rent_monthly,
    share_pct: r.stall.share_pct,
    days: r.days,
    gross: r.gross,
    rent: r.rent,
    share: r.share,
    take: r.take,
    basis: r.basis,
    service: r.service,
    due: r.due,
    vendorNet: r.vendorNet,
  })),
});

export const db = createDb({
  app: 'commercial-concepts',
  prefix: 'cc_',
  schema: SCHEMA,
  seedUser,
  owned: OWNED,
});
/** @template T @param {T} x @returns {T} */
export const plain = (x) => JSON.parse(JSON.stringify(x));
/** The stall with its money columns as numbers. @param {Stall} s @returns {Stall} */
export const numStall = (s) => ({ ...s, rent_monthly: +s.rent_monthly, share_pct: +s.share_pct });

/** @param {number} uid @returns {Promise<import('./types.js').SiteRow[]>} */
export async function getSites(uid) {
  const sites = await db.q(
    "SELECT *, to_char(launch_date, 'YYYY-MM-DD') AS launch_date FROM cc_sites WHERE user_id = $1 ORDER BY id",
    [uid],
  );
  const phases = await db.q('SELECT * FROM cc_phases WHERE user_id = $1 ORDER BY position, id', [
    uid,
  ]);
  const actual = await actualsBySite(uid);
  return plain(
    sites.map((s) => ({
      ...s,
      phases: phases.filter((p) => p.site_id === s.id),
      actual: actual[s.id] || {},
    })),
  );
}
// Actual monthly income for each site from its linked vendor parks (operator's take + service charge) and locker hubs (fees less nothing).
/** @param {number} uid */
export async function actualsBySite(uid) {
  /** @type {Record<number, Record<string, import('./types.js').Actual>>} site id, then month */
  const out = {};
  const parks = await db.q('SELECT * FROM cc_parks WHERE user_id = $1 AND site_id IS NOT NULL', [
    uid,
  ]);
  for (const p of parks) {
    const stalls = (await db.q('SELECT * FROM cc_stalls WHERE park_id = $1', [p.id])).map(numStall);
    const rows = await db.q(
      "SELECT stall_id, to_char(day, 'YYYY-MM') AS ym, sum(gross)::float AS gross FROM cc_sales WHERE park_id = $1 GROUP BY 1, 2",
      [p.id],
    );
    for (const r of rows) {
      const s = stalls.find((x) => x.id === r.stall_id);
      if (!s?.vendor_name) continue;
      const m = ((out[p.site_id] ||= {})[r.ym] ||= { park: 0, lockers: 0 });
      m.park += stallTake(s, r.gross).take + p.service_charge_monthly;
    }
  }
  const lk = await db.q(
    "SELECT h.site_id, to_char(p.dropped_at AT TIME ZONE 'America/Jamaica', 'YYYY-MM') " +
      'AS ym, sum(p.fee_drop + p.fee_overdue)::float AS fees FROM cc_parcels p JOIN cc_hubs ' +
      'h ON h.id = p.hub_id WHERE p.user_id = $1 AND h.site_id IS NOT NULL GROUP BY 1, 2',
    [uid],
  );
  for (const r of lk) ((out[r.site_id] ||= {})[r.ym] ||= { park: 0, lockers: 0 }).lockers += r.fees;
  return out;
}
/** @param {number} uid @returns {Promise<import('./types.js').ParkRow[]>} */
export async function getParks(uid) {
  const parks = await db.q(
    'SELECT p.*, s.name AS site_name FROM cc_parks p LEFT JOIN cc_sites s ON s.id = p.site_id WHERE p.user_id = $1 ORDER BY p.id',
    [uid],
  );
  const stalls = (
    await db.q('SELECT * FROM cc_stalls WHERE user_id = $1 ORDER BY position, code', [uid])
  ).map(numStall);
  const settlements = await db.q(
    'SELECT id, park_id, period, data, closed_at FROM cc_settlements WHERE user_id = $1 ORDER BY period DESC',
    [uid],
  );
  return plain(
    parks.map((p) => ({
      ...p,
      stalls: stalls.filter((s) => s.park_id === p.id),
      settlements: settlements.filter((s) => s.park_id === p.id),
    })),
  );
}
/** @param {number} parkId @param {string} from @param {string} to @returns {Promise<import('./types.js').Sale[]>} */
export async function salesFor(parkId, from, to) {
  return plain(
    await db.q(
      "SELECT stall_id, to_char(day, 'YYYY-MM-DD') AS day, gross FROM cc_sales WHERE park_id = $1 AND day BETWEEN $2 AND $3 ORDER BY day",
      [parkId, from, to],
    ),
  );
}
/** The closed month a day falls in, or null. @param {number} parkId @param {unknown} day @returns {Promise<{ period: string } | null>} */
export async function closedPeriod(parkId, day) {
  return db.one('SELECT period FROM cc_settlements WHERE park_id = $1 AND period = $2', [
    parkId,
    String(day).slice(0, 7),
  ]);
}
/** @param {number} uid @returns {Promise<import('./types.js').HubRow[]>} */
export async function getHubs(uid) {
  return plain(
    await db.q(
      `SELECT h.*, s.name AS site_name,
      (SELECT count(*)::int FROM cc_lockers l WHERE l.hub_id = h.id) AS lockers,
      (SELECT count(*)::int FROM cc_parcels p WHERE p.hub_id = h.id AND p.status = 'waiting') AS waiting
    FROM cc_hubs h LEFT JOIN cc_sites s ON s.id = h.site_id WHERE h.user_id = $1 ORDER BY h.id`,
      [uid],
    ),
  );
}
/** @param {number} hubId @returns {Promise<import('./types.js').HubDetail>} */
export async function hubDetail(hubId) {
  const [lockers, waiting, recent, daily] = await Promise.all([
    db.q('SELECT * FROM cc_lockers WHERE hub_id = $1 ORDER BY size, label', [hubId]),
    db.q(
      "SELECT id, locker_id, ref, recipient, phone4, courier, size, dropped_at, fee_drop, tries FROM cc_parcels WHERE hub_id = $1 AND status = 'waiting' ORDER BY dropped_at",
      [hubId],
    ),
    db.q(
      'SELECT p.id, p.ref, p.recipient, p.courier, p.status, p.dropped_at, p.closed_at, ' +
        'p.fee_drop, p.fee_overdue, l.label FROM cc_parcels p LEFT JOIN cc_lockers l ON l.id ' +
        "= p.locker_id WHERE p.hub_id = $1 AND p.status <> 'waiting' ORDER BY p.closed_at " +
        'DESC LIMIT 25',
      [hubId],
    ),
    db.q(
      `SELECT to_char(d, 'YYYY-MM-DD') AS day,
        (SELECT count(*)::int FROM cc_parcels p WHERE p.hub_id = $1 AND (p.dropped_at AT TIME ZONE 'America/Jamaica')::date = d) AS drops,
        (SELECT coalesce(sum(p.fee_drop + p.fee_overdue), 0)::float FROM cc_parcels p WHERE p.hub_id = $1 AND (p.dropped_at AT TIME ZONE 'America/Jamaica')::date = d) AS fees,
        (SELECT count(*)::int FROM cc_parcels p WHERE p.hub_id = $1 AND p.dropped_at <= (d + 1)::timestamp AT TIME ZONE
        'America/Jamaica' AND (p.closed_at IS NULL OR p.closed_at > (d + 1)::timestamp AT TIME ZONE 'America/Jamaica')) AS occupied
      FROM (SELECT g::date AS d FROM generate_series((now() AT TIME ZONE 'America/Jamaica')::date - 29, (now() AT TIME ZONE 'America/Jamaica')::date, interval '1 day') AS g) AS days`,
      [hubId],
    ),
  ]);
  const stats = await db.one(
    `SELECT count(*) FILTER (WHERE status = 'collected')::int AS collected, count(*) FILTER (WHERE status = 'returned')::int AS returned,
      avg(extract(epoch FROM closed_at - dropped_at) / 86400) FILTER (WHERE status = 'collected')::float AS dwell,
      (count(*) FILTER (WHERE fee_overdue > 0))::float / nullif(count(*) FILTER (WHERE status = 'collected'), 0) AS late_share
    FROM cc_parcels WHERE hub_id = $1 AND dropped_at > now() - interval '30 days'`,
    [hubId],
  );
  return plain({ lockers, waiting, recent, daily, stats });
}
