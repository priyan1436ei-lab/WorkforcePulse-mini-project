import mongoose, { Schema, Document } from 'mongoose';

export interface ILeavePolicy extends Document {
  leaveType: string;
  description?: string;
  annualEntitlementDays: number;
  requiresApproval: boolean;
  minNoticeDays: number;
  maxConsecutiveDays: number;
  allowHalfDay: boolean;
  isDemonstrationPolicy: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const leavePolicySchema = new Schema<ILeavePolicy>(
  {
    leaveType: { type: String, required: true, unique: true, trim: true },
    description: { type: String, trim: true },
    annualEntitlementDays: { type: Number, required: true, min: 0 },
    requiresApproval: { type: Boolean, default: true },
    minNoticeDays: { type: Number, default: 0, min: 0 },
    maxConsecutiveDays: { type: Number, default: 30, min: 1 },
    allowHalfDay: { type: Boolean, default: false },
    isDemonstrationPolicy: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const LeavePolicy = mongoose.model<ILeavePolicy>('LeavePolicy', leavePolicySchema);
