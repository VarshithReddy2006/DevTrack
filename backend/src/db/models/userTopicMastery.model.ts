// src/db/models/userTopicMastery.model.ts
import { Schema, model, type Document } from 'mongoose';

export interface IUserTopicMastery extends Document {
  userId: Schema.Types.ObjectId;
  topic: string;
  /** Posterior mastery probability P(L) for this topic, strictly inside (0, 1). */
  pKnown: number;
  attempts: number;
  correctCount: number;
  lastAttemptAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const userTopicMasterySchema = new Schema<IUserTopicMastery>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    topic: { type: String, required: true, trim: true, lowercase: true },
    pKnown: { type: Number, required: true, min: 0, max: 1 },
    attempts: { type: Number, default: 0, min: 0 },
    correctCount: { type: Number, default: 0, min: 0 },
    lastAttemptAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        ret.id = ret._id.toString();
        delete (ret as { _id?: unknown })._id;
        delete (ret as { __v?: unknown }).__v;
        return ret;
      },
    },
  },
);

userTopicMasterySchema.index({ userId: 1, topic: 1 }, { unique: true });

export const UserTopicMastery = model<IUserTopicMastery>('UserTopicMastery', userTopicMasterySchema);
