# Spendwise: Expense Tracker

A personal expense tracker built with Next.js 14 (App Router), TypeScript and Tailwind CSS. Your data is stored in your browser's `localStorage`.

## Run it

Requires Node.js 18.17 or newer.

```bash
npm install
npm run dev          # development server: http://localhost:3000
```

Production build:

```bash
npm run build
npm start
```

Checks: `npm run typecheck` and `npm run lint`.

## Features

- **Add, edit and delete expenses** with date, amount, category and description. Deleting can be undone from the notification.
- **Form validation**: the amount must be above 0, under $1M and have at most 2 decimals. The date can't be in the future. Category and description are required.
- **Dashboard** with summary cards (total, this month compared with last month, daily average, top category), a 6-month spending chart and a category breakdown (this month or all time).
- **Expense list** with search, category filters, date presets (this month, last 30 or 90 days, …), a custom date range, sorting and "Show more" paging.
- **CSV export** of the currently filtered list.
- **Sample data**: about 6 months of example expenses for trying the app.
- **Responsive**: a table on desktop; a card list, bottom navigation and a floating add button on mobile.
- **Loading skeletons, empty states and error handling**: if saved data is corrupted, the app shows an error and lets you start again. If storage is full, you get a notification. Open tabs stay in sync.

## Project structure

```
src/
  app/            routes: / (dashboard), /expenses, error and 404 pages
  components/     UI: forms, modals, charts, list, filters
  hooks/          useExpenses (state + persistence), useToast
  lib/            types, formatting, analytics, CSV, storage, sample data
```

To change the currency, edit `CURRENCY` and `LOCALE` in `src/lib/format.ts`.

## Deploying to GitHub Pages

The workflow in `.github/workflows/deploy.yml` builds a static export (`STATIC_EXPORT=true`) and publishes it to GitHub Pages on every push to `main`. In the repository settings, Pages must use **GitHub Actions** as its source.
