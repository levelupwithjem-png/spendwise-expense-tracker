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

## Share & sync (cloud export hub)

The **Share & sync** page (`/exports`) adds a connected, SaaS-style export system. Third-party services are **simulated**: no data leaves the browser except through links you create.

- **Templates**: Monthly Summary (designed HTML report with insights), Tax Report (quarters, subtotals, deductible-review flags), Category Analysis (month × category pivot), Spreadsheet Data, and Full Backup (restorable JSON). Each has a live preview using your data.
- **Export composer**: a four-step flow (template → data range → destination → review). Exports run in a **background queue** with a progress tray, and keep working while you navigate.
- **Destinations**: download, email (recipient validation, rendered email preview), Google Sheets (spreadsheet preview), Google Drive / Dropbox / OneDrive (folder browser), Slack (digest message preview). Services connect through a simulated sign-in and can be disconnected.
- **Schedules**: daily, weekly or monthly automations, with one-click recipes. Relative ranges ("previous period", "new since last export") resolve at run time. Schedules run while the app is open and catch up on missed runs at next launch.
- **Resilience**: exports to a disconnected service fail with a clear reason and a one-click retry; going offline pauses jobs, which resume automatically when you're back online.
- **History**: every run with timestamp, trigger (manual, scheduled, retry), size and status, plus re-download of the exact file snapshot.
- **Share links**: read-only reports at `/view/` that carry their data inside the link (compressed; optionally AES-GCM encrypted with a password), with expiry and a QR code for summary links. Full-detail links include a searchable expense list and CSV download.
- **Restore**: import a Full Backup to merge into or replace this device's data.
- **Sync status** in the navigation shows synced, syncing, offline or needs-attention.

## Project structure

```
src/
  app/            routes: / (dashboard), /expenses, error and 404 pages
  components/     UI: forms, modals, charts, list, filters
  components/cloud/  Share & sync hub, composer, share dialog, previews, jobs tray
  hooks/          useExpenses (state + persistence), useCloud (job queue, scheduler), useToast
  lib/            types, formatting, analytics, CSV, storage, sample data
  lib/cloud/      templates, insights, schedules, scopes, share-link encoding
```

To change the currency, edit `CURRENCY` and `LOCALE` in `src/lib/format.ts`.

## Deploying to GitHub Pages

The workflow in `.github/workflows/deploy.yml` builds a static export (`STATIC_EXPORT=true`) and publishes it to GitHub Pages on every push to `main`. In the repository settings, Pages must use **GitHub Actions** as its source.

The same publish also builds the earlier export versions so they can be compared side by side:

| Path | Branch | Export feature |
| --- | --- | --- |
| `/` | `main` (v3) | Share & sync cloud export hub |
| `/v1/` | `feature-data-export-v1` | One-click CSV download |
| `/v2/` | `feature-data-export-v2` | Advanced export modal with options |

All versions share the same browser storage, so data entered in one appears in the others. Changes pushed to the `v1` or `v2` branches go live the next time `main` is published, or when the workflow is run manually from the **Actions** tab.
