import mongoose, { Schema, Document } from 'mongoose';

export interface IRecommendationCandidate {
  userId: mongoose.Types.ObjectId;
  employeeName: string;
  score: number;
  currentWeeklyHours: number;
  remainingCapacityHours: number;
  explanation: string;
}

export interface IRecommendation extends Document {
  departmentId: mongoose.Types.ObjectId;
  shiftId: mongoose.Types.ObjectId;
  date: Date;
  shortageCount: number;
  candidates: IRecommendationCandidate[];
  status: 'PENDING_REVIEW' | 'APPLIED' | 'DISMISSED' | 'UNRESOLVED';
  reviewedBy?: mongoose.Types.ObjectId;
  reviewedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const candidateSchema = new Schema<IRecommendationCandidate>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    employeeName: { type: String, required: true },
    score: { type: Number, required: true },
    currentWeeklyHours: { type: Number, required: true },
    remainingCapacityHours: { type: Number, required: true },
    explanation: { type: String, required: true },
  },
  { _id: false }
);

const recommendationSchema = new Schema<IRecommendation>(
  {
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true },
    shiftId: { type: Schema.Types.ObjectId, ref: 'Shift', required: true },
    date: { type: Date, required: true },
    shortageCount: { type: Number, required: true, min: 0 },
    candidates: { type: [candidateSchema], default: [] },
    status: {
      type: String,
      enum: ['PENDING_REVIEW', 'APPLIED', 'DISMISSED', 'UNRESOLVED'],
      default: 'PENDING_REVIEW',
    },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
  },
  { timestamps: true }
);

recommendationSchema.index({ departmentId: 1, date: 1, shiftId: 1 });

export const Recommendation = mongoose.model<IRecommendation>('Recommendation', recommendationSchema);
