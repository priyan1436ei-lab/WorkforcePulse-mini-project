import { User } from '../models/User';
import { Shift } from '../models/Shift';
import { ShiftAssignment } from '../models/ShiftAssignment';
import { LeaveRequest } from '../models/LeaveRequest';
import { StaffingRequirement } from '../models/StaffingRequirement';
import { EmployeeAvailability } from '../models/EmployeeAvailability';
import { SystemSetting } from '../models/SystemSetting';
import {
  EngineAssignment,
  EngineAvailabilityRule,
  EngineEmployee,
  EngineLeave,
  EngineShift,
  evaluateEmployeeAvailability,
} from '../algorithms/availabilityEngine';
import { calculateShiftCoverage } from '../algorithms/coverageEngine';
import { detectShiftConflicts } from '../algorithms/conflictEngine';
import { evaluateWorkloadFairness } from '../algorithms/fairnessEngine';
import { recommendReplacements } from '../algorithms/replacementEngine';
import { optimiseShiftAllocations } from '../algorithms/optimisationEngine';
import { runWhatIfSimulation } from '../algorithms/simulationEngine';
import { buildShiftDateTimeRange, normalizeUtcDate } from '../utils/dateUtils';

export async function loadDepartmentEngineContext(departmentId: string, dateStr: string) {
  const targetDate = normalizeUtcDate(dateStr);
  const weekStart = new Date(targetDate);
  weekStart.setUTCDate(weekStart.getUTCDate() - weekStart.getUTCDay());
  const weekEnd = new Date(weekStart);
  weekEnd.setUTCDate(weekEnd.getUTCDate() + 7);

  const [users, shifts, assignments, approvedLeaves, pendingLeaves, requirements, availRules, settings] =
    await Promise.all([
      User.find({ departmentId, role: { $in: ['STAFF', 'MANAGER'] } }).lean(),
      Shift.find({ departmentId, isActive: true }).lean(),
      ShiftAssignment.find({
        departmentId,
        status: 'SCHEDULED',
        startDateTime: { $gte: weekStart, $lte: weekEnd },
      }).lean(),
      LeaveRequest.find({
        departmentId,
        status: 'APPROVED',
        endDate: { $gte: weekStart },
        startDate: { $lte: weekEnd },
      }).lean(),
      LeaveRequest.find({
        departmentId,
        status: 'PENDING',
        endDate: { $gte: weekStart },
        startDate: { $lte: weekEnd },
      }).lean(),
      StaffingRequirement.find({ departmentId, isActive: true }).lean(),
      EmployeeAvailability.find().lean(),
      SystemSetting.findOne({ key: 'GLOBAL_SETTINGS' }).lean(),
    ]);

  const engineEmployees: EngineEmployee[] = users.map((u) => ({
    id: u._id.toString(),
    employeeId: u.employeeId,
    name: u.name,
    departmentId: u.departmentId.toString(),
    skills: (u.skills || []).map((s) => s.toString()),
    weeklyCapacityHours: u.weeklyCapacityHours,
    isActive: u.isActive,
  }));

  const engineShifts: EngineShift[] = shifts.map((s) => ({
    id: s._id.toString(),
    name: s.name,
    code: s.code,
    departmentId: s.departmentId.toString(),
    startTime: s.startTime,
    endTime: s.endTime,
    durationHours: s.durationHours,
    isOvernight: s.isOvernight,
    requiredSkills: (s.requiredSkills || []).map((sk) => sk.toString()),
  }));

  const engineAssignments: EngineAssignment[] = assignments.map((a) => ({
    id: a._id.toString(),
    shiftId: a.shiftId.toString(),
    userId: a.userId.toString(),
    departmentId: a.departmentId.toString(),
    date: a.date,
    startDateTime: a.startDateTime,
    endDateTime: a.endDateTime,
    isAdditionalShift: a.isAdditionalShift,
    status: a.status,
  }));

  const mapLeave = (l: typeof approvedLeaves[number]): EngineLeave => ({
    id: l._id.toString(),
    userId: l.userId.toString(),
    startDate: l.startDate,
    endDate: l.endDate,
    status: l.status,
  });

  const engineApprovedLeaves = approvedLeaves.map(mapLeave);
  const enginePendingLeaves = pendingLeaves.map(mapLeave);

  const engineRules: EngineAvailabilityRule[] = availRules.map((r) => ({
    userId: r.userId.toString(),
    dayOfWeek: r.dayOfWeek,
    isAvailable: r.isAvailable,
    maxHoursPerDay: r.maxHoursPerDay,
  }));

  const reqMap = new Map(requirements.map((r) => [r.shiftId.toString(), r.requiredCount]));

  return {
    targetDate,
    weekStart,
    weekEnd,
    minRestHours: settings?.minRestHoursBetweenShifts ?? 11,
    employees: engineEmployees,
    shifts: engineShifts,
    assignments: engineAssignments,
    approvedLeaves: engineApprovedLeaves,
    pendingLeaves: enginePendingLeaves,
    reqMap,
    availRules: engineRules,
  };
}

export async function getDepartmentCoverage(departmentId: string, dateStr: string) {
  const ctx = await loadDepartmentEngineContext(departmentId, dateStr);

  const shiftCoverages = ctx.shifts.map((shift) => {
    const { startDateTime, endDateTime } = buildShiftDateTimeRange(
      ctx.targetDate,
      shift.startTime,
      shift.endTime,
      shift.isOvernight
    );
    const requiredStaff = ctx.reqMap.get(shift.id) ?? 0;
    return calculateShiftCoverage({
      shift,
      shiftStart: startDateTime,
      shiftEnd: endDateTime,
      requiredStaff,
      assignments: ctx.assignments,
      employees: ctx.employees,
      approvedLeaves: ctx.approvedLeaves,
    });
  });

  const totalRequired = shiftCoverages.reduce((s, c) => s + c.requiredStaff, 0);
  const totalCovered = shiftCoverages.reduce((s, c) => s + c.coveredStaff, 0);
  const totalShortage = shiftCoverages.reduce((s, c) => s + c.shortage, 0);
  const overallCoveragePercentage =
    totalRequired === 0
      ? 100
      : Number(((Math.min(totalCovered, totalRequired) / totalRequired) * 100).toFixed(2));

  return {
    date: ctx.targetDate.toISOString().slice(0, 10),
    departmentId,
    totalStaff: ctx.employees.filter((e) => e.isActive).length,
    staffOnApprovedLeave: new Set(
      ctx.approvedLeaves
        .filter((l) => l.startDate <= ctx.targetDate && l.endDate >= ctx.targetDate)
        .map((l) => l.userId)
    ).size,
    pendingLeaveRequests: ctx.pendingLeaves.length,
    totalRequired,
    totalCovered,
    totalShortage,
    overallCoveragePercentage,
    shifts: shiftCoverages,
  };
}

export {
  evaluateEmployeeAvailability,
  detectShiftConflicts,
  evaluateWorkloadFairness,
  recommendReplacements,
  optimiseShiftAllocations,
  runWhatIfSimulation,
};
