# Lyfe Agent Portal

A production-grade web portal for Gambian agents who facilitate digital wallet
top-ups for customers, plus a super-admin console for managing agents, KYC
submissions, and the audit trail.

This repo is the **frontend only**. Today the entire backend is mocked with
[MSW](https://mswjs.io) so the app boots and runs end-to-end against an
in-memory store. The seed data and request handlers live under
`src/mocks/`. Swapping in a real backend means pointing `NEXT_PUBLIC_API_BASE_URL`
at a server that implements the contract documented under `src/lib/api/`.

## Tech stack

- **Framework**: Next.js 14 (App Router) + TypeScript (strict)
- **Styling**: Tailwind CSS + shadcn/ui (Radix primitives)
- **State / data**: Zustand for auth, TanStack Query for server cache
- **Forms**: react-hook-form + Zod
- **Charts**: Recharts (admin overview)
- **PDF**: @react-pdf/renderer (deposit receipts)
- **QR**: html5-qrcode (deposit "Scan QR" tab)
- **Mocks**: MSW v2 — service worker intercepts every fetch/XHR

## Project structure

```
src/
├─ app/
│  ├─ (auth)/              # public auth pages: sign-in, forgot, reset, accept-invite
│  ├─ (agent)/             # agent-role pages behind middleware
│  │  ├─ dashboard, deposit, transactions, profile
│  │  ├─ kyc, kyc/pending  # KYC wizard + status
│  │  ├─ error.tsx, loading.tsx
│  ├─ (admin)/             # super-admin pages behind middleware
│  │  ├─ overview, agents, agents/[id]
│  │  ├─ kyc-queue, admins, audit-log
│  │  ├─ error.tsx, loading.tsx
│  ├─ api/auth/[...nextauth]/   # NextAuth slot (not wired yet)
│  ├─ global-error.tsx     # top-level error boundary
│  ├─ not-found.tsx        # custom 404
│  ├─ layout.tsx           # ThemeProvider + MswProvider + QueryProvider + Toaster
│  └─ page.tsx             # routes / by role hint
├─ components/
│  ├─ ui/                  # shadcn primitives
│  ├─ shared/              # EmptyState, LoadingScreen, ThemeToggle, TransactionTable, …
│  ├─ providers/           # MswProvider, ThemeProvider
│  ├─ agent/               # agent shell + dashboard + deposit + transactions
│  ├─ admin/               # admin shell + kyc-queue + agent management + dialogs
│  └─ forms/               # SetNewPasswordForm
├─ hooks/                  # useMyAgent, useMyTransactions, useForexRates
├─ lib/
│  ├─ api/                 # axios client + service functions per domain
│  ├─ adapters/kyc/        # mock + smileid (provider abstraction)
│  ├─ auth/                # reset-token codec, etc.
│  ├─ countries/           # country configs (gambia.ts) + active-country picker
│  ├─ currency/            # formatGmd, formatIndicative
│  ├─ pdf/                 # receipt.tsx, generate-receipt.tsx
│  ├─ audit-actions.ts     # canonical action names + labels
│  ├─ csv.ts               # CSV builder + downloader
│  ├─ phone.ts             # phone masking helpers
│  ├─ toast.ts             # sonner wrapper (toast.success / .error / .info)
│  └─ utils.ts             # cn, money helpers
├─ mocks/                  # MSW — handlers + in-memory db
│  ├─ db.ts
│  ├─ handlers/
│  └─ browser.ts
├─ stores/                 # auth.store.ts + auth-cookie.ts
├─ types/                  # entity + shared types
└─ middleware.ts           # role-based route protection
```

## Setup

Requirements:

- Node 20 LTS recommended (Node 18 works for now but some dev-only tooling — the
  `shadcn` CLI, `npx msw init` — wants ≥20). See **Known limitations** below.
- npm 9+

```bash
npm install
cp .env.local.example .env.local   # set the values you need (table below)
npm run dev                         # http://localhost:3000
```

When you first load the app a service worker installs `mockServiceWorker.js`
into the browser. That's MSW. Everything past sign-in talks to mocks unless
you change `NEXT_PUBLIC_API_BASE_URL` (see below).

### Seeded test users

Sign in via `/sign-in` with any of these (password is the same — `Admin@123`
for the admin, `Agent@123` for the agents):

| Role             | Email                | Phone        | KYC      | Status   |
| ---------------- | -------------------- | ------------ | -------- | -------- |
| super_admin      | admin@lyfe.gm        | +2207000001  | —        | —        |
| agent (active)   | agent@lyfe.gm        | +2207000002  | approved | active   |
| agent (pending)  | newagent@lyfe.gm     | +2207000003  | pending  | active   |
| agent (blocked)  | blocked@lyfe.gm      | +2207000004  | approved | blocked  |

There's also a pre-seeded invite token `demo-invite-token` you can use to
exercise the accept-invite flow: `http://localhost:3000/accept-invite/demo-invite-token`.

## Scripts

| Command                | What it does                                     |
| ---------------------- | ------------------------------------------------ |
| `npm run dev`          | Next.js dev server (default port 3000)           |
| `npm run build`        | Production build                                 |
| `npm run start`        | Serve the production build                       |
| `npm run lint`         | ESLint (Next config)                             |
| `npm run typecheck`    | `tsc --noEmit`                                   |
| `npm run format`       | Prettier write                                   |
| `npm run format:check` | Prettier check                                   |
| `npm run prepare`      | husky init (runs automatically on `npm install`) |

A pre-commit hook runs `lint-staged` (Prettier + ESLint on staged files).

## Environment variables

All variables live in `.env.local`. The example file is `.env.local.example`.

| Variable                     | Required | Default       | Purpose                                                          |
| ---------------------------- | -------- | ------------- | ---------------------------------------------------------------- |
| `NEXTAUTH_SECRET`            | prod     | —             | NextAuth signing secret. Generate: `openssl rand -base64 32`     |
| `NEXTAUTH_URL`               | prod     | —             | Public URL of this app                                           |
| `NEXT_PUBLIC_API_BASE_URL`   | yes      | `/api`        | Base URL the axios client hits. Use `/api/v1` in dev with mocks  |
| `NEXT_PUBLIC_USE_MOCKS`      | dev      | `false`       | When `"true"`, MSW intercepts every API call                     |
| `NEXT_PUBLIC_LIVE_FOREX`     | no       | `false`       | When `"true"`, forex handler proxies to api.exchangerate.host    |
| `NEXT_PUBLIC_COUNTRY`        | no       | `gambia`      | Active country config key (see `src/lib/countries/index.ts`)     |
| `EXCHANGERATE_API_BASE`      | no       | —             | Reserved for a future server-side FX adapter                     |
| `KYC_PROVIDER`               | no       | `smileid`     | `"mock"` forces the mock KYC adapter; otherwise smileid is tried |
| `SMILEID_PARTNER_ID`         | no       | —             | Smile ID partner id (server-side)                                |
| `SMILEID_API_KEY`            | no       | —             | Smile ID API key (server-side, never exposed to client)          |
| `SMILEID_CALLBACK_URL`       | no       | —             | Smile ID decision callback                                       |
| `SMILEID_ENV`                | no       | —             | `sandbox` or `production`                                        |

### Mocked vs real backend

- **Mocked (default for dev)**: set `NEXT_PUBLIC_USE_MOCKS=true` and
  `NEXT_PUBLIC_API_BASE_URL=/api/v1`. MSW intercepts every request and serves
  from the in-memory db in `src/mocks/db.ts`. State resets on every page load.

- **Real backend**: set `NEXT_PUBLIC_USE_MOCKS=false` and point
  `NEXT_PUBLIC_API_BASE_URL` at your server (e.g.
  `https://api.lyfe.example.com/v1`). The contract is documented per-domain
  under `src/lib/api/` — auth, agents, transactions, kyc, customers,
  forex, admin. The MSW handlers under `src/mocks/handlers/` mirror that
  contract closely and are the easiest reference for "what does the backend
  need to return?"

- **Live forex while keeping mocks on**: `NEXT_PUBLIC_LIVE_FOREX=true`. The
  MSW forex handler proxies through `bypass(...)` to
  `https://api.exchangerate.host/latest?base=GMD&symbols=USD,GBP,EUR` and
  falls back to mocked rates if the upstream is unreachable.

## Auth model

Auth state lives in **two places** for now:

1. **Session token in `sessionStorage`** (via Zustand persist) — used by the
   axios client to set `Authorization: Bearer <token>` on every API call.
2. **Role-hint cookie `lyfe.auth.hint`** — written by the auth store
   whenever a session is set, read by `src/middleware.ts` (Edge runtime) to
   gate route groups. The cookie encodes `<role>:<kycStatus>` for agents
   (e.g. `agent:approved`) or `super_admin`.

Closing the tab clears `sessionStorage` but not the cookie. On the next
load the cookie's still there but the in-memory session isn't —
`MswProvider` detects this mismatch after rehydrating, clears the cookie,
and redirects to `/sign-in`. (See `src/components/providers/msw-provider.tsx`.)

When the real backend ships HttpOnly refresh cookies, the role-hint cookie
goes away.

## Country abstraction

Everything country-specific (currency, phone format, deposit limits, KYC
document types, adapter choice) is in `src/lib/countries/gambia.ts`. The
active config is picked by `src/lib/countries/index.ts` from
`NEXT_PUBLIC_COUNTRY` (default `gambia`).

### Adding a new country

1. Copy `src/lib/countries/gambia.ts` to `<country>.ts` (e.g. `senegal.ts`).
2. Update every field — ISO code, currency, phone country code, local
   digits, formatter, transaction limits, KYC document options, etc.
3. Register the new key in `src/lib/countries/index.ts`:
   ```ts
   import { SENEGAL } from "./senegal";
   const COUNTRIES = { gambia: GAMBIA, senegal: SENEGAL } as const;
   ```
4. Run the deployment with `NEXT_PUBLIC_COUNTRY=senegal`.

Every component that needs country-specific values already imports
`COUNTRY` from `@/lib/countries` — there's no place in the app that
hard-codes Gambia.

## Adapter pattern (KYC)

`src/lib/adapters/kyc/` provides a `KycProvider` interface with a `mock`
implementation (talks to MSW) and a `smileid` implementation (talks to a
not-yet-built Next API route that would in turn talk to Smile ID). The
adapter index picks one based on `KYC_PROVIDER`; the Smile ID adapter
itself falls back to the mock when its server-side env vars aren't set,
so day-1 development needs zero KYC config.

The same shape will apply to the payment adapter once `gamswitch` is
wired up.

## Audit log

Every privileged action and successful deposit writes an entry via
`appendAuditLog`. Action names are canonicalised in
`src/lib/audit-actions.ts` (`AUDIT_ACTIONS.*`) — the admin audit-log page
filter options + humanised labels both come from there.

Covered actions:

- `agent_signed_in`, `agent_signed_out`, `agent_kyc_submitted`,
  `agent_accepted_invite`
- `admin_signed_in`, `admin_signed_out`
- `admin_kyc_approved`, `admin_kyc_rejected`
- `admin_blocked_agent`, `admin_unblocked_agent`, `admin_adjusted_float`
- `admin_invited_agent`, `admin_invited_admin`, `admin_deleted_admin`
- `transaction_created`, `transaction_failed`
- `password_changed`, `password_reset`

## Known limitations

- **Node 18 vs Node 20 tooling.** The app *runs* on Node 18.18+ (Next 14
  requirement). Some dev tooling expects ≥20 — `shadcn` CLI's interactive
  prompts and `npx msw init`. We work around both: shadcn is invoked with
  `-y --silent`, and the mockServiceWorker.js was copied from
  `node_modules/msw/lib/` once. Upgrade to Node 20 to avoid these.
- **Service Worker quirks in dev.** First-install of the MSW service worker
  can take a few hundred ms; in pathological cases it hangs. The
  `MswProvider` enforces a 1.5 s hard timeout so the UI never gets trapped
  behind the spinner — MSW failures get logged and the app renders without
  mocks. If you suspect a stuck worker: DevTools → Application → Service
  Workers → Unregister.
- **PDF preview for KYC.** Document URLs are `mock://uploads/<uuid>` so
  the admin review modal renders filenames + icons rather than image/PDF
  previews. Real previews land when uploads go to a real storage backend.
- **Smile ID adapter is a structural stub.** Real Smile ID integration
  needs a Next API route that signs requests with the server-side keys;
  the client-side adapter today either calls that route (when configured)
  or transparently uses the mock.
- **No e2e tests yet.** Unit/integration tests are deferred; we lean on
  the type system + manual QA for now.

## Operational notes

- Money is stored as **integers in minor units** everywhere (1 GMD = 100
  bututs). Formatting and parsing go through `formatGmd` /
  `parseGmdInput` (`src/lib/currency/format.ts`, `src/lib/utils.ts`).
- Phones are stored as `phone` (local digits only) + `countryCode` (with
  leading `+`). Masking goes through `src/lib/phone.ts`.
- All toasts go through `import { toast } from "@/lib/toast"`. Don't
  import from `sonner` directly.
- All loading states use skeleton components (`@/components/ui/skeleton`),
  not spinners — except the global boot screen.
