# Milestone 6: Analytics Dashboard, Tasks & Real-Time Notifications

- **Status:** `Not Started`
- **Specification Reference:** Sections 6 (Modules 7 & 8), 9, 13 (Milestone 6), 14 (#10–#12)

---

## Objective
Implement live MongoDB-backed analytics dashboards, follow-up task management, and real-time + persistent notifications using `Socket.IO`.

## Tasks
1. **Analytics Dashboard (Module 7):**
   - Implement `GET /api/analytics/dashboard` using MongoDB aggregation pipelines (role-scoped, zero hardcoded data).
   - Return all 8 metrics: Total Companies, Total Contacts, Total Leads, High Intent Accounts, Active Campaigns, Converted Leads, Conversion Rate, Revenue Pipeline.
   - Build all 6 required charts in React: Leads by status, Companies by industry, Monthly lead generation, Campaign performance, High-intent companies, Sales representative performance.
2. **Task Management (Module 8):**
   - `GET/POST /api/tasks` (+ update status, mark completed, filter pending/overdue, link to company/lead, assign to users).
   - Enforce task statuses: `Pending`, `In Progress`, `Completed`, `Overdue`.
   - Build frontend `Tasks` page.
3. **Real-Time & Persistent Notifications (Module 8):**
   - Configure `Socket.IO` server in `backend/server.js` and client listener in React.
   - Persist `Notifications` in MongoDB (`GET /api/notifications` + read-state update).
   - Trigger notifications on all 5 required events:
     1. High-intent company identified (`70–100`)
     2. New lead assigned
     3. Follow-up task approaching due date
     4. Lead changes status
     5. Campaign reaches its target
   - Build frontend `Notifications` page and live alert indicator.

## Acceptance & Verification Criteria (Section 14 #10–#12)
- Dashboard metrics and all 6 charts dynamically reflect database changes.
- Tasks create, update, complete, and filter pending/overdue states cleanly.
- All 5 notification triggers create MongoDB records and deliver real-time Socket.IO alerts.
