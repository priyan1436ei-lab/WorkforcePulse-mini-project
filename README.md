# WorkforcePulse
**Intelligent Workforce Availability and Shift Coverage Optimisation**

WorkforcePulse is a full-stack workforce planning, leave management, and deterministic shift coverage optimisation platform built with **React**, **TypeScript**, **Express.js**, and **MongoDB**. It integrates a configurable multi-stage leave approval workflow with a deterministic constraint-and-fairness engine so managers can quantify staffing impact, detect schedule conflicts, rank replacement candidates, and run non-destructive *What-If* simulations before approving leave.

---

## Table of Contents
- [Key Features](#key-features)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [Project Structure](#project-structure)
- [Prerequisites & Installation](#prerequisites--installation)
- [Environment Configuration](#environment-configuration)
- [Running the Application & Scripts](#running-the-application--scripts)
- [Demonstration Data & Credentials](#demonstration-data--credentials)
- [Frontend Pages & Navigation](#frontend-pages--navigation)
- [REST API Reference (`/api/v1`)](#rest-api-reference-apiv1)
- [Database Collections](#database-collections)
- [Optimisation Algorithms & Research Evaluation](#optimisation-algorithms--research-evaluation)
- [Testing & Verification](#testing--verification)
- [Documentation Deliverables](#documentation-deliverables)

---

## Key Features

### 1. Role-Based Access Control (RBAC) & Security
- **Three Roles:** `STAFF`, `MANAGER` (department-scoped), and `ADMIN` (organization-wide).
- **Authentication:** JWT signed tokens stored in HTTP-only cookies (`wp_token` by default) with `Bearer` token header support and `bcrypt` password hashing.
- **API Hardening:** `helmet` security headers, origin-restricted `cors` with credentials, `express-rate-limit` on `/api/v1/auth/login` (30 requests per 15-minute window), `zod` request validation, and `AuditLog` persistence for critical mutations and auth events.

### 2. Leave Management & Sequential Approval Workflow
- **Leave Submission & Validation:** Calculates working-day duration against global working days and holidays, enforces policy `maxConsecutiveDays`, checks available balance (`allocatedDays - usedDays - pendingDays`), and prevents overlapping or duplicate `PENDING`/`APPROVED` requests (`409 Conflict`).
- **Balance Lifecycle:** Reserves `pendingDays` on submission, reconciles `usedDays` on final approval, and releases `pendingDays` on rejection or cancellation.
- **Multi-Stage Sequential Approvals:** Configurable `ApprovalWorkflow` stages (e.g., Stage 1 Department Manager Review → Stage 2 Administrator Final Approval) protected by optimistic concurrency control (`version` field) as well as self-approval and duplicate stage-approval prevention.

### 3. Deterministic Workforce & Shift Optimisation Engine
- **7 Deterministic Modules (`backend/src/algorithms/`):** Availability evaluation, shift coverage metrics, conflict detection (including overnight shifts and minimum rest period violations), fairness-aware replacement ranking, workload standard deviation analysis, multi-shift allocation optimisation, and non-destructive *What-If* leave impact simulation.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Monorepo** | npm Workspaces (`backend`, `frontend`), `concurrently` |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, React Router v7, TanStack Query v5, React Hook Form, Zod, Axios, Recharts, Lucide React |
| **Backend** | Node.js, Express 4, TypeScript (`tsx`), Mongoose 8, JSON Web Tokens (`jsonwebtoken`), `bcrypt`, `zod`, `helmet`, `cors`, `cookie-parser`, `express-rate-limit` |
| **Database** | MongoDB (with `mongodb-memory-server` support for zero-setup local development and tests) |
| **Testing & Lint** | Vitest, Supertest, React Testing Library, JSDOM, ESLint |

---

## System Architecture

```mermaid
flowchart LR
    UI["React + Vite + Tailwind (20 Pages)"] -->|Axios + Cookies| API["Express.js REST API (/api/v1)"]
    API --> Auth["JWT + RBAC + Audit Middleware"]
    API --> Leave["Leave & Sequential Approval Services"]
    API --> Engine["Deterministic Optimisation Engine (7 Modules)"]
    Leave --> DB[(MongoDB / Mongoose - 15 Collections)]
    Engine --> DB
```

In local development, Vite proxies `/api` requests from `http://localhost:5173` to `http://localhost:5000`.

---

## Project Structure

```text
.
├── .env.example                      # Environment variable template
├── package.json                      # Root workspace & orchestration scripts
├── README.md
├── TASKS.md                          # Phase-by-phase development checklist
├── backend/
│   ├── package.json
│   ├── tsconfig.json
│   ├── vitest.config.ts
│   ├── src/
│   │   ├── app.ts                    # Express app, middleware, and route mounting
│   │   ├── server.ts                 # Database connection and HTTP server bootstrap
│   │   ├── algorithms/               # Deterministic workforce & optimisation engines
│   │   │   ├── availabilityEngine.ts
│   │   │   ├── conflictEngine.ts
│   │   │   ├── coverageEngine.ts
│   │   │   ├── fairnessEngine.ts
│   │   │   ├── optimisationEngine.ts
│   │   │   ├── replacementEngine.ts
│   │   │   └── simulationEngine.ts
│   │   ├── config/                   # Env loader (env.ts) and MongoDB connector (db.ts)
│   │   ├── middleware/               # JWT auth/RBAC, Zod validation, error handling
│   │   ├── models/                   # 15 Mongoose schemas & indexes
│   │   ├── routes/                   # 8 Express route modules (/api/v1/*)
│   │   ├── scripts/seed.ts           # Idempotent/force demonstration data seeder
│   │   ├── services/                 # Leave, approval, and workforce engine services
│   │   └── utils/                    # UTC date helpers and audit logger
│   └── tests/
│       ├── algorithms.test.ts        # Unit tests for deterministic algorithms
│       └── api.test.ts               # Integration & RBAC tests (Supertest + Memory DB)
├── frontend/
│   ├── package.json
│   ├── vite.config.ts                # Vite dev server (:5173), /api proxy, Vitest config
│   ├── tailwind.config.js
│   └── src/
│       ├── App.tsx                   # React Router routes & ProtectedRoute guards
│       ├── components/               # AppLayout sidebar shell & UI state components
│       ├── context/AuthContext.tsx   # Auth state & session lifecycle
│       ├── lib/api.ts                # Configured Axios client
│       ├── pages/                    # Staff, Manager, Admin, and Login views
│       └── test/App.test.tsx         # Frontend component tests
├── documentation/
│   ├── SYSTEM_ARCHITECTURE.md
│   ├── DATABASE_DESIGN.md
│   ├── ALGORITHMS_AND_EVALUATION.md
│   └── RESEARCH_PAPER_DRAFT.md
└── research/
    └── evaluate.ts                   # Baseline vs. Proposed fairness benchmark script
```

---

## Prerequisites & Installation

- **Node.js** (v18+ recommended; uses npm workspaces and TypeScript `^5.7.3`)
- **MongoDB** (local `mongod` or MongoDB Atlas) — *optional* for local development, as `USE_MEMORY_DB=true` (or development fallback in `backend/src/config/db.ts`) runs an automatic `mongodb-memory-server` instance.

1. **Install all workspace dependencies:**
   ```bash
   npm install
   ```

2. **Create your `.env` file from the template:**
   ```bash
   cp .env.example .env
   ```
   *(On Windows PowerShell: `Copy-Item .env.example .env`)*

---

## Environment Configuration

Edit `.env` in the repository root (`backend/src/config/env.ts` reads `../.env` as well as process environment variables):

| Variable | Default | Description |
|---|---|---|
| `NODE_ENV` | `development` | Runtime environment (`development` enables in-memory DB fallback if local MongoDB is unreachable) |
| `PORT` | `5000` | Express API port |
| `FRONTEND_URL` | `http://localhost:5173` | Allowed CORS origin for the frontend |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/workforcepulse` | MongoDB connection string |
| `USE_MEMORY_DB` | `false` | Set to `true` to always boot an in-memory MongoDB server (`mongodb-memory-server`) |
| `JWT_SECRET` | *(dev fallback)* | Secret used to sign JWT auth tokens (replace with a strong 32+ char secret in production) |
| `JWT_EXPIRES_IN` | `8h` | JWT token lifetime |
| `COOKIE_NAME` | `wp_token` | Name of the HTTP-only auth cookie |
| `VITE_API_URL` | `http://localhost:5000/api/v1` | API base URL used by the Vite frontend |

---

## Running the Application & Scripts

### Root Workspace Commands (`package.json`)

| Command | Description |
|---|---|
| `npm run seed` | Clears and seeds demonstration data into the configured MongoDB (`tsx src/scripts/seed.ts`) |
| `npm run dev` | Starts Backend (`http://localhost:5000`) and Frontend (`http://localhost:5173`) concurrently |
| `npm run build` | Type-checks and builds both `backend` (`tsc`) and `frontend` (`tsc -b && vite build`) |
| `npm run test` | Runs all backend and frontend Vitest test suites |
| `npm run lint` | Runs ESLint across `backend/src` and `frontend/src` |
| `npm run evaluate` | Runs the synthetic dataset benchmark in `research/evaluate.ts` |

> **Note on `USE_MEMORY_DB=true`:** An in-memory MongoDB instance is ephemeral per process—if you run `npm run seed` as a separate CLI command, its data exists only for that process. Use a persistent `MONGODB_URI` (local `mongod` or Atlas) when seeding separately before `npm run dev`.

---

## Demonstration Data & Credentials

Running `npm run seed` populates the database with:
- **3 Departments:** Emergency Care (`ER`), Operations & Logistics (`OPS`), and IT Infrastructure (`IT`)
- **4 Skills:** `TRIAGE`, `ICU`, `DISPATCH`, `IT_OPS`
- **2 Leave Policies:** `Annual Leave` (20 days/year, max 15 consecutive days) and `Sick Leave` (12 days/year, max 10 consecutive days)
- **1 Default 2-Stage Approval Workflow:** Stage 1 Department Manager Review (`MANAGER`, department-scoped) → Stage 2 Administrator Final Approval (`ADMIN`)
- **4 Shifts & Staffing Requirements:** `ER-AM` (08:00–16:00, req 4), `ER-PM` (22:00–06:00 overnight, req 3), `OPS-DAY` (09:00–17:00, req 4), `IT-DAY` (09:00–17:00, req 4)
- **Intentional Scenario:** Today's `ER-AM` shift has 2 staff assigned against a requirement of 4 (demonstrating shortage detection and replacement ranking), along with 3 sample leave requests (`PENDING`, `APPROVED`, `REJECTED`).

### Seeded Accounts (Local Dev Only — Password: `Demo@1234`)

| Role | Email | Employee ID | Scope |
|---|---|---|---|
| **Administrator** | `admin@workforcepulse.demo` | `ADM-001` | All departments & system settings |
| **Manager (ER)** | `manager1@workforcepulse.demo` | `MGR-001` | Emergency Care (`ER`) |
| **Manager (OPS)** | `manager2@workforcepulse.demo` | `MGR-002` | Operations & Logistics (`OPS`) |
| **Manager (IT)** | `manager3@workforcepulse.demo` | `MGR-003` | IT Infrastructure (`IT`) |
| **Staff (30 accounts)** | `staff1@workforcepulse.demo` … `staff30@workforcepulse.demo` | `EMP-001` … `EMP-030` | Distributed across `ER`, `OPS`, `IT` (10 per dept) |

---

## Frontend Pages & Navigation

All 20 routes are defined in `frontend/src/App.tsx` with role-based `ProtectedRoute` guards:

- **Public:** `/login` (`LoginPage`)
- **Staff (`STAFF`, `MANAGER`, `ADMIN`):**
  - `/staff/dashboard` — Overview & quick actions
  - `/staff/apply-leave` — Submit leave requests with policy/balance validation
  - `/staff/leave-balance` — Current year leave entitlements, used, and pending days
  - `/staff/leave-history` — Past & pending leave requests with cancellation
  - `/staff/shifts` — Assigned upcoming shifts
- **Manager (`MANAGER`, `ADMIN`):**
  - `/manager/dashboard` — Departmental coverage & pending metrics
  - `/manager/approvals` — Multi-stage pending approval queue (approve/reject with comments)
  - `/manager/impact` — Leave impact analysis on departmental shifts
  - `/manager/availability` — Employee availability matrix by shift & date
  - `/manager/scheduling` — Shift roster & assignment management
  - `/manager/recommendations` — Ranked replacement candidate suggestions
  - `/manager/simulation` — Interactive *What-If* leave simulation tool
  - `/manager/reports` — Leave, coverage, fairness, and conflict analytics (Recharts)
- **Administrator (`ADMIN`):**
  - `/admin/employees` — Employee directory, roles, skills, and capacity management
  - `/admin/departments` — Department creation and manager assignment
  - `/admin/policies` — Leave policy configuration
  - `/admin/workflows` — Multi-stage approval workflow rules
  - `/admin/audit-logs` — System-wide audit trail
- **Shared:** `/profile` — User profile & settings

---

## REST API Reference (`/api/v1`)

All protected routes require a valid JWT cookie (`wp_token`) or `Authorization: Bearer <token>` header.

| Group | Method & Endpoint | Access | Description |
|---|---|---|---|
| **Health** | `GET /api/v1/health` | Public | API health & timestamp check |
| **Auth** | `POST /api/v1/auth/login` | Public (rate-limited) | Authenticate & set HTTP-only JWT cookie |
| | `POST /api/v1/auth/logout` | Authenticated | Clear auth cookie & record audit log |
| | `GET /api/v1/auth/me` | Authenticated | Fetch current user profile, department & skills |
| **Leaves** | `POST /api/v1/leaves` | Authenticated | Submit leave request & reserve `pendingDays` |
| | `GET /api/v1/leaves` | Role-scoped | List leave requests (supports `status`, `mine`, `page`, `limit`) |
| | `GET /api/v1/leaves/balance` | Authenticated | Fetch leave balances & active policy warning status |
| | `GET /api/v1/leaves/:id` | Role-scoped | Fetch single leave request details |
| | `POST /api/v1/leaves/:id/cancel` | Owner / Authorized | Cancel leave request & release `pendingDays` |
| **Approvals** | `GET /api/v1/approvals/pending` | `MANAGER`, `ADMIN` | List pending leave requests awaiting action |
| | `POST /api/v1/approvals/:id/approve` | `MANAGER`, `ADMIN` | Advance stage or finalize leave approval |
| | `POST /api/v1/approvals/:id/reject` | `MANAGER`, `ADMIN` | Reject leave request & restore pending balance |
| | `GET /api/v1/approvals/:id/history` | Authenticated | View stage-by-stage approval audit trail |
| **Org** | `GET / POST / PATCH /api/v1/employees` | `MANAGER` (read), `ADMIN` (write) | Manage employees, roles, skills & weekly capacity |
| | `GET / POST / PATCH /api/v1/departments` | Authenticated (read), `ADMIN` (write) | Manage departments |
| | `GET / POST /api/v1/skills` | Authenticated (read), `ADMIN` (write) | List or create workforce skills |
| **Shifts** | `GET / POST / PATCH /api/v1/shifts` | Authenticated (read), `ADMIN` (write) | Manage shift definitions (including overnight shifts) |
| | `GET /api/v1/shifts/assignments` | Role-scoped | Query scheduled shift assignments by date/user/dept |
| | `POST /api/v1/shifts/assign` | `MANAGER`, `ADMIN` | Assign an employee to a shift |
| | `GET / POST /api/v1/shifts/requirements` | Authenticated (read), `ADMIN` (write) | Manage minimum staffing requirements per shift |
| **Workforce Engine** | `GET /api/v1/workforce/coverage` | `MANAGER`, `ADMIN` | Compute shift coverage & shortages for a date |
| | `GET /api/v1/workforce/availability` | `MANAGER`, `ADMIN` | Evaluate per-employee eligibility for a shift |
| | `GET /api/v1/workforce/workload` | `MANAGER`, `ADMIN` | Compute weekly hours, fairness variance & std dev |
| | `GET /api/v1/workforce/conflicts` | `MANAGER`, `ADMIN` | Detect schedule, rest, leave & skill conflicts |
| | `POST /api/v1/workforce/recommend` | `MANAGER`, `ADMIN` | Generate ranked replacement candidates for shortages |
| | `POST /api/v1/workforce/optimise` | `MANAGER`, `ADMIN` | Run multi-shift allocation optimisation |
| | `POST /api/v1/workforce/simulate` | `MANAGER`, `ADMIN` | Run non-destructive *What-If* pending leave simulation |
| **Reports** | `GET /api/v1/reports/leave` | `MANAGER`, `ADMIN` | Aggregated leave counts & days by status and type |
| | `GET /api/v1/reports/coverage` | `MANAGER`, `ADMIN` | Department coverage report for a date |
| | `GET /api/v1/reports/fairness` | `MANAGER`, `ADMIN` | Workload fairness distribution metrics |
| | `GET /api/v1/reports/conflicts` | `MANAGER`, `ADMIN` | Active conflict summary |
| **Admin** | `GET / POST / PATCH /api/v1/admin/policies` | Authenticated (read), `ADMIN` (write) | Configure leave policies |
| | `GET / POST / PATCH /api/v1/admin/workflows` | Authenticated (read), `ADMIN` (write) | Configure sequential approval workflows |
| | `GET / PUT /api/v1/admin/settings` | Authenticated (read), `ADMIN` (write) | Manage working days, holidays, min rest & default hours |
| | `GET /api/v1/admin/audit-logs` | `ADMIN` | Query recent system audit logs (up to 200 entries) |

---

## Database Collections

WorkforcePulse models **15 Mongoose collections** inside `backend/src/models/`:

- **Identity & Org:** `User`, `Department`, `Skill`, `EmployeeAvailability`
- **Leave & Approvals:** `LeavePolicy`, `LeaveBalance`, `LeaveRequest`, `ApprovalWorkflow`, `ApprovalHistory`
- **Shifts & Optimisation:** `Shift`, `ShiftAssignment`, `StaffingRequirement`, `Recommendation`
- **Configuration & Auditing:** `SystemSetting`, `AuditLog`

> **Replica Set Note:** Single-node local MongoDB instances do not support multi-document ACID transactions. WorkforcePulse uses atomic `findOneAndUpdate` operations with optimistic concurrency (`version` field) and `$expr` balance guards so leave reservations and stage transitions remain safe without requiring a replica set.

---

## Optimisation Algorithms & Research Evaluation

Seven deterministic TypeScript modules in `backend/src/algorithms/` power the planning engine:

1. **Algorithm A — Availability Engine (`availabilityEngine.ts`):** Filters candidates by active status, department match, required skills, approved leave overlaps, weekly hour capacity, day-of-week availability rules, and minimum rest hours between shifts.
2. **Algorithm B — Coverage Engine (`coverageEngine.ts`):** Calculates covered staff, shortages, and coverage percentages while isolating zero-requirement shifts (`isZeroRequirement`).
3. **Algorithm C — Conflict Engine (`conflictEngine.ts`):** Flags `OVERLAPPING_SHIFT`, `DUPLICATE_ASSIGNMENT`, `LEAVE_SHIFT_OVERLAP`, `UNAVAILABLE_EMPLOYEE`, `SKILL_MISMATCH`, `WEEKLY_HOUR_VIOLATION`, `REST_PERIOD_VIOLATION`, and `OVERNIGHT_SHIFT_CONFLICT`.
4. **Algorithm D — Replacement Engine (`replacementEngine.ts`):** Scores eligible candidates using capacity-adjusted workload ratio, additional shift count, and remaining capacity:
   `score = 100 - (capacityAdjustedRatio * 60) - (additionalShifts * 10) + (remainingCapacityHours * 0.5)`
5. **Algorithm E — Fairness Engine (`fairnessEngine.ts`):** Computes mean assigned hours, variance, standard deviation, and per-employee `capacityAdjustedRatio`.
6. **Algorithm F — Optimisation Engine (`optimisationEngine.ts`):** Solves multi-shift shortages using a **Most-Constrained-Variable (MCV)** heuristic (prioritising shifts with the fewest eligible candidates first) within a bounded execution budget (`maxExecutionMs`, default `2000 ms`).
7. **Algorithm G — Simulation Engine (`simulationEngine.ts`):** Runs non-destructive *What-If* comparisons across three snapshots: `beforeLeave`, `afterLeave` (if selected pending leaves are approved), and `afterReplacement` (after running Algorithm F).

### Recorded Evaluation Benchmark (`npm run evaluate`)

Using `research/evaluate.ts` on a synthetic 12-employee, 2-shift dataset (4 staff pre-loaded with 24h each, 8 uncovered positions):

| Metric | Baseline (First-Eligible) | Proposed (Constraint + Fairness) |
|---|---|---|
| **Filled Positions** | 8 | 8 |
| **Coverage Percentage** | 100% | 100% |
| **Workload StdDev** | `13.7356h` | `7.7889h` (down from `11.3137h` initial) |
| **Execution Time** | `2.08 ms` | `2.86 ms` |

---

## Testing & Verification

- **Backend Unit Tests (`backend/tests/algorithms.test.ts`):** Covers zero-requirement shifts, overnight conflicts, replacement ranking & partial shortages, fairness metrics, multi-shift optimisation without double-booking, and non-destructive simulation.
- **Backend Integration & RBAC Tests (`backend/tests/api.test.ts`):** Runs against `mongodb-memory-server` and `supertest` to verify login/RBAC enforcement, leave submission, duplicate/overlap rejection (`409`), and sequential 2-stage approvals.
- **Frontend Component Tests (`frontend/src/test/App.test.tsx`):** Validates rendering and demonstration controls using Vitest and React Testing Library.

Run the full verification suite from the repository root:
```bash
npm run test
npm run lint
npm run build
```

---

## Documentation Deliverables

Additional technical and academic deliverables are located in `documentation/`:
- [System Architecture & Diagrams](documentation/SYSTEM_ARCHITECTURE.md)
- [Database Design & ER Diagram](documentation/DATABASE_DESIGN.md)
- [Optimisation Algorithms & Baseline Comparison](documentation/ALGORITHMS_AND_EVALUATION.md)
- [Research Paper Draft](documentation/RESEARCH_PAPER_DRAFT.md)
