# Milestone 2: Frontend Foundation & Company UI

- **Status:** `Not Started`
- **Specification Reference:** Sections 4.1, 7, 10, 13 (Milestone 2)

---

## Objective
Initialize the React application, navigation layout, reusable UI primitives, dashboard shell, and Company management pages.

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

## Acceptance & Verification Criteria
- Frontend builds cleanly with zero console/build errors.
- Responsive layouts verified across desktop and mobile viewports.
- Form validation displays meaningful errors and components handle loading/error states cleanly.
