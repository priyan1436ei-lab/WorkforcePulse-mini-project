# WorkforcePulse: Intelligent Workforce Availability and Shift Coverage Optimisation

## Abstract
WorkforcePulse addresses the operational challenge of balancing employee leave approvals with departmental shift coverage and workload fairness. By combining a configurable sequential approval workflow with a deterministic, constraint-based optimisation engine, the system quantifies staffing impact prior to final leave decisions.

## 1. Introduction & Problem Statement
Unplanned or poorly coordinated leave approvals create sudden staffing shortages, schedule conflicts, and inequitable overtime distribution.

## 2. Proposed Methodology
WorkforcePulse models availability, coverage, conflict detection, and fairness as deterministic TypeScript modules operating on live MongoDB records, with non-destructive What-If simulation for approvers.

## 3. Experimental Setup & Actual Results
Using `research/evaluate.ts` on a synthetic 12-employee, 2-shift dataset with unequal initial workloads, the proposed fairness-aware allocation reduced workload standard deviation from `13.7356h` (baseline first-eligible) to `7.7889h` while maintaining 100% coverage in `2.86 ms`.

## 4. Limitations & Conclusion
The current optimisation solver uses a greedy Most-Constrained-Variable heuristic rather than an exact MILP solver; future work can integrate branch-and-bound for global optimality guarantees.
