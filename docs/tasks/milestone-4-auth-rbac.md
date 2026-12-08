# Milestone 4: Authentication & Role-Based Authorization

- **Status:** `In Progress`
- **Specification Reference:** Sections 5, 6 (Module 1), 9, 11, 13 (Milestone 4), 14 (#1–#4)

## Current Progress
- **Implemented:** `POST /api/auth/login`, Admin-only `POST /api/auth/register`, authenticated `GET /api/auth/me`, bcryptjs password hashing, fixed-hash timing protection for nonexistent/inactive accounts, login rate limiting (10 attempts per client IP per 15 minutes), HS256 JWTs with startup expiry validation, active-user checks, reusable role authorization middleware, and standalone initial Admin provisioning via `npm run provision:initial-admin`.
- **Verified:** Automated backend tests cover auth and provisioning validation, hashing, safe output, masking, existing-Admin refusal, and cleanup with mocked database access. The project owner reports successful live Admin login and `GET /api/auth/me` against the running backend; this review did not independently repeat that check. The provisioning command has not been executed and no Admin was created by this work.
- **Not in this implementation scope:** Logout, password changes, user-management CRUD, company authorization wiring, and frontend auth.
- **Initial Admin setup:** From `backend/`, configure a reachable `MONGODB_URI` in `.env` and run `npm run provision:initial-admin` in a trusted interactive terminal. Enter credentials only at the prompts; the password is masked, must not be passed as a command-line argument, and must be 8+ characters and at most 72 UTF-8 bytes. The script refuses if an Admin already exists. Run it once, never concurrently: the existing schema has no unique Admin-role constraint, so the existence check and insert are not atomic. Public self-registration is intentionally disabled.

---

## Objective
Implement secure registration, login, logout, password hashing, JWT authentication, role-based access control (RBAC), user management, and profile/password management.

## Tasks
1. **Backend Auth & RBAC:**
   - Password hashing with `bcrypt`; never store or return plain-text/hashed passwords in API responses.
   - `POST /api/auth/register` and `POST /api/auth/login` issuing JWTs, plus profile/password-change/logout endpoints as finalized in Milestone 1.
   - Auth middleware (verify JWT) and RBAC middleware (`Admin`, `Sales Manager`, `Sales Representative`, `Marketing Manager`).
   - `GET /api/users` and Admin user CRUD / role assignment endpoints.
   - Apply auth + role/ownership checks to `/api/companies` (e.g., Sales Rep limited to assigned companies).
2. **Frontend Auth & Protected Routes:**
   - `Login`, `Register`, `Profile`, and Admin `User Management` pages.
   - Auth state management, protected route guards, role-based navigation links, and clean error messages on invalid credentials.

## Acceptance & Verification Criteria (Section 14 #1–#4)
- Registration tested with valid and invalid inputs.
- Login tested with correct and incorrect credentials.
- Unauthenticated API requests rejected (`401`).
- Role-restricted endpoints reject unauthorized roles (`403`) on backend even when called directly via Postman.
