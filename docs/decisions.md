# MarketPulse — Engineering Decision Records

This document maintains technical and architectural decisions for **MarketPulse**. Every significant decision documents its **Status**, **Context**, **Choice**, **Rationale**, **Alternatives Considered**, **Trade-offs**, and **Verification Criteria**.

---

## Status Legend

| Status | Meaning |
| :--- | :--- |
| **`Proposed`** | Mandated by `PROJECT_DOCUMENTATION.pdf` or planned in documentation; not yet written in code. |
| **`Open / Undecided`** | Specification leaves options open or omits exact details; must be decided in Milestone 1 before coding. |
| **`Implemented`** | Written in repository code, not yet verified by tests/runtime checks. |
| **`Verified`** | Implemented and verified via observed test/command output. |

> **Current Count:** `7 Proposed`, `2 Open / Undecided`, `1 Implemented`, `2 Verified`.

---

## Original Decisions (From Project Specification & Initial Planning)

### ADR-001: Primary Application Stack — MERN
- **Status:** `Proposed`
- **Context:** MarketPulse requires a full-stack web application with interactive dashboards, REST APIs, document-oriented data (companies, activities, leads), and beginner-friendly maintainability for an interview portfolio project.
- **Choice:** Use the **MERN** stack (`MongoDB`, `Express.js`, `React.js`, `Node.js`) with `Mongoose` ODM.
- **Rationale:** Explicitly mandated by Section 4 of `PROJECT_DOCUMENTATION.pdf`. Uses JavaScript across frontend and backend, maps JSON payloads directly to MongoDB documents, and supports MongoDB aggregation pipelines for analytics.
- **Alternatives Considered:** SQL + Django/Spring Boot, Next.js full-stack TypeScript, or serverless BaaS (Firebase/Supabase).
- **Trade-offs:**
  - *Pros:* Single language (JS), fast prototyping, flexible schemas for activity metadata, strong alignment with spec.
  - *Cons:* No compile-time type safety without TypeScript; relational joins (e.g., `CampaignAccounts`, `Leads` → `Companies`/`Contacts`) require careful Mongoose referencing and indexing.
- **Verification Criteria:** Working React frontend communicating with Express REST APIs backed by MongoDB via Mongoose.

---

### ADR-002: Layered Backend Folder Architecture
- **Status:** `Proposed`
- **Context:** Section 9 requires business logic to be separated from route definitions and centralized error handling to be used across all APIs.
- **Choice:** Adopt the specification's layered `backend/` structure: `config/`, `models/`, `controllers/`, `routes/`, `middleware/`, `services/`, `utils/`, `app.js`, and `server.js`.
- **Rationale:** Separates HTTP transport (`routes/`, `controllers/`) from domain rules (`services/`) and persistence (`models/`), making intent scoring, RBAC, and analytics easier to test and explain in an interview.
- **Alternatives Considered:** Putting all logic directly inside Express route handlers or adopting a heavy framework (e.g., NestJS).
- **Trade-offs:**
  - *Pros:* Clean readability for beginners, avoids NestJS boilerplate/lock-in, directly matches evaluation expectations.
  - *Cons:* Slightly more files for simple CRUD endpoints.
- **Verification Criteria:** Backend modules exist in the documented directories with `app.js` separated from `server.js` and centralized error middleware wired.

---

### ADR-003: Stateless JWT Authentication + `bcrypt` + Backend-Enforced RBAC
- **Status:** `Verified`
- **Context:** Module 1 and Section 5 define four internal roles (`Admin`, `Sales Manager`, `Sales Representative`, `Marketing Manager`) with strict access boundaries.
- **Choice:** In the backend, hash passwords with `bcryptjs`, compare missing/inactive account passwords against a fixed dummy hash, limit login to 10 attempts per client IP per 15 minutes, provision the first Admin with a standalone masked-prompt script, allow only Admin-authenticated registration, and issue HS256 JWT access tokens after validating the expiry configuration at startup. Reusable Express middleware validates HS256 tokens, active users, and roles. The frontend restores an authenticated session and protects routes, but does not implement role-specific authorization; backend middleware remains the authorization boundary.
- **Rationale:** Required by Sections 4.2, 6 (Module 1), and 11. Backend verification ensures APIs cannot be bypassed via browser dev tools or Postman.
- **Alternatives Considered:** Server-side Express sessions with Redis/Mongo store, or third-party auth providers (Auth0/Clerk).
- **Trade-offs:**
  - *Pros:* Stateless, works cleanly with REST APIs and Postman testing, provides login timing protection and a focused abuse limit without additional infrastructure.
  - *Cons:* There is no logout/token-revocation endpoint; a signed token remains valid until expiry unless its user is deactivated. The in-memory login limit is per process and resets on restart. Initial Admin check-and-create is not atomic; run the provisioning script only once and never concurrently. Public registration remains disabled.
- **Verification Criteria:** Automated tests confirm valid/invalid login, dummy-hash comparisons for nonexistent/inactive users, login rate limiting, `401` for invalid or expired credentials, `403` for non-Admin registration, startup rejection of missing secret/invalid expiry configuration, and no passwords or hashes in responses. Provisioning tests verify existing-Admin refusal, validation, bcrypt hashing, masked password prompt, safe output, and database cleanup using mocked persistence. The project owner reports successful live Admin login and profile retrieval; this review did not independently repeat the check. Live initial Admin provisioning has not been performed.

---

### ADR-004: Backend-Calculated Buying Intent Scoring Engine with Duplicate Prevention
- **Status:** `Proposed`
- **Context:** Module 5 requires calculating company interest from website activities (`+5` Homepage, `+10` Product, `+20` Pricing, `+15` Brochure, `+30` Contact Form, `+10` Repeated Visit), classifying `0–39` Low / `40–69` Medium / `70–100` High, normalizing to 100, and preventing duplicate event processing.
- **Choice:** Implement intent scoring exclusively in a backend `services/` module triggered upon activity ingestion, storing updated scores on `Companies` and preserving raw events in `Activities` for breakdown views.
- **Rationale:** Required by Module 5 ("scoring logic is implemented on the backend", "prevent accidental duplicate event processing"). Keeping scoring server-side prevents tampering and keeps Company listing sorting fast.
- **Alternatives Considered:** Computing scores dynamically on every `GET /api/companies` read, or computing scores in React.
- **Trade-offs:**
  - *Pros:* Fast sorting/filtering by `intentScore` in MongoDB; consistent classification across UI, campaigns, and notifications.
  - *Cons:* Company `intentScore` is denormalized from `Activities`, so updates must remain transactional/atomic with activity writes. Exact normalization/dedup rules remain `Open / Undecided` (see [ADR-011](#adr-011)).
- **Verification Criteria:** Recording activities updates company score & classification in MongoDB; duplicate events do not double-count; score breakdown matches stored activities.

---

### ADR-005: Simulated Company Identity Association for Demo Website Tracking
- **Status:** `Proposed`
- **Context:** Module 4 requires tracking visitor activities on a demonstration ERP website and mapping them to company timelines, while explicitly noting that commercial IP enrichment/anonymous deanonymization is not expected.
- **Choice:** Build an integrated demonstration ERP website (Homepage, Product, Pricing, About, Contact, Brochure download) that associates visitor sessions with a selected/simulated company identity or enquiry form input.
- **Rationale:** Directly aligned with Module 4's "Important Implementation Note" and keeps the project practical, deterministic, and easy to demonstrate live in an interview.
- **Alternatives Considered:** External IP-to-company lookup APIs or complex fingerprinting scripts.
- **Trade-offs:**
  - *Pros:* Zero third-party paid enrichment APIs, reliable live demo workflow.
  - *Cons:* Simulates company identification rather than performing real-world reverse-IP resolution (must be explained clearly as an educational boundary).
- **Verification Criteria:** Navigating demo pages, downloading a brochure, and submitting an enquiry create `Activities` linked to the target company and appear in Company Details.

---

### ADR-006: Real-Time Notifications via `Socket.IO` + MongoDB Persistence
- **Status:** `Proposed`
- **Context:** Module 8 requires real-time notifications for five business triggers (high-intent company, lead assigned, task due date approaching, lead status change, campaign target reached) plus historical notification viewing.
- **Choice:** Emit real-time events via `Socket.IO` while persisting every notification document in the MongoDB `Notifications` collection.
- **Rationale:** Combining `Socket.IO` with MongoDB persistence ensures online users see immediate alerts while offline users still see missed notifications upon login (`GET /api/notifications`).
- **Alternatives Considered:** HTTP polling only, Server-Sent Events (SSE), or ephemeral WebSocket messages without DB storage.
- **Trade-offs:**
  - *Pros:* Satisfies both real-time UX and historical auditability without polling overhead.
  - *Cons:* Requires authenticating socket connections/rooms by user ID and handling scheduled/due-date checks for approaching tasks.
- **Verification Criteria:** Triggering an event persists a `Notifications` record and pushes a live Socket.IO event to the target user's connected client.

---

### ADR-007: MongoDB Aggregation Pipelines & Server-Side Pagination
- **Status:** `Proposed`
- **Context:** Module 7 requires 8 live metrics and 6 charts derived from database records; Section 11 requires avoiding unnecessary API requests and supporting server-side pagination for large datasets.
- **Choice:** Use MongoDB aggregation pipelines in backend analytics services and server-side `page`/`limit`/filter/sort query parameters on list endpoints.
- **Rationale:** Explicitly required by Module 7 and Section 11; keeps payload sizes small and avoids downloading entire collections to React for client-side counting.
- **Alternatives Considered:** Fetching full collections to React and aggregating/paginating in JavaScript memory.
- **Trade-offs:**
  - *Pros:* Scales cleanly with dataset size, demonstrates real MongoDB proficiency for interviews.
  - *Cons:* Aggregation pipelines require careful testing against empty/edge datasets and role-scoped `$match` filters.
- **Verification Criteria:** Dashboard metrics and all 6 charts dynamically change when database records change; list endpoints return paginated subsets and totals.

---

### ADR-008: Defer Optional AI Extensions Until Core 8 Modules Are Verified
- **Status:** `Proposed`
- **Context:** The project is titled "AI-Powered B2B Sales & Marketing Intelligence Platform", yet Section 12 explicitly defines all 5 LLM/AI features (Account Summary, Sales Assistant, Natural Language Search, Advanced Intent Scoring, AI Campaign Generator) as **optional extensions**.
- **Choice:** Complete and verify all 8 mandatory core modules (Milestones 1–7) before introducing any optional AI/LLM integration.
- **Rationale:** Evaluation criteria weight core architecture, database design, auth, business logic, and analytics at 90%+; premature AI integration risks incomplete core features or added API-key complexity.
- **Alternatives Considered:** Integrating an LLM API during Milestone 3–5.
- **Trade-offs:**
  - *Pros:* Guarantees a complete, testable core product first; keeps secrets/cost surface minimal.
  - *Cons:* Until optional Section 12 extensions are added, the "AI-Powered" capability is represented as a documented optional extension rather than live LLM inference (must be stated honestly).
- **Verification Criteria:** Core 8 modules pass all Section 14 tests prior to scoping any Section 12 AI feature.

---

## Resolved Frontend Decision

### ADR-009: Frontend Library & Tooling Selections
- **Status:** `Verified`
- **Context:** Section 4.1 offers explicit alternatives for styling (`Tailwind CSS` or `Bootstrap`), HTTP requests (`Axios` or `Fetch API`), and charting (`Recharts` or `Chart.js`), and does not specify the React build tool (`Vite` vs. `Create React App`).
- **Choice:** Use React with JavaScript and Vite, Tailwind CSS 4 for utility-based styling plus focused project CSS, Axios for API calls, Recharts for data visualizations, and Lucide React for interface icons.
- **Rationale:** These choices follow the requested frontend stack, provide a small, explainable client architecture, and support the protected dashboard foundation without introducing additional UI dependencies.
- **Alternatives Considered:**
  - *Styling:* Tailwind CSS (utility-first, modern SaaS look) vs. Bootstrap (pre-built components).
  - *HTTP Client:* Axios (interceptors for JWT & error handling) vs. native Fetch API (zero dependency).
  - *Charts:* Recharts (idiomatic React components) vs. Chart.js (`react-chartjs-2`).
  - *Bundler:* Vite (fast dev server, modern standard) vs. Create React App (legacy).
- **Trade-offs:** A small number of focused dependencies and a client bundle are introduced. JWTs are kept in `sessionStorage` for this portfolio implementation, which is not an HttpOnly cookie and remains readable to same-origin JavaScript. Business APIs and real dashboard data are still absent.
- **Verification Criteria:** `frontend/package.json` contains the selected stack; `npm run build` and `npm run lint` succeed. Current verification: the production build and Oxlint both exit successfully with no warnings; the browser smoke check used a mocked profile response, so live API integration and live data are not claimed.

---

## Open / Undecided Decisions

### ADR-010: Database Hosting, Automated Test Tooling & Deployment Targets
- **Status:** `Open / Undecided`
- **Context:** Section 4.3 allows MongoDB Atlas or local MongoDB; Section 14 requires Postman and frontend testing; Section 15 requires a deployed application URL.
- **Choice:** **Undecided** — requires confirmation in Milestone 1 / Milestone 7.
- **Rationale:** Recording hosting and test tooling avoids last-minute environment mismatches.
- **Alternatives Considered:**
  - *MongoDB:* MongoDB Atlas (cloud, easy deployment) vs. local MongoDB Community Server (offline dev).
  - *Automated Testing:* Postman/Newman + Jest/Supertest + Vitest/React Testing Library vs. Postman + manual UI verification.
  - *Deployment:* Render/Railway (backend + Socket.IO) + Vercel/Netlify (frontend) vs. single-host deployment.
- **Trade-offs:** To be recorded once selected.
- **Verification Criteria:** `.env.example`, Postman collection, and deployment instructions match the chosen environments.

---

### ADR-011: Specification Ambiguities Requiring Resolution Before Backend Coding
- **Status:** `Open / Undecided`
- **Context:** Several functional and schema details are referenced in `PROJECT_DOCUMENTATION.pdf` without complete rules.
- **Choice:** **Undecided** — explicitly tracked here rather than silently invented:
  1. **Score Normalization:** Cap at 100 (`Math.min(sum, 100)`) vs. scaling formula.
  2. **Deduplication Key/Window:** Exact condition preventing duplicate activity scoring (e.g., `sessionId + eventType + visitedPage` uniqueness).
  3. **Repeated Visit Trigger:** Exact condition for awarding `Repeated Website Visits (+10)` (e.g., 2nd distinct session for same company).
  4. **Undefined Schema Fields:** Exact fields for `Users`, `Leads` (especially deal value for `Revenue Pipeline`), `CampaignAccounts`, `Tasks`, and `Notifications`.
  5. **Additional CRUD/Workflow Routes:** Endpoints beyond the 21 reference routes in Section 9 (logout, profile/password, user edit/delete, contact edit/delete, lead delete, campaign detail/edit/delete, task edit/delete, notification mark-read).
  6. **Campaign Target Trigger:** Condition defining "A campaign reaches its target" for notifications.
- **Rationale:** Per engineering guidelines, ambiguities must be surfaced and confirmed rather than guessed silently.
- **Alternatives Considered:** Silently assuming defaults before Milestone 1 review.
- **Trade-offs:** Requires a brief Milestone 1 alignment step, preventing rework later.
- **Verification Criteria:** Each item resolved and documented in Milestone 1 database/API design before Milestone 3 backend implementation begins.

---

### ADR-012: Minimal Express Backend Foundation
- **Status:** `Implemented`
- **Context:** The project needs an Express foundation before adding authentication or business APIs, and an existing MongoDB connection helper and Mongoose models are already present.
- **Choice:** Keep Express app configuration in `app.js`, startup in `server.js`, use the existing `connectDB`/`disconnectDB` functions, and expose only a health endpoint with centralized 404/error handling. Read the allowed frontend origin from `FRONTEND_ORIGIN`.
- **Rationale:** Keeps HTTP setup separate from startup, reuses the established database connection, and avoids adding authentication or CRUD before their milestone.
- **Alternatives Considered:** Opening a second MongoDB connection in the server or adding endpoint-specific error handling.
- **Trade-offs:** The foundation is small and testable, but full database-backed runtime verification still depends on MongoDB network access.
- **Verification Criteria:** Backend app tests cover health, 404, CORS, and malformed JSON. The project owner reports successful live Admin login and profile retrieval against the running backend; this review did not independently repeat that check. The initial Admin provisioning script has not been run.
