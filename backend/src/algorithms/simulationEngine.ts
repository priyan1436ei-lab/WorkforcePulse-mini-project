import {
  EngineAssignment,
  EngineAvailabilityRule,
  EngineEmployee,
  EngineLeave,
  EngineShift,
} from './availabilityEngine';
import { calculateShiftCoverage, CoverageMetrics } from './coverageEngine';
import { detectShiftConflicts, ShiftConflict } from './conflictEngine';
import { evaluateWorkloadFairness, FairnessMetrics } from './fairnessEngine';
import { optimiseShiftAllocations, ProposedAllocation } from './optimisationEngine';

export interface SimulationShiftInput {
  shift: EngineShift;
  date: Date;
  shiftStart: Date;
  shiftEnd: Date;
  requiredStaff: number;
}

export interface SimulationSnapshot {
  coverage: CoverageMetrics[];
  averageCoveragePercentage: number;
  totalShortage: number;
  fairness: FairnessMetrics;
  conflicts: ShiftConflict[];
}

export interface WhatIfSimulationResult {
  beforeLeave: SimulationSnapshot;
  afterLeave: SimulationSnapshot;
  afterReplacement: SimulationSnapshot;
  proposedAllocations: ProposedAllocation[];
  unresolvedPositions: number;
}

function buildSnapshot(params: {
  shiftsInput: SimulationShiftInput[];
  employees: EngineEmployee[];
  leaves: EngineLeave[];
  assignments: EngineAssignment[];
  minRestHours: number;
}): SimulationSnapshot {
  const coverage = params.shiftsInput.map((s) =>
    calculateShiftCoverage({
      shift: s.shift,
      shiftStart: s.shiftStart,
      shiftEnd: s.shiftEnd,
      requiredStaff: s.requiredStaff,
      assignments: params.assignments,
      employees: params.employees,
      approvedLeaves: params.leaves,
    })
  );

  const nonZero = coverage.filter((c) => !c.isZeroRequirement);
  const averageCoveragePercentage =
    nonZero.length > 0
      ? Number((nonZero.reduce((s, c) => s + c.coveragePercentage, 0) / nonZero.length).toFixed(2))
      : 100;
  const totalShortage = coverage.reduce((s, c) => s + c.shortage, 0);

  const fairness = evaluateWorkloadFairness({
    employees: params.employees,
    assignments: params.assignments,
  });

  const conflicts = detectShiftConflicts({
    employees: params.employees,
    shifts: params.shiftsInput.map((s) => s.shift),
    assignments: params.assignments,
    approvedLeaves: params.leaves,
    minRestHours: params.minRestHours,
  });

  return {
    coverage,
    averageCoveragePercentage,
    totalShortage,
    fairness,
    conflicts,
  };
}

export function runWhatIfSimulation(params: {
  shiftsInput: SimulationShiftInput[];
  employees: EngineEmployee[];
  approvedLeaves: EngineLeave[];
  simulatedPendingLeaves: EngineLeave[];
  assignments: EngineAssignment[];
  availabilityRules: EngineAvailabilityRule[];
  minRestHours: number;
  weekStart: Date;
  weekEnd: Date;
}): WhatIfSimulationResult {
  const beforeLeave = buildSnapshot({
    shiftsInput: params.shiftsInput,
    employees: params.employees,
    leaves: params.approvedLeaves,
    assignments: params.assignments,
    minRestHours: params.minRestHours,
  });

  const combinedLeaves: EngineLeave[] = [
    ...params.approvedLeaves,
    ...params.simulatedPendingLeaves.map((l) => ({ ...l, status: 'APPROVED' as const })),
  ];

  const afterLeave = buildSnapshot({
    shiftsInput: params.shiftsInput,
    employees: params.employees,
    leaves: combinedLeaves,
    assignments: params.assignments,
    minRestHours: params.minRestHours,
  });

  const demands = afterLeave.coverage
    .filter((c) => c.shortage > 0)
    .map((c) => {
      const si = params.shiftsInput.find((s) => s.shift.id === c.shiftId)!;
      return {
        shift: si.shift,
        date: si.date,
        shiftStart: si.shiftStart,
        shiftEnd: si.shiftEnd,
        shortageCount: c.shortage,
      };
    });

  const opt = optimiseShiftAllocations({
    demands,
    employees: params.employees,
    approvedLeaves: combinedLeaves,
    existingAssignments: params.assignments,
    availabilityRules: params.availabilityRules,
    minRestHours: params.minRestHours,
    weekStart: params.weekStart,
    weekEnd: params.weekEnd,
  });

  const assignmentsAfterReplacement: EngineAssignment[] = [
    ...params.assignments,
    ...opt.allocations.map((a, idx) => {
      const si = params.shiftsInput.find((s) => s.shift.id === a.shiftId)!;
      return {
        id: `sim-rep-${idx}`,
        shiftId: a.shiftId,
        userId: a.userId,
        departmentId: si.shift.departmentId,
        date: si.date,
        startDateTime: si.shiftStart,
        endDateTime: si.shiftEnd,
        isAdditionalShift: true,
        status: 'SCHEDULED' as const,
      };
    }),
  ];

  const afterReplacement = buildSnapshot({
    shiftsInput: params.shiftsInput,
    employees: params.employees,
    leaves: combinedLeaves,
    assignments: assignmentsAfterReplacement,
    minRestHours: params.minRestHours,
  });

  return {
    beforeLeave,
    afterLeave,
    afterReplacement,
    proposedAllocations: opt.allocations,
    unresolvedPositions: opt.unresolvedPositions,
  };
}
