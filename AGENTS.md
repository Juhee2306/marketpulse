# AGENTS.md — MarketPulse Engineering Rules

These instructions govern all AI-assisted and manual engineering work in this repository. The project owner is a beginner preparing MarketPulse for a Demandbase interview: clarity, honesty about what exists, and disciplined scope are mandatory.

---

## 1. Source of Truth & Anti-Hallucination Rules

- **Verify before claiming:** Never claim a file, endpoint, schema, UI page, or test exists or passes unless you directly read it or observed tool output in the current session.
- **Distinguish status accurately:** Always separate **Proposed** (documented only), **Implemented** (written in code, not yet tested), and **Verified** (implemented and confirmed via test/runtime output).
- **Do not invent requirements:** Do not alter documented scoring rules, lead stages, task statuses, user roles, or MERN architecture without explicit user approval. Surface specification ambiguities instead of silently guessing.
- **Keep code explainable:** Do not introduce over-engineered abstractions or unnecessary libraries that a beginner cannot explain in an interview.

---

## 2. Targeted Inspection First

Before editing or generating code:
1. Check `git status` and list only relevant directories.
2. Read the active milestone task file under `docs/tasks/` and the relevant sections of [README.md](./README.md), [docs/architecture.md](./docs/architecture.md), and [docs/decisions.md](./docs/decisions.md).
3. Search for target symbols/files first and read only the needed line ranges—avoid reading unrelated files or duplicating large context.

---

## 3. Minimal, Scoped Changes

- Work on **one task or milestone at a time**.
- Touch only the files required for the active task. Do not perform unrelated refactors, rename existing conventions, or install unrequested packages.
- Do not bypass database design (Milestone 1) before writing full backend modules.
- Preserve existing files, comments, and `.gitignore` protections. Never commit `.env`, API keys, JWT secrets, or database credentials.

---

## 4. Architecture & Coding Conventions (MERN)

- **Stack boundary:** Keep the primary architecture MERN (`MongoDB` + `Mongoose`, `Express.js`, `React.js`, `Node.js`) plus `Socket.IO` for real-time notifications and `Multer` only where file upload is required.
- **Backend layout:** Follow the documented structure under `backend/`:
  `config/`, `models/`, `controllers/`, `routes/`, `middleware/`, `services/`, `utils/`, `app.js`, `server.js`.
- **Separation of concerns:** Keep business logic (such as buying intent scoring, deduplication, campaign matching, and aggregations) in `services/`, request/response handling in `controllers/`, and routing in `routes/`.
- **Backend-enforced security & logic:**
  - Never rely on frontend-only validation, authorization, or intent scoring.
  - Hash passwords with `bcrypt`, validate JWTs and roles in middleware, validate MongoDB `ObjectId`s, and strip sensitive fields (e.g. `passwordHash`) from API responses.
  - Use centralized Express error-handling middleware and accurate HTTP status codes.
- **Real database data:** Dashboard metrics and charts must query MongoDB (using aggregation pipelines where appropriate), never hardcoded arrays.

---

## 5. Documentation & Decision Maintenance

Whenever you add or change an architectural boundary, schema, API route, dependency, or verification state:
- Update [README.md](./README.md) so it remains an accurate, up-to-date engineering knowledge base.
- Record or update the decision in [docs/decisions.md](./docs/decisions.md) with **Status**, **Context**, **Choice**, **Rationale**, **Alternatives Considered**, and **Trade-offs**.
- Update [docs/architecture.md](./docs/architecture.md) and the corresponding task checklist in `docs/tasks/` to reflect actual **Proposed → Implemented → Verified** progress.

---

## 6. Testing & Verification Requirements

- **No unverified "done" claims:** Run the relevant checks (API tests, Postman/HTTP verification, backend/frontend test suites, or build checks) *after* the final edit for a task.
- Test both happy paths and failure cases (invalid input, unauthorized access, forbidden roles, missing IDs, duplicate activity events).
- Report exact command/test scope, observed pass/fail counts, and any untested areas.

---

## 7. Concise Reporting

Keep responses brief, structured, and beginner-friendly:
1. **Files changed/created** (with clickable links).
2. **What was verified** (exact checks run and outcomes, or "Not yet implemented/tested").
3. **Open questions / blockers** (any ambiguities or missing decisions).
4. **Next recommended step** aligned with `docs/tasks/`.
