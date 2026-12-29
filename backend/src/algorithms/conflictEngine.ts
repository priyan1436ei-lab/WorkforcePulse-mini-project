import { EngineAssignment, EngineEmployee, EngineLeave, EngineShift } from './availabilityEngine';
import { intervalsOverlap } from '../utils/dateUtils';

export type ConflictType =
  | 'OVERLAPPING_SHIFT'
  | 'DUPLICATE_ASSIGNMENT'
  | 'LEAVE_SHIFT_OVERLAP'
  | 'UNAVAILABLE_EMPLOYEE'
  | 'SKILL_MISMATCH'
  | 'WEEKLY_HOUR_VIOLATION'
  | 'REST_PERIOD_VIOLATION'
  | 'OVERNIGHT_SHIFT_CONFLICT';

export interface ShiftConflict {
  type: ConflictType;
  userId: string;
  employeeName: string;
  shiftId: string;
  assignmentId?: string;
  description: string;
  severity: 'HIGH' | 'MEDIUM';
}

export function detectShiftConflicts(params: {
  employees: EngineEmployee[];
  shifts: EngineShift[];
  assignments: EngineAssignment[];
  approvedLeaves: EngineLeave[];
  minRestHours: number;
}): ShiftConflict[] {
  const { employees, shifts, assignments, approvedLeaves, minRestHours } = params;
  const conflicts: ShiftConflict[] = [];
  const empMap = new Map(employees.map((e) => [e.id, e]));
  const shiftMap = new Map(shifts.map((s) => [s.id, s]));

  const activeAssignments = assignments.filter((a) => a.status === 'SCHEDULED');

  // Group by user
  const byUser = new Map<string, EngineAssignment[]>();
  for (const a of activeAssignments) {
    const list = byUser.get(a.userId) || [];
    list.push(a);
    byUser.set(a.userId, list);
  }

  for (const [userId, userAssignments] of byUser.entries()) {
    const emp = empMap.get(userId);
    const empName = emp?.name || 'Unknown Employee';

    if (!emp || !emp.isActive) {
      for (const a of userAssignments) {
        conflicts.push({
          type: 'UNAVAILABLE_EMPLOYEE',
          userId,
          employeeName: empName,
          shiftId: a.shiftId,
          assignmentId: a.id,
          description: 'Assigned employee is inactive or unavailable',
          severity: 'HIGH',
        });
      }
      continue;
    }

    const sorted = [...userAssignments].sort(
      (a, b) => a.startDateTime.getTime() - b.startDateTime.getTime()
    );

    let totalHours = 0;
    for (let i = 0; i < sorted.length; i++) {
      const curr = sorted[i];
      const shift = shiftMap.get(curr.shiftId);
      const durHours = (curr.endDateTime.getTime() - curr.startDateTime.getTime()) / 3600000;
      totalHours += durHours;

      // Skill mismatch
      if (shift) {
        const missing = shift.requiredSkills.filter((s) => !emp.skills.includes(s));
        if (missing.length > 0) {
          conflicts.push({
            type: 'SKILL_MISMATCH',
            userId,
            employeeName: empName,
            shiftId: curr.shiftId,
            assignmentId: curr.id,
            description: `Employee lacks required skills for shift ${shift.name}`,
            severity: 'HIGH',
          });
        }
      }

      // Leave overlap
      const leaveOverlap = approvedLeaves.some(
        (l) =>
          l.userId === userId &&
          l.status === 'APPROVED' &&
          intervalsOverlap(
            curr.startDateTime,
            curr.endDateTime,
            l.startDate,
            new Date(l.endDate.getTime() + 86400000)
          )
      );
      if (leaveOverlap) {
        conflicts.push({
          type: 'LEAVE_SHIFT_OVERLAP',
          userId,
          employeeName: empName,
          shiftId: curr.shiftId,
          assignmentId: curr.id,
          description: 'Shift overlaps with approved leave',
          severity: 'HIGH',
        });
      }

      // Pairwise overlap, duplicate, overnight & rest period
      for (let j = i + 1; j < sorted.length; j++) {
        const next = sorted[j];
        if (intervalsOverlap(curr.startDateTime, curr.endDateTime, next.startDateTime, next.endDateTime)) {
          const isDuplicate =
            curr.shiftId === next.shiftId &&
            curr.startDateTime.getTime() === next.startDateTime.getTime();
          const currShift = shiftMap.get(curr.shiftId);
          conflicts.push({
            type: isDuplicate
              ? 'DUPLICATE_ASSIGNMENT'
              : currShift?.isOvernight
                ? 'OVERNIGHT_SHIFT_CONFLICT'
                : 'OVERLAPPING_SHIFT',
            userId,
            employeeName: empName,
            shiftId: next.shiftId,
            assignmentId: next.id,
            description: isDuplicate
              ? 'Duplicate assignment to the same shift'
              : currShift?.isOvernight
                ? 'Overnight shift overlaps with subsequent shift'
                : 'Overlapping shift assignments',
            severity: 'HIGH',
          });
        } else {
          const gapHours = (next.startDateTime.getTime() - curr.endDateTime.getTime()) / 3600000;
          if (gapHours >= 0 && gapHours < minRestHours) {
            conflicts.push({
              type: 'REST_PERIOD_VIOLATION',
              userId,
              employeeName: empName,
              shiftId: next.shiftId,
              assignmentId: next.id,
              description: `Rest period (${gapHours.toFixed(1)}h) is below minimum ${minRestHours}h`,
              severity: 'MEDIUM',
            });
          }
        }
      }
    }

    if (totalHours > emp.weeklyCapacityHours) {
      conflicts.push({
        type: 'WEEKLY_HOUR_VIOLATION',
        userId,
        employeeName: empName,
        shiftId: sorted[sorted.length - 1].shiftId,
        description: `Assigned ${totalHours.toFixed(1)}h exceeds capacity ${emp.weeklyCapacityHours}h`,
        severity: 'MEDIUM',
      });
    }
  }

  return conflicts;
}
