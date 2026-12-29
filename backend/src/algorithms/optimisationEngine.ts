import {
  EngineAssignment,
  EngineAvailabilityRule,
  EngineEmployee,
  EngineLeave,
  EngineShift,
} from './availabilityEngine';
import { recommendReplacements } from './replacementEngine';
import { evaluateWorkloadFairness } from './fairnessEngine';

export interface UncoveredShiftDemand {
  shift: EngineShift;
  date: Date;
  shiftStart: Date;
  shiftEnd: Date;
  shortageCount: number;
}

export interface ProposedAllocation {
  shiftId: string;
  shiftName: string;
  date: string;
  userId: string;
  employeeName: string;
  score: number;
  explanation: string;
}

export interface OptimisationResult {
  status: 'OPTIMAL' | 'FEASIBLE' | 'UNRESOLVED';
  allocations: ProposedAllocation[];
  totalDemand: number;
  filledPositions: number;
  unresolvedPositions: number;
  workloadStdDevBefore: number;
  workloadStdDevAfter: number;
  executionTimeMs: number;
}

export function optimiseShiftAllocations(params: {
  demands: UncoveredShiftDemand[];
  employees: EngineEmployee[];
  approvedLeaves: EngineLeave[];
  existingAssignments: EngineAssignment[];
  availabilityRules: EngineAvailabilityRule[];
  minRestHours: number;
  weekStart: Date;
  weekEnd: Date;
  maxExecutionMs?: number;
}): OptimisationResult {
  const startTime = performance.now();
  const maxExecutionMs = params.maxExecutionMs ?? 2000;

  const workingAssignments: EngineAssignment[] = [...params.existingAssignments];
  const fairnessBefore = evaluateWorkloadFairness({
    employees: params.employees,
    assignments: workingAssignments,
  });

  // Sort demands by fewest eligible candidates first (Most Constrained Variable heuristic)
  const demandsWithCount = params.demands.map((d) => {
    const rec = recommendReplacements({
      employees: params.employees,
      shift: d.shift,
      shiftStart: d.shiftStart,
      shiftEnd: d.shiftEnd,
      shortageCount: d.shortageCount,
      approvedLeaves: params.approvedLeaves,
      assignments: workingAssignments,
      availabilityRules: params.availabilityRules,
      minRestHours: params.minRestHours,
      weekStart: params.weekStart,
      weekEnd: params.weekEnd,
    });
    return { demand: d, candidateCount: rec.candidates.length };
  });

  demandsWithCount.sort((a, b) => a.candidateCount - b.candidateCount);

  const allocations: ProposedAllocation[] = [];
  let totalDemand = 0;
  let filledPositions = 0;

  for (const { demand } of demandsWithCount) {
    if (performance.now() - startTime > maxExecutionMs) {
      break;
    }

    totalDemand += demand.shortageCount;
    let remaining = demand.shortageCount;

    while (remaining > 0) {
      const rec = recommendReplacements({
        employees: params.employees,
        shift: demand.shift,
        shiftStart: demand.shiftStart,
        shiftEnd: demand.shiftEnd,
        shortageCount: remaining,
        approvedLeaves: params.approvedLeaves,
        assignments: workingAssignments,
        availabilityRules: params.availabilityRules,
        minRestHours: params.minRestHours,
        weekStart: params.weekStart,
        weekEnd: params.weekEnd,
      });

      if (rec.candidates.length === 0) break;

      const best = rec.candidates[0];
      allocations.push({
        shiftId: demand.shift.id,
        shiftName: demand.shift.name,
        date: demand.date.toISOString().slice(0, 10),
        userId: best.userId,
        employeeName: best.employeeName,
        score: best.score,
        explanation: best.explanation,
      });

      workingAssignments.push({
        id: `sim-${allocations.length}`,
        shiftId: demand.shift.id,
        userId: best.userId,
        departmentId: demand.shift.departmentId,
        date: demand.date,
        startDateTime: demand.shiftStart,
        endDateTime: demand.shiftEnd,
        isAdditionalShift: true,
        status: 'SCHEDULED',
      });

      filledPositions += 1;
      remaining -= 1;
    }
  }

  const fairnessAfter = evaluateWorkloadFairness({
    employees: params.employees,
    assignments: workingAssignments,
  });

  const unresolvedPositions = Math.max(0, totalDemand - filledPositions);
  const status: OptimisationResult['status'] =
    unresolvedPositions === 0 ? 'FEASIBLE' : filledPositions > 0 ? 'FEASIBLE' : 'UNRESOLVED';

  return {
    status,
    allocations,
    totalDemand,
    filledPositions,
    unresolvedPositions,
    workloadStdDevBefore: fairnessBefore.standardDeviation,
    workloadStdDevAfter: fairnessAfter.standardDeviation,
    executionTimeMs: Number((performance.now() - startTime).toFixed(2)),
  };
}
