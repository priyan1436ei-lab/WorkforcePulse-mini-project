# System Architecture & UML Diagrams

## Architecture Overview
```mermaid
flowchart LR
    UI["React + Vite + Tailwind (20 Pages)"] -->|Axios + Cookies| API["Express.js REST API (/api/v1)"]
    API --> Auth["JWT + RBAC + Audit Middleware"]
    API --> Leave["Leave & Sequential Approval Services"]
    API --> Engine["Deterministic Optimisation Engine (7 Modules)"]
    Leave --> DB[(MongoDB / Mongoose - 15 Collections)]
    Engine --> DB
```

## Sequential Approval Sequence Diagram
```mermaid
sequenceDiagram
    participant S as Staff
    participant API as Express API
    participant DB as MongoDB
    participant M as Manager
    participant A as Admin

    S->>API: POST /api/v1/leaves
    API->>DB: Reserve pendingDays & create LeaveRequest (Stage 1)
    M->>API: POST /api/v1/approvals/:id/approve
    API->>DB: Advance to Stage 2 (Optimistic Lock)
    A->>API: POST /api/v1/approvals/:id/approve
    API->>DB: Mark APPROVED & reconcile usedDays
```
