import {
  EngineAssignment,
  EngineAvailabilityRule,
  EngineEmployee,
  EngineLeave,
  EngineShift,
  evaluateEmployeeAvailability,
} from './availabilityEngine';
import { evaluateWorkloadFairness } from './fairnessEngine';

export interface ReplacementCandidate {
  userId: string;
  employeeId: string;
  employeeName: string;
  score: number;
  currentWeeklyHours: number;
  remainingCapacityHours: number;
  additionalShiftsCount: number;
  capacityAdjustedRatio: number;
  explanation: string;
}

export interface ReplacementRecommendationResult {
  shiftId: string;
  shiftName: string;
  shortageCount: number;
  candidates: ReplacementCandidate[];
  unresolvedShortage: number;
  status: 'FEASIBLE' | 'PARTIAL' | 'UNRESOLVED';
}

export function recommendReplacements(params: {
  employees: EngineEmployee[];
  shift: EngineShift;
  shiftStart: Date;
  shiftEnd: Date;
  shortageCount: number;
  approvedLeaves: EngineLeave[];
  assignments: EngineAssignment[];
  availabilityRules: EngineAvailabilityRule[];
  minRestHours: number;
  weekStart: Date;
  weekEnd: Date;
}): ReplacementRecommendationResult {
  const {
    employees,
    shift,
    shiftStart,
    shiftEnd,
    shortageCount,
    approvedLeaves,
    assignments,
    availabilityRules,
    minRestHours,
    weekStart,
    weekEnd,
  } = params;

  if (shortageCount <= 0) {
    return {
      shiftId: shift.id,
      shiftName: shift.name,
      shortageCount: 0,
      candidates: [],
      unresolvedShortage: 0,
      status: 'FEASIBLE',
    };
  }

  const availability = evaluateEmployeeAvailability({
    employees,
    shift,
    shiftStart,
    shiftEnd,
    approvedLeaves,
    assignments,
    availabilityRules,
    minRestHours,
    weekStart,
    weekEnd,
  });

  const eligible = availability.filter((a) => a.isAvailable);
  const fairness = evaluateWorkloadFairness({ employees, assignments });
  const workloadMap = new Map(fairness.workloads.map((w) => [w.userId, w]));

  const ranked: ReplacementCandidate[] = eligible
    .map((avail) => {
      const w = workloadMap.get(avail.employee.id);
      const ratio = w?.capacityAdjustedRatio ?? 0;
      const addShifts = w?.additionalShifts ?? 0;
      // Lower ratio & fewer additional shifts => higher score
      const score = Number((100 - ratio * 60 - addShifts * 10 + avail.remainingCapacityHours * 0.5).toFixed(2));
      const explanation = `Eligible: has required skills, ${avail.currentWeeklyHours}h/${avail.employee.weeklyCapacityHours}h assigned (${(ratio * 100).toFixed(0)}% capacity), ${addShifts} additional shifts, ${avail.remainingCapacityHours}h remaining.`;

      return {
        userId: avail.employee.id,
        employeeId: avail.employee.employeeId,
        employeeName: avail.employee.name,
        score,
        currentWeeklyHours: avail.currentWeeklyHours,
        remainingCapacityHours: avail.remainingCapacityHours,
        additionalShiftsCount: addShifts,
        capacityAdjustedRatio: ratio,
        explanation,
      };
    })
    .sort((a, b) => b.score - a.score);

  const unresolvedShortage = Math.max(0, shortageCount - ranked.length);
  const status =
    ranked.length === 0 ? 'UNRESOLVED' : ranked.length < shortageCount ? 'PARTIAL' : 'FEASIBLE';

  return {
    shiftId: shift.id,
    shiftName: shift.name,
    shortageCount,
    candidates: ranked,
    unresolvedShortage,
    status,
  };
}
