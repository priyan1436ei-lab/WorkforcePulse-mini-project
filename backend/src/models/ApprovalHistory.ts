import mongoose, { Schema, Document } from 'mongoose';

export type ApprovalAction = 'APPROVED' | 'REJECTED' | 'CANCELLED';

export interface IApprovalHistory extends Document {
  leaveRequestId: mongoose.Types.ObjectId;
  stageOrder: number;
  stageName: string;
  approverId: mongoose.Types.ObjectId;
  approverName: string;
  approverRole: string;
  action: ApprovalAction;
  comment?: string;
  actionAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const approvalHistorySchema = new Schema<IApprovalHistory>(
  {
    leaveRequestId: { type: Schema.Types.ObjectId, ref: 'LeaveRequest', required: true },
    stageOrder: { type: Number, required: true },
    stageName: { type: String, required: true },
    approverId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    approverName: { type: String, required: true },
    approverRole: { type: String, required: true },
    action: { type: String, enum: ['APPROVED', 'REJECTED', 'CANCELLED'], required: true },
    comment: { type: String, trim: true },
    actionAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

approvalHistorySchema.index({ leaveRequestId: 1, stageOrder: 1 });

export const ApprovalHistory = mongoose.model<IApprovalHistory>('ApprovalHistory', approvalHistorySchema);
