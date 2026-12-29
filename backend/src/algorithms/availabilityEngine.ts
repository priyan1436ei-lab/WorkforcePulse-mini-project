import { intervalsOverlap } from '../utils/dateUtils';

export interface EngineEmployee {
  id: string;
  employeeId: string;
  name: string;
  departmentId: string;
  skills: string[];
  weeklyCapacityHours: number;
  isActive: boolean;
}

export interface EngineShift {
  id: string;
  name: string;
  code: string;
  departmentId: string;
  startTime: string;
  endTime: string;
  durationHours: number;
  isOvernight: boolean;
  requiredSkills: string[];
}

export interface EngineLeave {
  id: string;
  userId: string;
  startDate: Date;
  endDate: Date;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
}

export interface EngineAssignment {
  id: string;
  shiftId: string;
  userId: string;
  departmentId: string;
  date: Date;
  startDateTime: Date;
  endDateTime: Date;
  isAdditionalShift: boolean;
  status: 'SCHEDULED' | 'REPLACED' | 'CANCELLED';
}

export interface EngineAvailabilityRule {
  userId: string;
  dayOfWeek: number;
  isAvailable: boolean;
  maxHoursPerDay: number;
}

export interface AvailabilityResult {
  employee: EngineEmployee;
  isAvailable: boolean;
  reasons: string[];
  currentWeeklyHours: number;
  remainingCapacityHours: number;
}

export function evaluateEmployeeAvailability(params: {
  employees: EngineEmployee[];
  shift: EngineShift;
  shiftStart: Date;
  shiftEnd: Date;
  approvedLeaves: EngineLeave[];
  assignments: EngineAssignment[];
  availabilityRules: EngineAvailabilityRule[];
  minRestHours: number;
  weekStart: Date;
  weekEnd: Date;
}): AvailabilityResult[] {
  const {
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
  } = params;

  const seen = new Set<string>();
  const results: AvailabilityResult[] = [];
  const dayOfWeek = shiftStart.getUTCDay();

  for (const emp of employees) {
    if (seen.has(emp.id)) continue;
    seen.add(emp.id);

    const reasons: string[] = [];

    if (!emp.isActive) {
      reasons.push('Inactive employment status');
    }

    if (emp.departmentId !== shift.departmentId) {
      reasons.push('Not eligible for target department');
    }

    // Required skills check
    const missingSkills = shift.requiredSkills.filter((s) => !emp.skills.includes(s));
    if (missingSkills.length > 0) {
      reasons.push('Missing required shift skills');
    }

    // Approved leave check (never treat pending leave as approved here)
    const onLeave = approvedLeaves.some(
      (l) =>
        l.userId === emp.id &&
        l.status === 'APPROVED' &&
        intervalsOverlap(shiftStart, shiftEnd, l.startDate, new Date(l.endDate.getTime() + 86400000))
    );
    if (onLeave) {
      reasons.push('On approved leave');
    }

    // Working availability rule
    const rule = availabilityRules.find((r) => r.userId === emp.id && r.dayOfWeek === dayOfWeek);
    if (rule && !rule.isAvailable) {
      reasons.push('Marked unavailable on this day of week');
    }

    // Existing shift assignments & rest period
    const empAssignments = assignments.filter((a) => a.userId === emp.id && a.status === 'SCHEDULED');
    const hasOverlap = empAssignments.some((a) =>
      intervalsOverlap(shiftStart, shiftEnd, a.startDateTime, a.endDateTime)
    );
    if (hasOverlap) {
      reasons.push('Overlapping shift assignment');
    }

    const minRestMs = minRestHours * 3600 * 1000;
    const violatesRest = empAssignments.some((a) => {
      const gapBefore = shiftStart.getTime() - a.endDateTime.getTime();
      const gapAfter = a.startDateTime.getTime() - shiftEnd.getTime();
      return (gapBefore >= 0 && gapBefore < minRestMs) || (gapAfter >= 0 && gapAfter < minRestMs);
    });
    if (violatesRest) {
      reasons.push(`Violates minimum ${minRestHours}h rest period`);
    }

    // Weekly working hours
    const weeklyHours = empAssignments
      .filter((a) => a.startDateTime >= weekStart && a.startDateTime <= weekEnd)
      .reduce((sum, a) => sum + (a.endDateTime.getTime() - a.startDateTime.getTime()) / 3600000, 0);

    const remainingCapacityHours = Math.max(0, emp.weeklyCapacityHours - weeklyHours);
    if (weeklyHours + shift.durationHours > emp.weeklyCapacityHours) {
      reasons.push('Exceeds configured weekly working-hour limit');
    }

    results.push({
      employee: emp,
      isAvailable: reasons.length === 0,
      reasons,
      currentWeeklyHours: Number(weeklyHours.toFixed(2)),
      remainingCapacityHours: Number(remainingCapacityHours.toFixed(2)),
    });
  }

  return results;
}
