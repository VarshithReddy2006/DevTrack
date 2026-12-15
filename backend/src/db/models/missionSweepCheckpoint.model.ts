// src/db/models/missionSweepCheckpoint.model.ts
// Durable record that the scheduled mission sweep finished for a period, so a Redis restart
// or an expired sweep lock does not trigger another full-collection sweep.
import { Schema, model, type Document } from 'mongoose';

export interface IMissionSweepCheckpoint extends Document {
  periodKey: string;
  type: 'daily' | 'weekly';
  completedAt: Date;
}

const missionSweepCheckpointSchema = new Schema<IMissionSweepCheckpoint>(
  {
    periodKey: { type: String, required: true, unique: true },
    type: { type: String, enum: ['daily', 'weekly'], required: true },
    completedAt: { type: Date, required: true },
  },
  { timestamps: false },
);

export const MissionSweepCheckpoint = model<IMissionSweepCheckpoint>(
  'MissionSweepCheckpoint',
  missionSweepCheckpointSchema,
);
