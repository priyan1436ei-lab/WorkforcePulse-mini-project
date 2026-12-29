import mongoose, { Schema, Document } from 'mongoose';

export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export interface ILeaveRequest extends Document {
  userId: mongoose.Types.ObjectId;
  employeeId: string;
  employeeName: string;
  departmentId: mongoose.Types.ObjectId;
  leaveType: string;
  startDate: Date;
  endDate: Date;
  durationDays: number;
  reason: string;
  appliedAt: Date;
  currentStage: number;
  totalStages: number;
  status: LeaveStatus;
  rejectionReason?: string;
  latestComment?: string;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

const leaveRequestSchema = new Schema<ILeaveRequest>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    employeeId: { type: String, required: true },
    employeeName: { type: String, required: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true },
    leaveType: { type: String, required: true, trim: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    durationDays: { type: Number, required: true, min: 0.5 },
    reason: { type: String, required: true, trim: true },
    appliedAt: { type: Date, default: Date.now },
    currentStage: { type: Number, required: true, default: 1 },
    totalStages: { type: Number, required: true, default: 2 },
    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'],
      default: 'PENDING',
    },
    rejectionReason: { type: String, trim: true },
    latestComment: { type: String, trim: true },
    version: { type: Number, default: 0 },
  },
  { timestamps: true }
);

leaveRequestSchema.index({ userId: 1, startDate: 1, endDate: 1 });
leaveRequestSchema.index({ departmentId: 1, status: 1 });
leaveRequestSchema.index({ status: 1, currentStage: 1 });

export const LeaveRequest = mongoose.model<ILeaveRequest>('LeaveRequest', leaveRequestSchema);
