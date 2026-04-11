# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

All commands run from the repo root (`barber-app/`):

```bash
# Install dependencies
npm install

# Start dev server
npm run dev:web

# Production build
npm run build:web
```

To run directly from `apps/web/`:
```bash
cd apps/web
npm run dev      # starts Vite with --host
npm run build
npm run preview
```

There are no lint or test scripts configured.

## Architecture

This is an **npm workspaces monorepo** with two packages:

- `apps/web` — React 19 + Vite SPA (the only app)
- `packages/shared` — shared Supabase client, constants, and utilities

### Two Supabase clients

There are two separate Supabase client files:

- `packages/shared/supabase.js` — uses `process.env.*` (for non-Vite contexts)
- `apps/web/src/services/supabaseClient.js` — uses `import.meta.env.VITE_*` (used by all web services and AuthContext)

Both need `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` defined in `apps/web/.env`.

### Auth & RBAC

`AuthContext` (`src/context/AuthContext.jsx`) is the single source of truth for auth state. On login it:
1. Authenticates with Supabase Auth
2. Fetches the user's role from the `user_roles_view` view in the database
3. Caches user + role in `localStorage` with a 1-hour expiry

Three roles: **admin**, **barber**, **user**. Route guards in `src/routes/ProtectedRoutes.jsx`:

| Guard | Access |
|---|---|
| `AdminRoute` | admin only |
| `BarberRoute` | admin + barber |
| `StaffRoute` | admin + barber |
| `UserRoute` | admin + user |

### Routing

All routes are in `src/App.jsx`. Public routes: `/`, `/agendar`, `/cancelar-cita`, `/login`. Admin routes under `/admin/*` use `AdminLayout`. Barber routes under `/barber/*` also use `AdminLayout`.

### Services layer

`src/services/` contains all Supabase query logic. Each service file exports async functions that call Supabase directly. All services call `assertSupabase()` at the top of each function to guard against missing env vars. Errors are thrown up to the calling component/hook.

### Hooks

Custom hooks in `src/hooks/` wrap service calls with `useState`/`useEffect` for loading/error state. The naming convention is `use<Domain>` (e.g. `useBarberSales`, `useBarberAppointments`).

### Supabase Edge Functions

Located in `supabase/functions/` and written in TypeScript (Deno runtime):
- `notify-appointment` — webhook handler for new appointments
- `send-appointment-confirmation` — sends confirmation emails
- `send-cancellation-confirmation` — sends cancellation emails
- `create-barber` — admin action to create a barber user

### Design system

All CSS custom properties are defined in `src/styles/design-tokens.css`, which is imported globally in `App.jsx`. Key tokens:

- Dark background: `--color-bg: #0a0a0a`
- Gold accent: `--color-gold: #C8A96E`
- Fonts: `--font-display` (Playfair Display), `--font-serif` (Cinzel), `--font-sans` (Manrope)

Global utility classes (`.btn-primary`, `.btn-secondary`, `.btn-danger`, `.card`, `.status-badge`, `.skeleton`, etc.) are also defined in `design-tokens.css`. Component-specific styles use colocated `.css` files.

GSAP is used for navigation animations (hamburger menu) and dashboard entrance transitions. The `useGsapAnimations` hook centralizes animation logic and respects `prefers-reduced-motion`.
