import { Router, Response } from 'express';
import { authenticate, authorizeRoles, AuthRequest } from '../middleware/auth';
import { LeaveRequest } from '../models/LeaveRequest';
import {
  getDepartmentCoverage,
  loadDepartmentEngineContext,
  evaluateWorkloadFairness,
  detectShiftConflicts,
} from '../services/workforceService';

const router = Router();

function resolveDept(req: AuthRequest): string {
  if (req.user!.role === 'ADMIN' && req.query.departmentId) {
    return String(req.query.departmentId);
  }
  return req.user!.departmentId;
}

router.get('/leave', authenticate, authorizeRoles('MANAGER', 'ADMIN'), async (req: AuthRequest, res: Response) => {
  const filter: Record<string, unknown> = {};
  if (req.user!.role === 'MANAGER') filter.departmentId = req.user!.departmentId;
  else if (req.query.departmentId) filter.departmentId = req.query.departmentId;

  const [byStatus, byType] = await Promise.all([
    LeaveRequest.aggregate([
      { $match: filter },
      { $group: { _id: '$status', count: { $sum: 1 }, totalDays: { $sum: '$durationDays' } } },
    ]),
    LeaveRequest.aggregate([
      { $match: filter },
      { $group: { _id: '$leaveType', count: { $sum: 1 }, totalDays: { $sum: '$durationDays' } } },
    ]),
  ]);

  res.json({ success: true, data: { byStatus, byType } });
});

router.get('/coverage', authenticate, authorizeRoles('MANAGER', 'ADMIN'), async (req: AuthRequest, res: Response) => {
  const departmentId = resolveDept(req);
  const dateStr = String(req.query.date || new Date().toISOString().slice(0, 10));
  const data = await getDepartmentCoverage(departmentId, dateStr);
  res.json({ success: true, data });
});

router.get('/fairness', authenticate, authorizeRoles('MANAGER', 'ADMIN'), async (req: AuthRequest, res: Response) => {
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

export default router;
