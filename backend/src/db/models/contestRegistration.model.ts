import { Schema, model, Types, type Document } from 'mongoose';

export interface IContestRegistration extends Document {
  userId: Types.ObjectId;
  platform: 'leetcode' | 'codeforces' | 'codechef' | 'atcoder';
  externalId: string;
  registered: boolean;
  registeredAt: Date | null;
  emailReminder?: boolean;
  emailReminderSentFor?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const contestRegistrationSchema = new Schema<IContestRegistration>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    platform: {
      type: String,
      enum: ['leetcode', 'codeforces', 'codechef', 'atcoder'],
      required: true,
    },
    externalId: {
      type: String,
      required: true,
      trim: true,
    },
    registered: {
      type: Boolean,
      default: true,
      required: true,
    },
    registeredAt: {
      type: Date,
      default: Date.now,
    },
    emailReminder: { type: Boolean, default: false },
    emailReminderSentFor: { type: Date, default: null },
  },
  {
    timestamps: true,
  }
);

contestRegistrationSchema.index(
  { userId: 1, platform: 1, externalId: 1 },
  { unique: true }
);
contestRegistrationSchema.index({ platform: 1, externalId: 1, emailReminder: 1 });

export const ContestRegistration = model<IContestRegistration>(
  'ContestRegistration',
  contestRegistrationSchema
);
