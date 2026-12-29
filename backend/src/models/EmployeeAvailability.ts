import mongoose, { Schema, Document } from 'mongoose';

export interface IEmployeeAvailability extends Document {
  userId: mongoose.Types.ObjectId;
  dayOfWeek: number; // 0 = Sunday .. 6 = Saturday
  isAvailable: boolean;
  preferredShiftIds: mongoose.Types.ObjectId[];
  maxHoursPerDay: number;
  createdAt: Date;
  updatedAt: Date;
}

const employeeAvailabilitySchema = new Schema<IEmployeeAvailability>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    dayOfWeek: { type: Number, required: true, min: 0, max: 6 },
    isAvailable: { type: Boolean, default: true },
    preferredShiftIds: [{ type: Schema.Types.ObjectId, ref: 'Shift' }],
    maxHoursPerDay: { type: Number, default: 12, min: 1, max: 24 },
  },
  { timestamps: true }
);

employeeAvailabilitySchema.index({ userId: 1, dayOfWeek: 1 }, { unique: true });

export const EmployeeAvailability = mongoose.model<IEmployeeAvailability>(
  'EmployeeAvailability',
  employeeAvailabilitySchema
);
