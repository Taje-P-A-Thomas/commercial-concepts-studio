// The tables that hold each account's own records: used for "Download my data" and the
// owner view's record counts (see @pillar/core/account and @pillar/core/admin).
/** @type {import('@pillar/core/db').OwnedTable[]} */
export const OWNED = [
  { key: 'sites', label: 'Sites', table: 'cc_sites' },
  { key: 'phases', label: 'Build phases', table: 'cc_phases' },
  { key: 'parks', label: 'Food parks', table: 'cc_parks' },
  { key: 'stalls', label: 'Stalls', table: 'cc_stalls' },
  { key: 'sales', label: 'Daily sales', table: 'cc_sales' },
  { key: 'settlements', label: 'Closed settlements', table: 'cc_settlements' },
  { key: 'hubs', label: 'Locker hubs', table: 'cc_hubs' },
  { key: 'lockers', label: 'Lockers', table: 'cc_lockers' },
  { key: 'parcels', label: 'Parcels', table: 'cc_parcels' },
];
