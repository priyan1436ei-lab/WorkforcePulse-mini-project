# WorkforcePulse Development Tasks

## Phase 1: Project Setup and Architecture
- [x] Inspect workspace and environment
- [ ] Create root `package.json`, `.env.example`, `.gitignore`, and directory structure
- [ ] Initialize `backend/` TypeScript + Express + Mongoose + Vitest setup
- [ ] Initialize `frontend/` React + Vite + TypeScript + Tailwind CSS setup

## Phase 2: Database and Authentication
- [ ] Implement all 15 Mongoose models with indexes and validation
- [ ] Implement JWT + HTTP-only cookie authentication, bcrypt, rate limiting, Helmet, CORS, audit logging
- [ ] Implement RBAC middleware (STAFF, MANAGER, ADMIN) and department-level access control

## Phase 3: Leave Management
- [ ] Implement leave request creation, balance verification, overlapping detection, duplicate prevention
- [ ] Implement balance reservation/reconciliation and cancellation
- [ ] Implement configurable leave policies, working calendars, and missing-policy warnings

## Phase 4: Sequential Approval Workflow
- [ ] Implement configurable multi-level approval hierarchy
- [ ] Implement sequential approval/rejection, self-approval/duplicate/skip prevention, concurrency safety

## Phase 5: Shift and Workforce Management
- [ ] Implement shifts, shift assignments, staffing requirements, employee availability, skills, departments

## Phase 6: Optimisation and Recommendation Algorithms
- [ ] `availabilityEngine.ts` (Algorithm A)
- [ ] `coverageEngine.ts` (Algorithm B)
- [ ] `conflictEngine.ts` (Algorithm C)
- [ ] `fairnessEngine.ts` (Algorithm E)
- [ ] `replacementEngine.ts` (Algorithm D)
- [ ] `optimisationEngine.ts` (Algorithm F)
- [ ] `simulationEngine.ts` (Algorithm G)

## Phase 7: Frontend Dashboards and API Integration
- [ ] Setup routing, auth context, TanStack Query, Axios, and enterprise Navy/Indigo/White layout
- [ ] Implement all 20 pages with loading, empty, error states, forms, and real API data

## Phase 8: Research Evaluation
- [ ] Implement baseline (first-eligible) vs proposed (constraint + fairness optimisation) evaluation script
- [ ] Run evaluation on synthetic datasets and record actual metrics

## Phase 9: Automated Testing and Debugging
- [ ] Backend unit & integration tests (Vitest + Supertest + mongodb-memory-server)
- [ ] Frontend component tests (Vitest + React Testing Library)
- [ ] End-to-end tests (Playwright)
- [ ] TypeScript checks, lint checks, production builds

## Phase 10: Documentation and Final Verification
- [ ] Generate all 18 documentation deliverables with Mermaid diagrams
- [ ] Final end-to-end audit and completion report
