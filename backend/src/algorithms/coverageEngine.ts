import { EngineAssignment, EngineEmployee, EngineLeave, EngineShift } from './availabilityEngine';
import { intervalsOverlap } from '../utils/dateUtils';

export interface CoverageMetrics {
  shiftId: string;
  shiftName: string;
  requiredStaff: number;
  assignedStaff: number;
  coveredStaff: number;
  shortage: number;
  coveragePercentage: number;
  isZeroRequirement: boolean;
}

export function calculateShiftCoverage(params: {
  shift: EngineShift;
  shiftStart: Date;
  shiftEnd: Date;
  requiredStaff: number;
  assignments: EngineAssignment[];
  employees: EngineEmployee[];
  approvedLeaves: EngineLeave[];
}): CoverageMetrics {
  const { shift, shiftStart, shiftEnd, requiredStaff, assignments, employees, approvedLeaves } = params;

  const employeeMap = new Map(employees.map((e) => [e.id, e]));
  const scheduledForShift = assignments.filter(
    (a) =>
      a.shiftId === shift.id &&
      a.status === 'SCHEDULED' &&
      intervalsOverlap(shiftStart, shiftEnd, a.startDateTime, a.endDateTime)
  );

  // Deduplicate by userId
  const uniqueAssignedIds = Array.from(new Set(scheduledForShift.map((a) => a.userId)));

  let coveredStaff = 0;
  for (const userId of uniqueAssignedIds) {
    const emp = employeeMap.get(userId);
    if (!emp || !emp.isActive) continue;
    const hasSkills = shift.requiredSkills.every((s) => emp.skills.includes(s));
    if (!hasSkills) continue;

    const onApprovedLeave = approvedLeaves.some(
      (l) =>
        l.userId === userId &&
        l.status === 'APPROVED' &&
        intervalsOverlap(shiftStart, shiftEnd, l.startDate, new Date(l.endDate.getTime() + 86400000))
    );
    if (!onApprovedLeave) {
      coveredStaff += 1;
    }
  }

  if (requiredStaff === 0) {
    return {
      shiftId: shift.id,
      shiftName: shift.name,
      requiredStaff: 0,
      assignedStaff: uniqueAssignedIds.length,
      coveredStaff,
      shortage: 0,
      coveragePercentage: 100,
      isZeroRequirement: true,
    };
  }

  const shortage = Math.max(0, requiredStaff - coveredStaff);
  const coveragePercentage = Number(
    ((Math.min(coveredStaff, requiredStaff) / requiredStaff) * 100).toFixed(2)
  );

  return {
    shiftId: shift.id,
    shiftName: shift.name,
    requiredStaff,
    assignedStaff: uniqueAssignedIds.length,
    coveredStaff,
    shortage,
    coveragePercentage,
    isZeroRequirement: false,
  };
}
