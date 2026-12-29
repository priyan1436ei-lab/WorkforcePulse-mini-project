import { Router, Response } from 'express';
import { authenticate, authorizeRoles, AuthRequest } from '../middleware/auth';
import { Shift } from '../models/Shift';
import { ShiftAssignment } from '../models/ShiftAssignment';
import { StaffingRequirement } from '../models/StaffingRequirement';
import { buildShiftDateTimeRange, normalizeUtcDate } from '../utils/dateUtils';
import { recordAuditLog } from '../utils/audit';

const router = Router();

router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
  const filter: Record<string, unknown> = { isActive: true };
  if (req.user!.role === 'MANAGER') {
    filter.departmentId = req.user!.departmentId;
  } else if (req.query.departmentId) {
    filter.departmentId = req.query.departmentId;
  }

  const shifts = await Shift.find(filter)
    .populate('departmentId', 'name code')
    .populate('requiredSkills', 'name code')
    .lean();
  res.json({ success: true, data: shifts });
});

router.get('/assignments', authenticate, async (req: AuthRequest, res: Response) => {
  const filter: Record<string, unknown> = { status: 'SCHEDULED' };
  if (req.user!.role === 'STAFF' || req.query.mine === 'true') {
    filter.userId = req.user!.id;
  } else if (req.user!.role === 'MANAGER') {
    filter.departmentId = req.user!.departmentId;
  } else if (req.query.departmentId) {
    filter.departmentId = req.query.departmentId;
  }

  if (req.query.date) {
    filter.date = normalizeUtcDate(String(req.query.date));
  }

  const assignments = await ShiftAssignment.find(filter)
    .populate('shiftId', 'name code startTime endTime durationHours isOvernight')
    .populate('userId', 'employeeId name email')
    .populate('departmentId', 'name code')
    .sort({ startDateTime: 1 })
    .lean();

  res.json({ success: true, data: assignments });
});

router.post('/', authenticate, authorizeRoles('ADMIN'), async (req: AuthRequest, res: Response) => {
  const shift = await Shift.create(req.body);
  res.status(201).json({ success: true, data: shift });
});

router.post('/assign', authenticate, authorizeRoles('MANAGER', 'ADMIN'), async (req: AuthRequest, res: Response) => {
  const { shiftId, userId, date, isAdditionalShift } = req.body;
  const shift = await Shift.findById(shiftId);
  if (!shift) {
    res.status(404).json({ success: false, message: 'Shift not found' });
    return;
  }

  if (req.user!.role === 'MANAGER' && shift.departmentId.toString() !== req.user!.departmentId) {
    res.status(403).json({ success: false, message: 'Forbidden: cross-department assignment' });
    return;
  }

  const normDate = normalizeUtcDate(date);
  const { startDateTime, endDateTime } = buildShiftDateTimeRange(
    normDate,
    shift.startTime,
    shift.endTime,
    shift.isOvernight
  );

  const assignment = await ShiftAssignment.create({
    shiftId: shift._id,
    userId,
    departmentId: shift.departmentId,
    date: normDate,
    startDateTime,
    endDateTime,
    isAdditionalShift: Boolean(isAdditionalShift),
    assignedBy: req.user!.id,
  });

  await recordAuditLog({
    actor: req.user,
    action: 'SHIFT_ASSIGNED',
    resourceType: 'ShiftAssignment',
    resourceId: assignment._id.toString(),
    details: { shiftId, userId, date: normDate },
  });

  res.status(201).json({ success: true, data: assignment });
});

router.patch('/:id', authenticate, authorizeRoles('ADMIN'), async (req: AuthRequest, res: Response) => {
  const shift = await Shift.findByIdAndUpdate(req.params.id, req.body, { new: true });
  if (!shift) {
    res.status(404).json({ success: false, message: 'Shift not found' });
    return;
  }
  res.json({ success: true, data: shift });
});

router.get('/requirements', authenticate, async (req: AuthRequest, res: Response) => {
  const filter: Record<string, unknown> = { isActive: true };
  if (req.user!.role === 'MANAGER') filter.departmentId = req.user!.departmentId;
  else if (req.query.departmentId) filter.departmentId = req.query.departmentId;

  const reqs = await StaffingRequirement.find(filter)
    .populate('shiftId', 'name code')
    .populate('departmentId', 'name code')
    .lean();
  res.json({ success: true, data: reqs });
});

router.post('/requirements', authenticate, authorizeRoles('ADMIN'), async (req: AuthRequest, res: Response) => {
  const created = await StaffingRequirement.create(req.body);
  res.status(201).json({ success: true, data: created });
});

export default router;
