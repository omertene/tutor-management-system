# omerlessons — frontend

The React single-page app for the tutor management system (see the [main README](../README.md) for the whole project).

**Stack:** React 19 · TypeScript · Vite · Tailwind CSS 4 · React Router 7 · Recharts · oxlint

## Run

```bash
npm install
npm run dev        # http://localhost:5173 (expects the backend at VITE_API_URL, default http://localhost:8080)
npm run build      # type-check (tsc -b) and production build
npm run lint       # oxlint
```

Build-time variables are in `.env.example`: `VITE_API_URL` (the backend's address, `/api` behind the proxy) and the optional `VITE_CONTACT_PHONE`.

## Structure

- `pages/` — thin screens, layout only (teacher and student dashboards, schedule, lessons, payments, materials, statistics, settings, student file).
- `hooks/` — state and API calls, one hook per area (`useLessons`, `usePayments`, `useMaterials`, ...).
- `components/` — presentational pieces driven by props, grouped by feature; generic UI (modal, pager, student picker) at the top level.
- `utils/` — date, money, validation and contact helpers.

The interface is Hebrew and right-to-left; styles use logical utilities (`ms-`, `me-`, `start-`, `end-`) so layouts mirror correctly.
