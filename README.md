# MarketPulse – AI-Powered B2B Sales & Marketing Intelligence Platform

> **Project Status:** The Express backend foundation, authentication/RBAC endpoints, and standalone one-time Admin provisioning script are implemented. The React frontend foundation includes login/session restoration, protected routing, a responsive application shell, module placeholders, and a demo-data dashboard. Frontend production build passes; backend tests use mocked persistence. The project owner reports successful live Admin login and `GET /api/auth/me`; this task does not repeat that check. Admin provisioning has not been run, and business CRUD APIs remain unimplemented.
> **Project Type:** Full-Stack MERN B2B SaaS Application (Educational / Interview Portfolio Project inspired by Demandbase).

---

## Table of Contents

1. [Project Overview & Problem Statement](#1-project-overview--problem-statement)
2. [User Roles & Permissions](#2-user-roles--permissions)
3. [Functional Requirements](#3-functional-requirements)
4. [Application Pages & Navigation](#4-application-pages--navigation)
5. [Technology Stack & Architecture](#5-technology-stack--architecture)
6. [Database Design (Proposed)](#6-database-design-proposed)
7. [Backend API Reference (Proposed)](#7-backend-api-reference-proposed)
8. [Core Business Logic](#8-core-business-logic)
9. [Security, Reliability & Performance](#9-security-reliability--performance)
10. [Testing Strategy & Deliverables](#10-testing-strategy--deliverables)
11. [Deployment & Environment Configuration](#11-deployment--environment-configuration)
12. [Technical Decisions Summary](#12-technical-decisions-summary)
13. [Development Milestones & Task Specifications](#13-development-milestones--task-specifications)
14. [Open Questions & Specification Ambiguities](#14-open-questions--specification-ambiguities)

---

## 1. Project Overview & Problem Statement

### 1.1 About MarketPulse
MarketPulse is a B2B (Business-to-Business) sales and marketing intelligence platform inspired by **Demandbase** (an Account-Based Marketing and Go-to-Market platform). It is an educational implementation of core ABM/GTM concepts rather than a commercial product clone.

The platform centralizes:
- Potential customer company accounts
- Contacts and sales leads
- Website visitor activities and interactions
- Buying intent score calculation and account prioritization
- Marketing campaign targeting and performance tracking
- Follow-up tasks, real-time notifications, and analytics dashboards

### 1.2 Problem Statement
The reference scenario models a company selling **ERP software to jewellery businesses** (manufacturers, wholesalers, and retailers) that faces six core operational challenges:
1. No centralized database of potential customer companies.
2. Inability to easily track which companies are interested in its products.
3. No clear visibility into which companies are most likely to purchase.
4. Sales representatives struggle to prioritize leads.
5. Marketing teams cannot efficiently identify the right target audience for campaigns.
6. Managers lack a centralized dashboard to monitor sales and marketing performance.

### 1.3 Primary Objectives
1. Develop a centralized company and account management system.
2. Implement secure user authentication and role-based authorization.
3. Build a contact and lead management system.
4. Develop a mechanism to record website visitor activities.
5. Implement a buying intent scoring engine.
6. Build a marketing campaign management module.
7. Develop analytics dashboards for business insights.
8. Implement task management and notifications.
9. Build a responsive and user-friendly interface.
10. Integrate AI-powered capabilities as an optional advanced extension.

---

## 2. User Roles & Permissions

All role restrictions must be enforced on the backend APIs as well as in frontend navigation/routes.

| Role | Responsibilities (Per Specification) |
| :--- | :--- |
| **Admin** | Complete application access: manage users (create, update, delete), assign user roles, view all companies, view all leads and campaigns, access application-wide analytics, manage system settings. |
| **Sales Manager** | View company accounts, manage sales representatives, assign companies and leads to representatives, monitor lead conversion, track sales performance, view sales analytics. |
| **Sales Representative** | View assigned companies, view company activities, manage assigned leads, update lead status, add follow-up tasks, record notes and interactions. |
| **Marketing Manager** | Create marketing campaigns, define target audiences, select target companies, monitor campaign performance, view marketing analytics. |
| **External Website Visitor** *(non-authenticated)* | Interacts with the demonstration ERP website (pages, brochure download, contact enquiry). Not an internal authenticated application user. |

---

## 3. Functional Requirements

### 3.1 Core Modules (Mandatory)

1. **Module 1 — Authentication & User Management**
   - User registration, login, logout, user profile management, and password change.
   - `bcrypt` password hashing (never store plain-text passwords).
   - JWT-based authentication, protected frontend routes, protected backend APIs, and role-based authorization.
2. **Module 2 — Company & Account Management**
   - Add, view all, view individual details, update, and delete or archive companies.
   - Search by company name; filter by industry, location, company size, and account status; sort by intent score and revenue; server-side pagination.
3. **Module 3 — Contact & Lead Management**
   - **Contacts:** Add, edit, delete, search, associate with a company, store designation and contact info.
   - **Leads:** Create, associate with a company and contact, assign to sales representatives, update lead status, add notes, schedule follow-ups, track conversions.
   - **Mandatory Lead Stages:** `New`, `Contacted`, `Qualified`, `Proposal`, `Negotiation`, `Converted`, `Lost`.
4. **Module 4 — Website Activity & Visitor Tracking**
   - Simple **demonstration website** for a fictional ERP software company with: Homepage, Product page, Pricing page, About page, Contact page, and Brochure download option.
   - Tracked events: Homepage Visit, Product Page Visit, Pricing Page Visit, Brochure Download, Contact Form Submission, Repeated Visit.
   - Enquiry submissions record an activity and optionally create a lead.
   - Activities appear on the corresponding company's activity timeline.
   - Simulated company identities or demonstration forms are permitted; commercial-grade anonymous visitor identification / IP enrichment is **not** required.
5. **Module 5 — Buying Intent Scoring Engine**
   - Backend-calculated score updated automatically when activities are recorded, preventing duplicate event processing. (See [Section 8.1](#81-buying-intent-scoring-engine).)
6. **Module 6 — Marketing Campaign Management**
   - Create, edit, delete/archive campaigns; define target audiences (industry, location, minimum intent score, company size); select and view associated companies; track campaign status (`Draft`, `Active`, `Completed`).
   - Campaign analytics: total targeted companies, total contacts targeted, number of enquiries, number of converted leads, campaign conversion rate.
   - Real email delivery and ad network integrations are **not** mandatory.
7. **Module 7 — Analytics Dashboard**
   - **Metrics:** Total Companies, Total Contacts, Total Leads, High Intent Accounts, Active Campaigns, Converted Leads, Conversion Rate, Revenue Pipeline (estimated value of open opportunities).
   - **Required Charts (minimum 6):** Leads by status, Companies by industry, Monthly lead generation, Campaign performance, High-intent companies, Sales representative performance.
   - Data must come from backend APIs using MongoDB aggregation pipelines (never hardcoded).
8. **Module 8 — Task Management & Notifications**
   - **Tasks:** Create, assign to users, associate with companies or leads, set due dates, update status (`Pending`, `In Progress`, `Completed`, `Overdue`), mark completed, view pending/overdue tasks.
   - **Notifications:** Real-time via `Socket.IO` plus persistent records in MongoDB for:
     1. High-intent company identified
     2. New lead assigned
     3. Follow-up task approaching its due date
     4. Lead status changed
     5. Campaign reaches its target

### 3.2 Optional AI Extensions (Not Mandatory for Core Submission)
1. **AI-Powered Account Summary:** LLM-generated narrative summary of a company's activities and intent.
2. **AI Sales Assistant:** Q&A and outreach recommendations for sales representatives.
3. **Natural Language Search:** Translating plain-English queries into company search filters.
4. **Advanced Intent Scoring:** Incorporating frequency, recency, company size, prior interactions, and lead conversion history.
5. **AI Campaign Generator:** AI-generated campaign descriptions and marketing content.

---

## 4. Application Pages & Navigation

All pages must enforce role-appropriate navigation and access restrictions.

| Page | Purpose | Status |
| :--- | :--- | :--- |
| `Login` | User authentication | Implemented against existing auth API |
| `Register` | New user registration | Not exposed in frontend |
| `Dashboard` | Business overview & analytics charts | Implemented with clearly labeled static demo data |
| `Companies` | Company listing with search, filter, sort, pagination | Placeholder; business API not implemented |
| `Company Details` | Company profile, intent score breakdown, activity timeline | Proposed; no details route yet |
| `Contacts` | Contact management | Placeholder route; workflows not implemented |
| `Leads` | Lead management and pipeline stages | Placeholder route; workflows not implemented |
| `Buying Intent` | Buying-intent signals | Placeholder route; workflows not implemented |
| `Campaigns` | Marketing campaign management | Placeholder route; workflows not implemented |
| `Campaign Details` | Campaign performance and targeted accounts | Proposed |
| `Analytics` | Cross-functional business analytics | Proposed; dashboard uses demo values |
| `Tasks` | Follow-up task management | Placeholder route; workflows not implemented |
| `Notifications` | Notification history and real-time alerts | Placeholder route; not connected to a notification API |
| `User Management` | Admin user and role management | Proposed |
| `Profile` | Authenticated user profile | Read-only view from existing `GET /api/auth/me`; editing not implemented |
| *Demo ERP Website* | Fictional ERP site generating tracked visitor events | Proposed |

---

## 5. Technology Stack & Architecture

> Full details and diagrams live in [docs/architecture.md](./docs/architecture.md). Product capabilities below are **Proposed** unless a current implementation status is stated.

| Layer | Required / Allowed Technologies | Current Decision Status |
| :--- | :--- | :--- |
| **Frontend Core** | React, JavaScript, Vite, React Router | Implemented |
| **Frontend Styling** | Tailwind CSS 4 and project-specific CSS design tokens | Implemented |
| **HTTP Client** | Axios instance with centralized bearer-token handling | Implemented |
| **Charts & Icons** | Recharts and Lucide React | Implemented |
| **Backend** | Node.js, Express.js, REST APIs | Foundation and initial auth APIs implemented; business APIs remain `Proposed` |
| **Auth & Security** | JWT, `bcryptjs`, environment variables | Backend auth/RBAC and frontend login, session restore, protected routes, and logout implemented |
| **Database & ODM** | MongoDB (Atlas or local), Mongoose | Existing connection helper and models; project owner reports live auth endpoint success, not independently repeated here |
| **Real-Time & Uploads** | `Socket.IO`, `Multer` (where applicable) | Required / Optional (`Proposed`) |
| **Tooling** | Git, GitHub, Postman | Required (`Proposed`) |

### Suggested Backend Structure (Per Specification)
```text
backend/
├── config/
├── models/
├── controllers/
├── routes/
├── middleware/
├── services/
├── utils/
├── app.js
└── server.js
```

The backend provides an Express app, `GET /api/health`, JSON and URL-encoded parsing, environment-configured CORS, centralized 404/error handling, and a MongoDB-gated server entry point. The initial auth API is implemented: Admin-only `POST /api/auth/register`, `POST /api/auth/login`, and authenticated `GET /api/auth/me`. Login is limited to 10 attempts per client IP per 15 minutes using an in-memory limiter; the limit applies only to `POST /api/auth/login`. Login uses a fixed dummy bcrypt hash for missing/inactive accounts, and JWTs are restricted to HS256 with startup validation of the configured expiry. A standalone interactive script provisions the initial Admin; there is no public bootstrap endpoint. The frontend calls the existing login/profile endpoints through a centralized Axios client, keeps the token in `sessionStorage`, and restores the session on refresh. Its module routes are placeholders rather than CRUD interfaces; the dashboard uses separate static sample data and is not connected to MongoDB analytics. Automated auth and provisioning tests mock persistence. The project owner reports live Admin login and `GET /api/auth/me` succeeded; live provisioning has not been performed, and this task does not repeat the authentication check.

---

## 6. Database Design (Proposed)

Per Section 8 of the specification, **database design and ER diagram must be finalized before full backend implementation**. Mongoose models for the nine collections already exist under `backend/models/` and are covered by the backend model tests; this foundation task did not modify them. Final database-design decisions remain part of Milestone 1.

### 6.1 Required MongoDB Collections

| Collection | Responsibility |
| :--- | :--- |
| `Users` | Application users and roles |
| `Companies` | Target business accounts |
| `Contacts` | People associated with companies |
| `Leads` | Potential sales opportunities |
| `Activities` | Website activity records |
| `Campaigns` | Marketing campaigns |
| `CampaignAccounts` | Companies associated with campaigns |
| `Tasks` | Follow-up tasks |
| `Notifications` | User notifications |

### 6.2 Documented Collection Fields

- **`Companies`:** `Company Name`, `Website`, `Industry`, `Location`, `Employee Count`, `Annual Revenue`, `Company Size` (`Small`, `Medium`, `Large`), `Status` (`Prospect`, `Customer`, `Inactive`), `Intent Score`, `Created At`.
- **`Contacts`:** `First Name`, `Last Name`, `Email`, `Phone`, `Designation`, `Company ID`, `Created At`.
- **`Activities`:** `Company ID` or associated `Visitor ID`, `Event Type`, `Visited Page`, `Timestamp`, `Session Identifier`, additional event metadata.
- **`Campaigns`:** `Campaign Name`, `Description`, `Target Industry`, `Target Location`, `Minimum Intent Score`, `Start Date`, `End Date`, `Status` (`Draft`, `Active`, `Completed`), `Created By`.

### 6.3 Database Engineering Requirements
- Use Mongoose schemas with explicit types, required fields, validation rules, and `timestamps`.
- Use ObjectId references (`ref`) between collections; avoid unnecessary duplication.
- Create indexes for frequently queried fields (e.g., company name, industry, location, intent score, lead assignment/status, activity company/session).

---

## 7. Backend API Reference (Proposed)

> **Status:** The three authentication endpoints below are implemented; the remaining endpoints are proposed. This table lists the initial reference endpoints from Section 9. Additional endpoints may be introduced as needed.

| Method | Endpoint | Functionality |
| :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Admin-only user registration |
| `POST` | `/api/auth/login` | Login and receive a JWT access token |
| `GET` | `/api/auth/me` | Get authenticated user profile |
| `GET` | `/api/users` | Get users |
| `GET` | `/api/companies` | Get companies |
| `POST` | `/api/companies` | Create company |
| `GET` | `/api/companies/:id` | Get company details |
| `PUT` | `/api/companies/:id` | Update company |
| `DELETE` | `/api/companies/:id` | Delete company |
| `GET` | `/api/contacts` | Get contacts |
| `POST` | `/api/contacts` | Create contact |
| `GET` | `/api/leads` | Get leads |
| `POST` | `/api/leads` | Create lead |
| `PUT` | `/api/leads/:id` | Update lead |
| `GET` | `/api/activities` | Get activities |
| `POST` | `/api/activities` | Record activity |
| `GET` | `/api/campaigns` | Get campaigns |
| `POST` | `/api/campaigns` | Create campaign |
| `GET` | `/api/tasks` | Get tasks |
| `POST` | `/api/tasks` | Create task |
| `GET` | `/api/notifications` | Get notifications |
| `GET` | `/api/analytics/dashboard` | Get dashboard analytics |

---

## 8. Core Business Logic

### 8.1 Buying Intent Scoring Engine
All intent scoring **must execute on the backend**, update the company record, display a breakdown in Company Details, and prevent duplicate event processing.

**Initial Scoring Rules:**

| Activity | Score |
| :--- | :--- |
| Homepage Visit | `+5` |
| Product Page Visit | `+10` |
| Pricing Page Visit | `+20` |
| Brochure Download | `+15` |
| Contact Form Submission | `+30` |
| Repeated Website Visits | `+10` |

**Score Classification (Normalized to max `100`):**

| Score Range | Classification |
| :--- | :--- |
| `0–39` | Low Intent |
| `40–69` | Medium Intent |
| `70–100` | High Intent |

### 8.2 Lead Lifecycle
`New` → `Contacted` → `Qualified` → `Proposal` → `Negotiation` → `Converted` / `Lost`

### 8.3 Task Lifecycle & Notification Triggers
- **Task Statuses:** `Pending`, `In Progress`, `Completed`, `Overdue`.
- **Notification Triggers:** High-intent company identified; New lead assigned; Follow-up task approaching due date; Lead status changed; Campaign reaches target.

---

## 9. Security, Reliability & Performance

- **Security:** Hash passwords with `bcrypt`; authenticate via JWT; enforce RBAC and ownership checks on backend routes; validate all backend inputs; never expose password hashes or secrets in API responses; store secrets only in `.env` (gitignored) and provide `.env.example`.
- **Reliability:** Centralized Express error-handling middleware; appropriate HTTP status codes; MongoDB `ObjectId` format validation; clean 404/missing-record handling; prevent unauthorized data modification.
- **Performance:** Server-side pagination for tables; indexed MongoDB queries; MongoDB aggregation pipelines for analytics; debounced frontend search inputs; avoid redundant API calls and unnecessary React re-renders.

---

## 10. Testing Strategy & Deliverables

### 10.1 Required Test Coverage (Section 14)
Before final submission, testing (including a Postman collection and frontend error-handling checks) must verify:
1. Registration with valid and invalid information
2. Login with correct and incorrect credentials
3. Unauthorized API access rejection
4. Role-based permission enforcement
5. Company creation, modification, and deletion
6. Contact and lead management
7. Activity recording
8. Intent score calculation (and duplicate prevention)
9. Campaign creation and filtering
10. Dashboard analytics (reflecting real database records)
11. Task creation and completion
12. Notification generation (real-time + persisted)

### 10.2 Final Deliverables & Evaluation Weightage
- **Deliverables (Section 15):** GitHub repository (frontend, backend, `README.md`, install guide, `.env.example`, screenshots, API docs), Project Documentation, Database Design, API Documentation, Postman Collection, `.env.example`, Deployed Application URL, Project Presentation, Demo Video.
- **Evaluation Areas (Section 16):** Backend Architecture & APIs (20%), Frontend UI & React (15%), MongoDB Database Design (15%), Core Business Logic (15%), Authentication & Authorization (10%), Analytics & Advanced Functionality (10%), Testing & Error Handling (5%), Code Quality & GitHub Repo (5%), Project Demonstration & Explanation (5%).

---

## 11. Deployment & Environment Configuration

- **Current Status:** Backend and frontend foundations are implemented; no deployment target is configured. The project owner reports successful live Admin login and `GET /api/auth/me` against the running backend; this task does not repeat that check. Initial Admin provisioning has not been executed.
- **Planned Configuration:** `.gitignore` already excludes `.env`, `.env.*`, `node_modules/`, `dist/`, and `build/`, while allowing `!.env.example`.
- **Backend Commands:** From `backend/`, run `npm install`, then `npm run dev` for development or `npm start` for normal startup. Set a reachable `MONGODB_URI`, a unique `JWT_SECRET` of at least 32 bytes, `JWT_EXPIRES_IN`, and the exact `FRONTEND_ORIGIN` allowlist in `.env`. The development default permits only `http://localhost:5173` and `http://127.0.0.1:5173`; production must explicitly configure its deployed frontend origin(s).
- **Frontend Setup:** From `frontend/`, run `npm install`, copy `.env.example` to `.env.local`, then run `npm run dev`. The example sets `VITE_API_BASE_URL=http://localhost:5000/api`. Run `npm run build` for a production build and `npm run lint` for Oxlint. The frontend env value is a public API URL, not a secret.
- **Frontend Authentication & Scope:** Login uses `POST /api/auth/login`; refresh restoration uses `GET /api/auth/me`. The JWT is kept in tab-scoped `sessionStorage` and attached by the Axios interceptor. This is a practical portfolio implementation, not an HttpOnly-cookie design; production deployment should use HTTPS and evaluate an HttpOnly cookie/session approach. Business module routes are clearly marked placeholders, and dashboard charts use illustrative local data only.
- **Initial Admin Setup:** Configure `MONGODB_URI` in `backend/.env`, then run `npm run provision:initial-admin` from `backend/` in a trusted interactive terminal. Enter the name, email, and password at the prompts; the password is masked and must not be supplied as a command-line argument. The script trims/lowercases the email and enforces the auth password rules (8 or more characters, at most 72 UTF-8 bytes). It refuses to create an Admin if one already exists. Run it once and do not start concurrent provisioning processes: the existence check and insert are not atomic because the User schema intentionally has no unique Admin-role constraint. Never expose the terminal session or `.env` values.

---

## 12. Technical Decisions Summary

> Detailed Engineering Decision Records (Context, Choice, Rationale, Alternatives, Trade-offs) are maintained in [docs/decisions.md](./docs/decisions.md).

| Status | Count | Scope |
| :--- | :--- | :--- |
| **Proposed** | 7 | Stack, layered backend, intent scoring, simulated visitor ID, Socket.IO + MongoDB notifications, aggregation/pagination, deferred AI extensions |
| **Open / Undecided** | 2 | Hosting/test tooling and specification ambiguities requiring confirmation |
| **Implemented** | 1 | Express backend foundation; initial Admin provisioning script is implemented but not run |
| **Verified** | 2 | Authentication/RBAC tests pass with mocked persistence; selected frontend stack production build passes |

---

## 13. Development Milestones & Task Specifications

All task specifications are tracked separately in [docs/tasks/README.md](./docs/tasks/README.md):
- [Milestone 1: Requirement Analysis, UI Planning & Database Design](./docs/tasks/milestone-1-planning.md)
- [Milestone 2: Frontend Foundation & Company UI](./docs/tasks/milestone-2-frontend-foundation.md)
- [Milestone 3: Backend Foundation & Core CRUD](./docs/tasks/milestone-3-backend-foundation.md)
- [Milestone 4: Authentication & Authorization](./docs/tasks/milestone-4-auth-rbac.md)
- [Milestone 5: Core Business Functionality](./docs/tasks/milestone-5-core-business.md)
- [Milestone 6: Analytics, Tasks & Real-Time Notifications](./docs/tasks/milestone-6-analytics-tasks-notifications.md)
- [Milestone 7: Testing, Documentation & Deployment](./docs/tasks/milestone-7-testing-deployment.md)

---

## 14. Open Questions & Specification Ambiguities

Rather than inventing undocumented requirements, the following items are flagged for confirmation during Milestone 1:
1. **Database & Hosting Choices:** MongoDB Atlas vs. local MongoDB for development; deployment platforms for frontend/backend.
2. **Intent Score Normalization & Deduplication:** Whether normalization above 100 uses hard-capping (`Math.min(raw, 100)`) or weighted scaling, and the exact deduplication key/time window (e.g., per `sessionId` + `eventType` + `visitedPage`).
3. **Repeated Visit Detection Rule:** Exact threshold/definition for triggering `Repeated Website Visits (+10)`.
4. **Incomplete Schema Field Tables:** Exact fields for `Users`, `Leads` (including whether an estimated deal value field drives `Revenue Pipeline`), `CampaignAccounts`, `Tasks`, and `Notifications`.
5. **Additional API Endpoints:** Exact routes beyond the 21 reference endpoints needed for logout, profile/password updates, user management, contact/lead/campaign/task updates & deletes, notification read status, and demo website tracking.
6. **Initial Admin Provisioning:** The first Admin account must be provisioned securely out of band; there is no public registration or bootstrap endpoint.
7. **Campaign Target Notification Trigger:** Which metric/threshold defines "A campaign reaches its target".
8. **Optional AI Scope:** Whether any Section 12 AI extension will be included after Milestone 7 for the Demandbase interview demo.
