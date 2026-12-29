import mongoose from 'mongoose';
import { LeavePolicy } from '../models/LeavePolicy';
import { LeaveBalance } from '../models/LeaveBalance';
import { LeaveRequest } from '../models/LeaveRequest';
import { ApprovalWorkflow } from '../models/ApprovalWorkflow';
import { ApprovalHistory } from '../models/ApprovalHistory';
import { SystemSetting } from '../models/SystemSetting';
import { AppError } from '../middleware/errorHandler';
import { AuthUser } from '../middleware/auth';
import { calculateWorkingDays, normalizeUtcDate } from '../utils/dateUtils';
import { recordAuditLog } from '../utils/audit';

export async function submitLeaveRequest(
  user: AuthUser,
  input: { leaveType: string; startDate: string; endDate: string; reason: string }
) {
  const start = normalizeUtcDate(input.startDate);
  const end = normalizeUtcDate(input.endDate);

  if (end < start) {
    throw new AppError('End date must be on or after start date', 400);
  }

  const policy = await LeavePolicy.findOne({ leaveType: input.leaveType, isActive: true });
  if (!policy) {
    throw new AppError(
      `Configuration warning: Leave policy for "${input.leaveType}" is not configured.`,
      400
    );
  }

  const settings = await SystemSetting.findOne({ key: 'GLOBAL_SETTINGS' });
  const workingDays = settings?.workingDays ?? [1, 2, 3, 4, 5];
  const holidays = settings?.holidays ?? [];

  const durationDays = calculateWorkingDays(start, end, workingDays, holidays);
  if (durationDays <= 0) {
    throw new AppError('Selected date range contains no working days', 400);
  }

  if (durationDays > policy.maxConsecutiveDays) {
    throw new AppError(
      `Requested duration (${durationDays} days) exceeds policy maximum (${policy.maxConsecutiveDays} days)`,
      400
    );
  }

  // Overlapping & duplicate leave detection
  const overlapping = await LeaveRequest.findOne({
    userId: user.id,
    status: { $in: ['PENDING', 'APPROVED'] },
    startDate: { $lte: end },
    endDate: { $gte: start },
  });

  if (overlapping) {
    throw new AppError(
      `Overlapping or duplicate leave request exists (${overlapping.startDate.toISOString().slice(0, 10)} to ${overlapping.endDate.toISOString().slice(0, 10)})`,
      409
    );
  }

  const year = start.getUTCFullYear();
  const balance = await LeaveBalance.findOne({
    userId: user.id,
    leaveType: input.leaveType,
    year,
  });

  if (!balance) {
    throw new AppError(
      `Configuration warning: Leave balance for "${input.leaveType}" (${year}) is not initialized.`,
      400
    );
  }

  const available = balance.allocatedDays - balance.usedDays - balance.pendingDays;
  if (available < durationDays) {
    throw new AppError(
      `Insufficient leave balance. Available: ${available} days, Requested: ${durationDays} days`,
      400
    );
  }

  // Find department-specific or default approval workflow
  const workflow =
    (await ApprovalWorkflow.findOne({ departmentId: user.departmentId, isActive: true })) ||
    (await ApprovalWorkflow.findOne({ isDefault: true, isActive: true }));

  if (!workflow || workflow.stages.length === 0) {
    throw new AppError(
      'Configuration warning: No active approval workflow is configured for this department.',
      400
    );
  }

  // Reserve pending balance atomically
  const updatedBalance = await LeaveBalance.findOneAndUpdate(
    {
      _id: balance._id,
      $expr: {
        $gte: [{ $subtract: ['$allocatedDays', { $add: ['$usedDays', '$pendingDays'] }] }, durationDays],
      },
    },
    { $inc: { pendingDays: durationDays } },
    { new: true }
  );

  if (!updatedBalance) {
    throw new AppError('Insufficient leave balance due to concurrent update', 409);
  }

  const leaveRequest = await LeaveRequest.create({
    userId: user.id,
    employeeId: user.employeeId,
    employeeName: user.name,
    departmentId: user.departmentId,
    leaveType: input.leaveType,
    startDate: start,
    endDate: end,
    durationDays,
    reason: input.reason,
    currentStage: 1,
    totalStages: workflow.stages.length,
    status: 'PENDING',
  });

  await recordAuditLog({
    actor: user,
    action: 'LEAVE_SUBMITTED',
    resourceType: 'LeaveRequest',
    resourceId: leaveRequest._id.toString(),
    details: { leaveType: input.leaveType, durationDays, startDate: start, endDate: end },
  });

  return leaveRequest;
}

export async function cancelLeaveRequest(user: AuthUser, leaveRequestId: string) {
  const leave = await LeaveRequest.findById(leaveRequestId);
  if (!leave) throw new AppError('Leave request not found', 404);
  if (leave.userId.toString() !== user.id) {
    throw new AppError('You can only cancel your own leave requests', 403);
  }
  if (leave.status !== 'PENDING') {
    throw new AppError('Only pending leave requests can be cancelled', 400);
  }

  const updated = await LeaveRequest.findOneAndUpdate(
    { _id: leave._id, status: 'PENDING', version: leave.version },
    { $set: { status: 'CANCELLED' }, $inc: { version: 1 } },
    { new: true }
  );

  if (!updated) {
    throw new AppError('Leave request was already modified concurrently', 409);
  }

  await LeaveBalance.findOneAndUpdate(
    {
      userId: leave.userId,
      leaveType: leave.leaveType,
      year: leave.startDate.getUTCFullYear(),
    },
    { $inc: { pendingDays: -leave.durationDays } }
  );

  await ApprovalHistory.create({
    leaveRequestId: leave._id,
    stageOrder: leave.currentStage,
    stageName: 'Applicant Cancellation',
    approverId: new mongoose.Types.ObjectId(user.id),
    approverName: user.name,
    approverRole: user.role,
    action: 'CANCELLED',
    comment: 'Cancelled by applicant',
  });

  await recordAuditLog({
    actor: user,
    action: 'LEAVE_CANCELLED',
    resourceType: 'LeaveRequest',
    resourceId: leave._id.toString(),
  });

  return updated;
}
