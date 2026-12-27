// Shapes of the records this app reads and sends (type checking only; nothing here runs).
// Amounts are plain numbers in Jamaican dollars; days are 'YYYY-MM-DD' and months 'YYYY-MM'.

/** @typedef {'popup' | 'park' | 'lockers' | 'build' | 'other'} PhaseKind */

/**
 * A site being planned.
 * @typedef {object} Site
 * @property {number} id
 * @property {string} name
 * @property {string} location
 * @property {number} area_sqft
 * @property {number} growth_pct yearly growth of each phase's revenue
 * @property {string} launch_date
 * @property {string} notes
 * @property {string} color
 */
/**
 * One phase of a site: built over build_months from start_month, then run until end_month (0 runs to the end).
 * @typedef {object} Phase
 * @property {number} id
 * @property {number} site_id
 * @property {string} name
 * @property {PhaseKind} kind
 * @property {number} start_month
 * @property {number} build_months
 * @property {number} capex
 * @property {number} opex_monthly
 * @property {number} revenue_monthly
 * @property {number} ramp_months
 * @property {number} end_month
 * @property {number} [position]
 */
/** A month's actual income from the site's linked vendor parks and locker hubs. */
/** @typedef {{ park: number, lockers: number }} Actual */
/** A site with its phases and its actual income by month. */
/** @typedef {Site & { phases: Phase[], actual: Record<string, Actual> }} SiteRow */
/** @typedef {{ id: number, name: string }} SiteRef */

/** @typedef {'rent' | 'share' | 'greater'} Deal */
/**
 * @typedef {object} Park
 * @property {number} id
 * @property {number | null} site_id
 * @property {string} name
 * @property {number} service_charge_monthly
 * @property {string} color
 */
/**
 * A stall in a vendor park and the deal its vendor is on (no vendor_name means it is empty).
 * @typedef {object} Stall
 * @property {number} id
 * @property {number} park_id
 * @property {string} code
 * @property {string} size
 * @property {string} vendor_name
 * @property {string} category
 * @property {Deal} deal
 * @property {number} rent_monthly
 * @property {number} share_pct
 * @property {number} [position]
 */
/** One stall's sales for one day. */
/** @typedef {{ stall_id: number, day: string, gross: number }} Sale */
/**
 * One stall's line in a closed settlement.
 * @typedef {{ stall_id: number, code: string, vendor: string, deal: Deal, rent_monthly: number,
 *   share_pct: number, days: number, gross: number, rent: number, share: number, take: number,
 *   basis: string, service: number, due: number, vendorNet: number }} SettledRow
 */
/**
 * A settlement as it is stored when a month is closed.
 * @typedef {{ from: string, to: string, days: number, gross: number, take: number, service: number,
 *   due: number, vendorNet: number, rows: SettledRow[] }} SettlementData
 */
/** @typedef {{ id: number, park_id: number, period: string, data: SettlementData, closed_at: string }} Settlement */
/** A park with its site's name, stalls and closed settlements. */
/** @typedef {Park & { site_name: string | null, stalls: Stall[], settlements: Settlement[] }} ParkRow */

/**
 * A parcel locker hub and its fees.
 * @typedef {object} Hub
 * @property {number} id
 * @property {number | null} site_id
 * @property {string} name
 * @property {string} location
 * @property {number} price_drop the courier pays this per drop
 * @property {number} price_hold_day the recipient pays this per day held past the free days
 * @property {number} free_days
 * @property {number} rent_monthly
 * @property {number} power_monthly
 * @property {string} color
 */
/** A hub with its site's name and how many lockers and waiting parcels it has. */
/** @typedef {Hub & { site_name: string | null, lockers: number, waiting: number }} HubRow */
/** @typedef {'S' | 'M' | 'L'} LockerSize */
/** @typedef {{ id: number, hub_id: number, label: string, size: LockerSize, status: 'ok' | 'out' }} Locker */
/**
 * A parcel waiting in a locker.
 * @typedef {{ id: number, locker_id: number | null, ref: string, recipient: string, phone4: string,
 *   courier: string, size: LockerSize, dropped_at: string, fee_drop: number, tries: number }} WaitingParcel
 */
/**
 * A parcel that was collected or returned.
 * @typedef {{ id: number, ref: string, recipient: string, courier: string,
 *   status: 'collected' | 'returned', dropped_at: string, closed_at: string, fee_drop: number,
 *   fee_overdue: number, label: string | null }} ClosedParcel
 */
/** @typedef {{ day: string, drops: number, fees: number, occupied: number }} HubDay */
/**
 * The last 30 days at a hub.
 * @typedef {{ collected: number, returned: number, dwell: number | null,
 *   late_share: number | null }} HubStats
 */
/**
 * Everything a hub's screen shows.
 * @typedef {{ lockers: Locker[], waiting: WaitingParcel[], recent: ClosedParcel[], daily: HubDay[],
 *   stats: HubStats }} HubDetail
 */

export {};
