import { Router, Response } from 'express';
import { z } from 'zod';
import { authenticate, authorizeRoles, AuthRequest } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { asyncHandler } from '../middleware/errorHandler';
import { processApprovalAction } from '../services/approvalService';
import { LeaveRequest } from '../models/LeaveRequest';
import { ApprovalHistory } from '../models/ApprovalHistory';

const router = Router();

const decisionSchema = z.object({
  comment: z.string().max(500).optional(),
});

router.get('/pending', authenticate, authorizeRoles('MANAGER', 'ADMIN'), async (req: AuthRequest, res: Response) => {
  const filter: Record<string, unknown> = { status: 'PENDING' };
  if (req.user!.role === 'MANAGER') {
    filter.departmentId = req.user!.departmentId;
  }

  const items = await LeaveRequest.find(filter)
    .populate('departmentId', 'name code')
    .sort({ appliedAt: 1 })
    .lean();

  res.json({ success: true, data: items });
});

router.post(
  '/:id/approve',
  authenticate,
  authorizeRoles('MANAGER', 'ADMIN'),
  validateBody(decisionSchema),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const updated = await processApprovalAction(req.user!, String(req.params.id), 'APPROVED', req.body.comment);
    res.json({ success: true, data: updated });
  })
);

router.post(
  '/:id/reject',
  authenticate,
  authorizeRoles('MANAGER', 'ADMIN'),
  validateBody(decisionSchema),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const updated = await processApprovalAction(req.user!, String(req.params.id), 'REJECTED', req.body.comment);
    res.json({ success: true, data: updated });
  })
);

router.get('/:id/history', authenticate, async (req: AuthRequest, res: Response) => {
  const history = await ApprovalHistory.find({ leaveRequestId: req.params.id })
    .sort({ stageOrder: 1, actionAt: 1 })
    .lean();
  res.json({ success: true, data: history });
});

export default router;
