# Milestone 7: Testing, Documentation, Deliverables & Deployment

- **Status:** `Not Started`
- **Specification Reference:** Sections 12, 13 (Milestone 7), 14, 15, 16, 17

---

## Objective
Verify all functional and non-functional requirements end-to-end, prepare interview/submission deliverables, deploy the application, and optionally scope AI extensions only after core verification.

## Tasks
1. **Comprehensive Testing & Bug Fixing (Section 14):**
   - Build and run a **Postman Collection** covering all backend endpoints, invalid inputs, `401` unauthorized access, `403` role restrictions, duplicate activity events, and analytics queries.
   - Verify frontend error handling when backend APIs fail, plus form validation, pagination, and loading states.
   - Walk through the full 9-step end-to-end scenario in Section 17.
2. **Documentation & Environment Hygiene (Section 15):**
   - Update `README.md` with exact installation steps, implemented API reference (request/response details), database schema summary, and screenshots.
   - Ensure `backend/.env.example` and `frontend/.env.example` are complete and no secrets exist in Git history.
   - Update `docs/architecture.md` and `docs/decisions.md` so all completed items move to `Implemented` / `Verified`.
3. **Deployment & Presentation Deliverables (Section 15):**
   - Deploy frontend and backend to chosen hosting platforms and verify live URLs.
   - Prepare project presentation and demo video walkthrough for interview readiness.
4. **Optional AI Extensions (Section 12 — Only After Core Sign-Off):**
   - If time permits after Milestones 1–7 pass, scope any selected optional feature (Account Summary, Sales Assistant, Natural Language Search, Advanced Intent Scoring, AI Campaign Generator) with new ADRs in `docs/decisions.md`.

## Acceptance & Verification Criteria
- All 12 test areas in Section 14 pass and are recorded with observed output.
- All 9 deliverables in Section 15 are complete and secrets-free.
