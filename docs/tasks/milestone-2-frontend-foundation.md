# Milestone 2: Frontend Foundation & Company UI

- **Status:** `In Progress`
- **Specification Reference:** Sections 4.1, 7, 10, 13 (Milestone 2)

---

## Objective
Initialize the React application, navigation layout, reusable UI primitives, dashboard shell, and Company management pages. The current frontend task delivers the application foundation and explicit placeholders; business CRUD interfaces are not claimed as implemented.

## Tasks
1. **React Application Setup:**
   - Initialize `frontend/` with React, React Router, and the chosen styling/HTTP/charting libraries from Milestone 1.
   - Create `frontend/.env.example` (e.g. API base URL, no secrets).
2. **Navigation & Responsive Layout:**
   - Build responsive shell (sidebar/topbar), role-aware navigation placeholders, and route definitions for Section 7 pages.
3. **Reusable Components (Section 10):**
   - Reusable paginated table, debounced search bar, form inputs with validation error display, loading indicators, and success/error alert components.
4. **Dashboard Shell & Company Management Pages:**
   - `Dashboard` layout skeleton (wired to real backend APIs in Milestone 6—never hardcoded permanently).
   - `Companies` listing page (search, filter by industry/location/size/status, sort by intent score/revenue, pagination controls).
   - `Company Details` page (company info, intent score breakdown section, activity timeline section).

## Current Implementation
- **Implemented:** React/Vite app, selected libraries (Tailwind CSS, React Router, Axios, Recharts, Lucide React), configured API client, login/session restoration, protected routing, logout, responsive app shell, read-only `/me` profile, navigation placeholders, and the sample-data dashboard.
- **Dashboard data:** Kept in `frontend/src/data/dashboard.js`; charts are visibly identified as illustrative demo values and are not connected to MongoDB.
- **Not implemented:** Company listing/details workflows, reusable paginated data tables/search/filter controls, business CRUD, live analytics endpoints, role-specific frontend authorization, and real-time notifications. Do not mark those items complete based on placeholder routes.

## Acceptance & Verification Criteria
- From `frontend/`, `npm run build` completes successfully.
- From `frontend/`, `npm run lint` completes without errors; any lint warnings are documented.
- Login validation, loading, API error display, show/hide password, session restore, protected routes, and logout are implemented against the existing auth contract. Live backend authentication is not claimed as newly verified by this frontend task.
- Browser smoke check: login and dashboard rendered; empty-field validation, a module placeholder, profile menu, and mobile navigation were exercised. Auth restoration used a mocked `/api/auth/me` response. Desktop (1440x1000) and mobile (390x844) viewports were checked. Live authentication remains unverified; backend CORS is covered by local-origin and login-preflight tests, but a running backend must be restarted to load the latest CORS settings.
- Company management acceptance remains open until the business APIs and actual listing/detail workflows are implemented in their relevant milestone.
