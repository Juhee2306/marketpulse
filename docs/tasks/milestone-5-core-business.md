# Milestone 5: Core Business Functionality (Modules 3–6)

- **Status:** `Not Started`
- **Specification Reference:** Sections 6 (Modules 3, 4, 5, 6), 9, 13 (Milestone 5), 14 (#5–#9)

---

## Objective
Implement Contacts, Leads, the Demonstration ERP Website with activity tracking, the backend Buying Intent Scoring Engine, and Marketing Campaign Management.

## Tasks
1. **Contact & Lead Management (Module 3):**
   - `GET/POST /api/contacts` (+ edit/delete/search by company).
   - `GET/POST /api/leads`, `PUT /api/leads/:id` (+ notes, follow-ups, assignment to Sales Rep, 7 mandatory stages: `New`, `Contacted`, `Qualified`, `Proposal`, `Negotiation`, `Converted`, `Lost`).
   - Frontend `Contacts` and `Leads` pages with role-scoped visibility.
2. **Demonstration ERP Website & Activity Tracking (Module 4):**
   - Build demo ERP website pages: Homepage, Product, Pricing, About, Contact, and Brochure download.
   - Record events via `POST /api/activities` (`Homepage Visit`, `Product Page Visit`, `Pricing Page Visit`, `Brochure Download`, `Contact Form Submission`, `Repeated Visit`) with simulated company identity / enquiry form association.
   - Optionally create a lead on enquiry submission; expose `GET /api/activities` and show timeline in `Company Details`.
3. **Buying Intent Scoring Engine (Module 5):**
   - Backend service implementing exact points (`+5`, `+10`, `+20`, `+15`, `+30`, `+10`), normalization to max `100`, classification (`0–39` Low, `40–69` Medium, `70–100` High), and duplicate event prevention.
   - Display score in `Companies` listing and score breakdown in `Company Details`.
4. **Marketing Campaign Management (Module 6):**
   - `GET/POST /api/campaigns` (+ edit/archive/delete, `CampaignAccounts` linking, audience filtering by industry, location, minimum intent score, company size, status `Draft`/`Active`/`Completed`).
   - Frontend `Campaigns` and `Campaign Details` pages showing targeted companies, contacts, enquiries, converted leads, and conversion rate.

## Acceptance & Verification Criteria (Section 14 #5–#9)
- Contacts and leads CRUD + stage transitions verified.
- Demo website page visits, brochure download, and enquiry form persist `Activities` and appear in Company Details.
- Intent scores compute exclusively on backend, normalize to `<= 100`, classify accurately, and ignore duplicate events.
- Campaign audience filtering matches target companies accurately.
