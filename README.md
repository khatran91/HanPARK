# HanPark MVP

HanPark is a mobile-first parking payment prototype for passenger cars in Hà Nội. A driver saves a vehicle, scans or enters the four-digit code displayed at an approved parking space, chooses a duration in 15-minute increments, and completes a simulated payment.

## Included in this MVP

- Vietnamese-first onboarding and vehicle registration
- Passenger-car body types only; common truck plate series are rejected
- Four-digit parking-code validation with active/inactive space states
- Prorated pricing in 15-minute increments: 50,000 VND/hour, up to two hours
- Hard two-hour maximum and duplicate active-session protection
- Phone and in-app reminders 30 minutes before expiry
- Mock wallet, bank QR, and card payment choices
- Live parking countdown, expiry time, transaction receipt, and history
- Local browser persistence for realistic repeat-use testing
- Mobile install manifest and responsive desktop preview

The checkout is deliberately simulated. It does not transmit personal or financial data and does not move real money.

System phone notifications require a secure HTTPS deployment and user permission. The local-network HTTP test build still shows the in-app 30-minute reminder. Reliable reminders after the app is fully closed will require server-side Web Push in production.

## Run locally

Requirements: Node.js 20 or newer.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. Use **Xem bản demo** for the fastest path through the app.

Demo parking codes:

- `1024` — Lý Thường Kiệt
- `2208` — Tràng Tiền
- `3106` — Nguyễn Du
- `9900` — inactive-space validation example

## QR codes for parking poles

Three QR sets are available in `public/qr/`. Each set includes a high-resolution PNG and a scalable, labelled pole-sign SVG:

- `qr-1024.png` and `pole-1024.svg`
- `qr-2208.png` and `pole-2208.svg`
- `qr-3106.png` and `pole-3106.svg`

The checked-in prototype codes currently point to `http://172.20.10.2:4173/` for local mobile testing. Do not print these permanently. Regenerate them with the final HTTPS address before a street pilot:

```bash
npm run generate:qr -- --base-url https://your-permanent-domain.example/
```

Scanning a pole QR opens HanPark with its parking code already filled in. First-time users complete onboarding and are then returned directly to that parking space.

## Verification

```bash
npm test
npm run build
```

The domain tests cover plate validation, 15-minute duration rules, prorated pricing, active-session collision prevention, countdown behavior, and 30-minute reminder timing.

## Project structure

```text
src/
  data/spots.ts              Demo parking-space registry
  domain/parking.ts          Pricing, plate, duration, and session rules
  state/useParkingStore.ts   Persistent prototype store
  services/notifications.ts Phone reminder scheduling
  App.tsx                    Driver screens and parking flow
  styles.css                 Responsive mobile design system
scripts/
  generate-qr.mjs            Print QR and pole-sign generator
```

## Production phases

1. Replace local state with authenticated APIs and a PostgreSQL audit ledger.
2. Connect an approved Vietnamese payment gateway using server-created payment intents and signed webhooks.
3. Create an operator portal for parking spaces, pricing, refunds, and reporting.
4. Create an enforcement app that checks plate + space + session validity.
5. Add real QR scanning, push/SMS expiry notifications, bilingual UI, e-receipts, and accessibility testing.
6. Complete municipal approval, payment compliance, privacy/security review, and a limited-street pilot before public launch.

Vehicle class cannot be proven from a typed plate alone. A production system should verify registration data or require operator review rather than relying only on the client form.
