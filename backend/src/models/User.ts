import mongoose, { Schema, Document } from 'mongoose';

export type UserRole = 'STAFF' | 'MANAGER' | 'ADMIN';

export interface IUser extends Document {
  employeeId: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  departmentId: mongoose.Types.ObjectId;
  skills: mongoose.Types.ObjectId[];
  weeklyCapacityHours: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    employeeId: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['STAFF', 'MANAGER', 'ADMIN'], required: true, default: 'STAFF' },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true },
    skills: [{ type: Schema.Types.ObjectId, ref: 'Skill' }],
    weeklyCapacityHours: { type: Number, required: true, default: 40, min: 1, max: 80 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

userSchema.index({ departmentId: 1, isActive: 1 });
userSchema.index({ role: 1 });

export const User = mongoose.model<IUser>('User', userSchema);
