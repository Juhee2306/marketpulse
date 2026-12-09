# MarketPulse — System Architecture

> **Status:** Mixed. The Express foundation, nine Mongoose models, authentication/RBAC, Company, Contact, Lead, Activity, intent-scoring, Campaign, Analytics, Task, and persistent Notification APIs are implemented. Socket.IO and scheduled notification triggers remain deferred. Business persistence tests use mocks. Live MongoDB persistence, initial Admin provisioning, and public/external visitor tracking have not been verified.

---

## 1. Architecture Overview (`Proposed`)

MarketPulse follows a **three-tier MERN client-server architecture** with an authenticated in-app ERP tracker that simulates visitor activity. Socket.IO real-time notifications remain proposed:

```mermaid
flowchart LR
    User["Internal Users (Admin, Sales Mgr, Sales Rep, Marketing Mgr)"]
    Visitor["External Prospect Visitor (Simulated Company Identity)"]

    subgraph Frontend["Implemented Frontend Foundation (React + Vite)"]
        MainApp["MarketPulse Web App (Login, CRM, Buying Intent, Campaigns, Demo Dashboard)"]
        DemoSite["Authenticated in-app ERP tracking demo (Home, Product, Pricing, Contact, Brochure)"]
    end

    subgraph Backend["Proposed Backend Layer (Node.js + Express.js)"]
        API["REST API Routes + Auth/RBAC Middleware"]
        Services["Implemented: Activity scoring, campaign targeting/metrics, dashboard analytics"]
        SocketServer["Socket.IO Server (Real-Time Notifications)"]
    end

    subgraph Data["Proposed Data Layer"]
        Mongo["MongoDB + Mongoose (9 Core Collections)"]
    end

    OptionalAI["Optional Future Extension: LLM Services (Not Mandatory)"]

    User --> MainApp
    Visitor -->|"Simulated identity"| DemoSite
    MainApp -->|"REST over HTTP (JSON + JWT)"| API
    MainApp -.->|"Socket.IO (proposed)"| SocketServer
    DemoSite -->|"POST /api/activities"| API
    API --> Services
    Services --> Mongo
    Services -.->|"Optional Phase (Section 12)"| OptionalAI
```

### Key Architectural Principles
1. **Backend as Source of Truth:** Authentication, Role-Based Access Control (RBAC), buying intent calculation, duplicate event prevention, and analytics aggregations execute on the Express/Node backend—never exclusively in React.
2. **Modular Separation of Concerns:** Route definitions stay thin; controllers coordinate HTTP I/O; services encapsulate business logic; Mongoose models encapsulate schemas and indexes.
3. **Durable Alerts:** Task and Lead events persist in MongoDB (`Notifications`) and are available through an authenticated recipient-scoped API. Socket.IO delivery remains deferred.
4. **Educational Scope Boundaries:** Commercial anonymous IP enrichment, real email/ad-network delivery, and LLM integrations are out of mandatory core scope.

### Current Backend Foundation

`backend/app.js` configures JSON and URL-encoded request parsing, CORS from an exact `FRONTEND_ORIGIN` allowlist, `GET /api/health`, and centralized 404/error responses. Outside production, the two explicit Vite loopback origins are allowed by default; production requires configured origins. `backend/server.js` uses the existing `config/db.js` connection functions, listens only after connecting, and closes the HTTP and MongoDB connections during shutdown. App behavior is covered by tests. The project owner reports that live Admin login and `GET /api/auth/me` succeeded against the running backend; this task did not repeat authentication against MongoDB.

The nine existing Mongoose models are retained; the Company schema now stores a hidden repeat-bonus timestamp and the Activity schema has a company/session/time index. Auth routes support Admin-only registration, password login, and an authenticated profile endpoint. Authentication middleware reloads the user on each request so inactive users and changed roles take effect immediately. Login is limited to 10 attempts per client IP per 15 minutes by an in-memory limiter scoped to `POST /api/auth/login`. Login uses a fixed dummy bcrypt hash for nonexistent or inactive accounts; issued and accepted JWTs use HS256, and JWT expiry configuration is validated before database startup. The initial Admin is provisioned by the standalone interactive `backend/scripts/provisionInitialAdmin.js` script; there is no public bootstrap endpoint. Auth and provisioning tests use mocked persistence. The Companies API is implemented. Authenticated Contacts and Leads APIs enforce role access, validate company/contact/representative references, paginate/search/filter, and follow the existing schemas. Contacts referenced by Leads cannot be deleted. Sales Representatives are scoped to assigned companies and leads; their lead assignments are forced to their own user. The authenticated Activity API validates allow-listed fields and event types, rejects clients' attempts to set scoring data, handles duplicate event IDs idempotently, applies server-side points and classifications, caps scores at 100, and awards the repeat bonus only once in the 30-day window after two distinct sessions. Company-scoped recent activity is available to authorized users. Campaign endpoints enforce Admin/Marketing Manager create-edit-archive permissions, allow Sales Managers to view and manage targeting, exclude archived campaigns from normal lists, validate audience eligibility, and protect unique campaign-company associations. Enquiry and conversion metrics are aggregated from Leads linked through the existing campaign reference; Admins and Sales Managers can set lead campaign attribution. `GET /api/analytics/dashboard` uses MongoDB pipelines for visible active companies, contacts, leads, open pipeline value, intent classes, recent activity, 30-day event trends, and campaign-linked lead performance. Archived companies and campaigns are excluded. Sales Representatives are scoped to assigned companies and leads and do not receive campaign metrics; Marketing Managers can see campaign performance but not general Lead or pipeline analytics. Task routes support authenticated list/detail/create/update, role-based assignment, Sales Representative ownership scoping, Company/Lead relationship validation, strict date-only due dates, and server-derived overdue state. Notification APIs persist records, limit reads and updates to the authenticated recipient, and support unread count, read-one, and read-all. Task assignment and Lead assignment/status changes create persisted notifications. Socket.IO, due-soon scheduling, high-intent notifications, and campaign-target notifications are not implemented. Persistence tests use mocked models. Live MongoDB API behavior was not verified; initial Admin provisioning has not been performed.

The frontend foundation lives under `frontend/`: Vite serves a React application using React Router, Tailwind CSS, Axios, Recharts, and Lucide React. An auth provider calls the existing `POST /api/auth/login` and `GET /api/auth/me` contract, protects the application shell, and keeps the JWT in `sessionStorage` through a centralized Axios client. Companies, Contacts, Leads, Buying Intent, and Campaigns have API-connected lists, search/filters, create/edit forms, and details. Leads can be attributed to an active campaign by Admins and Sales Managers. Campaigns includes targeting rules, conversion progress, lead-derived enquiries/conversions, and target-company management. Tasks use API-backed list/search/status filters, create/edit forms, assignment, Company/Lead links, due-date/overdue display, and status updates. Notifications use a recipient-specific inbox, unread count, mark-read/all-read controls, and a topbar unread badge. The Dashboard calls the authenticated Analytics API for live KPIs and existing dashboard charts. A distinct Revenue Intelligence & Performance page consumes the same response and presents intent mix, 30-day activity, lead stages, campaign outcomes, and high-intent accounts; historical KPI/intent snapshots and full company segment distributions are explicitly unavailable. Loading, empty, API error, and role-based unavailable states are explicit. Company Details includes recent activity; the Buying Intent page links to companies. The authenticated in-app ERP demo sends Home, Product, Pricing, Brochure, and Contact form events using simulated company, visitor, and session identifiers. It does not create Contacts/Leads, provide public anonymous tracking, or identify real visitors. Role-aware controls improve usability, while backend middleware remains the authorization boundary. Socket.IO, due-soon scheduling, high-intent/campaign-target notifications, and full historical analytics remain unimplemented. Live database integration has not been verified.

---

## 2. Proposed Repository Layout (`Proposed`)

Per Section 9 of the specification, the backend follows the structured folder layout below. The app, server, auth/Company/Contact/Lead controllers and routes, middleware, configuration, and models currently exist. The frontend contains implemented Companies, Contacts, and Leads workflows; other business workflows remain planned.

```text
AI-final/
├── README.md                  # Engineering knowledge base (Exists)
├── AGENTS.md                  # AI & development workflow rules (Exists)
├── docs/
│   ├── architecture.md        # This proposed architecture document (Exists)
│   └── decisions.md           # Engineering Decision Records (Exists)
├── backend/                   # Foundation, CRM, scoring, campaigns, analytics, tasks, notifications
│   ├── config/                # Existing MongoDB connection functions
│   ├── models/                # Existing Mongoose models (9 collections)
│   ├── controllers/           # Auth and business API handlers
│   ├── routes/                # Auth and business API routes
│   ├── middleware/            # Auth/RBAC and centralized 404/error handling
│   ├── services/              # Business operations, validation, and notification triggers
│   ├── utils/                 # Shared helpers, constants, validation helpers
│   ├── app.js                 # Express setup, health, auth, and business API routes
│   └── server.js              # MongoDB-gated HTTP server startup and shutdown
└── frontend/                  # React/Vite foundation implemented
    ├── .env.example           # Public API base URL placeholder
    └── src/                   # api/, auth/, components/, data/, layouts/, pages/
```

---

## 3. Proposed Data Architecture (`Proposed`)

Per Section 8, MongoDB + Mongoose manage **9 core collections** in the existing model files. Task and Notification fields follow their existing Mongoose schemas; some user-profile details and unimplemented workflow fields remain unresolved. See [ADR-011](./decisions.md#adr-011-specification-ambiguities-requiring-resolution-before-backend-coding).

```mermaid
erDiagram
    Users ||--o{ Leads : "assigned_to (proposed)"
    Users ||--o{ Tasks : "assigned_to"
    Users ||--o{ Campaigns : "created_by"
    Users ||--o{ Notifications : "recipient"

    Companies ||--o{ Contacts : "employs"
    Companies ||--o{ Leads : "generates"
    Companies ||--o{ Activities : "performs"
    Companies ||--o{ Tasks : "related_to"
    Companies ||--o{ CampaignAccounts : "targeted_in"

    Contacts ||--o{ Leads : "primary_contact"
    Leads ||--o{ Tasks : "follow_up_for"
    Campaigns ||--o{ CampaignAccounts : "includes"
```

### Collection Inventory & Known Fields (From Specification)

| Collection | Responsibility | Documented Fields / Enums |
| :--- | :--- | :--- |
| `Users` | Application users & roles | Roles: `Admin`, `Sales Manager`, `Sales Representative`, `Marketing Manager` (exact fields unresolved; see [ADR-011](./decisions.md#adr-011-specification-ambiguities-requiring-resolution-before-backend-coding)) |
| `Companies` | Target business accounts | `Company Name`, `Website`, `Industry`, `Location`, `Employee Count`, `Annual Revenue`, `Company Size` (`Small`, `Medium`, `Large`), `Status` (`Prospect`, `Customer`, `Inactive`), `Intent Score`, `Created At` |
| `Contacts` | People at companies | `First Name`, `Last Name`, `Email`, `Phone`, `Designation`, `Company ID`, `Created At` |
| `Leads` | Sales opportunities | Company, optional same-company Contact and Campaign, assigned representative, seven-stage status, non-negative INR estimated value, notes, and follow-up date |
| `Activities` | Website visitor events | Unique `eventId`, Company or `visitorId`, one of five allowed event types, page, server timestamp, session ID, server-calculated points |
| `Campaigns` | Marketing campaigns | Name, description, industry/location/size criteria, minimum intent score, conversion target, dates, status, creator, archive state |
| `CampaignAccounts` | Campaign–company links | Campaign, Company, targeted contacts, adding user, targeting status; campaign-company pair has a unique compound index |
| `Tasks` | Follow-up tasks | Assignee, creator, optional Company/Lead, due date, stored statuses `Pending`, `In Progress`, `Completed`; overdue is derived |
| `Notifications` | User notification history | Recipient, trigger type, title/message, optional related records, read state/timestamp; persisted, Socket.IO deferred |

---

## 4. Proposed Backend Flows (`Proposed`)

### 4.1 Request Pipeline & Security Middleware
1. **Input & Param Validation:** Validate request payloads and MongoDB `ObjectId` route parameters (`400 Bad Request` on invalid IDs).
2. **Authentication Middleware:** Verify Bearer JWT on all private endpoints (`401 Unauthorized` if missing/invalid).
3. **RBAC Authorization Middleware:** Enforce role permissions and record ownership (e.g., Sales Representatives restricted to assigned companies/leads; `403 Forbidden` otherwise).
4. **Controller → Service → Model:** Controllers delegate domain rules to `services/`.
5. **Centralized Error Middleware:** Normalizes Mongoose validation errors, duplicate key errors, auth errors, and `404` missing records into safe JSON responses without leaking stack traces or secrets.

### 4.4 Implemented Company API
- All `/api/companies` routes require JWT authentication. Admin, Sales Manager, and Marketing Manager can read active company records; Sales Representatives can read only records assigned to their own user ID, including on direct-ID requests.
- Admin and Sales Manager can create and edit companies, assign only active Sales Representatives, and archive records. Only Admin can request archived records and restore them.
- Create/update payloads are allow-listed. `intentScore` and `intentClassification` remain server-controlled; archive state changes use dedicated actions. Company lists exclude archived records by default and use server-side pagination, search, filters, and sorting.
- `GET /api/companies/representatives` returns only active Sales Representatives and is restricted to Admin and Sales Manager for assignment forms.

### 4.5 Implemented Contacts and Leads APIs
- All Contact and Lead routes require JWT authentication. Admins and Sales Managers can manage both modules. Sales Representatives can create/update contacts only for assigned, active companies and can manage only their own leads; lead assignments are forced to the authenticated representative. Marketing Managers can read contacts but cannot access Leads.
- Contact and Lead payloads and list query parameters are allow-listed and validated server-side. Company references must identify active companies. An optional Lead contact must belong to the same company. Lead assignments must reference active Sales Representatives.
- Both list APIs provide bounded server-side pagination, escaped search, and company filters; Leads also filter by status and representative. Lead status uses the seven existing model stages, estimated value is a non-negative INR amount, and notes append to the existing note-history array.
- A Contact cannot be deleted while any Lead references it (`409 Conflict`). Contact and Lead persistence has been tested with mocked models; live MongoDB integration remains unverified.

### 4.6 Implemented Campaign APIs
- All `/api/campaigns` routes require JWT authentication. Admins and Marketing Managers can create, edit, and archive campaigns. Admins, Marketing Managers, and Sales Managers can view active campaigns; Sales Managers can manage campaign-company targeting but cannot edit campaign definitions.
- The campaign directory supports bounded pagination, escaped search, and status filtering; archived campaigns are excluded. Create/update payloads are allow-listed and validate dates, status, target sizes, intent score, and conversion target. Server-owned creator, archive state, and outcome metrics cannot be submitted by clients.
- Target additions require an active company matching the campaign's industry, location, company-size, and minimum-intent criteria. The existing unique `CampaignAccount` compound index prevents duplicate pairs; duplicate conflicts return `409`. Targeting criteria updates are rejected if they would make existing targets ineligible.
- Enquiry count is the number of Leads whose `campaign` references the campaign; conversion count includes those with `Converted` status. Counts and conversion rate are aggregated server-side. Lead create/edit supports optional campaign attribution for Admins and Sales Managers.
- Campaign CRUD and targeting tests use mocked models. Live MongoDB/index behavior has not been verified.

### 4.7 Implemented Tasks and Notifications APIs
- All `/api/tasks` and `/api/notifications` routes require JWT authentication. Admins and Sales Managers can manage tasks and assign them to active internal sales users. Sales Representatives can only access and self-assign their own tasks. Marketing Managers cannot access task routes.
- Task payloads are allow-listed and validate required title, assignee, strict `YYYY-MM-DD` due date, stored status, and active/visible Company and Lead relationships. A linked Lead must belong to the selected Company. `Overdue` is derived for incomplete tasks after the due date and is never stored or accepted as a status.
- Task list requests treat missing or empty `search` and `status` query parameters as no filter; non-empty invalid statuses return `400`.
- Notification listing, unread count, mark-one-read, and mark-all-read operations always filter by the authenticated recipient. Notifications are persisted in the existing model.
- Task assignments to another user create `TASK_ASSIGNED` notifications. Lead assignment and lead-status changes notify the assigned representative when the actor is a different user. Due-soon scheduling, high-intent and campaign-target triggers, and Socket.IO delivery are deferred.
- Focused tests cover authentication/role access, representative task scoping, date/status validation, empty task-list filters, Company/Lead consistency, task and lead notification triggers, and notification recipient isolation. Tests use mocked persistence; live MongoDB behavior is unverified.

### 4.2 Implemented Activity Ingestion and Intent Scoring
```mermaid
sequenceDiagram
    participant Demo as "Authenticated ERP Tracking Demo"
    participant API as "Express Controller"
    participant Scoring as "Intent Scoring Service"
    participant DB as "MongoDB"

    Demo->>API: POST /api/activities (companyId, visitorId, eventId, eventType, page, sessionId)
    API->>Scoring: Validate allow-listed payload & process event
    Scoring->>DB: Create Activity using unique eventId
    alt Duplicate event detected
        DB-->>Scoring: Duplicate key
        Scoring-->>API: Return idempotently; do not score again
    else New valid activity
        Scoring->>DB: Update Company score (capped 100) & classification
        Scoring->>DB: Check distinct sessions in trailing 30 days
        Scoring->>DB: Atomically claim once-per-window repeat bonus if eligible
        Scoring-->>API: Return activity + updated score
    end
```

The repeat bonus is `+10` after at least two distinct sessions for a company within 30 days, awarded at most once in that period. Notifications are not emitted by this flow.

### 4.3 Implemented Dashboard Analytics API
- `GET /api/analytics/dashboard` requires authentication and aggregates active companies, intent classes, contacts, visible leads, open INR pipeline, lead stages, 30-day company activity, recent activity, and non-archived campaign outcomes.
- Aggregation runs in MongoDB using `$match`, `$facet`, `$group`, `$count`, `$sort`, `$lookup`, and `$project`; the application does not load complete collections into memory.
- Archived companies are excluded from company-linked analytics; the active-company KPI counts non-archived records with `Prospect` or `Customer` status. Campaign metrics are derived only from linked Leads and exclude Leads attached to archived companies.
- Sales Representatives receive company-scoped company/contact/activity analytics and their assigned lead analytics; they do not receive campaign metrics. Marketing Managers can view company, contact, and campaign aggregates, while general lead and pipeline analytics are unavailable to them because the Leads API is not granted to that role.
- Persistence is covered with mocked-model tests. Aggregation behavior against a live MongoDB instance remains unverified.

---

## 5. Frontend Architecture (Selected Workflows Implemented; Remaining Workflows Proposed)

- **Stack:** React with JavaScript and Vite; Tailwind CSS 4 plus project CSS tokens; React Router; Axios; Recharts; Lucide React.
- **Authentication:** The login form follows the existing backend contract. The auth context restores the user through `GET /api/auth/me`; a protected route requires an authenticated user. The token is held in tab-scoped `sessionStorage` and attached by the shared Axios client. This frontend guard is not a substitute for backend RBAC.
- **Application Shell:** Responsive sidebar/topbar, profile menu, logout, and a read-only profile view. Companies has a live directory, filters, pagination, create/edit forms, details, intent display, assignment, archive/restore controls, and recent activity. Contacts and Leads have API-connected directories, search/basic filters, paginated lists, details, and create/edit forms; Lead forms cover stage, representative, INR value, notes, company/contact relationship, and next follow-up. Buying Intent has score/classification filters and company links. The authenticated ERP demo records simulated home, product, pricing, brochure, and contact events.
- **Dashboard:** Recharts visuals and KPI cards use `GET /api/analytics/dashboard`. Loading, empty, error/retry, and role-based unavailable states are shown; no sample metric arrays remain.
- **Implemented:** Tasks have API-backed list, search/status filters, create/edit, assignment, Company/Lead links, due dates, overdue display, and status updates. Notifications have a recipient-specific API-backed inbox, unread count, mark-read/all-read, and a topbar badge.
- **Analytics:** The separate Revenue Intelligence & Performance page reuses `GET /api/analytics/dashboard`; it labels missing KPI history and complete company segmentation as unavailable rather than generating synthetic trends or aggregates.
- **Deferred:** Socket.IO delivery, due-soon scheduling, high-intent and campaign-target notification triggers, role-specific frontend authorization beyond role-aware controls, score breakdowns, and a public/external ERP tracking site. The in-app demo simulates company identity and does not perform real visitor identification. Backend RBAC is authoritative; frontend controls are usability measures only.

---

## 6. Proposed Non-Functional Architecture (`Proposed`)

| Category | Planned Controls |
| :--- | :--- |
| **Security** | `bcrypt` password hashing, JWT verification, RBAC middleware, backend input validation, exclusion of sensitive fields in responses, `.env` secrets management |
| **Reliability** | Centralized error handler, `ObjectId` validation, explicit missing-record (`404`) handling, duplicate activity prevention |
| **Performance** | Server-side pagination, MongoDB indexes on queried fields, MongoDB aggregation pipelines, debounced frontend search, avoiding redundant API calls/re-renders |
| **Usability** | Responsive layout, consistent UI, loading indicators, meaningful validation and API failure messages |

---

## 7. Open Architectural Decisions

The following choices are intentionally **not finalized** here because the project specification leaves them open or incomplete. See [docs/decisions.md](./docs/decisions.md) for trade-off analysis:
- **ADR-010:** MongoDB Atlas vs. local MongoDB; automated test framework; deployment targets.
- **ADR-011:** Remaining missing schema/endpoint details and the campaign-target notification trigger.
