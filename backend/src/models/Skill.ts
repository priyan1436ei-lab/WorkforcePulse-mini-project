import mongoose, { Schema, Document } from 'mongoose';

export interface ISkill extends Document {
  name: string;
  code: string;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
}

const skillSchema = new Schema<ISkill>(
  {
    name: { type: String, required: true, unique: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    description: { type: String, trim: true },
  },
  { timestamps: true }
);

export const Skill = mongoose.model<ISkill>('Skill', skillSchema);
