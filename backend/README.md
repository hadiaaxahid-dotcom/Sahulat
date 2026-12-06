# Sahulat Backend API

The project is split into two Next.js applications: the UI in `frontend/` and the API plus Socket.IO server in `backend/`. The frontend proxies `/api/*` requests to the backend, preserving the HTTP-only auth cookie on the browser origin.

## Setup

1. Install Node.js 20.9 or later.
2. In `backend/`, run `npm install`, copy `.env.example` to `.env`, and set MongoDB/JWT locally.
3. In `frontend/`, run `npm install` and copy `.env.example` to `.env.local`.
4. Start the backend with `npm run dev` in `backend/` (default `http://localhost:5000`).
5. Start the UI with `npm run dev` in `frontend/` (default `http://localhost:3000`).
6. Visit `http://localhost:3000`; check backend health at `http://localhost:5000/api/health`.
7. Run tests/builds separately in each package.

The app also supports the existing local `MONGO_URI` variable as a migration fallback. It always connects to the `sahulat` database unless `MONGODB_DATABASE` overrides it, so it will not silently reuse the legacy database name.

## Environment

Required:

- `MONGODB_URI` (or legacy `MONGO_URI`)
- `JWT_SECRET` (use a long, random value)
- ImageKit keys for file uploads

For production email verification and password reset, configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, and `EMAIL_FROM`. In development without SMTP, verification/reset tokens are returned only in response headers for local testing.

AI is optional. Configure `AI_API_KEY`, `AI_PROVIDER` (`gemini` or `openai`), and optionally `AI_MODEL` (defaults to `gemini-3.5-flash-lite` or `gpt-4o-mini`). The assistant uses current MongoDB service/provider records; it returns 503 when not configured. Never expose private keys through `NEXT_PUBLIC_*`.

The backend `.env` uses `NEXT_PUBLIC_APP_URL=http://localhost:3000` for email links and `PORT=5000`. The frontend `.env.local` uses `BACKEND_API_URL=http://localhost:5000` and `NEXT_PUBLIC_SOCKET_URL=http://localhost:5000`.

The public sign-up form creates Customer and Provider accounts only; it does not offer Admin registration or ask customers for an invite code. To create the first production administrator, set `ADMIN_BOOTSTRAP_INVITE_CODE` to a random secret of at least 32 characters and use the protected `/api/auth/admin-register` endpoint once. Bootstrap is disabled after an Admin account exists; later Admin accounts require one-time invitations created by an existing Admin. For the demo Admin dashboard, use the protected demo-role shortcut instead.

## Frontend and demo access

The public landing page, sign-in/sign-up, password recovery, email verification, and role-based dashboards live in `frontend/`. Dashboard requests use the real API; Socket.IO connects to the backend with a short-lived token issued by `/api/auth/socket-token`. The UI includes a service search/booking form, provider job status controls, admin analytics and verification queue, wallet payment, notifications, and the Gemini assistant.

In development, the sign-in page offers one-click Customer, Provider, and Admin demo role buttons. The dashboard also lets you switch directly to another demo role. These synthetic users must first be seeded into the local database with `npm run seed` from `backend/`. Re-running the seed refreshes their known demo passwords.

For a password-protected Vercel preview only, one-click demo access can be enabled by setting `NEXT_PUBLIC_ENABLE_DEMO_ACCOUNTS=true` for the frontend build and `ENABLE_DEMO_ACCOUNTS=true` for the backend runtime, then redeploying. Keep Vercel Deployment Protection enabled for every role and route. The deployment's MongoDB database must also contain the synthetic seeded accounts; setting these flags only enables the shortcuts and does not create accounts. With the backend flag off, production login rejects `@sahulat.local` demo users.

Never enable demo access on a publicly accessible deployment. Demo passwords are intentionally fixed and are not suitable for real accounts or production data.

## Implemented endpoints

- Auth: register, login, logout, current user, email verification, forgot/reset/change password
- Providers: public list/detail, profile, verification submissions, availability
- Services: list/search/filter, details, create/update/deactivate
- Bookings: create/list/detail, provider status transitions, cancellation, receipt
- Wallet: balance, transaction history, simulated payment and admin-only test deposits from the Admin dashboard
- Notifications: list, unread count (`GET /api/notifications?unreadCount=true`), mark one/all read
- Reviews: completed-booking reviews and provider ratings
- Admin: analytics, user search/suspension, provider verification, bookings, invite codes
- Public tracking: `GET /api/public/track/:trackingId` exposes only tracking number, service, status and status timestamps
- Media: ImageKit signed upload parameters, restricted uploads and owner/admin deletion
- AI, favourites, rewards and complaints APIs

All authenticated browser requests use the HTTP-only `sahulat_token` cookie. Public signup cannot create admins; an admin invite is needed for administrator registration.

Booking times are interpreted as Pakistan Standard Time (`UTC+05:00`). Providers must publish an availability date and a time slot long enough for the service. Active bookings are protected by database conflict checks and a unique active-slot index. Status history is server-appended and never accepted from client payloads.

Payments use MongoDB transactions, a server-calculated booking amount, a unique idempotency key and a unique payment-per-booking index. MongoDB Atlas supports the replica-set transactions required by this flow.

## Synthetic seed data

Run `npm run seed` against a development database only. It creates:

- Customer: `customer@sahulat.local` / `Customer123!`
- Provider: `provider@sahulat.local` / `Provider123!`
- Admin: `admin@sahulat.local` / `Admin123!`
- A sample approved provider, service, category, wallet and future availability

These are synthetic demo credentials. Only use them on a protected preview deployment with no real customer data.

## Real-time and hosting

`server.ts` hosts Next.js and Socket.IO together. Socket connections authenticate using `{ auth: { token } }`; server-side code assigns private user/role rooms. Notifications are persisted before socket events are emitted.

Vercel serverless functions do not keep Socket.IO connections alive. For Vercel, host the custom Node server separately or use a managed real-time service; do not deploy Socket.IO as a normal Route Handler and expect persistent connections.

## Architecture

```text
Next.js frontend (`frontend/`)
                  │ HTTP + secure cookie
                  ▼
Next.js Route Handlers ───── Socket.IO custom Node server
                  │                    │
                  ├──── Mongoose ──────┘
                  ▼
             MongoDB Atlas
                  │
        ImageKit media storage
```

## AI assistance

AI-assisted changes were used while developing this backend. Review and understand the implementation before presenting or submitting it, as required by the Sahulat task rules.
