import { Router, Response } from 'express';
import { authenticate, authorizeRoles, AuthRequest } from '../middleware/auth';
import { LeavePolicy } from '../models/LeavePolicy';
import { ApprovalWorkflow } from '../models/ApprovalWorkflow';
import { SystemSetting } from '../models/SystemSetting';
import { AuditLog } from '../models/AuditLog';
import { recordAuditLog } from '../utils/audit';

const router = Router();

router.get('/policies', authenticate, async (_req: AuthRequest, res: Response) => {
  const policies = await LeavePolicy.find().sort({ leaveType: 1 }).lean();
  res.json({ success: true, data: policies });
});

router.post('/policies', authenticate, authorizeRoles('ADMIN'), async (req: AuthRequest, res: Response) => {
  const policy = await LeavePolicy.create(req.body);
  await recordAuditLog({
    actor: req.user,
    action: 'POLICY_CREATED',
    resourceType: 'LeavePolicy',
    resourceId: policy._id.toString(),
  });
  res.status(201).json({ success: true, data: policy });
});

router.patch('/policies/:id', authenticate, authorizeRoles('ADMIN'), async (req: AuthRequest, res: Response) => {
  const policy = await LeavePolicy.findByIdAndUpdate(req.params.id, req.body, { new: true });
  res.json({ success: true, data: policy });
});

router.get('/workflows', authenticate, async (_req: AuthRequest, res: Response) => {
  const workflows = await ApprovalWorkflow.find().populate('departmentId', 'name code').lean();
  res.json({ success: true, data: workflows });
});

router.post('/workflows', authenticate, authorizeRoles('ADMIN'), async (req: AuthRequest, res: Response) => {
  const workflow = await ApprovalWorkflow.create(req.body);
  await recordAuditLog({
    actor: req.user,
    action: 'WORKFLOW_CREATED',
    resourceType: 'ApprovalWorkflow',
    resourceId: workflow._id.toString(),
  });
  res.status(201).json({ success: true, data: workflow });
});

router.patch('/workflows/:id', authenticate, authorizeRoles('ADMIN'), async (req: AuthRequest, res: Response) => {
  const workflow = await ApprovalWorkflow.findByIdAndUpdate(req.params.id, req.body, { new: true });
  res.json({ success: true, data: workflow });
});

router.get('/settings', authenticate, async (_req: AuthRequest, res: Response) => {
  const settings = await SystemSetting.findOne({ key: 'GLOBAL_SETTINGS' }).lean();
  res.json({ success: true, data: settings });
});

router.put('/settings', authenticate, authorizeRoles('ADMIN'), async (req: AuthRequest, res: Response) => {
  const settings = await SystemSetting.findOneAndUpdate(
    { key: 'GLOBAL_SETTINGS' },
    { ...req.body, updatedBy: req.user!.id },
    { upsert: true, new: true }
  );
  res.json({ success: true, data: settings });
});

router.get('/audit-logs', authenticate, authorizeRoles('ADMIN'), async (req: AuthRequest, res: Response) => {
  const limit = Math.min(200, Number(req.query.limit || 50));
  const logs = await AuditLog.find().sort({ createdAt: -1 }).limit(limit).lean();
  res.json({ success: true, data: logs });
});

export default router;
