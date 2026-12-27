# Commercial Concepts Studio

![CI](https://github.com/Taje-P-A-Thomas/commercial-concepts-studio/actions/workflows/ci.yml/badge.svg)

Plan a site in phases, run a vendor food park and operate smart locker hubs from one place.

**Live demo:** https://taje-commercial-concepts.vercel.app  
**Portfolio pillar:** Ventures & Strategy  
**More of my work:** [all projects](https://github.com/Taje-P-A-Thomas?tab=repositories)

![Screenshot](docs/screenshot.jpg)

## The problem

Turning a vacant lot into income takes phases, deals with vendors and new services like parcel lockers, and each needs its own numbers.

## What it does

Phase a vacant site from pop-up to permanent build and see cash flow, peak funding and payback. Run a vendor food park with rent, revenue-share or greater-of deals and monthly settlements. Operate parcel locker hubs with drop-offs, pickup codes and overdue fees.

- Phased site plans with capex, ramp-up, payback and peak funding
- Vendor park stalls on rent, revenue share or greater-of deals
- Daily sales entry and month-end settlements you can close and export
- Smart locker hubs: drop parcels, issue pickup codes, release and charge overdue fees
- Plan vs actual income for each site

## Who it's for

Property owners, developers and operators planning commercial sites in Jamaica.

## How it works

Phase a vacant site from pop-up to permanent build and see cash flow, peak funding and payback. Run a vendor food park with rent, revenue-share or greater-of deals and monthly settlements. Operate parcel locker hubs with drop-offs, pickup codes and overdue fees.

## Built with

| | |
|---|---|
| **Languages** | JavaScript (JSX), SQL, CSS |
| **Tools** | Next.js 15 (App Router), React 19, Server Actions, Route Handlers, Neon Postgres (pg), shared @pillar/core package (sign-in, database, SVG charts), Vercel, cash flow model, settlement engine, locker pickup codes, SVG charts |
| **Architecture** | Browser → Next.js 15 App Router on Vercel (React Server Components and Server Actions) → phased cash flow model, vendor settlements and locker hub logic → shared core: cookie sessions with scrypt-hashed passwords → Neon Postgres (own table prefix) |

## Accessibility and quality

- Every field has a name a screen reader reads out, including the fields inside tables.
- A "Skip to content" link, a clear keyboard focus ring, and dialogs that keep focus inside until you close them.
- Text colours meet contrast guidelines, and buttons are at least 40 px tall on phones.
- Loading, error and "page not found" screens, so nothing ever shows a blank page.
- A share image and preview text for links posted in chats and social apps.
- Security headers (HSTS, no-sniff, frame and referrer rules) on every response.

## Outcome

Capital-light activation plans with the cash flow, settlements and plan-vs-actual numbers to back them. Concept app: every company, person and figure in the demo is fictional.

## Checks

`npm run lint`, `npm run format:check`, `npm run typecheck` (JSDoc type check) and `npm test` (unit tests of the calculations and of sign-in) run anywhere.
`npm run build && npm run test:smoke` starts the app against a Postgres `DATABASE_URL` and opens every page.
GitHub Actions runs all of these on every push.

## Run it on your own computer

You need Node.js 20 or newer and a Postgres database (a free Neon one works).

```bash
npm install
cp .env.example .env.local    # then put your connection string in it
npx next dev -p 3110
```

Open http://localhost:3110 and press **Explore the demo account**. The app creates its own tables on first use and builds the demo account the first time someone opens it.

## Deploy on Vercel + Neon

1. In Neon, create a project, press **Connect**, turn on **Connection pooling** and copy the connection string (the host has `-pooler` in it).
2. In Vercel, import this repository as a new project. Leave **Root Directory** empty; Next.js is detected automatically.
3. Add one environment variable, `DATABASE_URL`, with the Neon string, and deploy.

Sign-in uses the database, so no other key is needed. The app's tables have their own prefix, so it can share a database with my other apps.

## Code layout

```
app/              pages, server actions and API routes (Next.js App Router)
components/       this app's React components
lib/              this app's logic and database helpers
packages/core/    shared core: sign-in, database helper, charts, formatting and styles
```

`packages/core` is the same small library all ten of my data and venture apps use, copied in so this repo stands alone.

## Licence

All rights reserved. Copyright (c) 2026 Tajé Pierre André Thomas. The code is published so people can read it; copying, modifying, distributing or using it needs his written permission. See [LICENSE](LICENSE).
