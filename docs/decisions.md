# MarketPulse — Engineering Decision Records

This document maintains technical and architectural decisions for **MarketPulse**. Every significant decision documents its **Status**, **Context**, **Choice**, **Rationale**, **Alternatives Considered**, **Trade-offs**, and **Verification Criteria**.

---

## Status Legend

| Status | Meaning |
| :--- | :--- |
| **`Proposed`** | Mandated by `PROJECT_DOCUMENTATION.pdf` or planned in documentation; not yet written in code. |
| **`Open / Undecided`** | Specification leaves options open or omits exact details; resolve before implementing the affected functionality. |
| **`Implemented`** | Written in repository code, not yet verified by tests/runtime checks. |
| **`Verified`** | Implemented and verified via observed test/command output. |

> Statuses are recorded per decision below; module implementation and verification details are maintained in [docs/architecture.md](./architecture.md).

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
- **Status:** `Verified`
- **Context:** Module 5 requires calculating company interest from website activities (`+5` Homepage, `+10` Product, `+20` Pricing, `+15` Brochure, `+30` Contact Form, `+10` Repeated Visit), classifying `0–39` Low / `40–69` Medium / `70–100` High, capping at 100, and preventing duplicate event processing. The repeat bonus rule is two distinct sessions within 30 days, at most once in that period.
- **Choice:** Activity ingestion invokes the backend scoring service, storing updated scores/classification on Companies and raw events in Activities. Unique event IDs make duplicate submissions idempotent. The repeat bonus claim uses an atomic company update.
- **Rationale:** Required by Module 5 ("scoring logic is implemented on the backend", "prevent accidental duplicate event processing"). Keeping scoring server-side prevents tampering and keeps Company listing sorting fast.
- **Alternatives Considered:** Computing scores dynamically on every `GET /api/companies` read, or computing scores in React.
- **Trade-offs:**
  - *Pros:* Fast sorting/filtering by `intentScore` in MongoDB; consistent classification across UI, campaigns, and notifications.
  - *Cons:* Company `intentScore` is denormalized from `Activities`; activity insertion and score update are not a MongoDB transaction. Live persistence behavior remains unverified.
- **Verification Criteria:** Focused backend tests verify event points, classification boundaries, score cap, repeat bonus, duplicate event behavior, payload validation, and route authentication. Persistence is mocked; no live MongoDB run is claimed.

---

### ADR-005: Simulated Company Identity Association for Demo Website Tracking
- **Status:** `Implemented`
- **Context:** Module 4 requires tracking visitor activities on a demonstration ERP website and mapping them to company timelines, while explicitly noting that commercial IP enrichment/anonymous deanonymization is not expected.
- **Choice:** Provide an authenticated in-app ERP tracking demo with Home, Product, Pricing, Contact, and Brochure interactions associated with a selected company and simulated visitor/session identifiers.
- **Rationale:** Directly aligned with Module 4's "Important Implementation Note" and keeps the project practical, deterministic, and easy to demonstrate live in an interview.
- **Alternatives Considered:** External IP-to-company lookup APIs or complex fingerprinting scripts.
- **Trade-offs:**
  - *Pros:* Zero third-party paid enrichment APIs, reliable live demo workflow.
  - *Cons:* This is not a public site and does not perform real-world reverse-IP resolution or create Contact/Lead records from the demo enquiry.
- **Verification Criteria:** Frontend production build and lint pass; API scoring tests pass. A browser walkthrough and live MongoDB-backed demonstration have not been performed.

---

### ADR-006: Persistent HTTP Notifications; Socket.IO Deferred
- **Status:** `Implemented` (persistent HTTP workflows); Socket.IO delivery remains `Proposed`.
- **Context:** Module 8 requires user-specific notification history and lists several triggers. Deadline scope prioritizes durable task/lead assignment and lead-status updates over adding a real-time transport or scheduler.
- **Choice:** Persist notifications in the existing MongoDB `Notification` model and expose authenticated recipient-scoped list, unread-count, mark-one-read, and mark-all-read endpoints. Create notifications when a task is assigned to another user, a lead is assigned to another representative, or a lead status changes for a different assigned representative.
- **Rationale:** Durable notifications can be read reliably without new infrastructure; recipient filtering is enforced server-side. The existing model supports these references and trigger types.
- **Alternatives Considered:** Socket.IO push in the same sprint, HTTP polling only, Server-Sent Events (SSE), or ephemeral WebSocket messages without DB storage.
- **Trade-offs:**
  - *Pros:* Persists notifications and supports unread state without new dependencies; Task/Lead events are directly tied to existing model changes.
  - *Cons:* No immediate Socket.IO push; due-soon scheduling, high-intent alerts, and campaign-target alerts are not implemented. Notification persistence is not transactional with the triggering business update.
- **Verification Criteria:** Focused mocked-model tests verify task/lead triggers, recipient-isolated reads and updates, and role access; backend suite, frontend build, and lint pass. Live MongoDB behavior and Socket.IO delivery are not verified.

---

### ADR-007: MongoDB Aggregation Pipelines & Server-Side Pagination
- **Status:** `Implemented`
- **Context:** Module 7 requires 8 live metrics and 6 charts derived from database records; Section 11 requires avoiding unnecessary API requests and supporting server-side pagination for large datasets.
- **Choice:** Use MongoDB aggregation pipelines in the authenticated `GET /api/analytics/dashboard` service and server-side `page`/`limit`/filter/sort query parameters on list endpoints. Analytics aggregates role-visible company, contact, lead, activity, and campaign data in MongoDB.
- **Rationale:** Explicitly required by Module 7 and Section 11; keeps payload sizes small and avoids downloading entire collections to React for client-side counting.
- **Alternatives Considered:** Fetching full collections to React and aggregating/paginating in JavaScript memory.
- **Trade-offs:**
  - *Pros:* Scales cleanly with dataset size, demonstrates real MongoDB proficiency for interviews.
  - *Cons:* Aggregation pipelines require careful testing against empty/edge datasets and role-scoped `$match` filters.
- **Verification Criteria:** Focused API tests check aggregation results, archive filters, company/lead role scope, and role-based unavailable metrics; frontend build and lint verify the dashboard integration. Persistence tests mock Mongoose aggregation calls, so live MongoDB behavior and live-data chart changes remain unverified.

---

### ADR-008: Defer Optional AI Extensions Until Core 8 Modules Are Verified
- **Status:** `Proposed`
- **Context:** The project is titled "AI-Powered B2B Sales & Marketing Intelligence Platform", yet Section 12 explicitly defines all 5 LLM/AI features (Account Summary, Sales Assistant, Natural Language Search, Advanced Intent Scoring, AI Campaign Generator) as **optional extensions**.
- **Choice:** Complete and verify all 8 mandatory core modules before introducing any optional AI/LLM integration.
- **Rationale:** Evaluation criteria weight core architecture, database design, auth, business logic, and analytics at 90%+; premature AI integration risks incomplete core features or added API-key complexity.
- **Alternatives Considered:** Integrating an LLM API before the mandatory core modules are complete.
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
- **Trade-offs:** A small number of focused dependencies and a client bundle are introduced. JWTs are kept in `sessionStorage` for this portfolio implementation, which is not an HttpOnly cookie and remains readable to same-origin JavaScript. Some business workflows remain unimplemented; live MongoDB dashboard behavior has not been independently verified.
- **Verification Criteria:** `frontend/package.json` contains the selected stack; `npm run build` and `npm run lint` succeed. Current verification: the production build and Oxlint both exit successfully with no warnings; the browser smoke check used a mocked profile response, so live API integration and live data are not claimed.

---

## Open / Undecided Decisions

### ADR-010: Database Hosting, Automated Test Tooling & Deployment Targets
- **Status:** `Open / Undecided`
- **Context:** Section 4.3 allows MongoDB Atlas or local MongoDB; Section 14 requires Postman and frontend testing; Section 15 requires a deployed application URL.
- **Choice:** **Undecided** — requires project-owner confirmation before the hosting, test tooling, or deployment target is selected.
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
  1. **Undefined Schema Fields:** Some user-profile details and fields outside the existing `Tasks` and `Notifications` Mongoose schemas.
  2. **Additional CRUD/Workflow Routes:** Logout, profile/password editing, user edit/delete, lead delete, permanent campaign deletion because campaigns currently archive, and task deletion.
  3. **Notification Triggers:** The condition defining "A campaign reaches its target" remains undecided. Due-soon scheduling and high-intent notification behavior are also not implemented.
- **Rationale:** Per engineering guidelines, ambiguities must be surfaced and confirmed rather than guessed silently.
- **Alternatives Considered:** Silently assuming defaults before implementing the affected functionality.
- **Trade-offs:** Requires project-owner alignment on unresolved requirements, preventing rework later.
- **Verification Criteria:** Each remaining item is resolved and documented here or in the relevant architecture details before corresponding backend functionality is implemented. Intent scoring rules are resolved in ADR-004.

---

### ADR-012: Minimal Express Backend Foundation
- **Status:** `Implemented`
- **Context:** The project needs an Express foundation before adding authentication or business APIs, and an existing MongoDB connection helper and Mongoose models are already present.
- **Choice:** Keep Express app configuration in `app.js`, startup in `server.js`, use the existing `connectDB`/`disconnectDB` functions, and expose only a health endpoint with centralized 404/error handling. Read the allowed frontend origin from `FRONTEND_ORIGIN`.
- **Rationale:** Keeps HTTP setup separate from startup, reuses the established database connection, and avoids adding authentication or CRUD before those features are ready to implement.
- **Alternatives Considered:** Opening a second MongoDB connection in the server or adding endpoint-specific error handling.
- **Trade-offs:** The foundation is small and testable, but full database-backed runtime verification still depends on MongoDB network access.
- **Verification Criteria:** Backend app tests cover health, 404, CORS, and malformed JSON. The project owner reports successful live Admin login and profile retrieval against the running backend; this review did not independently repeat that check. The initial Admin provisioning script has not been run.

---

### ADR-013: Company API Ownership, Archiving, and Server-Controlled Intent
- **Status:** `Verified`
- **Context:** The existing Company schema includes an assigned representative, calculated intent fields, and an archive flag. The Companies module needs useful account access for four roles without allowing Sales Representatives to read unassigned accounts or clients to alter calculated intent.
- **Choice:** Mount authenticated Company routes using the existing Company and User models. Admin, Sales Manager, and Marketing Manager can read active company records; Sales Representatives can read only assigned records. Admin and Sales Manager can create/edit/assign/archive; only Admin can list archived records and restore them. Assignment targets must be active Sales Representatives. Intent score/classification are excluded from writable payloads. Normal Company lists exclude archived records.
- **Rationale:** Enforces the approved role matrix at the API boundary, retains the existing archive design and schema, and keeps intent scoring under backend control.
- **Alternatives Considered:** Client-side-only role controls, hard deletion, or allowing arbitrary roles/users to be assigned.
- **Trade-offs:** Sales Representatives cannot see other account records even by guessing an ID. A small authenticated representatives lookup supports assignment forms. Intent breakdowns remain unavailable until activity scoring is implemented.
- **Verification Criteria:** Verified by the backend suite, `npm run build`, and `npm run lint`. Company/auth persistence tests use mocks; no live Atlas Company API check is claimed.

---

### ADR-014: Authenticated Contacts and Leads Workflows
- **Status:** `Verified`
- **Context:** The existing Contact and Lead Mongoose schemas define company ownership, optional Lead contacts, the seven documented Lead statuses, assigned representatives, INR estimated value, and structured Lead note history. The application needed working Contacts and Leads modules without changing those schemas or the established authentication/API architecture.
- **Choice:** Mount authenticated Contact and Lead routes using the existing models, layered services/controllers, shared auth middleware, Axios client, and Companies design patterns. Admins and Sales Managers can manage both modules; Sales Representatives can manage Contacts for their assigned active companies and their own Leads, with Lead assignment forced to themselves. Marketing Managers can read Contacts but cannot access Leads. Contacts and Leads use bounded pagination and server-side search/filtering. Lead note submissions append to the existing note history, and estimated values remain INR. A Contact deletion is rejected with `409` while any Lead references it.
- **Rationale:** Reuses current schemas and role definitions, keeps validation and record scoping on the server, and supplies practical workflows without introducing dependencies or changing unrelated modules.
- **Alternatives Considered:** Client-side-only validation/permissions, replacing the existing note array, allowing cross-company Lead contacts, or hard-deleting referenced Contacts.
- **Trade-offs:** Lead deletion and live database verification are not included. Sales Representatives cannot reassign Leads to other users. Automated integration tests mock model persistence; a live MongoDB-backed walkthrough remains necessary.
- **Verification Criteria:** Verified with the backend suite (56/56 passing, including focused Contact/Lead business-rule tests), the frontend production build, and frontend lint. Persistence against a live MongoDB instance remains unverified.

---

### ADR-015: Campaign Management and Lead-Derived Outcomes
- **Status:** `Verified`
- **Context:** The existing Campaign and CampaignAccount models define campaign status, audience criteria, conversion target, archive state, company targeting, and a unique campaign-company index. Lead already contains an optional Campaign reference. The application needed campaign CRUD, role-scoped audience management, and outcome metrics without adding or changing schemas.
- **Choice:** Mount authenticated Campaign APIs using the existing models and layered service/controller/routes. Admin and Marketing Manager can create, edit, and archive; Admin, Marketing Manager, and Sales Manager can view; Sales Managers can add/remove target companies. Only active companies matching the campaign industry, location, size, and minimum intent score may be targeted. Campaign metrics are aggregated from Leads linked through the existing `campaign` reference, and conversion count uses the `Converted` Lead status. Lead forms allow Admins and Sales Managers to set optional campaign attribution.
- **Rationale:** Keeps targeting eligibility, permissions, duplicate prevention, and metrics on the backend; preserves the existing schemas and unique index; avoids trusting client-supplied counts.
- **Alternatives Considered:** Storing campaign metrics as client-editable fields, permitting duplicate CampaignAccount documents, or attributing every Lead for a targeted company to every campaign.
- **Trade-offs:** Test persistence is mocked and no live MongoDB/index behavior is claimed. Campaigns archive rather than hard-delete. Total contacts targeted and external email/ad delivery are not included in this workflow.
- **Verification Criteria:** Focused tests cover permissions, input validation, audience eligibility, duplicate targets, protection against criteria changes invalidating existing targets, and Lead-derived metrics. The backend suite, frontend production build, and lint must pass; live MongoDB persistence remains unverified.

---

### ADR-016: Empty Task List Query Parameters
- **Status:** `Verified`
- **Context:** The Tasks page sends empty `search` and `status` query values when its filters are unset. Treating an empty status as an enum value caused the list API to reject the default request.
- **Choice:** Treat missing or trimmed-empty `search` and `status` values as absent filters, while continuing to reject unsupported non-empty statuses with `400`.
- **Rationale:** Keeps the API compatible with the existing frontend request and preserves strict validation when a status filter is actually selected.
- **Alternatives Considered:** Changing the frontend to omit empty values, or accepting all status values.
- **Trade-offs:** Query normalization is handled by the task service; clients may send empty filters without changing the result. Live MongoDB behavior remains unverified.
- **Verification Criteria:** The focused task/notification test file passes (9/9), including the exact empty-filter request and invalid-status case; the frontend production build passes. Task persistence tests use mocked models.
