# SafeCircl

Standalone personal safety check-in app and marketing site.

SafeCircl lets someone tap I’m OK, schedule check-ins, and notify a trusted circle if a check-in is missed. This repository is a working preview. SMS, voice calls, email, and payments are simulated and labeled as demo. Nothing is sent to a carrier, and no card is charged.

## Live GitHub Pages preview

The static browser preview is intended for:

[https://alexcentered.github.io/safecircl/](https://alexcentered.github.io/safecircl/)

That build runs entirely in the visitor’s browser. Account data, check-ins, and the demo inbox stay in browser storage on that device. Nothing is uploaded to SafeCircl servers or any other outside service. SMS, calls, email, and payments remain simulated.

Limits of the Pages preview:

- Check-ins, reminders, and missed-check-in escalation only advance while the page is open in that browser.
- Closing the tab, clearing site data, or using another browser or device starts from empty storage.
- Do not enter a real password or real personal details. Passwords are hashed in the browser and never stored as plain text.

The GitHub Actions workflow `.github/workflows/pages.yml` builds the static site from `main` and deploys it to GitHub Pages.

### Enable GitHub Pages for the workflow

1. Open the repository on GitHub → **Settings** → **Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Merge to `main` (or run the **Deploy GitHub Pages** workflow manually). The first successful run publishes the site at `https://alexcentered.github.io/safecircl/`.

Do not host this preview on Grok Build or another app host. The Pages build is the public demo surface.

## Pricing

Founding-member prices:

- Free: $0, one scheduled check-in, one trusted contact
- Plus: $5.99/month or $59.99/year, up to 6 trusted contacts
- Family: $12.99/month or $129.99/year, up to 6 accounts and up to 6 trusted contacts on each account

## Requirements

- Node.js 20 or newer
- npm

## Setup

```bash
npm install
```

Local development does not need a separate database server. The app keeps data in a local PGlite database. Do not add live SMS, email, voice, or payment credentials to this repository.

## Run (server preview)

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Use **Explore the demo account** for a fictional household (Jordan Hale and trusted contacts). Do not enter a real password.

## Static GitHub Pages build (local)

```bash
npm run build:pages
npm run serve:pages
```

Open [http://127.0.0.1:4173/safecircl/](http://127.0.0.1:4173/safecircl/). The static build uses the `/safecircl/` base path, the same as GitHub Pages.

## Test

```bash
npm test
```

The tests use sample accounts and fixture passwords. They do not call a real carrier or payment processor.

## Production build (server)

```bash
npm run build
npm start
```

`npm start` serves the production build. Set `DATABASE_URL` only when a Postgres database is available. Without it, the production server uses an in-memory database.

## What is simulated

Provider interfaces live in `lib/providers.js`:

- SMS
- Voice calls
- Email
- Payments

Each call writes to the demo inbox. Real providers can replace those modules later. Password reset cannot deliver a code in this preview, because email is simulated and the code is never shown on screen.

## Compliance

See [COMPLIANCE.md](COMPLIANCE.md). The checklist maps product requirements to the screens and code that implement them, and lists what still needs a person or a lawyer before launch. This preview is not certified and is not legal approval.
