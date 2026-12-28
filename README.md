# SafeCircl

Standalone personal safety check-in app and marketing site.

SafeCircl lets someone tap I’m OK, schedule check-ins, and notify a trusted circle if a check-in is missed. This repository is a working preview. SMS, voice calls, email, and payments are simulated and labeled as demo. Nothing is sent to a carrier, and no card is charged.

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

## Run

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Use **Explore the demo account** for a fictional household. Do not enter a real password.

## Test

```bash
npm test
```

The tests use sample accounts and fixture passwords. They do not call a real carrier or payment processor.

## Production build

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
