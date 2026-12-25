import mongoose from 'mongoose';

const inningsSummarySchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, index: true },
    cycle: { type: Number, required: true },
    innings: { type: Number, required: true, min: 1, max: 2 },
    battingTeam: { type: String, required: true },
    bowlingTeam: { type: String, required: true },
    scoreSummary: { type: String, required: true },
    highlights: { type: [String], default: [] },
    topBatter: {
      name: String,
      runs: Number,
      balls: Number,
      fours: Number,
      sixes: Number,
      strikeRate: Number,
    },
    keyBowler: {
      name: String,
      wickets: Number,
      runs: Number,
      overs: String,
      economy: Number,
    },
    source: { type: String, enum: ['ai', 'fallback'], default: 'fallback' },
    dataSeq: { type: Number, required: true },
    generatedAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

inningsSummarySchema.index({ matchId: 1, cycle: 1, innings: 1 }, { unique: true });

export const InningsSummary = mongoose.model('InningsSummary', inningsSummarySchema);
