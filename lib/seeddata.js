// All names, places and figures are fictional.
export const SITES = [
  {
    name: 'Harbourview Yard (fictional)',
    location: 'Kingston waterfront',
    area_sqft: 42000,
    growth_pct: 6,
    color: '#0f766e',
    notes:
      'Vacant lot activated in four phases: weekend pop-ups first, then a vendor food park and a locker hub, then a two-storey retail block.',
    phases: [
      ['Weekend pop-up markets', 'popup', 0, 1, 2_500_000, 380_000, 950_000, 3, 18],
      ['Food park (12 stalls)', 'park', 3, 4, 14_000_000, 1_050_000, 2_900_000, 6, 0],
      ['Parcel locker hub', 'lockers', 5, 1, 6_200_000, 210_000, 640_000, 8, 0],
      ['Two-storey retail block', 'build', 20, 14, 95_000_000, 1_900_000, 7_400_000, 9, 0],
    ],
  },
  {
    name: 'Mandeville Crossroads Lot (fictional)',
    location: 'Manchester, roadside',
    area_sqft: 18000,
    growth_pct: 4,
    color: '#7c3aed',
    notes: 'Smaller roadside lot: lockers for commuters and a six-stall evening market.',
    phases: [
      ['Commuter locker hub', 'lockers', 0, 1, 4_100_000, 150_000, 420_000, 6, 0],
      ['Evening market (6 stalls)', 'park', 2, 2, 5_800_000, 520_000, 1_250_000, 5, 0],
    ],
  },
];
export const PARK = {
  name: 'Harbourview Food Park',
  settle: 'monthly',
  service_charge_monthly: 18_000,
  stalls: [
    ['A1', 'Large', 'Peppa Pot Grill', 'Jerk and grill', 'greater', 85_000, 12],
    ['A2', 'Large', 'Ital Bowl Co.', 'Vegan', 'share', 0, 15],
    ['A3', 'Medium', 'Sweet Hand Pastries', 'Bakery', 'rent', 65_000, 0],
    ['A4', 'Medium', 'Coconut Cart', 'Drinks', 'share', 0, 14],
    ['B1', 'Large', 'Fish Pot Kitchen', 'Seafood', 'greater', 90_000, 11],
    ['B2', 'Medium', 'Patty Stop', 'Patties', 'rent', 60_000, 0],
    ['B3', 'Small', 'Juice Rush', 'Juice bar', 'share', 0, 16],
    ['B4', 'Small', 'Bammy & Ting', 'Sides', 'greater', 40_000, 12],
    ['C1', 'Medium', 'Curry House 876', 'Curry', 'greater', 70_000, 12],
    ['C2', 'Medium', '', '', 'greater', 70_000, 12],
    ['C3', 'Small', 'Ice Cream Parlour', 'Desserts', 'share', 0, 15],
    ['C4', 'Small', 'Bar & Sound', 'Bar', 'rent', 75_000, 0],
  ],
};
// Average daily gross by stall, J$ (weekends run about 1.8x).
/** @type {Record<string, number>} */
export const SALES_BASE = {
  A1: 52_000,
  A2: 24_000,
  A3: 21_000,
  A4: 13_000,
  B1: 47_000,
  B2: 26_000,
  B3: 11_000,
  B4: 9_000,
  C1: 33_000,
  C3: 14_000,
  C4: 41_000,
};
export const HUBS = [
  {
    name: 'Harbourview Lockers',
    location: 'Harbourview Yard (fictional)',
    site: 0,
    price_drop: 250,
    price_hold_day: 150,
    free_days: 3,
    rent_monthly: 45_000,
    power_monthly: 12_000,
    color: '#0f766e',
    sizes: [
      ['S', 24],
      ['M', 16],
      ['L', 8],
    ],
    perDay: 18,
  },
  {
    name: 'Campus Gate Lockers',
    location: 'Near a university gate (fictional)',
    site: 1,
    price_drop: 200,
    price_hold_day: 100,
    free_days: 2,
    rent_monthly: 30_000,
    power_monthly: 9_000,
    color: '#7c3aed',
    sizes: [
      ['S', 18],
      ['M', 10],
      ['L', 4],
    ],
    perDay: 10,
  },
];
export const COURIERS = ['IslandDrop', 'QuickPak', 'Ziplink Express', 'YardMail'];
export const NAMES = [
  'Shanice Brown',
  'Andre Campbell',
  'Kerry-Ann Williams',
  'Dwayne Reid',
  'Tash Morgan',
  'Ricardo Gordon',
  'Alicia Thompson',
  'Omar Clarke',
  'Kimone Lewis',
  'Jason Francis',
  'Tanya Henry',
  'Damion Walker',
  'Shauna Grant',
  'Marlon Hall',
  'Nadia Edwards',
  'Kemar Bailey',
  'Rochelle Scott',
  'Garfield White',
  'Petrina James',
  'Leon Graham',
];
