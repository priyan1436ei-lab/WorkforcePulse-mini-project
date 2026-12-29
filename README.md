# WorkforcePulse
**Intelligent Workforce Availability and Shift Coverage Optimisation**

WorkforcePulse is a full-stack workforce planning, leave management, and deterministic shift coverage optimisation system built with React, TypeScript, Express.js, and MongoDB.

## Quick Start (Windows 11 / VS Code)

1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Configure environment**
   Copy `.env.example` to `.env` and set `MONGODB_URI` (or set `USE_MEMORY_DB=true` for zero-setup in-memory MongoDB).
3. **Seed demonstration data**
   ```bash
   npm run seed
   ```
4. **Run development servers** (Frontend: `http://localhost:5173`, Backend: `http://localhost:5000`)
   ```bash
   npm run dev
   ```
5. **Run tests, builds, and research evaluation**
   ```bash
   npm run test
   npm run build
   npm run evaluate
   ```

## Demonstration Credentials (Local Dev Only)
- **Administrator:** `admin@workforcepulse.demo` / `Demo@1234`
- **Department Manager (ER):** `manager1@workforcepulse.demo` / `Demo@1234`
- **Staff Member (ER):** `staff1@workforcepulse.demo` / `Demo@1234`

## Architecture & Documentation
See `documentation/` for full academic and technical deliverables:
- [System Architecture & Diagrams](documentation/SYSTEM_ARCHITECTURE.md)
- [Database Design & ER Diagram](documentation/DATABASE_DESIGN.md)
- [Optimisation Algorithms & Baseline Comparison](documentation/ALGORITHMS_AND_EVALUATION.md)
- [Research Paper Draft](documentation/RESEARCH_PAPER_DRAFT.md)
"# WorkforcePulse-mini-project" 
