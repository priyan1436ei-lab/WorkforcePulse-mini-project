# Optimisation Algorithms & Baseline Comparison

## Implemented Deterministic Modules (`backend/src/algorithms/`)
1. `availabilityEngine.ts` (Algorithm A): Evaluates active status, department eligibility, required skills, approved leave, weekly capacity, and minimum rest hours.
2. `coverageEngine.ts` (Algorithm B): Computes covered staff, shortage, and coverage percentage with zero-requirement handling.
3. `conflictEngine.ts` (Algorithm C): Detects overlapping shifts, duplicates, leave-shift overlaps, skill mismatches, rest-period violations, and overnight conflicts.
4. `replacementEngine.ts` (Algorithm D): Ranks eligible candidates by capacity-adjusted workload ratio and additional shift count.
5. `fairnessEngine.ts` (Algorithm E): Computes average hours, variance, and standard deviation.
6. `optimisationEngine.ts` (Algorithm F): Most-Constrained-Variable heuristic with bounded execution time.
7. `simulationEngine.ts` (Algorithm G): Non-destructive What-If simulation comparing before-leave, after-leave, and after-replacement states.

## Measured Baseline Comparison (`npm run evaluate`)
| Metric | Baseline (First-Eligible) | Proposed (Constraint + Fairness) |
|---|---|---|
| Filled Positions | 8 | 8 |
| Coverage Percentage | 100% | 100% |
| Workload StdDev | 13.7356h | 7.7889h (down from 11.3137h) |
| Execution Time | 2.08 ms | 2.86 ms |
