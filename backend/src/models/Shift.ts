import mongoose, { Schema, Document } from 'mongoose';

export interface IShift extends Document {
  name: string;
  code: string;
  departmentId: mongoose.Types.ObjectId;
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  durationHours: number;
  isOvernight: boolean;
  requiredSkills: mongoose.Types.ObjectId[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const shiftSchema = new Schema<IShift>(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, uppercase: true, trim: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true },
    startTime: { type: String, required: true, match: /^\d{2}:\d{2}$/ },
    endTime: { type: String, required: true, match: /^\d{2}:\d{2}$/ },
    durationHours: { type: Number, required: true, min: 0.5, max: 24 },
    isOvernight: { type: Boolean, default: false },
    requiredSkills: [{ type: Schema.Types.ObjectId, ref: 'Skill' }],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

shiftSchema.index({ departmentId: 1, code: 1 }, { unique: true });

export const Shift = mongoose.model<IShift>('Shift', shiftSchema);
