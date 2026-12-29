import { Router, Response } from 'express';
import bcrypt from 'bcrypt';
import { z } from 'zod';
import { authenticate, authorizeRoles, AuthRequest } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { User } from '../models/User';
import { Department } from '../models/Department';
import { Skill } from '../models/Skill';
import { recordAuditLog } from '../utils/audit';

export const employeeRouter = Router();

const createEmployeeSchema = z.object({
  employeeId: z.string().min(2),
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
  role: z.enum(['STAFF', 'MANAGER', 'ADMIN']),
  departmentId: z.string().min(1),
  skills: z.array(z.string()).optional(),
  weeklyCapacityHours: z.number().min(1).max(80).optional(),
});

employeeRouter.get('/', authenticate, authorizeRoles('MANAGER', 'ADMIN'), async (req: AuthRequest, res: Response) => {
  const filter: Record<string, unknown> = {};
  if (req.user!.role === 'MANAGER') {
    filter.departmentId = req.user!.departmentId;
  } else if (req.query.departmentId) {
    filter.departmentId = req.query.departmentId;
  }
  if (req.query.search) {
    filter.name = { $regex: String(req.query.search), $options: 'i' };
  }

  const users = await User.find(filter)
    .populate('departmentId', 'name code')
    .populate('skills', 'name code')
    .sort({ name: 1 })
    .lean();

  res.json({ success: true, data: users });
});

employeeRouter.post(
  '/',
  authenticate,
  authorizeRoles('ADMIN'),
  validateBody(createEmployeeSchema),
  async (req: AuthRequest, res: Response) => {
    const body = req.body as z.infer<typeof createEmployeeSchema>;
    const passwordHash = await bcrypt.hash(body.password, 10);
    const user = await User.create({
      employeeId: body.employeeId,
      name: body.name,
      email: body.email.toLowerCase(),
      passwordHash,
      role: body.role,
      departmentId: body.departmentId,
      skills: body.skills || [],
      weeklyCapacityHours: body.weeklyCapacityHours || 40,
    });

    await recordAuditLog({
      actor: req.user,
      action: 'EMPLOYEE_CREATED',
      resourceType: 'User',
      resourceId: user._id.toString(),
    });

    res.status(201).json({ success: true, data: user });
  }
);

employeeRouter.get('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  if (req.user!.role === 'STAFF' && req.params.id !== req.user!.id) {
    res.status(403).json({ success: false, message: 'Forbidden' });
    return;
  }
  const user = await User.findById(req.params.id)
    .populate('departmentId', 'name code')
    .populate('skills', 'name code')
    .lean();
  if (!user) {
    res.status(404).json({ success: false, message: 'Employee not found' });
    return;
  }
  res.json({ success: true, data: user });
});

employeeRouter.patch('/:id', authenticate, authorizeRoles('ADMIN'), async (req: AuthRequest, res: Response) => {
  const allowed = ['name', 'role', 'departmentId', 'skills', 'weeklyCapacityHours', 'isActive'];
  const updates: Record<string, unknown> = {};
  for (const k of allowed) {
    if (req.body[k] !== undefined) updates[k] = req.body[k];
  }
  const user = await User.findByIdAndUpdate(req.params.id, updates, { new: true });
  if (!user) {
    res.status(404).json({ success: false, message: 'Employee not found' });
    return;
  }
  await recordAuditLog({
    actor: req.user,
    action: 'EMPLOYEE_UPDATED',
    resourceType: 'User',
    resourceId: user._id.toString(),
    details: updates,
  });
  res.json({ success: true, data: user });
});

export const departmentRouter = Router();

departmentRouter.get('/', authenticate, async (_req: AuthRequest, res: Response) => {
  const depts = await Department.find().populate('managerId', 'name email').sort({ name: 1 }).lean();
  res.json({ success: true, data: depts });
});

departmentRouter.post('/', authenticate, authorizeRoles('ADMIN'), async (req: AuthRequest, res: Response) => {
  const dept = await Department.create(req.body);
  await recordAuditLog({
    actor: req.user,
    action: 'DEPARTMENT_CREATED',
    resourceType: 'Department',
    resourceId: dept._id.toString(),
  });
  res.status(201).json({ success: true, data: dept });
});

departmentRouter.patch('/:id', authenticate, authorizeRoles('ADMIN'), async (req: AuthRequest, res: Response) => {
  const dept = await Department.findByIdAndUpdate(req.params.id, req.body, { new: true });
  if (!dept) {
    res.status(404).json({ success: false, message: 'Department not found' });
    return;
  }
  res.json({ success: true, data: dept });
});

export const skillRouter = Router();

skillRouter.get('/', authenticate, async (_req: AuthRequest, res: Response) => {
  const skills = await Skill.find().sort({ name: 1 }).lean();
  res.json({ success: true, data: skills });
});

skillRouter.post('/', authenticate, authorizeRoles('ADMIN'), async (req: AuthRequest, res: Response) => {
  const skill = await Skill.create(req.body);
  res.status(201).json({ success: true, data: skill });
});
