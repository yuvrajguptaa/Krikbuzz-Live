import mongoose from 'mongoose';

const ballSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      index: true,
    },
    seq: {
      type: Number,
      required: true,
    },
    cycle: {
      type: Number,
      required: true,
      index: true,
    },
    innings: {
      type: Number,
      required: true,
      min: 1,
      max: 2,
    },
    over: {
      type: Number,
      required: true,
      min: 1,
    },
    ball: {
      type: Number,
      required: true,
      min: 0,
    },
    battingTeam: { type: String, required: true },
    bowlingTeam: { type: String, required: true },
    batter: { type: String, required: true },
    bowler: { type: String, required: true },
    batterRuns: { type: Number, required: true, default: 0 },
    extras: { type: Number, required: true, default: 0 },
    extrasType: {
      type: String,
      enum: ['none', 'wide', 'noball'],
      default: 'none',
    },
    totalRuns: { type: Number, required: true, default: 0 },
    isLegal: { type: Boolean, required: true, default: true },
    isWicket: { type: Boolean, required: true, default: false },
    dismissalType: { type: String, default: '' },
    isBoundary: { type: Boolean, default: false },
    overCompleted: { type: Boolean, default: false },
    inningsCompleted: { type: Boolean, default: false },
    matchCompleted: { type: Boolean, default: false },
    scoreSnapshot: {
      runs: { type: Number, required: true },
      wickets: { type: Number, required: true },
      legalBalls: { type: Number, required: true },
      overs: { type: String, required: true },
      runRate: { type: Number, required: true },
      requiredRunRate: { type: Number, default: 0 },
      target: { type: Number, default: null },
      runsNeeded: { type: Number, default: null },
      battingTeam: { type: String, required: true },
      bowlingTeam: { type: String, required: true },
    },
    label: { type: String, required: true }, // e.g. '0', '1', '4', '6', 'W', 'WD', 'NB+4'
    commentary: { type: String, default: '' },
    commentaryStatus: {
      type: String,
      enum: ['pending', 'processing', 'ai', 'fallback', 'failed'],
      default: 'pending',
    },
    commentaryAttempts: { type: Number, default: 0 },
    commentaryProvider: { type: String, default: '' },
    commentaryUpdatedAt: { type: Date, default: null },
    generatedAt: { type: Date, default: Date.now },
  },
  {
    timestamps: false,
  }
);

// Strictly enforce unique increasing sequence per match
ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });
ballSchema.index({ matchId: 1, cycle: 1, innings: 1, over: 1 });
ballSchema.index({ commentaryStatus: 1, generatedAt: 1 });

export const Ball = mongoose.model('Ball', ballSchema);
