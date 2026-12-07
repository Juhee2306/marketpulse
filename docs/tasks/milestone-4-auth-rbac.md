# Milestone 4: Authentication & Role-Based Authorization

- **Status:** `Not Started`
- **Specification Reference:** Sections 5, 6 (Module 1), 9, 11, 13 (Milestone 4), 14 (#1–#4)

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
