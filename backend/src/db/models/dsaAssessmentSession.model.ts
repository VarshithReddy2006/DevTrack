import { Schema, model, type Document } from 'mongoose';

export interface AssessmentQuestionRecord {
  canonicalProblemId: string;
  expectedPatternId: string;
  selectedPatternId?: string | null;
  usedHint: boolean;
  passed: boolean | null;
  answeredAt?: Date | null;
}

export interface IDsaAssessmentSession extends Document {
  userId: string;
  curriculumVersion: string;
  mode: 'pattern' | 'topic' | 'mixed';
  targetId: string;
  questions: AssessmentQuestionRecord[];
  score: number | null;
  accuracy: number | null;
  status: 'in_progress' | 'completed' | 'abandoned';
  startedAt: Date;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const assessmentQuestionSchema = new Schema<AssessmentQuestionRecord>(
  {
    canonicalProblemId: { type: String, required: true },
    expectedPatternId: { type: String, required: true },
    selectedPatternId: { type: String, default: null },
    usedHint: { type: Boolean, default: false },
    passed: { type: Boolean, default: null },
    answeredAt: { type: Date, default: null },
  },
  { _id: false }
);

const dsaAssessmentSessionSchema = new Schema<IDsaAssessmentSession>(
  {
    userId: { type: String, required: true, index: true },
    curriculumVersion: { type: String, required: true, default: '2.0.0' },
    mode: { type: String, enum: ['pattern', 'topic', 'mixed'], required: true },
    targetId: { type: String, required: true },
    questions: { type: [assessmentQuestionSchema], default: [] },
    score: { type: Number, default: null },
    accuracy: { type: Number, default: null },
    status: {
      type: String,
      enum: ['in_progress', 'completed', 'abandoned'],
      required: true,
      default: 'in_progress',
    },
    startedAt: { type: Date, default: Date.now },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

dsaAssessmentSessionSchema.index({ userId: 1, status: 1, startedAt: -1 });

export const DsaAssessmentSession = model<IDsaAssessmentSession>(
  'DsaAssessmentSession',
  dsaAssessmentSessionSchema,
  'dsa_assessment_sessions'
);
