# Milestone 3: Backend Foundation & Core CRUD

- **Status:** `In Progress`
- **Specification Reference:** Sections 4.2, 4.3, 8, 9, 11, 13 (Milestone 3)

## Current Progress
- **Implemented:** Express app and health endpoint, JSON and URL-encoded parsing, environment-configured CORS, centralized 404/error handling, startup through the existing MongoDB connection, graceful shutdown, and `start`/`dev` scripts.
- **Verified:** `backend` `npm test` passes all 14 tests, including the existing model tests and new app tests.
- **Not verified:** Live MongoDB-backed startup. Atlas rejected the current environment IP as not allowlisted.
- **Remaining:** Company CRUD APIs and the rest of the milestone. Authentication and CRUD are intentionally outside the current foundation scope.

---

## Objective
Set up the structured Express server, MongoDB connection, Mongoose schemas, centralized error handling, and core Company CRUD APIs.

## Tasks
1. **Backend Folder & Environment Setup:**
   - Create `backend/` following Section 9 layout (`config/`, `models/`, `controllers/`, `routes/`, `middleware/`, `services/`, `utils/`, `app.js`, `server.js`).
   - Create `backend/.env.example` for `PORT`, `MONGODB_URI`, `JWT_SECRET`, etc. (never commit `.env`).
2. **Database Connection & Mongoose Schemas:**
   - Implement MongoDB connection in `config/`.
   - Implement Mongoose models for all 9 collections with validation rules, `timestamps`, `ref` links, and indexes finalized in Milestone 1.
3. **Middleware & Error Handling:**
   - Implement centralized Express error-handling middleware, `ObjectId` parameter validation, and consistent HTTP status codes (`400`, `404`, `500`, etc.).
4. **Company CRUD Endpoints (Module 2):**
   - `GET /api/companies` (search by name, filter by industry/location/size/status, sort by intentScore/revenue, server-side pagination).
   - `POST /api/companies`
   - `GET /api/companies/:id`
   - `PUT /api/companies/:id`
   - `DELETE /api/companies/:id` (delete or archive per Milestone 1 decision)

## Acceptance & Verification Criteria
- Express server connects to MongoDB without errors.
- Postman/API tests verify company creation, listing, search/filter/sort/pagination, single-record fetch, update, delete/archive, invalid `ObjectId` handling (`400`), and missing-record handling (`404`).
