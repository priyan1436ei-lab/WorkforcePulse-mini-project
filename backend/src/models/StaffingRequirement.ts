import mongoose, { Schema, Document } from 'mongoose';

export interface IStaffingRequirement extends Document {
  departmentId: mongoose.Types.ObjectId;
  shiftId: mongoose.Types.ObjectId;
  requiredCount: number;
  requiredSkillId?: mongoose.Types.ObjectId;
  effectiveFrom: Date;
  effectiveTo?: Date;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const staffingRequirementSchema = new Schema<IStaffingRequirement>(
  {
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true },
    shiftId: { type: Schema.Types.ObjectId, ref: 'Shift', required: true },
    requiredCount: { type: Number, required: true, min: 0 },
    requiredSkillId: { type: Schema.Types.ObjectId, ref: 'Skill' },
    effectiveFrom: { type: Date, required: true, default: () => new Date('2025-01-01T00:00:00Z') },
    effectiveTo: { type: Date },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

staffingRequirementSchema.index({ departmentId: 1, shiftId: 1, isActive: 1 });

export const StaffingRequirement = mongoose.model<IStaffingRequirement>(
  'StaffingRequirement',
  staffingRequirementSchema
);
