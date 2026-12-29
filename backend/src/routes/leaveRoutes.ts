import { Router, Response } from 'express';
import { z } from 'zod';
import { authenticate, AuthRequest } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { asyncHandler } from '../middleware/errorHandler';
import { submitLeaveRequest, cancelLeaveRequest } from '../services/leaveService';
import { LeaveRequest } from '../models/LeaveRequest';
import { LeaveBalance } from '../models/LeaveBalance';
import { LeavePolicy } from '../models/LeavePolicy';

const router = Router();

const createLeaveSchema = z.object({
  leaveType: z.string().min(1),
  startDate: z.string().min(1),
  endDate: z.string().min(1),
  reason: z.string().min(3).max(500),
});

router.post('/', authenticate, validateBody(createLeaveSchema), asyncHandler(async (req: AuthRequest, res: Response) => {
  const leave = await submitLeaveRequest(req.user!, req.body);
  res.status(201).json({ success: true, data: leave });
}));

router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
  const { status, departmentId, mine, page = '1', limit = '20' } = req.query;
  const filter: Record<string, unknown> = {};

  if (req.user!.role === 'STAFF' || mine === 'true') {
    filter.userId = req.user!.id;
  } else if (req.user!.role === 'MANAGER') {
    filter.departmentId = req.user!.departmentId;
  } else if (departmentId) {
    filter.departmentId = departmentId;
  }

  if (status) filter.status = status;

  const p = Math.max(1, Number(page));
  const l = Math.min(100, Math.max(1, Number(limit)));

  const [items, total] = await Promise.all([
    LeaveRequest.find(filter)
      .populate('departmentId', 'name code')
      .sort({ appliedAt: -1 })
      .skip((p - 1) * l)
      .limit(l)
      .lean(),
    LeaveRequest.countDocuments(filter),
  ]);

  res.json({ success: true, data: items, pagination: { page: p, limit: l, total } });
});

router.get('/balance', authenticate, async (req: AuthRequest, res: Response) => {
  const year = Number(req.query.year || new Date().getUTCFullYear());
  const userId = req.user!.role === 'ADMIN' && req.query.userId ? String(req.query.userId) : req.user!.id;

  const [balances, policies] = await Promise.all([
    LeaveBalance.find({ userId, year }).lean(),
    LeavePolicy.find({ isActive: true }).lean(),
  ]);

  res.json({
    success: true,
    data: balances,
    policiesConfigured: policies.length > 0,
    warning:
      policies.length === 0
        ? 'Configuration warning: No active leave policies configured.'
        : undefined,
  });
});

router.get('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  const leave = await LeaveRequest.findById(req.params.id).populate('departmentId', 'name code').lean();
  if (!leave) {
    res.status(404).json({ success: false, message: 'Leave request not found' });
    return;
  }
  if (
    req.user!.role === 'STAFF' &&
    leave.userId.toString() !== req.user!.id
  ) {
    res.status(403).json({ success: false, message: 'Forbidden' });
    return;
  }
  if (
    req.user!.role === 'MANAGER' &&
    leave.departmentId._id.toString() !== req.user!.departmentId
  ) {
    res.status(403).json({ success: false, message: 'Forbidden' });
    return;
  }
  res.json({ success: true, data: leave });
});

router.post('/:id/cancel', authenticate, asyncHandler(async (req: AuthRequest, res: Response) => {
  const updated = await cancelLeaveRequest(req.user!, String(req.params.id));
  res.json({ success: true, data: updated });
}));

export default router;
