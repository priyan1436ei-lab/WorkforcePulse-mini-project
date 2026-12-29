import mongoose, { Schema, Document } from 'mongoose';

export interface ILeaveBalance extends Document {
  userId: mongoose.Types.ObjectId;
  leaveType: string;
  year: number;
  allocatedDays: number;
  usedDays: number;
  pendingDays: number;
  createdAt: Date;
  updatedAt: Date;
}

const leaveBalanceSchema = new Schema<ILeaveBalance>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    leaveType: { type: String, required: true, trim: true },
    year: { type: Number, required: true },
    allocatedDays: { type: Number, required: true, min: 0 },
    usedDays: { type: Number, required: true, default: 0, min: 0 },
    pendingDays: { type: Number, required: true, default: 0, min: 0 },
  },
  { timestamps: true }
);

leaveBalanceSchema.index({ userId: 1, leaveType: 1, year: 1 }, { unique: true });

export const LeaveBalance = mongoose.model<ILeaveBalance>('LeaveBalance', leaveBalanceSchema);
