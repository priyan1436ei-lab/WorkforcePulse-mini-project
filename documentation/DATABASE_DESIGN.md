# Database Design & ER Diagram

WorkforcePulse uses 15 MongoDB collections managed via Mongoose schemas with unique and compound indexes.

```mermaid
erDiagram
    DEPARTMENT ||--o{ USER : employs
    USER ||--o{ LEAVE_BALANCE : has
    USER ||--o{ LEAVE_REQUEST : submits
    LEAVE_REQUEST ||--o{ APPROVAL_HISTORY : logs
    DEPARTMENT ||--o{ SHIFT : defines
    SHIFT ||--o{ SHIFT_ASSIGNMENT : schedules
    USER ||--o{ SHIFT_ASSIGNMENT : assigned_to
    SHIFT ||--o{ STAFFING_REQUIREMENT : requires
```

## MongoDB Replica Set Note for Transactions
Multi-document ACID transactions in MongoDB require a replica set (`rs.initiate()`). For single-node local development, WorkforcePulse uses atomic `findOneAndUpdate` with optimistic concurrency (`version` field) and `$expr` balance guards.
