# Milestone 1: Requirement Analysis, UI Planning & Database Design

- **Status:** `Not Started`
- **Specification Reference:** Sections 2, 7, 8, 13 (Milestone 1), 18

---

## Objective
Resolve open technical choices, map the end-to-end user workflow, plan UI pages/wireframes, and finalize the complete MongoDB schema & ER diagram **before writing backend application code**.

## Tasks
1. **Resolve Open Decisions ([ADR-009](../decisions.md#adr-009), [ADR-010](../decisions.md#adr-010), [ADR-011](../decisions.md#adr-011)):**
   - Choose frontend styling (`Tailwind CSS` vs. `Bootstrap`), HTTP client (`Axios` vs. `Fetch`), charting library (`Recharts` vs. `Chart.js`), and React build tool (`Vite` vs. `CRA`).
   - Choose development MongoDB setup (`Atlas` vs. `local`) and deployment targets.
   - Confirm scoring normalization rule, deduplication key, repeated-visit threshold, missing schema fields (`Users`, `Leads` deal value, `CampaignAccounts`, `Tasks`, `Notifications`), additional API endpoints, default registration role, and campaign target trigger.
2. **Document Application Workflow & Role Matrix:**
   - Map exact page & API permissions across `Admin`, `Sales Manager`, `Sales Representative`, and `Marketing Manager`.
3. **Create UI Wireframes / Page Specs:**
   - Cover all Section 7 pages (`Login`, `Register`, `Dashboard`, `Companies`, `Company Details`, `Contacts`, `Leads`, `Campaigns`, `Campaign Details`, `Tasks`, `Notifications`, `User Management`, `Profile`) plus the Demonstration ERP Website.
4. **Finalize Database Design & ER Diagram:**
   - Define field types, required constraints, enums, ObjectId references, timestamps, and indexes for all 9 collections (`Users`, `Companies`, `Contacts`, `Leads`, `Activities`, `Campaigns`, `CampaignAccounts`, `Tasks`, `Notifications`).

## Acceptance & Verification Criteria
- All open ADRs in `docs/decisions.md` updated with finalized choices.
- Complete ER diagram and 9-collection field specification reviewed and approved before Milestone 3 begins.
