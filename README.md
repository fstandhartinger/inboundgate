# InboundGate

Scores inbound contact-form and CRM messages for customer fit and buying intent and routes them. Live: https://inboundgate.decisionmodels.io

- Node 22, one dependency (`pg`). Pages are rendered once at start from `src/pages` and `src/content`.
- `src/score.js` asks reax-1.5 (EU, attested hardware) and picks the evidence line. `src/extract.js` reads form payloads and masks contact data. `src/deliver.js` pushes to webhooks, Slack and HubSpot. `src/stripe.js` reads subscriptions every minute (no webhook endpoint).
- Lead text is never stored or logged.
- Tests: `TEST_DATABASE_URL=postgres://… npm test`
- Settings: see `src/config.js`.
