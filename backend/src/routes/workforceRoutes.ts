import { Router, Response } from 'express';
import { authenticate, authorizeRoles, AuthRequest } from '../middleware/auth';
import {
  getDepartmentCoverage,
  loadDepartmentEngineContext,
  evaluateEmployeeAvailability,
  detectShiftConflicts,
  evaluateWorkloadFairness,
  recommendReplacements,
  optimiseShiftAllocations,
  runWhatIfSimulation,
} from '../services/workforceService';
import { buildShiftDateTimeRange } from '../utils/dateUtils';
import { LeaveRequest } from '../models/LeaveRequest';

const router = Router();

function resolveDept(req: AuthRequest): string {
  if (req.user!.role === 'ADMIN' && req.query.departmentId) {
    return String(req.query.departmentId);
  }
  if (req.user!.role === 'ADMIN' && req.body?.departmentId) {
    return String(req.body.departmentId);
  }
  return req.user!.departmentId;
}

router.get('/coverage', authenticate, authorizeRoles('MANAGER', 'ADMIN'), async (req: AuthRequest, res: Response) => {
  const departmentId = resolveDept(req);
  const dateStr = String(req.query.date || new Date().toISOString().slice(0, 10));
  const data = await getDepartmentCoverage(departmentId, dateStr);
  res.json({ success: true, data });
});

router.get('/availability', authenticate, authorizeRoles('MANAGER', 'ADMIN'), async (req: AuthRequest, res: Response) => {
  const departmentId = resolveDept(req);
  const dateStr = String(req.query.date || new Date().toISOString().slice(0, 10));
  const ctx = await loadDepartmentEngineContext(departmentId, dateStr);

  const shiftId = req.query.shiftId ? String(req.query.shiftId) : ctx.shifts[0]?.id;
  const shift = ctx.shifts.find((s) => s.id === shiftId);
  if (!shift) {
    res.json({ success: true, data: [] });
    return;
  }

  const { startDateTime, endDateTime } = buildShiftDateTimeRange(
    ctx.targetDate,
    shift.startTime,
    shift.endTime,
    shift.isOvernight
  );

  const availability = evaluateEmployeeAvailability({
    employees: ctx.employees,
    shift,
    shiftStart: startDateTime,
    shiftEnd: endDateTime,
    approvedLeaves: ctx.approvedLeaves,
    assignments: ctx.assignments,
    availabilityRules: ctx.availRules,
    minRestHours: ctx.minRestHours,
    weekStart: ctx.weekStart,
    weekEnd: ctx.weekEnd,
  });

  res.json({ success: true, data: availability, shift });
});

router.get('/workload', authenticate, authorizeRoles('MANAGER', 'ADMIN'), async (req: AuthRequest, res: Response) => {
  const departmentId = resolveDept(req);
  const dateStr = String(req.query.date || new Date().toISOString().slice(0, 10));
  const ctx = await loadDepartmentEngineContext(departmentId, dateStr);

  const fairness = evaluateWorkloadFairness({
    employees: ctx.employees,
    assignments: ctx.assignments,
  });

  res.json({ success: true, data: fairness });
});

router.get('/conflicts', authenticate, authorizeRoles('MANAGER', 'ADMIN'), async (req: AuthRequest, res: Response) => {
  const departmentId = resolveDept(req);
  const dateStr = String(req.query.date || new Date().toISOString().slice(0, 10));
  const ctx = await loadDepartmentEngineContext(departmentId, dateStr);

  const conflicts = detectShiftConflicts({
    employees: ctx.employees,
    shifts: ctx.shifts,
    assignments: ctx.assignments,
    approvedLeaves: ctx.approvedLeaves,
    minRestHours: ctx.minRestHours,
  });

  res.json({ success: true, data: conflicts });
});

router.post('/recommend', authenticate, authorizeRoles('MANAGER', 'ADMIN'), async (req: AuthRequest, res: Response) => {
  const departmentId = resolveDept(req);
  const dateStr = String(req.body.date || new Date().toISOString().slice(0, 10));
  const ctx = await loadDepartmentEngineContext(departmentId, dateStr);

  const results = ctx.shifts.map((shift) => {
    const { startDateTime, endDateTime } = buildShiftDateTimeRange(
      ctx.targetDate,
      shift.startTime,
      shift.endTime,
      shift.isOvernight
    );
    const cov = getShiftShortage(ctx, shift.id, startDateTime, endDateTime);
    return recommendReplacements({
      employees: ctx.employees,
      shift,
      shiftStart: startDateTime,
      shiftEnd: endDateTime,
      shortageCount: cov,
      approvedLeaves: ctx.approvedLeaves,
      assignments: ctx.assignments,
      availabilityRules: ctx.availRules,
      minRestHours: ctx.minRestHours,
      weekStart: ctx.weekStart,
      weekEnd: ctx.weekEnd,
    });
  });

  res.json({ success: true, data: results });
});

function getShiftShortage(
  ctx: Awaited<ReturnType<typeof loadDepartmentEngineContext>>,
  shiftId: string,
  startDateTime: Date,
  endDateTime: Date
): number {
  const required = ctx.reqMap.get(shiftId) ?? 0;
  if (required === 0) return 0;
  const assigned = ctx.assignments.filter(
    (a) =>
      a.shiftId === shiftId &&
      a.startDateTime.getTime() === startDateTime.getTime() &&
      a.endDateTime.getTime() === endDateTime.getTime()
  ).length;
  return Math.max(0, required - assigned);
}

router.post('/optimise', authenticate, authorizeRoles('MANAGER', 'ADMIN'), async (req: AuthRequest, res: Response) => {
  const departmentId = resolveDept(req);
  const dateStr = String(req.body.date || new Date().toISOString().slice(0, 10));
  const ctx = await loadDepartmentEngineContext(departmentId, dateStr);

  const demands = ctx.shifts
    .map((shift) => {
      const { startDateTime, endDateTime } = buildShiftDateTimeRange(
        ctx.targetDate,
        shift.startTime,
        shift.endTime,
        shift.isOvernight
      );
      const shortageCount = getShiftShortage(ctx, shift.id, startDateTime, endDateTime);
      return { shift, date: ctx.targetDate, shiftStart: startDateTime, shiftEnd: endDateTime, shortageCount };
    })
    .filter((d) => d.shortageCount > 0);

  const result = optimiseShiftAllocations({
    demands,
    employees: ctx.employees,
    approvedLeaves: ctx.approvedLeaves,
    existingAssignments: ctx.assignments,
    availabilityRules: ctx.availRules,
    minRestHours: ctx.minRestHours,
    weekStart: ctx.weekStart,
    weekEnd: ctx.weekEnd,
  });

  res.json({ success: true, data: result });
});

router.post('/simulate', authenticate, authorizeRoles('MANAGER', 'ADMIN'), async (req: AuthRequest, res: Response) => {
  const departmentId = resolveDept(req);
  const dateStr = String(req.body.date || new Date().toISOString().slice(0, 10));
  const leaveIds: string[] = Array.isArray(req.body.leaveRequestIds) ? req.body.leaveRequestIds : [];

  const ctx = await loadDepartmentEngineContext(departmentId, dateStr);

  const pendingDocs =
    leaveIds.length > 0
      ? await LeaveRequest.find({ _id: { $in: leaveIds }, departmentId }).lean()
      : [];

  const simulatedPendingLeaves = pendingDocs.map((l) => ({
    id: l._id.toString(),
    userId: l.userId.toString(),
    startDate: l.startDate,
    endDate: l.endDate,
    status: l.status,
  }));

  const shiftsInput = ctx.shifts.map((shift) => {
    const { startDateTime, endDateTime } = buildShiftDateTimeRange(
      ctx.targetDate,
      shift.startTime,
      shift.endTime,
      shift.isOvernight
    );
    return {
      shift,
      date: ctx.targetDate,
      shiftStart: startDateTime,
      shiftEnd: endDateTime,
      requiredStaff: ctx.reqMap.get(shift.id) ?? 0,
    };
  });

  const simulation = runWhatIfSimulation({
    shiftsInput,
    employees: ctx.employees,
    approvedLeaves: ctx.approvedLeaves,
    simulatedPendingLeaves,
    assignments: ctx.assignments,
    availabilityRules: ctx.availRules,
    minRestHours: ctx.minRestHours,
    weekStart: ctx.weekStart,
    weekEnd: ctx.weekEnd,
  });

  res.json({ success: true, data: simulation });
});

export default router;
