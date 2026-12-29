import mongoose from 'mongoose';
import { LeaveRequest } from '../models/LeaveRequest';
import { LeaveBalance } from '../models/LeaveBalance';
import { ApprovalWorkflow } from '../models/ApprovalWorkflow';
import { ApprovalHistory } from '../models/ApprovalHistory';
import { AppError } from '../middleware/errorHandler';
import { AuthUser } from '../middleware/auth';
import { recordAuditLog } from '../utils/audit';

export async function processApprovalAction(
  approver: AuthUser,
  leaveRequestId: string,
  action: 'APPROVED' | 'REJECTED',
  comment?: string
) {
  const leave = await LeaveRequest.findById(leaveRequestId);
  if (!leave) throw new AppError('Leave request not found', 404);
  if (leave.status !== 'PENDING') {
    throw new AppError(`Leave request is already ${leave.status}`, 400);
  }

  // Prevent self-approval
  if (leave.userId.toString() === approver.id) {
    throw new AppError('Self-approval is strictly prohibited', 403);
  }

  const workflow =
    (await ApprovalWorkflow.findOne({ departmentId: leave.departmentId, isActive: true })) ||
    (await ApprovalWorkflow.findOne({ isDefault: true, isActive: true }));

  if (!workflow) {
    throw new AppError('Configuration warning: Approval workflow not found', 400);
  }

  const sortedStages = [...workflow.stages].sort((a, b) => a.stageOrder - b.stageOrder);
  const currentStageConfig = sortedStages.find((s) => s.stageOrder === leave.currentStage);

  if (!currentStageConfig) {
    throw new AppError('Invalid approval stage configuration', 400);
  }

  // Check role & department scope
  if (approver.role !== 'ADMIN' && approver.role !== currentStageConfig.approverRole) {
    throw new AppError(
      `Stage ${leave.currentStage} (${currentStageConfig.stageName}) requires role ${currentStageConfig.approverRole}`,
      403
    );
  }

  if (
    currentStageConfig.departmentScoped &&
    approver.role !== 'ADMIN' &&
    leave.departmentId.toString() !== approver.departmentId
  ) {
    throw new AppError('Forbidden: You can only approve requests in your own department', 403);
  }

  // Prevent duplicate approval at the same stage
  const existingStageAction = await ApprovalHistory.findOne({
    leaveRequestId: leave._id,
    stageOrder: leave.currentStage,
    approverId: approver.id,
    action: 'APPROVED',
  });
  if (existingStageAction) {
    throw new AppError('Duplicate approval at the same stage is not permitted', 409);
  }

  const isFinalStage = leave.currentStage >= leave.totalStages;
  const nextStatus = action === 'REJECTED' ? 'REJECTED' : isFinalStage ? 'APPROVED' : 'PENDING';
  const nextStage = action === 'APPROVED' && !isFinalStage ? leave.currentStage + 1 : leave.currentStage;

  // Optimistic concurrency control using version
  const updatedLeave = await LeaveRequest.findOneAndUpdate(
    { _id: leave._id, status: 'PENDING', currentStage: leave.currentStage, version: leave.version },
    {
      $set: {
        status: nextStatus,
        currentStage: nextStage,
        latestComment: comment || leave.latestComment,
        ...(action === 'REJECTED' ? { rejectionReason: comment || 'Rejected by approver' } : {}),
      },
      $inc: { version: 1 },
    },
    { new: true }
  );

  if (!updatedLeave) {
    throw new AppError('Concurrent approval detected. Please refresh and try again.', 409);
  }

  await ApprovalHistory.create({
    leaveRequestId: leave._id,
    stageOrder: leave.currentStage,
    stageName: currentStageConfig.stageName,
    approverId: new mongoose.Types.ObjectId(approver.id),
    approverName: approver.name,
    approverRole: approver.role,
    action,
    comment,
  });

  // Reconcile leave balance on final decision
  const year = leave.startDate.getUTCFullYear();
  if (nextStatus === 'APPROVED') {
    await LeaveBalance.findOneAndUpdate(
      { userId: leave.userId, leaveType: leave.leaveType, year },
      { $inc: { pendingDays: -leave.durationDays, usedDays: leave.durationDays } }
    );
  } else if (nextStatus === 'REJECTED') {
    await LeaveBalance.findOneAndUpdate(
      { userId: leave.userId, leaveType: leave.leaveType, year },
      { $inc: { pendingDays: -leave.durationDays } }
    );
  }

  await recordAuditLog({
    actor: approver,
    action: `LEAVE_${action}`,
    resourceType: 'LeaveRequest',
    resourceId: leave._id.toString(),
    details: { stage: leave.currentStage, nextStatus, comment },
  });

  return updatedLeave;
}
