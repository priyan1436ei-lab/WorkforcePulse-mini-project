import mongoose, { Schema, Document } from 'mongoose';

export interface ISystemSetting extends Document {
  key: string;
  workingDays: number[]; // 1=Mon .. 5=Fri, 0=Sun, 6=Sat
  holidays: Date[];
  minRestHoursBetweenShifts: number;
  maxWeeklyHoursDefault: number;
  isDemonstrationConfig: boolean;
  updatedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const systemSettingSchema = new Schema<ISystemSetting>(
  {
    key: { type: String, required: true, unique: true, default: 'GLOBAL_SETTINGS' },
    workingDays: { type: [Number], default: [1, 2, 3, 4, 5] },
    holidays: { type: [Date], default: [] },
    minRestHoursBetweenShifts: { type: Number, default: 11, min: 0, max: 24 },
    maxWeeklyHoursDefault: { type: Number, default: 40, min: 1, max: 80 },
    isDemonstrationConfig: { type: Boolean, default: false },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const SystemSetting = mongoose.model<ISystemSetting>('SystemSetting', systemSettingSchema);
