import mongoose, { Schema, Document } from 'mongoose';
import { UserRole } from './User';

export interface IApprovalStageConfig {
  stageOrder: number;
  stageName: string;
  approverRole: UserRole;
  departmentScoped: boolean;
}

export interface IApprovalWorkflow extends Document {
  name: string;
  departmentId?: mongoose.Types.ObjectId;
  stages: IApprovalStageConfig[];
  isDefault: boolean;
  isDemonstration: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const stageSchema = new Schema<IApprovalStageConfig>(
  {
    stageOrder: { type: Number, required: true, min: 1 },
    stageName: { type: String, required: true, trim: true },
    approverRole: { type: String, enum: ['STAFF', 'MANAGER', 'ADMIN'], required: true },
    departmentScoped: { type: Boolean, default: true },
  },
  { _id: false }
);

const approvalWorkflowSchema = new Schema<IApprovalWorkflow>(
  {
    name: { type: String, required: true, trim: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department' },
    stages: { type: [stageSchema], required: true, validate: (v: IApprovalStageConfig[]) => v.length > 0 },
    isDefault: { type: Boolean, default: false },
    isDemonstration: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const ApprovalWorkflow = mongoose.model<IApprovalWorkflow>('ApprovalWorkflow', approvalWorkflowSchema);
