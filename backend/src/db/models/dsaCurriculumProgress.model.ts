import { Schema, model, type Document } from 'mongoose';

export type CurriculumProblemStatus = 'not_started' | 'attempted' | 'solved' | 'revisit';
export type CurriculumProgressSource = 'leetcode' | 'codeforces' | 'codechef' | 'manual' | 'assessment';

export interface IDsaCurriculumProgress extends Document {
  userId: string;
  curriculumVersion: string;
  canonicalProblemId: string;
  status: CurriculumProblemStatus;
  source: CurriculumProgressSource;
  hintUsedCount: number;
  solvedIndependently: boolean;
  attemptCount: number;
  lastPracticedAt: Date | null;
  nextRevisionAt: Date | null;
  appliedAssessmentSessionIds?: string[];
  createdAt: Date;
  updatedAt: Date;
}

const dsaCurriculumProgressSchema = new Schema<IDsaCurriculumProgress>(
  {
    userId: { type: String, required: true, index: true },
    curriculumVersion: { type: String, required: true, default: '2.0.0' },
    canonicalProblemId: { type: String, required: true },
    status: {
      type: String,
      enum: ['not_started', 'attempted', 'solved', 'revisit'],
      required: true,
      default: 'not_started',
    },
    source: {
      type: String,
      enum: ['leetcode', 'codeforces', 'codechef', 'manual', 'assessment'],
      required: true,
      default: 'manual',
    },
    hintUsedCount: { type: Number, default: 0, min: 0 },
    solvedIndependently: { type: Boolean, default: false },
    attemptCount: { type: Number, default: 0, min: 0 },
    lastPracticedAt: { type: Date, default: null },
    nextRevisionAt: { type: Date, default: null },
    appliedAssessmentSessionIds: { type: [String], default: [] },
  },
  { timestamps: true }
);

dsaCurriculumProgressSchema.index({ userId: 1, canonicalProblemId: 1 }, { unique: true });
dsaCurriculumProgressSchema.index({ userId: 1, status: 1, nextRevisionAt: 1 });

export const DsaCurriculumProgress = model<IDsaCurriculumProgress>(
  'DsaCurriculumProgress',
  dsaCurriculumProgressSchema,
  'dsa_curriculum_progress'
);
