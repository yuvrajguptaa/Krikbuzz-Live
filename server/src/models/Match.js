import mongoose from 'mongoose';

const batterStatSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    team: { type: String, required: true },
    runs: { type: Number, default: 0 },
    balls: { type: Number, default: 0 },
    fours: { type: Number, default: 0 },
    sixes: { type: Number, default: 0 },
    strikeRate: { type: Number, default: 0 },
    isOut: { type: Boolean, default: false },
    dismissal: { type: String, default: '' },
    isOnStrike: { type: Boolean, default: false },
    isAtCrease: { type: Boolean, default: false },
    order: { type: Number, default: 0 },
  },
  { _id: false }
);

const bowlerStatSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    team: { type: String, required: true },
    legalBalls: { type: Number, default: 0 },
    overs: { type: String, default: '0.0' },
    maidens: { type: Number, default: 0 },
    runs: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    wides: { type: Number, default: 0 },
    noBalls: { type: Number, default: 0 },
    economy: { type: Number, default: 0 },
  },
  { _id: false }
);

const overSummarySchema = new mongoose.Schema(
  {
    over: { type: Number, required: true }, // 1-indexed over number
    runs: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    legalBalls: { type: Number, default: 0 },
    extras: { type: Number, default: 0 },
    bowler: { type: String, default: '' },
    isComplete: { type: Boolean, default: false },
    events: { type: [String], default: [] },
  },
  { _id: false }
);

const partnershipSchema = new mongoose.Schema(
  {
    batters: { type: [String], default: [] },
    runs: { type: Number, default: 0 },
    balls: { type: Number, default: 0 },
    wicketNumber: { type: Number, default: 0 },
  },
  { _id: false }
);

const inningsScorecardSchema = new mongoose.Schema(
  {
    innings: { type: Number, required: true },
    battingTeam: { type: String, required: true },
    bowlingTeam: { type: String, required: true },
    runs: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    legalBalls: { type: Number, default: 0 },
    overs: { type: String, default: '0.0' },
    runRate: { type: Number, default: 0 },
    extras: {
      wides: { type: Number, default: 0 },
      noBalls: { type: Number, default: 0 },
      total: { type: Number, default: 0 },
    },
    fours: { type: Number, default: 0 },
    sixes: { type: Number, default: 0 },
    batters: { type: [batterStatSchema], default: [] },
    bowlers: { type: [bowlerStatSchema], default: [] },
    oversSummary: { type: [overSummarySchema], default: [] },
    partnerships: { type: [partnershipSchema], default: [] },
    currentPartnership: { type: partnershipSchema, default: null },
    fallOfWickets: {
      type: [
        new mongoose.Schema(
          {
            wicket: Number,
            runs: Number,
            overs: String,
            batter: String,
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    striker: { type: String, default: '' },
    nonStriker: { type: String, default: '' },
    currentBowler: { type: String, default: '' },
    previousBowler: { type: String, default: '' },
    nextBatterIndex: { type: Number, default: 2 },
    isComplete: { type: Boolean, default: false },
  },
  { _id: false }
);

const matchSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    title: { type: String, default: 'India vs Australia — Simulated T20' },
    format: { type: String, default: 'T20' },
    maxOvers: { type: Number, default: 20 },
    isSimulated: { type: Boolean, default: true },
    venue: { type: String, default: 'Simulated Stadium (Virtual Match Centre)' },
    teams: {
      teamA: {
        name: { type: String, required: true },
        shortName: { type: String, required: true },
        code: { type: String, default: 'IN' },
        color: { type: String, default: '#10b981' },
      },
      teamB: {
        name: { type: String, required: true },
        shortName: { type: String, required: true },
        code: { type: String, default: 'AU' },
        color: { type: String, default: '#f59e0b' },
      },
    },
    players: {
      teamA: { type: [String], default: [] },
      teamB: { type: [String], default: [] },
    },
    currentInnings: { type: Number, default: 1, min: 1, max: 2 },
    cycle: { type: Number, default: 1, min: 1 },
    currentScore: {
      battingTeam: { type: String, default: '' },
      bowlingTeam: { type: String, default: '' },
      runs: { type: Number, default: 0 },
      wickets: { type: Number, default: 0 },
      legalBalls: { type: Number, default: 0 },
      overs: { type: String, default: '0.0' },
      runRate: { type: Number, default: 0 },
      requiredRunRate: { type: Number, default: 0 },
      runsNeeded: { type: Number, default: null },
      ballsRemaining: { type: Number, default: 120 },
      target: { type: Number, default: null },
      striker: { type: String, default: '' },
      nonStriker: { type: String, default: '' },
      currentBowler: { type: String, default: '' },
      recentBalls: { type: [String], default: [] },
    },
    inningsScorecards: { type: [inningsScorecardSchema], default: [] },
    lastSeq: { type: Number, default: 0, index: true },
    currentOver: { type: Number, default: 0 }, // 0-indexed completed overs count / current over index starts at 1 once first ball bowled
    predictionWindow: {
      innings: { type: Number, default: 1 },
      over: { type: Number, default: 1 }, // 1-indexed upcoming over that is open for prediction
      isOpen: { type: Boolean, default: true },
      lockedOvers: {
        type: [
          new mongoose.Schema(
            {
              innings: Number,
              over: Number,
              lockedAt: Date,
            },
            { _id: false }
          ),
        ],
        default: [],
      },
    },
    status: {
      type: String,
      enum: ['live', 'innings_break', 'completed'],
      default: 'live',
      index: true,
    },
    statusText: { type: String, default: 'Match starting soon (Simulated)' },
    result: { type: String, default: '' },
    winner: { type: String, default: '' },
    target: { type: Number, default: null },
    simulatorLease: {
      owner: { type: String, default: null },
      expiresAt: { type: Date, default: null },
    },
  },
  {
    timestamps: true,
  }
);

export const Match = mongoose.model('Match', matchSchema);
