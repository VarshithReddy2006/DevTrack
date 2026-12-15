import { Schema, model, type Document } from 'mongoose';

export type PatternMasteryState =
  | 'Not Started'
  | 'Learning'
  | 'Practicing'
  | 'Developing'
  | 'Proficient'
  | 'Mastered'
  | 'Needs Revision';

export interface IDsaPatternMastery extends Document {
  userId: string;
  curriculumVersion: string;
  patternId: string;
  topicId: string;
  stageId: string;
  masteryState: PatternMasteryState;
  masteryScore: number;
  problemsSolved: number;
  problemsTotal: number;
  independentSolveRate: number;
  assessmentAccuracy: number | null;
  retentionScore: number;
  hintDependency: number;
  lastPracticedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const dsaPatternMasterySchema = new Schema<IDsaPatternMastery>(
  {
    userId: { type: String, required: true, index: true },
    curriculumVersion: { type: String, required: true, default: '2.0.0' },
    patternId: { type: String, required: true },
    topicId: { type: String, required: true, index: true },
    stageId: { type: String, required: true, index: true },
    masteryState: {
      type: String,
      enum: ['Not Started', 'Learning', 'Practicing', 'Developing', 'Proficient', 'Mastered', 'Needs Revision'],
      required: true,
      default: 'Not Started',
    },
    masteryScore: { type: Number, default: 0, min: 0, max: 100 },
    problemsSolved: { type: Number, default: 0, min: 0 },
    problemsTotal: { type: Number, default: 0, min: 0 },
    independentSolveRate: { type: Number, default: 0, min: 0, max: 100 },
    assessmentAccuracy: { type: Number, default: null },
    retentionScore: { type: Number, default: 100, min: 0, max: 100 },
    hintDependency: { type: Number, default: 0, min: 0, max: 100 },
    lastPracticedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

dsaPatternMasterySchema.index({ userId: 1, patternId: 1 }, { unique: true });
dsaPatternMasterySchema.index({ userId: 1, topicId: 1 });

export const DsaPatternMastery = model<IDsaPatternMastery>(
  'DsaPatternMastery',
  dsaPatternMasterySchema,
  'dsa_pattern_mastery'
);
