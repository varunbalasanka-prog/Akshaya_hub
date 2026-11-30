# Akshaya Velli Hub

One dashboard for Akshaya Velli: JewelMate sales uploads plus data from the HR portal, phone tracker, budget app and marketing calendar.

Plan: https://claude.ai/artifact/Ve4KayK6UBPMNBEAB8pdYM

## Run locally

```
npm install
cp .env.example .env   # fill in the akshaya-hub URL and publishable key (not needed yet)
npm run dev
npm test
```

## What's here

- `src/nav.ts`: every page in the plan, grouped like the sidebar.
- `src/layout/Shell.tsx`: maroon and gold layout with store and date pickers.
- `src/ingest/`: the JewelMate file sorter (`classify.ts`) and data checks (`checks.ts`).
- `src/pages/UploadsPage.tsx`: drop files, see what each one is and what's wrong with it (dry run for now).
