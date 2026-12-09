# MarketPulse

**MarketPulse** is an educational MERN application for account-based sales and marketing workflows. It brings company accounts, contacts, leads, simulated website activity, buying-intent scores, campaign outcomes, follow-up tasks, notifications, and role-scoped analytics into one workspace.

> **Project status (2026-12-09):** Core application code is implemented across authentication, Companies, Contacts, Leads, Activity/intent scoring, Campaigns, Analytics, Tasks, and persisted Notifications. Automated backend tests, the Analytics presentation-data tests, frontend production build, and frontend lint pass. Automated persistence tests use mocked Mongoose models; MongoDB-backed business persistence and a complete live end-to-end workflow have not been independently verified. Socket.IO, scheduled alerts, deployment, and several specification items remain deferred.

This repository is a learning and portfolio project inspired by account-based marketing concepts. It is not a Demandbase product, does not identify real anonymous visitors, and does not currently use an AI/LLM service.

## Contents

1. [Project Overview](#1-project-overview)
2. [Requirements and Implemented Scope](#2-requirements-and-implemented-scope)
3. [Roles and Access Boundaries](#3-roles-and-access-boundaries)
4. [System Architecture and End-to-End Flow](#4-system-architecture-and-end-to-end-flow)
5. [Database Design and Collections](#5-database-design-and-collections)
6. [Authentication, Authorization, and Security](#6-authentication-authorization-and-security)
7. [Buying-Intent Scoring Algorithm](#7-buying-intent-scoring-algorithm)
8. [Analytics and Aggregation Data Flow](#8-analytics-and-aggregation-data-flow)
9. [API Overview](#9-api-overview)
10. [Technology Stack](#10-technology-stack)
11. [Installation, Environment, and Run Instructions](#11-installation-environment-and-run-instructions)
12. [Original Seven-Milestone Distribution and Current Status](#12-original-seven-milestone-distribution-and-current-status)
13. [Technical Decisions and Their Rationale](#13-technical-decisions-and-their-rationale)
14. [Testing and Verification](#14-testing-and-verification)
15. [Known Limitations and Future Scope](#15-known-limitations-and-future-scope)
16. [Local Demo Guide](#16-local-demo-guide)
17. [Supporting Engineering Records](#17-supporting-engineering-records)

---

## 1. Project Overview

### Problem

The project models an ERP vendor selling to jewellery manufacturers, wholesalers, and retailers. The scenario has six information and workflow gaps:

1. Prospect company records are not centralized.
2. Website interest is difficult to connect to account records.
3. Sales teams lack a consistent way to identify accounts showing buying intent.
4. Representatives need a shared place to prioritize leads and follow-ups.
5. Marketing needs to define and evaluate account-based campaigns.
6. Managers need visibility into sales and marketing activity.

### Objectives

- Centralize company and account information.
- Authenticate internal users and enforce role-based access on the backend.
- Manage company-linked contacts and sales leads.
- Record demonstration website activity against a selected account.
- Calculate and classify buying intent on the server.
- Define campaign audiences and derive outcomes from linked Leads.
- Provide role-scoped analytics, task management, and persisted notifications.
- Deliver a responsive React interface with explicit loading, empty, error, and unavailable states.
- Keep optional AI capabilities out of the mandatory core until the core workflows are complete.

### Feature status at a glance

| Area | Current status |
| :--- | :--- |
| Authentication | Login, Admin-only account registration endpoint, authenticated profile read, protected routes, and client-side logout are implemented. No user-management UI or public registration is provided. |
| Company accounts | API-backed list/detail/create/update/archive/restore, search/filter/sort/pagination, assignment, and intent display are implemented. Company records are archived rather than hard-deleted. |
| Contacts and Leads | API-backed list/detail/create/update workflows are implemented. Contacts can be deleted only when no Lead references them. Lead deletion is not implemented. |
| Website tracking | An **authenticated in-app demo** records five supported event types against a selected company and simulated visitor/session identifiers. It is not a public website or real visitor-identification system. |
| Buying intent | Backend scoring, classification, a 100-point cap, event-ID idempotency, and a once-per-window repeat-session bonus are implemented and covered by automated tests. |
| Campaigns | Authenticated campaign CRUD, archive, audience matching, company targeting, and Lead-derived enquiry/conversion counts are implemented. Targeted-contact totals and email/ad delivery are not. |
| Analytics | The dashboard and separate Revenue Intelligence & Performance page use `GET /api/analytics/dashboard`. Current API limitations are shown as unavailable rather than filled with fabricated history or segments. |
| Tasks | Authenticated list/detail/create/update, role-scoped assignment, due-date validation, Company/Lead links, and derived overdue state are implemented. Task deletion is not. |
| Notifications | Recipient-scoped persisted inbox, unread count, read-one/read-all, and selected Task/Lead triggers are implemented. Socket.IO and scheduled triggers are deferred. |
| Optional AI | No live LLM or AI extension is implemented. |

### Original functional requirements

The original specification describes eight mandatory modules:

1. **Authentication and user management:** registration, login/logout, profiles, password changes, password hashing, JWTs, and role enforcement.
2. **Company management:** account records, search/filter/sort/pagination, individual details, and archive/delete behavior.
3. **Contacts and Leads:** company/contact relationships, assignment, notes, follow-ups, and the seven Lead stages: `New`, `Contacted`, `Qualified`, `Proposal`, `Negotiation`, `Converted`, `Lost`.
4. **Website activity:** a demonstration ERP website with Home, Product, Pricing, About, Contact, and Brochure interactions.
5. **Buying intent:** server-calculated scores, classifications, and duplicate prevention.
6. **Campaigns:** audience criteria, target companies, campaign lifecycle, and campaign outcomes.
7. **Analytics:** MongoDB-backed metrics and six specified chart families: Leads by status, Companies by industry, Monthly lead generation, Campaign performance, High-intent companies, and Sales representative performance.
8. **Tasks and notifications:** assigned follow-ups, stored statuses, overdue behavior, persisted recipient-specific notifications, and real-time notifications.

Five AI extensions (account summaries, a sales assistant, natural-language search, advanced scoring, and campaign generation) are optional in the original specification and are deferred.

---

## 2. Requirements and Implemented Scope

The status labels in this README are deliberately distinct:

| Label | Meaning |
| :--- | :--- |
| **Proposed / required** | Present in the source specification or design documents; not necessarily implemented. |
| **Implemented** | Source code exists. This alone does not establish that it has been tested. |
| **Automated-tested** | The described behavior is covered by a test that passed. Persistence tests commonly mock Mongoose methods. |
| **Manually verified** | A person exercised the behavior in a running application. The scope and whether data was mocked must be stated. |
| **Live-database verified** | The behavior was exercised against a reachable MongoDB instance and persisted records. This has not been established for the business workflows. |
| **Partially implemented / deferred** | Some of a requirement exists; the remaining scope is identified rather than implied to be complete. |

The detailed milestone-by-milestone record is in [Section 12](#12-original-seven-milestone-distribution-and-current-status). In brief, the codebase implements most core APIs and pages, but open design choices, live database verification, several required analytics breakdowns, parts of account/user management, and real-time/scheduled notifications prevent claiming the full original specification is verified.

---

## 3. Roles and Access Boundaries

The supported internal roles are `Admin`, `Sales Manager`, `Sales Representative`, and `Marketing Manager`. Authorization is enforced by Express middleware and service-level record scoping; hiding a link in React is not an authorization boundary.

| Role | Implemented API access summary | Important limits |
| :--- | :--- | :--- |
| **Admin** | Broad access to Companies, Contacts, Leads, Campaigns, Analytics, Tasks, and Notifications; can register supported internal roles through the protected registration endpoint. | Admin user listing/edit/deactivation UI and general user-management CRUD are not implemented. |
| **Sales Manager** | Manage Companies, Contacts, Leads, and Tasks; read campaigns and manage campaign-company targeting; access sales analytics. | Cannot create/edit/archive campaign definitions; cannot restore archived Companies. |
| **Sales Representative** | Read assigned Companies and Leads, manage permitted Contacts and own Leads, record activity on visible Companies, and manage self-assigned Tasks. Receives assigned-record analytics. | Cannot access campaign analytics or manage campaign definitions/targets. Service logic forces Lead/Task assignment to the authenticated representative. |
| **Marketing Manager** | Read active Companies and Contacts; manage campaigns; read campaign and company/contact analytics; use the notification inbox. | Cannot access Lead/Task APIs or general Lead/pipeline analytics. |
| **External visitor** | No unauthenticated visitor-facing site/API is implemented. | The ERP tracker is an authenticated in-app demonstration using a selected company and browser-generated demo identifiers. |

The frontend navigation is role-aware for usability, while backend middleware and service checks remain authoritative. Analytics fields unavailable to a role are returned as `null` or `availability: false`, rather than exposing the underlying data.

---

## 4. System Architecture and End-to-End Flow

### Architecture

```mermaid
flowchart LR
    Browser["React + Vite browser application"]
    Auth["Auth context and protected routes"]
    Client["Axios client\nBearer JWT from sessionStorage"]
    Express["Express app\nCORS, JSON parsing, errors"]
    Middleware["JWT authentication\nactive-user check + RBAC"]
    Routes["REST routes"]
    Controllers["HTTP controllers"]
    Services["Domain services\nvalidation, scoping, scoring, aggregation"]
    Models["Mongoose models\nreferences, validation, indexes"]
    Mongo[("MongoDB\n9 collections")]

    Browser --> Auth --> Client --> Express --> Middleware --> Routes
    Routes --> Controllers --> Services --> Models --> Mongo
    Demo["Authenticated ERP tracking demo\nselected account + simulated session"] --> Client
```

### Request and data flow

1. A user signs in through `POST /api/auth/login`. The backend validates credentials, compares the password with the stored bcrypt hash, and returns a JWT and public user fields.
2. React stores the access token in tab-scoped `sessionStorage`. The shared Axios client attaches it as a Bearer token. A `401` clears the token and dispatches the auth-expired event.
3. Protected React routes require an authenticated user. On session restoration, the client requests `GET /api/auth/me`.
4. Express verifies the HS256 JWT, reloads the User, rejects missing/inactive users, and applies route role checks. Business services additionally constrain records to the user’s company/Lead/task scope.
5. Controllers handle HTTP status and response envelopes; services validate inputs and business relationships; Mongoose models validate and persist documents.
6. The in-app ERP demo sends an authenticated Activity event. The Activity service validates the allow-listed event, creates it under a unique `eventId`, ignores duplicate submissions, and updates the linked Company score and classification.
7. The analytics service performs role-filtered MongoDB aggregation pipelines; it returns a bounded dashboard payload rather than loading collections into the browser.
8. React renders the response. Persisted notifications are created for the implemented Task/Lead events and read through a recipient-scoped API. No Socket.IO transport or scheduler is currently connected.

### Separation of responsibilities

- `backend/routes/`: URL, authentication, and role middleware wiring.
- `backend/controllers/`: HTTP request/response handling.
- `backend/services/`: validation, record visibility, intent scoring, campaign eligibility/outcomes, analytics pipelines, and notification triggers.
- `backend/models/`: Mongoose document schemas, references, validation, virtuals, and indexes.
- `backend/config/`: MongoDB and JWT configuration.
- `frontend/src/api/`: Axios-backed API functions.
- `frontend/src/auth/`: session restoration, login/logout, and protected-route state.
- `frontend/src/pages/` and `components/`: user workflows and visualizations.

### Challenges addressed in the implementation

| Challenge | Current approach | Remaining trade-off |
| :--- | :--- | :--- |
| A repeated request must not score one event twice. | `Activity.eventId` has a unique index; duplicate-key submission returns idempotently without applying points again. | Activity insertion and Company score update are not one MongoDB transaction. |
| Two simultaneous repeat visits must not each claim the bonus. | A conditional Company update claims the once-per-window repeat-bonus timestamp atomically and retries score updates on concurrent changes. | Live concurrency behavior against MongoDB has not been verified. |
| Role restrictions must hold after database lookups. | Aggregations add role/Company visibility filters after `$lookup`; business services also scope detail and list queries. | Persistence tests use mocks, not a multi-user live database. |
| Campaign totals can become stale if accepted from the browser. | Enquiry and conversion counts are calculated from Leads referencing a Campaign. | Targeted-contact totals and email delivery are not implemented. |
| Analytics history/segments are absent from the API. | The Analytics page labels unsupported KPI history, intent history, and full company segmentation unavailable; it uses only the returned activity trend and current aggregates. | Additional historical or segmentation analysis requires a separately specified API/data model. |
| Initial Admin creation needs a safe bootstrap. | A standalone interactive script masks the password and refuses when an Admin already exists; no public bootstrap route exists. | The check and insert are not atomic; run it once, never concurrently. |

---

## 5. Database Design and Collections

MongoDB stores nine core Mongoose collections. Relationships are represented primarily by ObjectId references; the Company intent score/classification are denormalized fields maintained by the backend for account filtering and sorting.

```mermaid
erDiagram
    User ||--o{ Company : assignedTo
    User ||--o{ Lead : assignedTo
    User ||--o{ Campaign : createdBy
    User ||--o{ Task : assignedTo
    User ||--o{ Task : createdBy
    User ||--o{ Notification : recipient

    Company ||--o{ Contact : company
    Company ||--o{ Lead : company
    Company ||--o{ Activity : company
    Company ||--o{ CampaignAccount : target
    Company ||--o{ Task : relatedCompany

    Contact o|--o{ Lead : contact
    Campaign ||--o{ Lead : campaign
    Campaign ||--o{ CampaignAccount : targets
    Contact }o--o{ CampaignAccount : targetedContactIds
    Lead ||--o{ Task : relatedLead
    Company o|--o{ Activity : companyOrVisitor
    Company o|--o{ Notification : relatedCompany
    Lead o|--o{ Notification : relatedLead
    Task o|--o{ Notification : relatedTask
    Campaign o|--o{ Notification : relatedCampaign
```

`CampaignAccount` is the join collection between Campaigns and Companies. Its `(campaign, company)` compound index is unique, preventing duplicate target pairs. Its optional `targetedContactIds` array references Contacts.

| Collection / model | Important fields and relationships |
| :--- | :--- |
| **Users (`User`)** | Name, unique normalized email, hidden `passwordHash`, one of four roles, active flag, timestamps. Referenced by assignments, campaign creator, task creator/assignee, notes, and notifications. |
| **Companies (`Company`)** | Name, website, industry, location, employee count, annual revenue (INR), company size, status, intent score/classification, optional assigned User, archive flag, timestamps. `lastRepeatVisitBonusAt` is hidden from normal selection. |
| **Contacts (`Contact`)** | Name, optional email/phone/designation, required Company reference, timestamps. |
| **Leads (`Lead`)** | Title, required Company, optional Contact and Campaign, optional assigned User, status, estimated value (INR), source, note history, follow-up date, converted date, timestamps. The service validates that an optional Contact belongs to the same Company. |
| **Activities (`Activity`)** | Unique `eventId`, optional Company, optional `visitorId`, event type, page, required `sessionId`, timestamp, server-calculated `scorePoints`, metadata. A Company or visitor identifier is required. |
| **Campaigns (`Campaign`)** | Name, audience criteria (industry/location/company sizes/minimum intent), conversion target, dates, status, creator User, archive flag, timestamps. |
| **CampaignAccounts (`CampaignAccount`)** | Campaign and Company references, optional Contact references, adding User, status (`Targeted`, `Engaged`, `Converted`), timestamps; unique Campaign–Company pair. |
| **Tasks (`Task`)** | Title/description, assigned and creating Users, optional Company and Lead, due date, stored status, completion date, timestamps. `Overdue` is a virtual/derived state, not a stored enum. |
| **Notifications (`Notification`)** | Recipient User, trigger type, title/message, optional related Company/Lead/Task/Campaign, read state/date, timestamps. |

All models use Mongoose timestamps. Indexes support common lookups such as company attributes/intent/assignment, Lead company/assignment/status/Campaign, Activity event ID/company/session/time, campaign targeting, task assignee/status/due date, and recipient/read notification lists. Exact schema definitions are in `backend/models/`.

### Relationship and persistence notes

- Contacts belong to one Company; Leads belong to one Company and may reference a Contact, Campaign, and assigned User.
- Tasks may link to a Company and/or Lead. If both are present, the backend requires the Lead’s Company to match.
- Campaign outcomes use Leads whose `campaign` reference matches the Campaign. The join collection is for target-company management, not the source of enquiry/conversion counts.
- Activities without a Company can retain a visitor identifier, but do not update a Company intent score.
- The Mongoose references and aggregation tests are automated-tested. Live MongoDB relationship/index behavior has not been established in this environment.

---

## 6. Authentication, Authorization, and Security

- **Passwords:** `bcryptjs` hashes passwords with 12 rounds. The API does not include `passwordHash` in public user responses and the schema excludes it from default queries.
- **JWT:** HS256 access tokens carry a `sub` User ID and configured expiry (`1d` default). Startup validates that `JWT_SECRET` is at least 32 bytes and `JWT_EXPIRES_IN` is valid.
- **Request authentication:** Middleware validates the Bearer token, reloads the User on each request, and rejects missing, invalid, expired, malformed-subject, or inactive-user sessions.
- **RBAC:** Route middleware checks roles; services also enforce record ownership and Company/Lead relationships.
- **Login protection:** The login endpoint permits 10 attempts per client IP in a 15-minute in-memory window. This limiter resets on process restart and is not shared across instances.
- **Password timing:** Missing/inactive accounts are compared against a fixed dummy bcrypt hash.
- **Registration/bootstrap:** `POST /api/auth/register` is Admin-authenticated. There is no public registration route or user-management UI. The first Admin is provisioned out of band by `npm run provision:initial-admin`.
- **Frontend session:** The token is stored in `sessionStorage`, not an HttpOnly cookie. This is an educational/portfolio implementation and remains readable to same-origin JavaScript. No server-side logout/token-revocation endpoint is implemented; frontend logout clears local session state.
- **CORS:** Exact origins are configured through `FRONTEND_ORIGIN`; local Vite loopback origins are permitted outside production. Production requires explicit allowed origin(s).
- **Secrets:** `.env` and `.env.*` are ignored, with `.env.example` explicitly allowed. Never commit actual database credentials or JWT secrets.

---

## 7. Buying-Intent Scoring Algorithm

Activity scoring is implemented in the backend service, not in React. The score is additive and capped at `100` (it is not a statistical normalization).

| Accepted Activity event | Base score |
| :--- | ---: |
| `HOMEPAGE_VISIT` | +5 |
| `PRODUCT_PAGE_VISIT` | +10 |
| `PRICING_PAGE_VISIT` | +20 |
| `BROCHURE_DOWNLOAD` | +15 |
| `CONTACT_FORM_SUBMISSION` | +30 |
| Repeat-session bonus | +10 |

### Processing steps

1. Validate the authenticated event and reject unknown fields/event types. The client cannot set score points, score totals, classifications, timestamps, or arbitrary metadata.
2. Create the Activity using a globally unique `eventId`. A duplicate event is returned idempotently and does not score again.
3. For a Company-linked event, count distinct `sessionId` values for that Company in the trailing 30 days.
4. If at least two distinct sessions are present, attempt to claim the Company’s repeat-bonus timestamp using a conditional atomic update. The +10 repeat bonus is awarded at most once per Company in a 30-day window.
5. Add base points and any eligible repeat bonus to the current score, cap at 100, and update the Company’s score/classification. The recorded Activity stores its calculated point value.

| Capped score | Classification |
| ---: | :--- |
| 0–39 | Low Intent |
| 40–69 | Medium Intent |
| 70–100 | High Intent |

“Repeated Website Visits” in the specification is implemented through distinct sessions and the bonus rule; it is **not** a sixth stored `Activity.eventType`. The demo’s “New session” action allows this behavior to be exercised. Visitor-only events without a Company are recorded without scoring. The UI shows the current Company score/classification, but does not currently present a complete per-event score breakdown.

The unique event index and score calculation are automated-tested. Activity insertion and Company score update are not wrapped in a MongoDB transaction, so an interrupted database operation can leave partial work; live failure/recovery behavior is unverified.

---

## 8. Analytics and Aggregation Data Flow

The dashboard and separate Analytics page both call the authenticated `GET /api/analytics/dashboard` endpoint. The Analytics page changes presentation only; it does not add another aggregation implementation or a new backend endpoint.

### Backend calculations

The service uses MongoDB aggregation pipelines (`$match`, `$lookup`, `$facet`, `$group`, `$count`, `$sort`, `$project`) and role-scopes company-linked records. It does not load complete collections into application memory to calculate dashboard totals.

- **Companies:** non-archived active (`Prospect` or `Customer`) total, current intent classification counts, and up to five high-intent Companies.
- **Contacts:** count related to visible, non-archived Companies.
- **Leads:** total, converted total, open pipeline value, and counts by all seven statuses. Open pipeline value sums `estimatedValue` excluding `Converted` and `Lost`.
- **Activity:** daily Company-linked event counts for the last 30 days and up to eight recent Company-linked events.
- **Campaigns:** active campaign count and up to six campaign performance rows. Enquiries/conversions are derived from Leads linked through the campaign reference; conversion rate is derived server-side. Leads for archived companies are excluded.

### Response fields available to the frontend

`data.dashboard` includes `generatedAt`, `periodDays`, `availability`, `metrics`, `intentDistribution`, `leadStatusDistribution`, `activityTrend`, `campaignPerformance`, `highIntentCompanies`, and `recentActivity`.

The Metrics object contains current totals such as `activeCompanies`, `totalContacts`, `totalLeads`, `highIntentCompanies`, `mediumIntentCompanies`, `lowIntentCompanies`, `openPipelineValue`, `convertedLeads`, `conversionRate`, and `activeCampaigns`. A role-restricted metric/series is `null`, with the corresponding availability flag false.

### Analytics page honesty and known gaps

- **Available:** current KPI snapshot, current intent mix, 30-day daily activity counts, Lead stage counts/conversion totals, campaign enquiries/conversions/conversion rates, and a limited high-intent account list.
- **Not returned:** dated KPI snapshots, historical intent-class series, Companies-by-industry/location/size aggregate distributions, monthly Lead generation, and sales-representative performance. The Analytics page labels these breakdowns unavailable; it does not synthesize values from unrelated fields.
- The 30-day chart represents **tracked company activity**, not a historical buying-intent score trend.
- A high-intent Company row may include its industry/location, but the top-five list is not a complete industry/location segmentation.

The original specification’s six chart families were Leads by status, Companies by industry, Monthly lead generation, Campaign performance, High-intent companies, and Sales representative performance. The current Dashboard/Analytics visualizations cover Lead status, campaign outcomes, high-intent accounts, intent mix, activity volume, and recent activity. Company-industry distribution, monthly Lead creation, and sales-representative performance are not implemented because the current response does not provide those groupings. Dashboard API aggregation and role boundaries are automated-tested with mocked model aggregation results; live-data behavior remains unverified.

---

## 9. API Overview

All endpoints below are mounted under `/api`. Routes marked authenticated require a Bearer JWT; route roles are enforced server-side. The API returns JSON and uses centralized error handling. Common client errors include `400` invalid input, `401` missing/invalid authentication, `403` forbidden role/scope, `404` missing or invisible record, and `409` duplicate/conflicting resource.

| Method | Endpoint | Access and purpose |
| :--- | :--- | :--- |
| `GET` | `/health` | Public health response. |
| `POST` | `/auth/login` | Public login; returns access token and public User data. Rate limited. |
| `POST` | `/auth/register` | Admin-authenticated; creates a supported internal role. Not exposed as a public signup UI. |
| `GET` | `/auth/me` | Authenticated profile read. Profile editing/password change are not implemented. |
| `GET` | `/companies` | Authenticated, role-scoped, paginated/searchable/filterable/sortable Company list; excludes archived by default. |
| `GET` | `/companies/representatives` | Admin/Sales Manager; active Sales Representatives for assignment. |
| `GET` | `/companies/:id` | Authenticated Company detail subject to ownership/visibility. |
| `POST` | `/companies` | Admin/Sales Manager; create Company. |
| `PATCH` | `/companies/:id` | Admin/Sales Manager; update permitted fields/assignment. |
| `PATCH` | `/companies/:id/archive` | Admin/Sales Manager; archive Company. |
| `PATCH` | `/companies/:id/restore` | Admin only; restore archived Company. |
| `GET` | `/contacts` | Authenticated; Admin, Sales Manager, Sales Representative, Marketing Manager. |
| `GET` | `/contacts/:id` | Same read roles, subject to Company visibility. |
| `POST` / `PATCH` | `/contacts`, `/contacts/:id` | Admin/Sales Manager/Sales Representative; Company-scoped validation. |
| `DELETE` | `/contacts/:id` | Admin/Sales Manager; rejects deletion if a Lead references the Contact. |
| `GET` | `/leads` | Admin/Sales Manager/Sales Representative; Sales Representatives see assigned Leads. |
| `GET` | `/leads/:id` | Same roles, record-scoped. |
| `POST` | `/leads` | Admin/Sales Manager/Sales Representative; validates Company/Contact/Campaign/assignee references. |
| `PATCH` | `/leads/:id` | Admin/Sales Manager/authorized Sales Representative. |
| `GET` | `/activities?companyId=:id&limit=20` | Authenticated; recent Activity for an authorized Company. |
| `POST` | `/activities` | Authenticated; records an allow-listed event, applies server-side score, and handles duplicate `eventId` idempotently. |
| `GET` | `/campaigns` | Admin/Marketing Manager/Sales Manager; active campaign list and derived outcome metrics. |
| `GET` | `/campaigns/:id` | Same roles; Campaign details, target Companies, Lead-derived counts. |
| `POST` | `/campaigns` | Admin/Marketing Manager; create Campaign. |
| `PATCH` | `/campaigns/:id` | Admin/Marketing Manager; update Campaign. |
| `PATCH` | `/campaigns/:id/archive` | Admin/Marketing Manager; archive Campaign. |
| `POST` | `/campaigns/:id/companies` | Admin/Marketing Manager/Sales Manager; add an eligible Company target. |
| `DELETE` | `/campaigns/:id/companies/:companyId` | Same targeting roles; remove target relationship, not Campaign. |
| `GET` | `/analytics/dashboard` | All four authenticated roles; role-scoped MongoDB analytics. |
| `GET` | `/tasks` | Admin/Sales Manager/Sales Representative; search/filter/paginate; representatives see own assignments. |
| `POST` | `/tasks` | Same roles; create task. |
| `GET` | `/tasks/:taskId` | Same roles; authorized task detail. |
| `PATCH` | `/tasks/:taskId` | Same roles; update allowed task fields/status. |
| `GET` | `/notifications` | Authenticated; recipient-scoped notification list. |
| `GET` | `/notifications/unread-count` | Authenticated; unread count for caller. |
| `PATCH` | `/notifications/:notificationId/read` | Authenticated; mark caller’s notification read. |
| `PATCH` | `/notifications/read-all` | Authenticated; mark caller’s unread notifications read. |

There is no `/api/users` route, Lead deletion route, Task deletion route, permanent Campaign deletion route, or server-side logout route in the current implementation.

### Selected query/payload behavior

- List endpoints use bounded pagination and allow-listed filters. Task list treats missing/empty `search` and `status` as no filter; a non-empty unsupported status is a `400`.
- Company and Lead mutation payloads are validated on the backend; calculated intent/campaign outcome values are not client-controlled.
- Activity payload fields include `eventId`, `companyId` or `visitorId`, `sessionId`, `eventType`, and `visitedPage`; points, timestamp, and classification are server-owned.
- Task stored statuses are `Pending`, `In Progress`, `Completed`. `Overdue` can be derived/displayed and queried, but is not stored.

---

## 10. Technology Stack

| Layer | Technologies | Notes |
| :--- | :--- | :--- |
| Frontend | React, JavaScript, Vite, React Router | No TypeScript build is configured. |
| Styling | Tailwind CSS 4 and project CSS | Uses dark charcoal surfaces with cyan/blue accents and page-specific CSS. |
| HTTP | Axios | Shared base URL, Bearer token attachment, timeout, and auth-expired handling. |
| Charts/icons | Recharts, Lucide React | Used for data-driven charts and interface icons. |
| Backend | Node.js, Express.js | REST API and middleware. |
| Database | MongoDB, Mongoose | Nine collections; references, validation, indexes, and aggregations. |
| Authentication | `jsonwebtoken`, `bcryptjs` | HS256 JWT; bcrypt password hashing. |
| Supporting backend packages | `cors`, `dotenv`, `express-rate-limit` | CORS, environment loading, in-memory login limit. |
| Tests | Node.js built-in `node:test` | Backend tests and focused Analytics presentation-data tests; persistence is mocked. |

---

## 11. Installation, Environment, and Run Instructions

### Prerequisites

- Node.js `20.19+` or `22.12+` (the installed Vite engine range is `^20.19.0 || >=22.12.0`) and npm.
- A reachable MongoDB database (local MongoDB or MongoDB Atlas).
- A terminal and a browser.

The choice between local MongoDB and Atlas, production hosting, and deployment targets is still open. If using Atlas, allowlist the development machine’s network address and use a database user with only the required permissions.

### 1. Install dependencies

From the repository root, install each package separately:

```powershell
Set-Location .\backend
npm install

Set-Location ..\frontend
npm install
```

### 2. Configure environment files

From the repository root:

```powershell
Copy-Item .\backend\.env.example .\backend\.env
Copy-Item .\frontend\.env.example .\frontend\.env.local
```

Edit `backend/.env` locally:

| Variable | Required value / behavior |
| :--- | :--- |
| `PORT` | API port; default/example is `5000`. |
| `NODE_ENV` | Use `development` locally; production CORS does not automatically allow Vite origins. |
| `FRONTEND_ORIGIN` | Comma-separated exact browser origins. Local examples are `http://localhost:5173,http://127.0.0.1:5173`. Configure deployed origins explicitly in production. |
| `MONGODB_URI` | Reachable MongoDB connection URI. |
| `JWT_SECRET` | Unique secret of at least 32 bytes. Do not commit it. |
| `JWT_EXPIRES_IN` | Positive JWT duration; example/default is `1d`. |

Edit `frontend/.env.local` if the API is not at the local default:

```dotenv
VITE_API_BASE_URL=http://localhost:5000/api
```

This Vite variable is a public API URL, not a secret. The backend `.env` and actual credentials must remain private.

### 3. Provision the first Admin

The repository does not include default credentials or a public bootstrap route. With MongoDB configured, run this once from `backend/` in an interactive, trusted terminal:

```powershell
Set-Location .\backend
npm run provision:initial-admin
```

Enter the name, email, and password at the prompts. The password prompt is masked; do not pass credentials as command-line arguments. Passwords must be at least 8 characters and at most 72 UTF-8 bytes. The script refuses if an Admin already exists. Do not run multiple provisioning processes concurrently because the existence check and insert are not atomic.

### 4. Start the API and frontend

Run each command in its own terminal:

```powershell
Set-Location .\backend
npm run dev
```

```powershell
Set-Location .\frontend
npm run dev
```

Open the Vite URL printed in the frontend terminal (normally `http://localhost:5173`). The API default is `http://localhost:5000`; `GET /api/health` returns the health response. The backend validates JWT configuration and connects to MongoDB before it starts listening.

### Useful commands

```powershell
# backend
Set-Location .\backend
npm test
npm start
npm run provision:initial-admin

# frontend (use a separate terminal)
Set-Location .\frontend
node --test tests/analytics-page.test.js
npm run build
npm run lint
npm run preview
```

The frontend package does not define an `npm test` script; the focused presentation-data tests use Node’s built-in test runner directly.

---

## 12. Original Seven-Milestone Distribution and Current Status

This distribution preserves the original seven milestones while updating their status against the source currently in the repository. `Implemented` below means code exists; the test and live-verification columns state what evidence is actually available.

### Milestone 1 — Requirement Analysis, UI Planning, and Database Design

- **Original scope:** Resolve stack/scoring/schema/API decisions; document roles and end-to-end workflows; plan pages; define the nine-collection schema and ER relationships before backend implementation.
- **Implemented:** MERN architecture, role matrix, architecture and decision records, nine Mongoose models, validation, references, and indexes are present.
- **Automated-tested:** Model validation/index tests are part of the backend suite.
- **Pending / caveat:** The original acceptance criterion of closing every open decision before backend work was not met before implementation began. MongoDB hosting/deployment remain undecided; some additional profile/user/workflow and notification rules remain open. No schema sign-off is recorded.
- **Current status:** **Partially complete**; implementation proceeded with explicit unresolved decisions rather than treating them as resolved.

### Milestone 2 — Frontend Foundation, Layouts, and Company UI

- **Original scope:** React setup, API client, responsive navigation, reusable controls, dashboard shell, Company list/detail.
- **Implemented:** React/Vite shell, auth context, protected routes, API client, responsive navigation, Company workflows, and additional Contacts, Leads, Buying Intent, Campaign, Analytics, Task, and Notification pages.
- **Automated-tested:** Production build and Oxlint pass. The focused Analytics presentation-data test passes.
- **Manually verified:** The original milestone record documents a limited browser smoke check of the auth shell, validation, profile menu, placeholder route, and mobile navigation using a mocked `/api/auth/me` response. It is not a live-data end-to-end test of the current business workflows.
- **Pending / caveat:** Full browser acceptance of the current CRUD/workflow pages and role-specific frontend authorization is not established; frontend visibility is not the security boundary.
- **Current status:** **Core UI implemented; broader manual acceptance partial.**

### Milestone 3 — Backend Foundation, Schemas, and Initial CRUD

- **Original scope:** Express/Mongo connection, nine schemas, centralized errors, ObjectId validation, and Company CRUD/search/filter/sort/pagination.
- **Implemented:** `app.js`, MongoDB-gated `server.js`, health endpoint, CORS, centralized errors, all nine models, and authenticated Company API operations including archive/restore.
- **Automated-tested:** Included in the passing backend suite (**90 tests**), including model, API, validation, role, and error cases.
- **Live-database verified:** **No.** Business API tests mock persistence; live MongoDB startup, indexes, and CRUD persistence have not been independently verified.
- **Pending / caveat:** Postman verification and live database acceptance remain open.
- **Current status:** **Implemented and automated-tested; live persistence unverified.**

### Milestone 4 — Authentication and Role-Based Authorization

- **Original scope:** Password hashing, login/registration, JWT, middleware/RBAC, user management, profiles/password, and protected frontend routes.
- **Implemented:** Login, Admin-only registration endpoint, `GET /api/auth/me`, bcryptjs hashing, HS256 JWT validation, active-user checks, reusable role middleware, initial-Admin provisioning script, protected React routes, session restore, and client-side logout.
- **Automated-tested:** Backend auth/provisioning tests cover successful and failed login, invalid/expired tokens, roles, password handling, limiter, provisioning validation, and safe output; all are included in the passing backend suite.
- **Manually verified:** Project documentation records an owner-reported successful live Admin login and `/api/auth/me`; this was not independently repeated for this README update.
- **Pending / caveat:** No public registration, Admin user-management UI/list/edit/delete, profile editing, password change, or server-side logout/token revocation. Scripted initial Admin provisioning has not been performed as part of this work.
- **Current status:** **Core authentication/RBAC implemented and automated-tested; original account-management scope partial.**

### Milestone 5 — Contacts, Leads, Tracking, Intent Scoring, and Campaigns

- **Original scope:** Contact/Lead workflows, demo ERP website/activity tracking, exact server scoring and duplicate prevention, and campaign targeting/outcomes.
- **Implemented:** Authenticated Contacts and Leads CRUD/list/detail workflows; Company-scoped simulated ERP demo; allow-listed Activity ingestion; server-side scoring; campaign CRUD/archive/targeting; outcomes derived from Leads.
- **Automated-tested:** Focused backend tests cover Contact/Lead scope and relationships, Activity scoring/idempotency/repeat bonus, and Campaign targeting/outcomes; included in the passing backend suite.
- **Pending / caveat:** The demo is in-app and authenticated, does not identify real anonymous visitors, does not create a Contact or Lead from its enquiry form, and has no separate About page. “Repeated visit” is implemented as a distinct-session bonus, not a stored event type. Campaign targeted-contact totals and external email/ad delivery are not implemented; Lead hard deletion is absent.
- **Current status:** **Core workflows implemented and automated-tested; several original requirements remain partial/deferred.**

### Milestone 6 — Analytics, Tasks, and Notifications

- **Original scope:** Role-scoped MongoDB analytics and six specified chart families; task CRUD/status/filters; five notification triggers with persisted and Socket.IO delivery.
- **Implemented:** `GET /api/analytics/dashboard`, Dashboard, a distinct Analytics workspace, task list/detail/create/update with derived overdue state, persisted notification inbox, and Task/Lead notification triggers.
- **Automated-tested:** Analytics role scopes/response shape and Task/Notification rules are in the backend suite. Analytics page presentation mapping has a separate focused two-test suite.
- **Pending / caveat:** Required Company-by-industry, monthly Lead-generation, and sales-representative performance breakdowns are not returned by the current API. Historical KPI/intent snapshots and complete account segmentation are also unavailable. Only Task assignment, Lead assignment, and selected Lead-status changes trigger notifications; due-soon/high-intent/campaign-target triggers, scheduler, and Socket.IO are deferred. Tasks have no delete endpoint.
- **Current status:** **Analytics and task/persisted-notification core implemented and automated-tested; specification and real-time scope partial.**

### Milestone 7 — Testing, Documentation, Deliverables, and Deployment

- **Original scope:** Postman collection, full input/auth/role/error and end-to-end verification, documentation, environment hygiene, deployment, presentation, and demo video.
- **Implemented / verified:** Backend suite, focused Analytics presentation tests, frontend production build, frontend lint, `.env.example` files, ignored secret files, architecture/decision records, and this consolidated README.
- **Pending / caveat:** No Postman collection, full live-database end-to-end run, deployed URL, complete current browser walkthrough, project presentation, or demo video is verified. Screenshot deliverables are not present in the inspected repository.
- **Current status:** **Partially complete; automated checks pass, release/deployment acceptance remains open.**

---

## 13. Technical Decisions and Their Rationale

The following register summarizes implemented choices, why they were made, alternatives considered, and the important trade-offs. “Status” refers to the current repository, not merely the original proposal.

| Decision | Choice and rationale | Alternatives and trade-offs | Status |
| :--- | :--- | :--- | :--- |
| **MERN stack** | MongoDB, Express, React, Node, and Mongoose keep the application JavaScript-based, support JSON-shaped records, and satisfy the original stack requirement. | SQL with Django/Spring would offer stronger relational constraints; TypeScript/Next.js could improve compile-time checking. MERN makes references/indexes and validation an explicit responsibility and has no TypeScript compile-time safety here. | Implemented |
| **Layered backend** | Routes and middleware define access, controllers handle HTTP, services own business rules, models define persistence, and `app.js` is separate from startup. This keeps scoring/aggregation testable without running an HTTP server. | Putting logic in route handlers has fewer files but tangles transport and domain rules; a heavier framework would add structure/dependencies beyond this project’s needs. The layered design adds some small-module overhead. | Implemented |
| **JWT + bcrypt + backend RBAC** | HS256 JWTs with validated expiry, bcryptjs with 12 rounds, active-user reload, route/service authorization, login rate limit, and Admin-only registration protect APIs independently of the React UI. | Server sessions or a hosted identity provider could add revocation/session management; those require more infrastructure. Current stateless tokens are not revoked by a logout endpoint, and the in-memory limiter is per-process. | Implemented; automated-tested |
| **Frontend token storage** | Keep the access token in tab-scoped `sessionStorage` for this portfolio’s React/Axios flow. | HttpOnly cookies reduce JavaScript access but require a different CSRF/session design. `sessionStorage` remains readable to same-origin JavaScript and is not a production security recommendation. | Implemented; trade-off accepted |
| **MongoDB references plus selected denormalization** | Use ObjectId references for relationships; store Company intent score/classification for fast sorting/filtering. Use a unique Campaign–Company join index. | Embedding entire related documents duplicates mutable data; computing intent on every read is slower. References require careful validation and joins; the stored score can diverge if activity and score writes are interrupted. | Implemented; live DB unverified |
| **Server-side intent scoring** | Persist Activity events, apply exact points and classification in a service, cap at 100, deduplicate on unique event ID, and atomically claim a repeat bonus. | Browser-side or read-time scoring is easier to tamper with or slower for sorting. The server-side design is consistent, but Activity and Company changes are not transactional. | Implemented; automated-tested |
| **Simulated demo identity** | Let an authenticated user select a Company and use browser-generated visitor/session IDs for reproducible activity demonstrations. | IP enrichment/fingerprinting is commercially complex, intrusive, and explicitly unnecessary for the original demo. The selected identity is not evidence of real visitor identification. | Implemented; no public tracking |
| **MongoDB analytics pipelines** | Aggregate in MongoDB, `$match` role/Company visibility, and derive campaign outcomes from linked Leads. This avoids transferring entire collections and trusting browser-calculated totals. | Fetching documents and aggregating in React is simpler for tiny data, but weakens scale and authorization. Aggregation pipelines are more complex and current persistence tests mock them. | Implemented; automated-tested |
| **Campaign outcome source** | Count enquiries/conversions from Leads referencing a Campaign; exclude Leads connected to archived Companies. | Client-supplied counters or counting every Lead of a target Company for every Campaign can be stale or incorrectly attributed. Targeted-contact totals remain outside the current workflow. | Implemented |
| **Archive behavior** | Archive Companies and Campaigns; Company restore is Admin-only. | Hard deletion would simplify lists but can break references/history. Archival retains records and requires every relevant list/aggregation to filter archived records. | Implemented |
| **Persistent notifications over HTTP** | Persist notifications and expose recipient-scoped list/unread/read APIs for currently implemented Task/Lead events. | Socket.IO/SSE could deliver push updates but adds transport/runtime work. Persistence is available; real-time delivery and scheduled/threshold triggers are deferred. | Partially implemented |
| **Frontend libraries** | Vite, React Router, Tailwind CSS 4 plus project CSS, Axios, Recharts, and Lucide React provide a small, explainable UI stack. | Bootstrap, Fetch, Chart.js, or Create React App were considered by the original planning. The selected packages add dependencies and a browser bundle; the current frontend uses JavaScript rather than TypeScript. | Implemented; build/lint verified |
| **Automated tests** | Use Node’s built-in `node:test`; tests cover backend HTTP/business/model behavior with mocked model persistence and a focused frontend Analytics presentation-data module. | A separate test framework or end-to-end browser runner could provide more integration coverage, but would add tooling. Existing tests do not prove live MongoDB persistence or full browser behavior. | Implemented; scope limited |

### Important design consequences

- Role-scoped aggregation and record lookup logic must be tested alongside ordinary happy paths; filtering only the React view would expose data.
- Unique event IDs prevent a duplicate retry from adding score twice. The repeat bonus uses a distinct-session window, not a new persisted “repeat visit” event.
- Campaign metrics are trustworthy only to the extent that Lead campaign attribution is accurate.
- The analytics schema is a current snapshot plus a limited 30-day activity trend; it is not a time-series warehouse. The UI therefore avoids fabricated “growth” percentages.
- Database hosting and production deployment platform remain undecided. Current test execution uses `node:test`; there is no configured Postman/Newman collection or browser E2E suite.

---

## 14. Testing and Verification

### Current automated checks

Observed command results for the current code as of **2026-12-09**:

| Command | Result | What it establishes |
| :--- | :--- | :--- |
| `cd backend; npm test` | **90 tests passed, 0 failed; 12 suites** | Backend app, auth, role, model, scoring, Company/Contact/Lead/Campaign/Analytics/Task/Notification behavior. Persistence calls are mocked. |
| `cd frontend; node --test tests/analytics-page.test.js` | **2 tests passed, 0 failed** | Analytics presentation mapping preserves returned data and respects lead/campaign availability flags; confirms the current API does not provide historical series/full segmentation. |
| `cd frontend; npm run build` | **Passed** | Vite production bundle compiles. This is not a browser or API integration test. |
| `cd frontend; npm run lint` | **Passed** | Oxlint reports no errors for the current frontend source. |
| `git diff --check` | **Passed (exit code 0; no whitespace errors).** | Whitespace/error check only; it does not validate application behavior. |

The backend tests use `node:test` and mocks for Mongoose persistence. Some tests exercise Express routes over a local HTTP server while mocking database models; that is API behavior coverage, not live-database verification.

### Manual and live verification status

- **Owner-reported:** Project records report a successful live Admin login and `GET /api/auth/me`. This README update did not independently repeat those requests.
- **Previously documented browser smoke:** A limited auth-shell smoke check used a mocked `/api/auth/me`; it covered validation/profile/navigation at desktop and mobile sizes. It does not verify current live business workflows.
- **Live MongoDB business persistence:** Not verified.
- **Complete end-to-end workflow / Postman collection:** Not verified / not present in the inspected repository.
- **Production deployment:** Not configured or verified.

---

## 15. Known Limitations and Future Scope

### Incomplete or deferred implementation

- User-management list/edit/delete, profile editing, password change, public self-registration, server-side logout, and token revocation.
- Public external ERP website and real anonymous visitor identification. The in-app demo is authenticated and uses a selected Company.
- Demo enquiry does not create a Contact or Lead. The brochure is a generated text demonstration file.
- Lead deletion, Task deletion, permanent Campaign deletion, campaign email/ad delivery, and campaign targeted-contact totals.
- Analytics breakdowns not returned by the current API: Companies by industry/location/size, monthly Lead generation, sales-representative performance, historical KPI/intent-class series, and full company segmentation.
- Socket.IO push, due-soon scheduling, high-intent-company notifications, and campaign-target-reached notifications. Current persisted triggers cover task assignment, lead assignment, and selected Lead status changes.
- Optional AI capabilities are not implemented.
- No production hosting target, deployed application URL, Postman collection, demo video, presentation, or complete live-data browser acceptance is recorded.

### Open decisions

- Local MongoDB vs. MongoDB Atlas for the chosen shared development/demo environment.
- Frontend/backend production hosting and deployment process.
- Exact remaining user/profile/schema/workflow rules noted in the engineering decision record.
- Whether/when to expand notification triggers and add historical analytics data/aggregations.
- Whether optional AI work is worthwhile after mandatory core scope, security, and live persistence are signed off.

---

## 16. Local Demo Guide

This is a recommended local demonstration sequence based on existing workflows; it is not a claim that the full sequence has been manually verified against live MongoDB.

1. Follow [Section 11](#11-installation-environment-and-run-instructions), make sure MongoDB is reachable, and start the backend and frontend.
2. If the database has no Admin, run the interactive provisioning script once. Sign in with the credentials created by that operator; the repository contains no default account.
3. Create an active Company through the Companies page. Use Admin or Sales Manager for Company creation.
4. Open **Tracking demo**, select that Company, visit Product and Pricing, download the demonstration brochure, and submit the demo contact form. The demo displays the backend score response. It records an Activity only; the enquiry does not create a Contact or Lead.
5. Open **Buying Intent** or Company details to inspect the current Company score/classification and recent activity.
6. Create a Contact and Lead, assign the Lead where allowed, and exercise a status change. The Sales workflow is backed by the existing Contact/Lead APIs.
7. Create a Campaign (Admin/Marketing Manager), set audience criteria, and add an eligible Company target. Campaign enquiry/conversion figures are derived from Leads linked to that Campaign.
8. Create a Task and assign it to an eligible user; inspect the task list and persisted notification inbox. There is no live Socket.IO alert.
9. View **Dashboard** and **Analytics**. Analytics displays returned current/role-scoped data and explicitly marks historical or segment data that the API does not return.

No example credentials should be published. If creating additional demonstration users, use the protected Admin-only registration endpoint and non-production credentials.

---

## 17. Supporting Engineering Records

This README is the self-contained overview, setup guide, milestone report, and technical decision summary. Supporting records remain available for deeper implementation detail:

- [System architecture](./docs/architecture.md)
- [Engineering decision records](./docs/decisions.md)
- [Original project specification](./docs/reference/PROJECT%20DOCUMENTATION.pdf)

---
