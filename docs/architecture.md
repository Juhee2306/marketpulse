# MarketPulse — Proposed System Architecture

> **Status:** Mixed. The Express foundation, nine Mongoose models, and initial authentication/RBAC endpoints are implemented. Backend tests pass and mock persistence. The project owner reports successful live Admin login and `GET /api/auth/me` against the running backend; this review did not independently repeat that check. Initial Admin provisioning has not been executed. Business APIs and frontend remain proposed.

---

## 1. Architecture Overview (`Proposed`)

MarketPulse follows a **three-tier MERN client-server architecture** augmented by a **Socket.IO real-time notification channel** and a **demonstration ERP website** that simulates external B2B buyer activity:

```mermaid
flowchart LR
    User["Internal Users (Admin, Sales Mgr, Sales Rep, Marketing Mgr)"]
    Visitor["External Prospect Visitor (Simulated Company Identity)"]

    subgraph Frontend["Proposed Frontend Layer (React.js)"]
        MainApp["MarketPulse Web App (React Router, Protected Views, Charts)"]
        DemoSite["Demonstration ERP Website (Home, Product, Pricing, About, Contact, Brochure)"]
    end

    subgraph Backend["Proposed Backend Layer (Node.js + Express.js)"]
        API["REST API Routes + Auth/RBAC Middleware"]
        Services["Business Services (Intent Scoring, Deduplication, Campaign Match, Analytics)"]
        SocketServer["Socket.IO Server (Real-Time Notifications)"]
    end

    subgraph Data["Proposed Data Layer"]
        Mongo["MongoDB + Mongoose (9 Core Collections)"]
    end

    OptionalAI["Optional Future Extension: LLM Services (Not Mandatory)"]

    User --> MainApp
    Visitor --> DemoSite
    MainApp -->|"REST over HTTP (JSON + JWT)"| API
    MainApp <-->|"WebSocket / Socket.IO"| SocketServer
    DemoSite -->|"POST /api/activities + Enquiry Events"| API
    API --> Services
    Services --> SocketServer
    Services --> Mongo
    Services -.->|"Optional Phase (Section 12)"| OptionalAI
```

### Key Architectural Principles
1. **Backend as Source of Truth:** Authentication, Role-Based Access Control (RBAC), buying intent calculation, duplicate event prevention, and analytics aggregations execute on the Express/Node backend—never exclusively in React.
2. **Modular Separation of Concerns:** Route definitions stay thin; controllers coordinate HTTP I/O; services encapsulate business logic; Mongoose models encapsulate schemas and indexes.
3. **Real-Time + Durable Alerts:** Important events push immediately via `Socket.IO` and persist in MongoDB (`Notifications`) so users never miss alerts when offline.
4. **Educational Scope Boundaries:** Commercial anonymous IP enrichment, real email/ad-network delivery, and LLM integrations are out of mandatory core scope.

### Current Backend Foundation

`backend/app.js` configures JSON and URL-encoded request parsing, CORS from `FRONTEND_ORIGIN`, `GET /api/health`, and centralized 404/error responses. `backend/server.js` uses the existing `config/db.js` connection functions, listens only after connecting, and closes the HTTP and MongoDB connections during shutdown. App behavior is covered by tests. The project owner reports that live Admin login and `GET /api/auth/me` succeeded against the running backend; this review did not independently repeat the live check.

The existing nine Mongoose models remain unchanged. Auth routes support Admin-only registration, password login, and an authenticated profile endpoint. Authentication middleware reloads the user on each request so inactive users and changed roles take effect immediately. Login is limited to 10 attempts per client IP per 15 minutes by an in-memory limiter scoped to `POST /api/auth/login`. Login uses a fixed dummy bcrypt hash for nonexistent or inactive accounts; issued and accepted JWTs use HS256, and JWT expiry configuration is validated before database startup. The initial Admin is provisioned by the standalone interactive `backend/scripts/provisionInitialAdmin.js` script; there is no public bootstrap endpoint. Backend tests cover auth and provisioning with mocked persistence. The project owner reports successful live Admin login and profile retrieval; initial Admin provisioning has not been performed, and this review did not independently repeat the live check. Business CRUD routes and frontend auth are not implemented.

---

## 2. Proposed Repository Layout (`Proposed`)

Per Section 9 of the specification, the backend follows the structured folder layout below. The app, server, auth controller/routes, middleware, configuration, and models currently exist; business routes, services, and utilities remain planned. The frontend layout is still proposed.

```text
AI-final/
├── README.md                  # Engineering knowledge base (Exists)
├── AGENTS.md                  # AI & development workflow rules (Exists)
├── docs/
│   ├── architecture.md        # This proposed architecture document (Exists)
│   ├── decisions.md           # Engineering Decision Records (Exists)
│   └── tasks/                 # Milestone task specifications (Exists)
├── backend/                   # Foundation implemented
│   ├── config/                # Existing MongoDB connection functions
│   ├── models/                # Existing Mongoose models (9 collections)
│   ├── controllers/           # Auth request/response handlers implemented
│   ├── routes/                # Auth routes implemented; business routes proposed
│   ├── middleware/            # Auth/RBAC and centralized 404/error handling
│   ├── services/              # Intent scoring, deduplication, notifications, analytics
│   ├── utils/                 # Shared helpers, constants, validation helpers
│   ├── app.js                 # Express setup, health route, and auth routes
│   └── server.js              # MongoDB-gated HTTP server startup and shutdown
└── frontend/                  # Proposed (Not yet created)
    └── src/                   # React pages, reusable components, router, API client, socket client
```

---

## 3. Proposed Data Architecture (`Proposed`)

Per Section 8, MongoDB + Mongoose manage **9 core collections** in the existing model files. Exact schema fields for collections without field tables in the specification (`Users`, `Leads`, `CampaignAccounts`, `Tasks`, `Notifications`) remain **TBD in Milestone 1**.

```mermaid
erDiagram
    Users ||--o{ Leads : "assigned_to (proposed)"
    Users ||--o{ Tasks : "assigned_to (proposed)"
    Users ||--o{ Campaigns : "created_by"
    Users ||--o{ Notifications : "recipient (proposed)"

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
| `Users` | Application users & roles | Roles: `Admin`, `Sales Manager`, `Sales Representative`, `Marketing Manager` (exact fields TBD in Milestone 1) |
| `Companies` | Target business accounts | `Company Name`, `Website`, `Industry`, `Location`, `Employee Count`, `Annual Revenue`, `Company Size` (`Small`, `Medium`, `Large`), `Status` (`Prospect`, `Customer`, `Inactive`), `Intent Score`, `Created At` |
| `Contacts` | People at companies | `First Name`, `Last Name`, `Email`, `Phone`, `Designation`, `Company ID`, `Created At` |
| `Leads` | Sales opportunities | Associated `Company ID`, `Contact ID`, assigned Sales Rep; Statuses: `New`, `Contacted`, `Qualified`, `Proposal`, `Negotiation`, `Converted`, `Lost` (additional fields TBD in Milestone 1) |
| `Activities` | Website visitor events | `Company ID` or `Visitor ID`, `Event Type`, `Visited Page`, `Timestamp`, `Session Identifier`, metadata |
| `Campaigns` | Marketing campaigns | `Campaign Name`, `Description`, `Target Industry`, `Target Location`, `Minimum Intent Score`, `Start Date`, `End Date`, `Status` (`Draft`, `Active`, `Completed`), `Created By` |
| `CampaignAccounts` | Campaign–company links | Links `Campaign` and `Company` records (exact tracking fields TBD in Milestone 1) |
| `Tasks` | Follow-up tasks | Associated user, company/lead, due date; Statuses: `Pending`, `In Progress`, `Completed`, `Overdue` |
| `Notifications` | User notification history | Persistent records supporting real-time Socket.IO alerts (exact fields TBD in Milestone 1) |

---

## 4. Proposed Backend Flows (`Proposed`)

### 4.1 Request Pipeline & Security Middleware
1. **Input & Param Validation:** Validate request payloads and MongoDB `ObjectId` route parameters (`400 Bad Request` on invalid IDs).
2. **Authentication Middleware:** Verify Bearer JWT on all private endpoints (`401 Unauthorized` if missing/invalid).
3. **RBAC Authorization Middleware:** Enforce role permissions and record ownership (e.g., Sales Representatives restricted to assigned companies/leads; `403 Forbidden` otherwise).
4. **Controller → Service → Model:** Controllers delegate domain rules to `services/`.
5. **Centralized Error Middleware:** Normalizes Mongoose validation errors, duplicate key errors, auth errors, and `404` missing records into safe JSON responses without leaking stack traces or secrets.

### 4.2 Activity Ingestion, Intent Scoring & Notification Pipeline
```mermaid
sequenceDiagram
    participant Demo as "Demo ERP Website"
    participant API as "Express Controller"
    participant Scoring as "Intent Scoring Service"
    participant DB as "MongoDB"
    participant Notify as "Notification Service + Socket.IO"

    Demo->>API: POST /api/activities (companyId/visitorId, eventType, page, sessionId)
    API->>Scoring: Validate & process activity
    Scoring->>DB: Check for duplicate event
    alt Duplicate event detected
        Scoring-->>API: Skip duplicate score increment
    else New valid activity
        Scoring->>DB: Save Activity record
        Scoring->>DB: Recompute normalized Intent Score (0-100) & classify
        Scoring->>DB: Update Company Intent Score
        alt High Intent threshold reached (70-100)
            Scoring->>Notify: Trigger high-intent notification
            Notify->>DB: Persist Notification record
            Notify-->>Demo: (Real-time Socket.IO emit to internal users)
        end
        Scoring-->>API: Return activity + updated score
    end
```

### 4.3 Analytics Aggregation Pipeline
- `GET /api/analytics/dashboard` (and campaign analytics) will execute **MongoDB aggregation pipelines** (`$match`, `$group`, `$count`, `$sort`, `$lookup` where needed) scoped by the authenticated user's role permissions.
- List endpoints (e.g. `GET /api/companies`) will support **server-side pagination**, search, filtering, and sorting.

---

## 5. Proposed Frontend Architecture (`Proposed`)

- **Routing & Guards:** React Router with public routes (`Login`, `Register`, Demo ERP Website) and role-protected routes (`Dashboard`, `Companies`, `Company Details`, `Contacts`, `Leads`, `Campaigns`, `Campaign Details`, `Tasks`, `Notifications`, `User Management`, `Profile`).
- **Reusable UI Components:** Shared data tables (with server-side pagination controls), debounced search inputs, validated forms with field-level errors, loading spinners/skeletons, toast/banner feedback, and chart wrappers.
- **State & Real-Time Updates:** Auth context/state for logged-in user + role; Socket.IO client subscription for live notification badges and alerts.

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
- **ADR-009:** Tailwind CSS vs. Bootstrap; Axios vs. Fetch API; Recharts vs. Chart.js; React bundler (Vite vs. Create React App).
- **ADR-010:** MongoDB Atlas vs. local MongoDB; automated test framework; deployment targets.
- **ADR-011:** Intent score normalization cap vs. scaling, deduplication window/key, repeated-visit threshold, and missing schema/endpoint details.
