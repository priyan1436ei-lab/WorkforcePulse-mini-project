import mongoose, { Schema, Document } from 'mongoose';

export type AssignmentStatus = 'SCHEDULED' | 'REPLACED' | 'CANCELLED';

export interface IShiftAssignment extends Document {
  shiftId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  departmentId: mongoose.Types.ObjectId;
  date: Date; // Normalized UTC midnight of shift start date
  startDateTime: Date;
  endDateTime: Date;
  isAdditionalShift: boolean;
  status: AssignmentStatus;
  assignedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const shiftAssignmentSchema = new Schema<IShiftAssignment>(
  {
    shiftId: { type: Schema.Types.ObjectId, ref: 'Shift', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true },
    date: { type: Date, required: true },
    startDateTime: { type: Date, required: true },
    endDateTime: { type: Date, required: true },
    isAdditionalShift: { type: Boolean, default: false },
    status: { type: String, enum: ['SCHEDULED', 'REPLACED', 'CANCELLED'], default: 'SCHEDULED' },
    assignedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

shiftAssignmentSchema.index({ userId: 1, startDateTime: 1, endDateTime: 1 });
shiftAssignmentSchema.index({ departmentId: 1, date: 1, shiftId: 1 });

export const ShiftAssignment = mongoose.model<IShiftAssignment>('ShiftAssignment', shiftAssignmentSchema);
